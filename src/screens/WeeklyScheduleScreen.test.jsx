import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { BOOKING_STATUS } from '../constants/collections';
import * as bookingsService from '../services/bookingsService';
import * as driversService from '../services/driversService';
import * as employeesService from '../services/employeesService';
import * as settingsService from '../services/settingsService';
import { getMondayOfWeek, getTodayDateString } from '../utils/dateTime';
import { WeeklyScheduleScreen } from './WeeklyScheduleScreen';

jest.mock('../services/settingsService');
jest.mock('../services/bookingsService');
jest.mock('../services/driversService');
jest.mock('../services/employeesService');

describe('WeeklyScheduleScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    settingsService.fetchAppSettings.mockResolvedValue({ timezone: 'Asia/Qatar' });
    driversService.fetchDrivers.mockResolvedValue([
      { id: 'drv-1', name: 'Ramesh', vehicleNumber: 'QA-4421', isActive: true },
    ]);
    driversService.buildDriversByIdMap.mockReturnValue(
      new Map([['drv-1', { id: 'drv-1', name: 'Ramesh', vehicleNumber: 'QA-4421' }]])
    );
    employeesService.fetchEmployees.mockResolvedValue([]);
  });

  it('displays Monday-Sunday employee roster, switches to By Day view, and approves/cancels shifts', async () => {
    const today = getTodayDateString('Asia/Qatar');
    const monday = getMondayOfWeek(today);

    bookingsService.fetchBookingsByDateRange.mockResolvedValue([
      {
        id: 'bk-mon',
        employeeId: 'emp-1',
        employeeName: 'SHEINNA REYES',
        mobileNumber: '55780991',
        shopName: 'Rnb Doha mall',
        pickupLocation: 'AL EZZ COMPOUND',
        destination: 'Doha mall',
        bookingDate: monday,
        dutyStartTime: '20:00',
        dutyEndTime: '00:00',
        driverId: '',
        status: BOOKING_STATUS.PENDING_REVIEW,
      },
    ]);
    bookingsService.approveBooking.mockResolvedValue(BOOKING_STATUS.CONFIRMED);
    bookingsService.cancelBooking.mockResolvedValue(BOOKING_STATUS.CANCELLED);

    await render(<WeeklyScheduleScreen />);

    await waitFor(() => {
      expect(screen.getByText('SHEINNA REYES')).toBeOnTheScreen();
    });
    expect(screen.getByText(/By Employee \(Mon–Sun\)/i)).toBeOnTheScreen();
    expect(screen.getByText(/1 Pending/i)).toBeOnTheScreen();

    // Approve shift from weekly roster
    await fireEvent.press(screen.getByLabelText('Approve SHEINNA REYES on Mon'));
    await waitFor(() => {
      expect(bookingsService.approveBooking).toHaveBeenCalledWith('bk-mon', '');
    });

    // Switch to By Day view and cancel booking with confirmation
    await fireEvent.press(screen.getByText('By Day'));
    const mondayDayLabel = screen.getByLabelText(/Monday /i);
    await fireEvent.press(mondayDayLabel);

    expect(screen.getByLabelText('Cancel booking for SHEINNA REYES')).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText('Cancel booking for SHEINNA REYES'));
    expect(screen.getByText('Cancel booking?')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Cancel Booking'));

    await waitFor(() => {
      expect(bookingsService.cancelBooking).toHaveBeenCalledWith('bk-mon');
    });
  });

  it('navigates between weeks cleanly', async () => {
    bookingsService.fetchBookingsByDateRange.mockResolvedValue([]);

    await render(<WeeklyScheduleScreen />);

    await waitFor(() => {
      expect(screen.getByText(/No bookings scheduled for this week/i)).toBeOnTheScreen();
    });

    await fireEvent.press(screen.getByLabelText('Next week'));
    await waitFor(() => {
      expect(bookingsService.fetchBookingsByDateRange).toHaveBeenCalledTimes(2);
    });
  });
});
