import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ROUTES } from '../constants/navigation';
import * as assignmentsService from '../services/assignmentsService';
import * as bookingsService from '../services/bookingsService';
import * as driversService from '../services/driversService';
import * as employeesService from '../services/employeesService';
import * as settingsService from '../services/settingsService';
import { getTodayDateString } from '../utils/dateTime';
import { AssignmentsScreen } from './AssignmentsScreen';

jest.mock('../services/assignmentsService');
jest.mock('../services/bookingsService');
jest.mock('../services/driversService');
jest.mock('../services/employeesService');
jest.mock('../services/settingsService');

describe('AssignmentsScreen', () => {
  const mockNavigation = { navigate: jest.fn() };
  const today = getTodayDateString('Asia/Qatar');

  beforeEach(() => {
    jest.clearAllMocks();
    settingsService.fetchAppSettings.mockResolvedValue({ timezone: 'Asia/Qatar' });
    employeesService.fetchEmployees.mockResolvedValue([]);
    driversService.fetchDrivers.mockResolvedValue([
      {
        id: 'drv-1',
        name: 'Tariq Al-Mansoor',
        mobileNumber: '55110011',
        vehicleNumber: 'QA-101',
        vehicleType: 'Sedan',
        isActive: true,
      },
      {
        id: 'drv-2',
        name: 'Imran Khan',
        mobileNumber: '55220022',
        vehicleNumber: 'QA-202',
        vehicleType: 'Van',
        isActive: true,
      },
    ]);

    bookingsService.fetchBookings.mockResolvedValue([
      {
        id: 'bk-unassigned-1',
        employeeName: 'Sheinna Reyes',
        shopName: 'Rnb Doha Mall',
        pickupLocation: 'Al Ezz Compound',
        destination: 'Doha Mall',
        bookingDate: today,
        dutyStartTime: '20:00',
        dutyEndTime: '00:00',
        mobileNumber: '55780991',
        status: 'confirmed',
        driverId: '',
      },
      {
        id: 'bk-unassigned-2',
        employeeName: 'Maria Santos',
        shopName: 'Aldo Lagoona',
        pickupLocation: 'Al Sadd',
        destination: 'Lagoona Mall',
        bookingDate: today,
        dutyStartTime: '14:00',
        dutyEndTime: '22:00',
        mobileNumber: '77445566',
        status: 'confirmed',
        driverId: '',
      },
      {
        id: 'bk-assigned-1',
        employeeName: 'Arjun Nair',
        shopName: 'City Center',
        pickupLocation: 'Zone B Al Wakrah',
        destination: 'City Center',
        bookingDate: today,
        dutyStartTime: '10:00',
        dutyEndTime: '18:00',
        mobileNumber: '66112233',
        status: 'assigned',
        driverId: 'drv-1',
      },
      {
        id: 'bk-assigned-2',
        employeeName: 'Lina Haddad',
        shopName: 'Villaggio',
        pickupLocation: 'Al Aziziyah',
        destination: 'Villaggio Mall',
        bookingDate: today,
        dutyStartTime: '12:00',
        dutyEndTime: '20:00',
        mobileNumber: '66998877',
        status: 'assigned',
        driverId: 'drv-1',
      },
    ]);

    assignmentsService.fetchAssignments.mockResolvedValue([
      {
        id: 'assign-1',
        driverId: 'drv-1',
        bookingIds: ['bk-assigned-1', 'bk-assigned-2'],
        assignmentDate: today,
        notes: 'Morning south route',
        status: 'active',
      },
    ]);
  });

  it('multi-selects unassigned bookings and assigns them to a chosen active driver', async () => {
    assignmentsService.assignBookingsToDriver.mockResolvedValue([{ id: 'assign-2' }]);

    await render(<AssignmentsScreen navigation={mockNavigation} />);

    await waitFor(() => {
      expect(screen.getByText('Unassigned (2)')).toBeOnTheScreen();
    });

    // Pick second active driver
    await fireEvent.press(screen.getByText('Imran Khan'));

    // Select all unassigned bookings
    await fireEvent.press(screen.getByText('Select All'));
    await fireEvent.changeText(
      screen.getByPlaceholderText('Optional route note...'),
      'Evening mall pickups'
    );
    await fireEvent.press(screen.getByText('Assign 2 Bookings'));

    await waitFor(() => {
      expect(assignmentsService.assignBookingsToDriver).toHaveBeenCalledWith(
        expect.objectContaining({
          driverId: 'drv-2',
          bookingIds: expect.arrayContaining(['bk-unassigned-1', 'bk-unassigned-2']),
          notes: 'Evening mall pickups',
        })
      );
    });
  });

  it('displays driver schedules, toggles sort by pickup location, unassigns a trip, and links to PDF report', async () => {
    assignmentsService.unassignBookingFromDriver.mockResolvedValue();

    await render(
      <AssignmentsScreen
        navigation={mockNavigation}
        route={{ params: { initialTab: 'schedules', driverId: 'drv-1' } }}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Note: Morning south route')).toBeOnTheScreen();
    });
    expect(screen.getByText('Arjun Nair')).toBeOnTheScreen();
    expect(screen.getByText('Lina Haddad')).toBeOnTheScreen();

    // Toggle sort by pickup location ("Al Aziziyah" vs "Zone B Al Wakrah")
    await fireEvent.press(screen.getByText('By Pickup Location'));
    expect(screen.getByText('Lina Haddad')).toBeOnTheScreen();

    // Navigate to driver PDF report
    await fireEvent.press(screen.getByLabelText('Open PDF report for Tariq Al-Mansoor'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith(
      ROUTES.REPORTS,
      expect.objectContaining({
        reportType: 'driver',
        driverId: 'drv-1',
        date: today,
      })
    );

    // Unassign first stop
    const unassignButtons = screen.getAllByText('Unassign');
    await fireEvent.press(unassignButtons[0]);
    expect(screen.getByText('Unassign Booking')).toBeOnTheScreen();

    await fireEvent.press(screen.getAllByText('Unassign').pop());

    await waitFor(() => {
      expect(assignmentsService.unassignBookingFromDriver).toHaveBeenCalled();
    });
  });
});
