import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as settingsService from '../services/settingsService';
import { SettingsScreen } from './SettingsScreen';

jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    managerProfile: { name: 'Agency Owner', email: 'owner@agency.com', role: 'manager' },
    user: { uid: 'mgr-1', email: 'owner@agency.com' },
    isFirebaseConfigured: true,
    isDemoMode: false,
  }),
  useOptionalAuth: () => ({
    isDemoMode: false,
  }),
}));

jest.mock('../services/settingsService');

describe('SettingsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    settingsService.fetchAppSettings.mockResolvedValue({
      agencyName: 'Doha Premier Cabs',
      agencyAddress: 'Al Sadd, Doha',
      reportHeader: 'Shift Roster',
      timezone: 'Asia/Qatar',
    });
    settingsService.updateAppSettings.mockResolvedValue({
      agencyName: 'Updated Cabs',
      agencyAddress: 'Lusail, Qatar',
      reportHeader: 'Updated Dispatch Sheet',
      timezone: 'Asia/Dubai',
    });
  });

  it('loads and saves agency & PDF report branding settings', async () => {
    await render(<SettingsScreen />);

    await waitFor(() => {
      expect(screen.getByDisplayValue('Doha Premier Cabs')).toBeOnTheScreen();
    });

    await fireEvent.changeText(
      screen.getByPlaceholderText('e.g. Doha Executive Transit'),
      'Updated Cabs'
    );
    await fireEvent.changeText(
      screen.getByPlaceholderText('e.g. Al Sadd, Doha, Qatar · +974 5500 0000'),
      'Lusail, Qatar'
    );
    await fireEvent.changeText(
      screen.getByPlaceholderText('e.g. Daily Employee Pickup & Drop-Off Roster'),
      'Updated Dispatch Sheet'
    );
    await fireEvent.press(screen.getByText('Asia/Dubai'));
    await fireEvent.press(screen.getByText('Save Agency Settings'));

    await waitFor(() => {
      expect(settingsService.updateAppSettings).toHaveBeenCalledWith({
        agencyName: 'Updated Cabs',
        agencyAddress: 'Lusail, Qatar',
        reportHeader: 'Updated Dispatch Sheet',
        timezone: 'Asia/Dubai',
      });
    });

    expect(screen.getByText('Agency & PDF report settings saved.')).toBeOnTheScreen();
  });
});
