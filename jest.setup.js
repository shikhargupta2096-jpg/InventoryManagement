import React from 'react';

// In-memory mock for AsyncStorage (cleared before each test via __resetMockStorage)
const mockStorage = new Map();

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (key) =>
    mockStorage.has(key) ? mockStorage.get(key) : null
  ),
  setItem: jest.fn(async (key, value) => {
    mockStorage.set(key, String(value));
  }),
  removeItem: jest.fn(async (key) => {
    mockStorage.delete(key);
  }),
  clear: jest.fn(async () => {
    mockStorage.clear();
  }),
  __reset: () => mockStorage.clear(),
  __seed: (entries) => {
    Object.entries(entries).forEach(([k, v]) => mockStorage.set(k, String(v)));
  },
}));

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: {
    Success: 'success',
    Warning: 'warning',
    Error: 'error',
  },
}));

jest.mock('expo-linear-gradient', () => {
  const ReactActual = require('react');
  const { View } = require('react-native');
  return {
    LinearGradient: ({ children, ...props }) =>
      ReactActual.createElement(View, props, children),
  };
});

jest.mock('@expo/vector-icons', () => {
  const ReactActual = require('react');
  const { Text } = require('react-native');
  const Ionicons = ({ name, testID, ...props }) =>
    ReactActual.createElement(
      Text,
      { testID: testID || `icon-${name}`, ...props },
      ''
    );
  return { Ionicons };
});

jest.mock('react-native-safe-area-context', () => {
  const ReactActual = require('react');
  const { View } = require('react-native');
  const defaultInsets = { top: 0, bottom: 0, left: 0, right: 0 };
  const SafeAreaInsetsContext = ReactActual.createContext(defaultInsets);
  const SafeAreaFrameContext = ReactActual.createContext({
    x: 0,
    y: 0,
    width: 390,
    height: 844,
  });
  return {
    SafeAreaProvider: ({ children }) => children,
    SafeAreaView: ({ children, ...props }) =>
      ReactActual.createElement(View, props, children),
    SafeAreaInsetsContext,
    SafeAreaFrameContext,
    useSafeAreaInsets: () => defaultInsets,
    useSafeAreaFrame: () => ({ x: 0, y: 0, width: 390, height: 844 }),
  };
});

jest.mock('expo-print', () => ({
  printToFileAsync: jest.fn(async () => ({
    uri: 'file:///host-cache/Print/mock-catalog.pdf',
    base64: 'JVBERi0xLjQKbW9jaw==',
  })),
}));

jest.mock('expo-file-system', () => {
  const mockCreate = jest.fn();
  const mockWrite = jest.fn(async () => undefined);
  const mockBytes = jest.fn(async () => new Uint8Array([255, 216, 255]));
  return {
    Paths: { cache: { uri: 'file:///scoped-cache/' } },
    File: jest.fn((dir, name) => ({
      uri: name ? `${dir.uri}${name}` : dir,
      create: mockCreate,
      write: mockWrite,
      bytes: mockBytes,
    })),
    __mockCreate: mockCreate,
    __mockWrite: mockWrite,
    __mockBytes: mockBytes,
  };
});

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchCameraAsync: jest.fn(async () => ({
    canceled: false,
    assets: [{ uri: 'file:///tmp/camera-fixture.jpg' }],
  })),
  launchImageLibraryAsync: jest.fn(async () => ({
    canceled: false,
    assets: [{ uri: 'file:///tmp/gallery-fixture.jpg' }],
  })),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => undefined),
}));

jest.mock('./src/config/supabase', () => ({
  isSupabaseConfigured: false,
  supabase: null,
}));

jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(() => null),
}));

jest.mock('expo-auth-session', () => ({
  makeRedirectUri: jest.fn(() => 'lumina-inventory://auth/callback'),
}));

jest.mock('expo-web-browser', () => ({
  maybeCompleteAuthSession: jest.fn(),
  openAuthSessionAsync: jest.fn(async () => ({ type: 'cancel' })),
}));

// Keep Firebase safely unconfigured so tests run deterministically in Demo Mode
jest.mock('firebase/app', () => ({
  initializeApp: jest.fn(() => ({})),
  getApps: jest.fn(() => []),
}));

jest.mock('firebase/firestore', () => ({
  getFirestore: jest.fn(() => null),
  collection: jest.fn(),
  onSnapshot: jest.fn(() => jest.fn()),
  addDoc: jest.fn(() => Promise.resolve()),
  updateDoc: jest.fn(() => Promise.resolve()),
  deleteDoc: jest.fn(() => Promise.resolve()),
  doc: jest.fn(),
  increment: jest.fn((n) => n),
}));

// Quiet expected AsyncStorage / Animated act warnings during tests
beforeEach(() => {
  mockStorage.clear();
  jest.clearAllMocks();
});
