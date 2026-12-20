import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { BOOKING_STATUS } from '../constants/collections';
import * as bookingsService from '../services/bookingsService';
import * as driversService from '../services/driversService';
import * as employeesService from '../services/employeesService';
import * as messagesService from '../services/messagesService';
import * as settingsService from '../services/settingsService';
import { DashboardScreen } from './DashboardScreen';

jest.mock('../services/settingsService');
jest.mock('../services/bookingsService');
jest.mock('../services/driversService');
jest.mock('../services/employeesService');
jest.mock('../services/messagesService');

describe('DashboardScreen', () => {
  const mockNavigation = { navigate: jest.fn() };

  beforeEach(() => {
    jest.clearAllMocks();
    settingsService.fetchAppSettings.mockResolvedValue({ timezone: 'Asia/Qatar' });
    employeesService.fetchEmployees.mockResolvedValue([]);
    driversService.buildDriversByIdMap.mockImplementation((drivers = []) => {
      const m = new Map();
      drivers.forEach((d) => m.set(d.id, d));
      return m;
    });
  });

  it('renders KPI cards, timeline, attention items, recent messages, and approves pending booking', async () => {
    bookingsService.fetchTodayBookings.mockResolvedValue([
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
        driverId: '',
        status: BOOKING_STATUS.PENDING_REVIEW,
      },
      {
        id: 'b-2',
        employeeName: 'ARJUN NAIR',
        mobileNumber: '66112233',
        shopName: 'City Center',
        pickupLocation: 'Al Sadd',
        destination: 'City Center',
        bookingDate: '2026-12-15',
        dutyStartTime: '08:00',
        dutyEndTime: '17:00',
        driverId: 'drv-1',
        status: BOOKING_STATUS.ASSIGNED,
      },
    ]);

    bookingsService.fetchPendingReviewBookings.mockResolvedValue([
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
        driverId: '',
        status: BOOKING_STATUS.PENDING_REVIEW,
      },
    ]);

    driversService.fetchDrivers.mockResolvedValue([
      { id: 'drv-1', name: 'Ramesh', vehicleNumber: 'QA-4421', isActive: true },
    ]);

    messagesService.fetchRecentIncomingMessages.mockResolvedValue([
      {
        id: 'msg-1',
        senderName: 'Sheinna Reyes',
        senderId: '97455780991',
        messageText: 'Name: SHEINNA REYES Duty Time: 8pm to 12am today',
        processingStatus: 'parsed',
        receivedAt: new Date('2026-12-15T06:00:00Z'),
      },
    ]);

    bookingsService.approveBooking.mockResolvedValue(BOOKING_STATUS.CONFIRMED);

    await render(<DashboardScreen navigation={mockNavigation} />);

    await waitFor(() => {
      expect(screen.getByText('Operations Dashboard')).toBeOnTheScreen();
    });

    expect(screen.getByText('Bookings Today')).toBeOnTheScreen();
    expect(screen.getByText('Active Drivers')).toBeOnTheScreen();
    expect(screen.getAllByText('SHEINNA REYES').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Sheinna Reyes')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Approve'));

    await waitFor(() => {
      expect(bookingsService.approveBooking).toHaveBeenCalledWith('b-1', '');
    });
  });

  it('renders clean empty states when no data exists', async () => {
    bookingsService.fetchTodayBookings.mockResolvedValue([]);
    bookingsService.fetchPendingReviewBookings.mockResolvedValue([]);
    driversService.fetchDrivers.mockResolvedValue([]);
    messagesService.fetchRecentIncomingMessages.mockResolvedValue([]);

    await render(<DashboardScreen navigation={mockNavigation} />);

    await waitFor(() => {
      expect(screen.getByText(/No bookings scheduled for today/i)).toBeOnTheScreen();
    });
    expect(screen.getByText(/No WhatsApp messages yet/i)).toBeOnTheScreen();
  });
});
