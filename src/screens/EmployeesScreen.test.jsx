import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ROUTES } from '../constants/navigation';
import * as employeesService from '../services/employeesService';
import { EmployeesScreen } from './EmployeesScreen';

jest.mock('../services/employeesService');

describe('EmployeesScreen', () => {
  const mockNavigation = { navigate: jest.fn() };

  beforeEach(() => {
    jest.clearAllMocks();
    employeesService.fetchEmployees.mockResolvedValue([
      {
        id: 'emp-1',
        name: 'SHEINNA REYES',
        mobileNumber: '55780991',
        shopName: 'Rnb Doha mall',
        defaultLivingLocation: 'AL EZZ COMPOUND',
      },
      {
        id: 'emp-2',
        name: 'ARJUN NAIR',
        mobileNumber: '66112233',
        shopName: 'City Center',
        defaultLivingLocation: 'Al Sadd',
      },
    ]);
  });

  it('renders employees, searches, creates a new record, and navigates to filtered Bookings', async () => {
    employeesService.createEmployee.mockResolvedValue({ id: 'emp-3', name: 'MARIA SANTOS' });

    await render(<EmployeesScreen navigation={mockNavigation} />);

    await waitFor(() => {
      expect(screen.getByText('SHEINNA REYES')).toBeOnTheScreen();
    });
    expect(screen.getByText('ARJUN NAIR')).toBeOnTheScreen();

    // Search employee
    await fireEvent.changeText(screen.getByLabelText('Search employees'), 'Al Sadd');
    expect(screen.queryByText('SHEINNA REYES')).toBeNull();
    expect(screen.getByText('ARJUN NAIR')).toBeOnTheScreen();

    // Navigate to bookings filtered by employee
    await fireEvent.press(screen.getByLabelText('View bookings for ARJUN NAIR'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith(
      ROUTES.MAIN_TABS,
      expect.objectContaining({
        screen: ROUTES.BOOKINGS,
        params: expect.objectContaining({
          initialFilters: { employeeId: 'emp-2' },
        }),
      })
    );

    // Add a new employee
    await fireEvent.press(screen.getByLabelText('Add Employee'));
    expect(screen.getByText('Add Employee Record')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByPlaceholderText('e.g. SHEINNA REYES'), 'MARIA SANTOS');
    await fireEvent.changeText(screen.getByPlaceholderText('e.g. 55780991'), '77445566');
    await fireEvent.press(screen.getByText('Create Employee'));

    await waitFor(() => {
      expect(employeesService.createEmployee).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'MARIA SANTOS',
          mobileNumber: '77445566',
        })
      );
    });
  });
});
