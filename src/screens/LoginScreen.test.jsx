import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { LoginScreen } from './LoginScreen';

const mockUseAuth = jest.fn();

jest.mock('../context/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

describe('LoginScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows native Firebase warning, disables sign-in, and allows Demo Mode when enabled', async () => {
    const loginDemo = jest.fn();
    mockUseAuth.mockReturnValue({
      login: jest.fn(),
      loginDemo,
      authError: '',
      clearAuthError: jest.fn(),
      isFirebaseConfigured: false,
      isDemoEnabled: true,
    });

    await render(<LoginScreen />);

    expect(screen.getByText(/Firebase configuration required/i)).toBeOnTheScreen();
    expect(screen.getByLabelText('Sign in to Portal')).toBeDisabled();

    await fireEvent.press(screen.getByLabelText('Preview in Demo Mode'));
    expect(loginDemo).toHaveBeenCalledTimes(1);
  });

  it('validates email and password locally before calling login', async () => {
    const login = jest.fn();
    mockUseAuth.mockReturnValue({
      login,
      loginDemo: jest.fn(),
      authError: '',
      clearAuthError: jest.fn(),
      isFirebaseConfigured: true,
      isDemoEnabled: false,
    });

    await render(<LoginScreen />);
    expect(screen.queryByLabelText('Preview in Demo Mode')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Sign in to Portal'));
    expect(screen.getByText(/enter your manager email/i)).toBeOnTheScreen();
    expect(login).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('Email address'), 'bad-email');
    await fireEvent.press(screen.getByLabelText('Sign in to Portal'));
    expect(screen.getByText(/valid email address/i)).toBeOnTheScreen();
    expect(login).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('Email address'), 'owner@agency.com');
    await fireEvent.press(screen.getByLabelText('Sign in to Portal'));
    expect(screen.getByText(/enter your password/i)).toBeOnTheScreen();
    expect(login).not.toHaveBeenCalled();
  });

  it('submits valid credentials and displays mapped auth errors', async () => {
    const login = jest.fn().mockRejectedValue({ code: 'auth/invalid-credential' });
    mockUseAuth.mockReturnValue({
      login,
      loginDemo: jest.fn(),
      authError: '',
      clearAuthError: jest.fn(),
      isFirebaseConfigured: true,
      isDemoEnabled: false,
    });

    await render(<LoginScreen />);
    expect(screen.queryByLabelText('Preview in Demo Mode')).toBeNull();

    await fireEvent.changeText(screen.getByLabelText('Email address'), '  owner@agency.com ');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'Secret123!');
    await fireEvent.press(screen.getByLabelText('Sign in to Portal'));

    await waitFor(() => {
      expect(login).toHaveBeenCalledWith('owner@agency.com', 'Secret123!');
    });
    expect(screen.getByText(/Invalid email or password/i)).toBeOnTheScreen();
  });
});
