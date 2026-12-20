import { BOOKING_STATUS } from '../constants/collections';
import { getWeekDates } from './dateTime';
import { groupBookingsIntoWeeklyRoster } from './weeklySchedule';

describe('weeklySchedule grouping', () => {
  it('groups bookings into Monday-Sunday employee rows and computes day/week counts', () => {
    const weekDates = getWeekDates('2026-12-14');
    const bookings = [
      {
        id: 'b-1',
        employeeId: 'emp-1',
        employeeName: 'SHEINNA REYES',
        mobileNumber: '55780991',
        shopName: 'Rnb Doha mall',
        bookingDate: '2026-12-14',
        dutyStartTime: '20:00',
        dutyEndTime: '00:00',
        status: BOOKING_STATUS.PENDING_REVIEW,
      },
      {
        id: 'b-2',
        employeeId: 'emp-1',
        employeeName: 'SHEINNA REYES',
        mobileNumber: '55780991',
        shopName: 'Rnb Doha mall',
        bookingDate: '2026-12-14',
        dutyStartTime: '09:00',
        dutyEndTime: '13:00',
        status: BOOKING_STATUS.CONFIRMED,
      },
      {
        id: 'b-3',
        employeeId: 'emp-2',
        employeeName: 'ARJUN NAIR',
        mobileNumber: '66112233',
        shopName: 'City Center',
        bookingDate: '2026-12-16',
        dutyStartTime: '14:00',
        dutyEndTime: '22:00',
        status: BOOKING_STATUS.ASSIGNED,
      },
      {
        id: 'b-outside',
        employeeId: 'emp-2',
        employeeName: 'ARJUN NAIR',
        bookingDate: '2026-12-25',
        dutyStartTime: '09:00',
        status: BOOKING_STATUS.CONFIRMED,
      },
    ];

    const roster = groupBookingsIntoWeeklyRoster(bookings, weekDates);

    expect(roster.summary.employeeCount).toBe(2);
    expect(roster.summary.totalShifts).toBe(3);
    expect(roster.summary.pendingCount).toBe(1);
    expect(roster.summary.confirmedCount).toBe(1);
    expect(roster.summary.assignedCount).toBe(1);

    expect(roster.employeeRows.map((r) => r.employeeName)).toEqual([
      'ARJUN NAIR',
      'SHEINNA REYES',
    ]);

    const sheinnaRow = roster.employeeRows[1];
    expect(sheinnaRow.daysMap['2026-12-14'].map((b) => b.id)).toEqual(['b-2', 'b-1']);
    expect(sheinnaRow.daysMap['2026-12-15']).toEqual([]);
    expect(roster.dayCounts['2026-12-14'].total).toBe(2);
    expect(roster.dayCounts['2026-12-16'].total).toBe(1);
  });
});
