import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ROUTES } from '../constants/navigation';
import * as bookingsService from '../services/bookingsService';
import * as driversService from '../services/driversService';
import * as settingsService from '../services/settingsService';
import { DriversScreen } from './DriversScreen';

jest.mock('../services/driversService');
jest.mock('../services/bookingsService');
jest.mock('../services/settingsService');

describe('DriversScreen', () => {
  const mockNavigation = { navigate: jest.fn() };

  beforeEach(() => {
    jest.clearAllMocks();
    settingsService.fetchAppSettings.mockResolvedValue({ timezone: 'Asia/Qatar' });
    bookingsService.fetchBookings.mockResolvedValue([
      {
        id: 'bk-1',
        driverId: 'drv-1',
        bookingDate: '2026-12-18',
        status: 'assigned',
      },
    ]);
    driversService.fetchDrivers.mockResolvedValue([
      {
        id: 'drv-1',
        name: 'Tariq Al-Mansoor',
        mobileNumber: '55110011',
        vehicleNumber: 'QA-101',
        vehicleType: 'Sedan',
        notes: 'Morning mall route',
        isActive: true,
      },
      {
        id: 'drv-2',
        name: 'Imran Khan',
        mobileNumber: '55220022',
        vehicleNumber: 'QA-202',
        vehicleType: 'Van',
        notes: 'On leave',
        isActive: false,
      },
    ]);
  });

  it('lists drivers, searches, filters, creates, toggles status, deletes, and navigates to schedule', async () => {
    driversService.createDriver.mockResolvedValue({ id: 'drv-3', name: 'Salim Hassan' });
    driversService.setDriverActiveStatus.mockResolvedValue({ id: 'drv-1', isActive: false });
    driversService.deleteDriver.mockResolvedValue();

    await render(<DriversScreen navigation={mockNavigation} />);

    await waitFor(() => {
      expect(screen.getByText('Tariq Al-Mansoor')).toBeOnTheScreen();
    });
    expect(screen.getByText('Imran Khan')).toBeOnTheScreen();

    // Filter Inactive only
    await fireEvent.press(screen.getByText('Inactive (1)'));
    expect(screen.queryByText('Tariq Al-Mansoor')).toBeNull();
    expect(screen.getByText('Imran Khan')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('All (2)'));
    await fireEvent.changeText(screen.getByLabelText('Search drivers'), 'QA-101');
    expect(screen.queryByText('Imran Khan')).toBeNull();
    expect(screen.getByText('Tariq Al-Mansoor')).toBeOnTheScreen();

    // Navigate to Assignments for Tariq Al-Mansoor
    await fireEvent.press(screen.getByText('Schedule'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith(
      ROUTES.ASSIGNMENTS,
      expect.objectContaining({
        driverId: 'drv-1',
        initialTab: 'schedules',
      })
    );

    // Toggle active status
    await fireEvent.press(screen.getByLabelText('Deactivate Tariq Al-Mansoor'));
    await waitFor(() => {
      expect(driversService.setDriverActiveStatus).toHaveBeenCalledWith('drv-1', false);
    });

    // Add a new driver
    await fireEvent.press(screen.getByLabelText('Add Driver'));
    expect(screen.getByText('Add New Driver')).toBeOnTheScreen();

    await fireEvent.changeText(
      screen.getByPlaceholderText('e.g. Tariq Al-Mansoor'),
      'Salim Hassan'
    );
    await fireEvent.changeText(screen.getByPlaceholderText('e.g. 55112233'), '66778899');
    await fireEvent.changeText(screen.getByPlaceholderText('e.g. QA-1042'), 'QA-9901');
    await fireEvent.press(screen.getByText('Van'));
    await fireEvent.press(screen.getByText('Create Driver'));

    await waitFor(() => {
      expect(driversService.createDriver).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Salim Hassan',
          mobileNumber: '66778899',
          vehicleNumber: 'QA-9901',
          vehicleType: 'Van',
          isActive: true,
        })
      );
    });

    // Delete driver with confirmation
    await fireEvent.press(screen.getByLabelText('Delete Tariq Al-Mansoor'));
    expect(screen.getByText('Delete Driver')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Delete'));

    await waitFor(() => {
      expect(driversService.deleteDriver).toHaveBeenCalledWith('drv-1');
    });
  });
});
