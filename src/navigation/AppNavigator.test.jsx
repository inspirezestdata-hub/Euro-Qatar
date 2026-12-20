import { render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppNavigator } from './AppNavigator';

const mockUseAuth = jest.fn();

jest.mock('../context/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
  useOptionalAuth: () => mockUseAuth(),
}));

jest.mock('../services/settingsService', () => ({
  fetchAppSettings: jest.fn(() => Promise.resolve({ timezone: 'Asia/Qatar' })),
}));
jest.mock('../services/bookingsService', () => ({
  fetchTodayBookings: jest.fn(() => Promise.resolve([])),
  fetchPendingReviewBookings: jest.fn(() => Promise.resolve([])),
  fetchBookings: jest.fn(() => Promise.resolve([])),
}));
jest.mock('../services/driversService', () => ({
  fetchDrivers: jest.fn(() => Promise.resolve([])),
  buildDriversByIdMap: jest.fn(() => new Map()),
}));
jest.mock('../services/employeesService', () => ({
  fetchEmployees: jest.fn(() => Promise.resolve([])),
}));
jest.mock('../services/messagesService', () => ({
  fetchRecentIncomingMessages: jest.fn(() => Promise.resolve([])),
}));

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

describe('AppNavigator', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows LoginScreen when unauthenticated', async () => {
    mockUseAuth.mockReturnValue({
      isAuthenticated: false,
      loading: false,
      login: jest.fn(),
      authError: '',
      clearAuthError: jest.fn(),
      isFirebaseConfigured: true,
    });

    await render(
      <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
        <AppNavigator />
      </SafeAreaProvider>
    );

    expect(screen.getByText('Sign in to your account')).toBeOnTheScreen();
  });

  it('renders main tab bar and Dashboard when authenticated', async () => {
    mockUseAuth.mockReturnValue({
      isAuthenticated: true,
      loading: false,
      user: { uid: 'mgr-1', email: 'owner@agency.com' },
      managerProfile: { uid: 'mgr-1', name: 'Agency Owner', role: 'manager' },
      logout: jest.fn(),
      isFirebaseConfigured: true,
    });

    await render(
      <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
        <AppNavigator />
      </SafeAreaProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Operations Dashboard')).toBeOnTheScreen();
    });
    expect(screen.getByText('Bookings')).toBeOnTheScreen();
    expect(screen.getByText('Schedule')).toBeOnTheScreen();
    expect(screen.getByText('Drivers')).toBeOnTheScreen();
    expect(screen.getByText('More')).toBeOnTheScreen();
  });

  it('shows DemoModeBanner on Dashboard when in demo mode', async () => {
    mockUseAuth.mockReturnValue({
      isAuthenticated: true,
      isDemoMode: true,
      loading: false,
      user: { uid: 'demo-manager', email: 'demo@tms-preview.local' },
      managerProfile: { uid: 'demo-manager', name: 'Demo Manager', role: 'manager', isDemo: true },
      logout: jest.fn(),
      isFirebaseConfigured: false,
    });

    await render(
      <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
        <AppNavigator />
      </SafeAreaProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Demo Mode · Sample data only/i)).toBeOnTheScreen();
    });
  });
});
