import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { BOOKING_STATUS } from '../constants/collections';
import * as bookingsService from '../services/bookingsService';
import * as driversService from '../services/driversService';
import * as employeesService from '../services/employeesService';
import * as settingsService from '../services/settingsService';
import { BookingsScreen } from './BookingsScreen';

jest.mock('../services/settingsService');
jest.mock('../services/bookingsService');
jest.mock('../services/driversService');
jest.mock('../services/employeesService');

const SAMPLE_BOOKINGS = [
  {
    id: 'b-1',
    employeeName: 'SHEINNA REYES',
    mobileNumber: '55780991',
    shopName: 'Rnb Doha mall',
    pickupLocation: 'AL EZZ COMPOUND',
    destination: 'Doha mall',
    bookingDate: '2026-12-15',
    dutyStartTime: '20:00',
    dutyEndTime: '00:00',
    driverId: 'drv-1',
    status: BOOKING_STATUS.ASSIGNED,
    parsingStatus: 'parsed',
  },
  {
    id: 'b-2',
    employeeName: 'ARJUN NAIR',
    mobileNumber: '66112233',
    shopName: 'Villaggio Store',
    pickupLocation: 'Al Sadd',
    destination: 'Villaggio Mall',
    bookingDate: '2026-12-15',
    dutyStartTime: '09:00',
    dutyEndTime: '18:00',
    driverId: '',
    status: BOOKING_STATUS.PENDING_REVIEW,
    parsingStatus: 'needs_review',
  },
];

describe('BookingsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    settingsService.fetchAppSettings.mockResolvedValue({ timezone: 'Asia/Qatar' });
    bookingsService.fetchBookings.mockResolvedValue(SAMPLE_BOOKINGS);
    driversService.fetchDrivers.mockResolvedValue([
      { id: 'drv-1', name: 'Ramesh', vehicleNumber: 'QA-4421', isActive: true },
    ]);
    driversService.buildDriversByIdMap.mockReturnValue(
      new Map([['drv-1', { id: 'drv-1', name: 'Ramesh', vehicleNumber: 'QA-4421' }]])
    );
    employeesService.fetchEmployees.mockResolvedValue([]);
  });

  it('renders booking cards, searches by mobile, edits, cancels, and deletes with confirmation', async () => {
    bookingsService.updateBooking.mockResolvedValue({ id: 'b-2' });
    bookingsService.cancelBooking.mockResolvedValue(BOOKING_STATUS.CANCELLED);
    bookingsService.deleteBooking.mockResolvedValue(undefined);

    await render(<BookingsScreen route={{ params: {} }} />);

    await waitFor(() => {
      expect(screen.getByText('SHEINNA REYES')).toBeOnTheScreen();
    });
    expect(screen.getByText('ARJUN NAIR')).toBeOnTheScreen();
    expect(screen.getByText('Ramesh (QA-4421)')).toBeOnTheScreen();

    // Filter by mobile number
    await fireEvent.changeText(screen.getByLabelText('Search bookings'), '66112233');
    expect(screen.queryByText('SHEINNA REYES')).toBeNull();
    expect(screen.getByText('ARJUN NAIR')).toBeOnTheScreen();

    // Edit ARJUN NAIR
    await fireEvent.press(screen.getByLabelText('Edit booking for ARJUN NAIR'));
    expect(screen.getByText('Booking Details & Edit')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByPlaceholderText('e.g. Rnb Doha mall'), 'Villaggio Flagship');
    await fireEvent.press(screen.getByText('Save Changes'));

    await waitFor(() => {
      expect(bookingsService.updateBooking).toHaveBeenCalledWith(
        'b-2',
        expect.objectContaining({ shopName: 'Villaggio Flagship' })
      );
    });

    // Clear search and test cancel + delete confirmation dialogs
    await fireEvent.press(screen.getByLabelText('Reset all filters'));
    expect(screen.getByText('SHEINNA REYES')).toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText('Cancel booking for ARJUN NAIR'));
    expect(screen.getByText('Cancel booking?')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Cancel Booking'));
    await waitFor(() => {
      expect(bookingsService.cancelBooking).toHaveBeenCalledWith('b-2');
    });

    await fireEvent.press(screen.getByLabelText('Delete booking for SHEINNA REYES'));
    expect(screen.getByText('Delete booking?')).toBeOnTheScreen();
    expect(bookingsService.deleteBooking).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByText('Delete Booking'));
    await waitFor(() => {
      expect(bookingsService.deleteBooking).toHaveBeenCalledWith('b-1');
    });
  });
});
