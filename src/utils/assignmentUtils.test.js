import { BOOKING_STATUS } from '../constants/collections';
import {
  computeDriverBookingCounts,
  groupDriverSchedules,
  isBookingAssignable,
  partitionBookingsByAssignment,
} from './assignmentUtils';

describe('assignmentUtils', () => {
  const sampleDrivers = [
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
  ];

  const sampleBookings = [
    {
      id: 'bk-1',
      employeeName: 'Sheinna Reyes',
      pickupLocation: 'Al Ezz Compound',
      destination: 'Doha Mall',
      bookingDate: '2026-12-18',
      dutyStartTime: '20:00',
      dutyEndTime: '00:00',
      status: BOOKING_STATUS.CONFIRMED,
      driverId: '',
    },
    {
      id: 'bk-2',
      employeeName: 'Arjun Nair',
      pickupLocation: 'Zone B Al Wakrah',
      destination: 'Place Vendome',
      bookingDate: '2026-12-18',
      dutyStartTime: '14:00',
      dutyEndTime: '22:00',
      status: BOOKING_STATUS.ASSIGNED,
      driverId: 'drv-1',
    },
    {
      id: 'bk-3',
      employeeName: 'Maria Santos',
      pickupLocation: 'Al Sadd Residence',
      destination: 'Villaggio',
      bookingDate: '2026-12-18',
      dutyStartTime: '16:00',
      dutyEndTime: '23:00',
      status: BOOKING_STATUS.ASSIGNED,
      driverId: 'drv-1',
    },
    {
      id: 'bk-4',
      employeeName: 'Completed Rider',
      pickupLocation: 'West Bay',
      destination: 'City Center',
      bookingDate: '2026-12-18',
      dutyStartTime: '08:00',
      dutyEndTime: '16:00',
      status: BOOKING_STATUS.COMPLETED,
      driverId: 'drv-2',
    },
    {
      id: 'bk-5',
      employeeName: 'Cancelled Rider',
      pickupLocation: 'Lusail',
      destination: 'Doha Mall',
      bookingDate: '2026-12-18',
      dutyStartTime: '09:00',
      dutyEndTime: '17:00',
      status: BOOKING_STATUS.CANCELLED,
      driverId: 'drv-1',
    },
  ];

  test('isBookingAssignable returns false only for completed or cancelled bookings', () => {
    expect(isBookingAssignable(sampleBookings[0])).toBe(true);
    expect(isBookingAssignable(sampleBookings[1])).toBe(true);
    expect(isBookingAssignable(sampleBookings[3])).toBe(false);
    expect(isBookingAssignable(sampleBookings[4])).toBe(false);
    expect(isBookingAssignable(null)).toBe(false);
  });

  test('partitionBookingsByAssignment splits unassigned, assigned, and completed/cancelled cleanly', () => {
    const result = partitionBookingsByAssignment(sampleBookings);
    expect(result.unassigned.map((b) => b.id)).toEqual(['bk-1']);
    expect(result.assigned.map((b) => b.id)).toEqual(['bk-2', 'bk-3']);
    expect(result.completedOrCancelled.map((b) => b.id)).toEqual(['bk-4', 'bk-5']);
  });

  test('computeDriverBookingCounts excludes cancelled bookings and tracks active/completed/today', () => {
    const counts = computeDriverBookingCounts(sampleBookings, '2026-12-18');
    expect(counts['drv-1']).toEqual({
      total: 2,
      active: 2,
      completed: 0,
      today: 2,
    });
    expect(counts['drv-2']).toEqual({
      total: 1,
      active: 0,
      completed: 1,
      today: 1,
    });
  });

  test('groupDriverSchedules groups by driver and sorts stops by duty time or pickup location', () => {
    const assignments = [
      {
        id: 'assign-1',
        driverId: 'drv-1',
        bookingIds: ['bk-2', 'bk-3'],
        assignmentDate: '2026-12-18',
        notes: 'Afternoon mall run',
        status: 'active',
      },
    ];

    const byTime = groupDriverSchedules(sampleBookings, sampleDrivers, assignments, {
      sortBy: 'time',
      driverIdFilter: 'drv-1',
    });

    expect(byTime).toHaveLength(1);
    expect(byTime[0].driver.name).toBe('Tariq Al-Mansoor');
    expect(byTime[0].assignmentNotes).toBe('Afternoon mall run');
    expect(byTime[0].bookings.map((b) => b.id)).toEqual(['bk-2', 'bk-3']);
    expect(byTime[0].bookings[0].assignmentId).toBe('assign-1');

    const byPickup = groupDriverSchedules(sampleBookings, sampleDrivers, assignments, {
      sortBy: 'pickup',
      driverIdFilter: 'drv-1',
    });
    // "Al Sadd Residence" sorts before "Zone B Al Wakrah"
    expect(byPickup[0].bookings.map((b) => b.id)).toEqual(['bk-3', 'bk-2']);
  });
});
