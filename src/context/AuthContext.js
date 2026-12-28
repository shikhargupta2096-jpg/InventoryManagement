import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, Linking, Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { isSupabaseConfigured, supabase } from '../config/supabase';

WebBrowser.maybeCompleteAuthSession();

const AuthContext = createContext(null);

function isRunningInExpoGo() {
  const hostUri =
    Constants.expoConfig?.hostUri ||
    Constants.expoGoConfig?.debuggerHost ||
    '';
  return (
    Constants.appOwnership === 'expo' ||
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
    Boolean(Constants.expoGoConfig) ||
    (__DEV__ && Boolean(hostUri))
  );
}

function resolveOAuthRedirectUri() {
  const hostUri =
    Constants.expoConfig?.hostUri ||
    Constants.expoGoConfig?.debuggerHost ||
    '';

  if (isRunningInExpoGo()) {
    if (hostUri) {
      const cleanHost = String(hostUri)
        .replace(/^[a-zA-Z0-9+.-]+:\/\//, '')
        .replace(/\/+$/, '');
      return `exp://${cleanHost}/--/auth/callback`;
    }
    if (Constants.linkingUri && Constants.linkingUri.startsWith('exp')) {
      const base = Constants.linkingUri
        .replace(/\/--(\/.*)?$/, '')
        .replace(/\/+$/, '');
      return `${base}/--/auth/callback`;
    }
  }

  return AuthSession.makeRedirectUri({
    native: 'lumina-inventory://auth/callback',
    scheme: 'lumina-inventory',
    path: 'auth/callback',
  });
}

function parseAuthParams(callbackUrl) {
  const result = {};
  if (!callbackUrl) return result;
  const queryStart = callbackUrl.indexOf('?');
  const hashStart = callbackUrl.indexOf('#');

  const parseSegment = (segment) => {
    if (!segment) return;
    segment.split('&').forEach((pair) => {
      const eq = pair.indexOf('=');
      if (eq === -1) return;
      const key = decodeURIComponent(pair.slice(0, eq));
      const val = decodeURIComponent(pair.slice(eq + 1).replace(/\+/g, ' '));
      result[key] = val;
    });
  };

  if (queryStart !== -1) {
    const end = hashStart !== -1 && hashStart > queryStart ? hashStart : undefined;
    parseSegment(callbackUrl.slice(queryStart + 1, end));
  }
  if (hashStart !== -1) {
    parseSegment(callbackUrl.slice(hashStart + 1));
  }
  return result;
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [demoMode, setDemoMode] = useState(!isSupabaseConfigured);
  const handledUrlRef = useRef(null);

  const completeSessionFromUrl = useCallback(async (url) => {
    if (!url || !supabase) return { ok: false, ignored: true };
    if (handledUrlRef.current === url) return { ok: true, duplicate: true };

    const params = parseAuthParams(url);
    if (!params.code && !params.access_token && !params.error && !params.error_description) {
      return { ok: false, ignored: true };
    }

    handledUrlRef.current = url;
    if (params.error_description || params.error) {
      throw new Error(params.error_description || params.error);
    }

    if (params.code) {
      const { error: exchangeError } =
        await supabase.auth.exchangeCodeForSession(params.code);
      if (exchangeError) throw exchangeError;
    } else if (params.access_token && params.refresh_token) {
      const { error: sessionError } = await supabase.auth.setSession({
        access_token: params.access_token,
        refresh_token: params.refresh_token,
      });
      if (sessionError) throw sessionError;
    } else {
      throw new Error('Missing authentication code from Google redirect.');
    }

    setDemoMode(false);
    setAuthError(null);
    return { ok: true };
  }, []);

  // Catch OAuth redirects delivered via deep-link event on Android Expo Go
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    const handleUrl = async (url) => {
      if (!url) return;
      try {
        const res = await completeSessionFromUrl(url);
        if (res.ok && !res.duplicate) {
          WebBrowser.dismissAuthSession?.();
        }
      } catch (err) {
        console.warn('[Auth] Link exchange failed:', err?.message);
        setAuthError(err?.message || 'Google sign-in failed. Please try again.');
      } finally {
        setSigningIn(false);
      }
    };

    const sub = Linking.addEventListener('url', ({ url }) => {
      handleUrl(url);
    });

    Linking.getInitialURL()
      .then((initialUrl) => {
        if (initialUrl) handleUrl(initialUrl);
      })
      .catch(() => {});

    return () => {
      sub?.remove?.();
    };
  }, [completeSessionFromUrl]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!mounted) return;
        if (error) {
          console.warn('Supabase session check failed:', error.message);
        }
        setSession(data?.session || null);
        if (data?.session) {
          setDemoMode(false);
        }
        setAuthLoading(false);
      })
      .catch((err) => {
        if (!mounted) return;
        console.warn('Supabase getSession error:', err?.message);
        setAuthLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (!mounted) return;
        setSession(nextSession || null);
        if (nextSession) {
          setDemoMode(false);
          setAuthError(null);
        }
      }
    );

    return () => {
      mounted = false;
      listener?.subscription?.unsubscribe?.();
    };
  }, []);

  // Reset stuck spinner if user returns from external browser without completing OAuth
  useEffect(() => {
    if (!signingIn) return;
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        setTimeout(() => setSigningIn(false), 1200);
      }
    });
    return () => sub?.remove?.();
  }, [signingIn]);

  const signInWithGoogle = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthError('Supabase is not configured yet. Add keys to .env.');
      return { ok: false, error: 'Not configured' };
    }

    setSigningIn(true);
    setAuthError(null);
    handledUrlRef.current = null;

    try {
      const redirectTo = resolveOAuthRedirectUri();

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          skipBrowserRedirect: true,
        },
      });

      if (error || !data?.url) {
        throw error || new Error('Could not start Google sign-in.');
      }

      // On Android Expo Go, Chrome Custom Tabs can stall on HTTP 302 -> exp:// redirects.
      // Opening the system browser via Linking lets Android hand exp:// straight back to
      // Expo Go's URL listener (handled by `completeSessionFromUrl` above).
      if (Platform.OS === 'android' && isRunningInExpoGo()) {
        await Linking.openURL(data.url);
        return { ok: true, pendingBrowser: true };
      }

      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo, {
        createTask: false,
      });
      if (result.type !== 'success' || !result.url) {
        return { ok: false, canceled: true };
      }

      return await completeSessionFromUrl(result.url);
    } catch (err) {
      const msg = err?.message || 'Google sign-in failed. Please try again.';
      console.warn('[Auth] Sign-in error:', msg);
      setAuthError(msg);
      return { ok: false, error: msg };
    } finally {
      setSigningIn(false);
    }
  }, [completeSessionFromUrl]);

  const signOut = useCallback(async () => {
    setAuthError(null);
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.signOut();
      if (error) {
        console.warn('Supabase signOut error:', error.message);
      }
    }
    setSession(null);
    setDemoMode(!isSupabaseConfigured);
  }, []);

  const enterDemoMode = useCallback(() => {
    setAuthError(null);
    setDemoMode(true);
  }, []);

  const exitDemoMode = useCallback(() => {
    setAuthError(null);
    if (isSupabaseConfigured) {
      setDemoMode(false);
    }
  }, []);

  const user = session?.user || null;

  const value = useMemo(
    () => ({
      isSupabaseConfigured,
      session,
      user,
      authLoading,
      signingIn,
      authError,
      demoMode,
      signInWithGoogle,
      signOut,
      enterDemoMode,
      exitDemoMode,
    }),
    [
      session,
      user,
      authLoading,
      signingIn,
      authError,
      demoMode,
      signInWithGoogle,
      signOut,
      enterDemoMode,
      exitDemoMode,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
