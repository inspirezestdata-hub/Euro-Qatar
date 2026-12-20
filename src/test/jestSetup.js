import '@testing-library/react-native';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
  clear: jest.fn(() => Promise.resolve()),
}));

jest.mock('firebase/app', () => ({
  initializeApp: jest.fn(() => ({})),
  getApps: jest.fn(() => []),
  getApp: jest.fn(() => ({})),
}));

jest.mock('firebase/auth', () => ({
  getAuth: jest.fn(() => ({})),
  initializeAuth: jest.fn(() => ({})),
  getReactNativePersistence: jest.fn(() => ({})),
  onAuthStateChanged: jest.fn(() => jest.fn()),
  signInWithEmailAndPassword: jest.fn(),
  signOut: jest.fn(),
  connectAuthEmulator: jest.fn(),
}));

jest.mock('firebase/firestore', () => ({
  getFirestore: jest.fn(() => ({})),
  collection: jest.fn(),
  doc: jest.fn(),
  getDoc: jest.fn(),
  getDocs: jest.fn(),
  query: jest.fn(),
  where: jest.fn(),
  orderBy: jest.fn(),
  limit: jest.fn(),
  addDoc: jest.fn(),
  setDoc: jest.fn(),
  updateDoc: jest.fn(),
  deleteDoc: jest.fn(),
  arrayUnion: jest.fn((val) => val),
  arrayRemove: jest.fn((val) => val),
  writeBatch: jest.fn(() => ({
    set: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    commit: jest.fn(() => Promise.resolve()),
  })),
  serverTimestamp: jest.fn(() => 'MOCK_SERVER_TIMESTAMP'),
  connectFirestoreEmulator: jest.fn(),
}));

jest.mock('lucide-react-native', () => {
  const React = require('react');
  const { View } = require('react-native');
  return new Proxy(
    {},
    {
      get: (_target, prop) => {
        if (prop === '__esModule') return true;
        return function MockLucideIcon(props) {
          return React.createElement(View, { testID: `lucide-${String(prop)}`, ...props });
        };
      },
    }
  );
});

jest.mock('@react-native-community/datetimepicker', () => {
  const React = require('react');
  const { View } = require('react-native');
  return function MockDateTimePicker(props) {
    return React.createElement(View, { testID: 'mock-datetimepicker', ...props });
  };
});

jest.mock('expo-print', () => ({
  printAsync: jest.fn(() => Promise.resolve()),
  printToFileAsync: jest.fn(() =>
    Promise.resolve({ uri: 'file:///mock-cache/print-output.pdf', numberOfPages: 1 })
  ),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(() => Promise.resolve(true)),
  shareAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock('expo-file-system', () => {
  class MockFile {
    constructor(...parts) {
      this.uri = parts
        .map((p) => (typeof p === 'string' ? p : p?.uri || ''))
        .filter(Boolean)
        .join('/');
      this.exists = false;
    }
    delete() {
      this.exists = false;
    }
    async move(dest) {
      this.uri = dest.uri;
    }
    async bytes() {
      return new Uint8Array([37, 80, 68, 70]);
    }
    async write() {}
  }

  class MockDirectory {
    constructor(...parts) {
      this.uri = parts.join('/');
    }
    createFile(name) {
      return new MockFile(this.uri, name);
    }
    static async pickDirectoryAsync() {
      return new MockDirectory('content://mock-downloads');
    }
  }

  return {
    Paths: { cache: 'file:///mock-cache' },
    File: MockFile,
    Directory: MockDirectory,
  };
});
