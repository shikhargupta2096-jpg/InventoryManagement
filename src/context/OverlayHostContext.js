import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';

const OverlayHostContext = createContext(null);

export function OverlayHostProvider({ children }) {
  const entriesRef = useRef([]);
  const backHandlersRef = useRef(new Map());
  const listenersRef = useRef(new Set());
  const blurTargetRef = useRef(null);

  const notify = useCallback(() => {
    listenersRef.current.forEach((fn) => fn(entriesRef.current));
  }, []);

  const upsert = useCallback(
    (id, node, onRequestClose) => {
      if (onRequestClose) {
        backHandlersRef.current.set(id, onRequestClose);
      } else {
        backHandlersRef.current.delete(id);
      }
      const prev = entriesRef.current;
      const idx = prev.findIndex((e) => e.id === id);
      if (idx === -1) {
        entriesRef.current = [...prev, { id, node }];
      } else {
        const next = [...prev];
        next[idx] = { id, node };
        entriesRef.current = next;
      }
      notify();
    },
    [notify]
  );

  const remove = useCallback(
    (id) => {
      backHandlersRef.current.delete(id);
      const prev = entriesRef.current;
      if (!prev.some((e) => e.id === id)) return;
      entriesRef.current = prev.filter((e) => e.id !== id);
      notify();
    },
    [notify]
  );

  const subscribe = useCallback((listener) => {
    listenersRef.current.add(listener);
    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);

  // Stable context value — opening/updating a popup NEVER re-renders NavigationContainer
  const value = useMemo(
    () => ({
      blurTargetRef,
      entriesRef,
      backHandlersRef,
      upsert,
      remove,
      subscribe,
    }),
    [upsert, remove, subscribe]
  );

  return (
    <OverlayHostContext.Provider value={value}>
      {children}
    </OverlayHostContext.Provider>
  );
}

export function useOverlayHost() {
  return useContext(OverlayHostContext);
}

export function useOverlayBlurTarget() {
  const ctx = useContext(OverlayHostContext);
  return ctx ? ctx.blurTargetRef : null;
}

/**
 * Renders mounted popup overlays strictly outside the root BlurTargetView
 * so Android `dimezisBlurViewSdk31Plus` can blur the entire underlying screen
 * without recursion or Dialog window separation.
 */
export function OverlayHostOutlet() {
  const ctx = useContext(OverlayHostContext);
  const [entries, setEntries] = useState(() => ctx?.entriesRef.current || []);

  useEffect(() => {
    if (!ctx) return undefined;
    setEntries(ctx.entriesRef.current);
    return ctx.subscribe((next) => setEntries(next));
  }, [ctx]);

  useEffect(() => {
    if (!ctx || entries.length === 0) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      const top = entries[entries.length - 1];
      const handler = top ? ctx.backHandlersRef.current.get(top.id) : null;
      if (handler) {
        handler();
        return true;
      }
      return false;
    });
    return () => sub?.remove?.();
  }, [ctx, entries]);

  if (!ctx || entries.length === 0) return null;

  return (
    <View pointerEvents="box-none" style={styles.outlet}>
      {entries.map((entry) => (
        <View
          key={entry.id}
          pointerEvents="box-none"
          style={StyleSheet.absoluteFill}
        >
          {entry.node}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  outlet: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
  },
});
