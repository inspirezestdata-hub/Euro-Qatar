import { BOOKING_STATUS } from '../constants/collections';
import {
  bookingRequiresAttention,
  computeDashboardMetrics,
  filterBookings,
  getMissingBookingFields,
  paginateItems,
  sortBookingsByDateAndTime,
} from './bookingFilters';

const COMPLETE_BOOKING = {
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
};

describe('bookingFilters utilities', () => {
  it('identifies missing mandatory fields and attention flags', () => {
    expect(getMissingBookingFields(COMPLETE_BOOKING)).toEqual([]);
    expect(bookingRequiresAttention(COMPLETE_BOOKING)).toBe(false);

    const incomplete = {
      ...COMPLETE_BOOKING,
      mobileNumber: '',
      destination: '',
      status: BOOKING_STATUS.CONFIRMED,
    };
    expect(getMissingBookingFields(incomplete)).toEqual(['Destination', 'Mobile number']);
    expect(bookingRequiresAttention(incomplete)).toBe(true);

    const pending = { ...COMPLETE_BOOKING, status: BOOKING_STATUS.PENDING_REVIEW };
    expect(bookingRequiresAttention(pending)).toBe(true);

    const cancelledIncomplete = { ...incomplete, status: BOOKING_STATUS.CANCELLED };
    expect(bookingRequiresAttention(cancelledIncomplete)).toBe(false);
  });

  it('computes dashboard KPIs accurately', () => {
    const todayBookings = [
      { ...COMPLETE_BOOKING, id: '1', status: BOOKING_STATUS.PENDING_REVIEW },
      { ...COMPLETE_BOOKING, id: '2', status: BOOKING_STATUS.CONFIRMED },
      { ...COMPLETE_BOOKING, id: '3', status: BOOKING_STATUS.ASSIGNED },
      { ...COMPLETE_BOOKING, id: '4', status: BOOKING_STATUS.CANCELLED },
    ];
    const allPending = [
      { id: '1', status: BOOKING_STATUS.PENDING_REVIEW },
      { id: '99', status: BOOKING_STATUS.PENDING_REVIEW },
    ];
    const activeDrivers = [{ id: 'drv-1' }, { id: 'drv-2' }];

    expect(computeDashboardMetrics(todayBookings, allPending, activeDrivers)).toEqual({
      totalToday: 3,
      pendingReview: 2,
      confirmed: 1,
      assigned: 1,
      activeDrivers: 2,
    });
  });

  it('filters bookings across search, date, status, driver, location, and time windows', () => {
    const bookings = [
      COMPLETE_BOOKING,
      {
        ...COMPLETE_BOOKING,
        id: 'b-2',
        employeeId: 'emp-2',
        employeeName: 'ARJUN NAIR',
        mobileNumber: '66112233',
        shopName: 'City Center Store',
        pickupLocation: 'Al Sadd',
        destination: 'City Center',
        bookingDate: '2026-12-16',
        dutyStartTime: '08:00',
        dutyEndTime: '17:00',
        driverId: '',
        status: BOOKING_STATUS.PENDING_REVIEW,
      },
    ];

    expect(filterBookings(bookings, { search: '55780991' })).toHaveLength(1);
    expect(filterBookings(bookings, { search: 'arjun' })).toHaveLength(1);
    expect(filterBookings(bookings, { employeeId: 'emp-2' })).toHaveLength(1);
    expect(filterBookings(bookings, { driverId: 'unassigned' })).toHaveLength(1);
    expect(filterBookings(bookings, { dutyTimeWindow: 'morning' })).toHaveLength(1);
    expect(filterBookings(bookings, { dutyTimeWindow: 'evening' })).toHaveLength(1);
    expect(filterBookings(bookings, { pickupLocation: 'al ezz' })).toHaveLength(1);
    expect(filterBookings(bookings, { destination: 'city center' })).toHaveLength(1);
    expect(filterBookings(bookings, { status: BOOKING_STATUS.PENDING_REVIEW })).toHaveLength(1);
  });

  it('sorts bookings by date and duty time and paginates safely', () => {
    const items = [
      { id: '1', bookingDate: '2026-12-15', dutyStartTime: '20:00', employeeName: 'B' },
      { id: '2', bookingDate: '2026-12-15', dutyStartTime: '08:00', employeeName: 'A' },
      { id: '3', bookingDate: '2026-12-16', dutyStartTime: '09:00', employeeName: 'C' },
    ];

    const sortedAsc = sortBookingsByDateAndTime(items, 'asc');
    expect(sortedAsc.map((x) => x.id)).toEqual(['2', '1', '3']);

    const page2 = paginateItems(sortedAsc, 2, 2);
    expect(page2.items.map((x) => x.id)).toEqual(['3']);
    expect(page2.currentPage).toBe(2);
    expect(page2.totalPages).toBe(2);
    expect(page2.startIndex).toBe(3);
    expect(page2.endIndex).toBe(3);
  });
});
