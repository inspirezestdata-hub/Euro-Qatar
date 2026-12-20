import { BOOKING_STATUS } from '../constants/collections';
import { compareDutyTimes } from './dateTime';

function buildEmployeeGroupKey(booking) {
  if (booking?.employeeId) return `id:${booking.employeeId}`;
  const mobile = typeof booking?.mobileNumber === 'string' ? booking.mobileNumber.trim() : '';
  if (mobile) return `mob:${mobile}`;
  const name = typeof booking?.employeeName === 'string' ? booking.employeeName.trim().toLowerCase() : '';
  if (name) return `name:${name}`;
  return `bk:${booking?.id || Math.random()}`;
}

export function groupBookingsIntoWeeklyRoster(bookings = [], weekDates = []) {
  const validDates = new Set(weekDates.map((d) => d.date));
  const employeeMap = new Map();
  const dayCounts = {};

  for (const d of weekDates) {
    dayCounts[d.date] = { total: 0, pending: 0, active: 0 };
  }

  let totalShifts = 0;
  let pendingCount = 0;
  let confirmedCount = 0;
  let assignedCount = 0;
  let cancelledCount = 0;

  for (const booking of bookings) {
    if (!booking?.bookingDate || !validDates.has(booking.bookingDate)) {
      continue;
    }

    totalShifts += 1;
    if (booking.status === BOOKING_STATUS.PENDING_REVIEW) pendingCount += 1;
    if (booking.status === BOOKING_STATUS.CONFIRMED) confirmedCount += 1;
    if (booking.status === BOOKING_STATUS.ASSIGNED) assignedCount += 1;
    if (booking.status === BOOKING_STATUS.CANCELLED) cancelledCount += 1;

    const dc = dayCounts[booking.bookingDate];
    if (dc) {
      dc.total += 1;
      if (booking.status === BOOKING_STATUS.PENDING_REVIEW) dc.pending += 1;
      if (booking.status !== BOOKING_STATUS.CANCELLED) dc.active += 1;
    }

    const key = buildEmployeeGroupKey(booking);
    if (!employeeMap.has(key)) {
      const daysMap = {};
      for (const d of weekDates) {
        daysMap[d.date] = [];
      }
      employeeMap.set(key, {
        employeeKey: key,
        employeeId: booking.employeeId || '',
        employeeName: booking.employeeName || 'Unnamed Employee',
        mobileNumber: booking.mobileNumber || '',
        shopName: booking.shopName || '',
        daysMap,
        totalShifts: 0,
        pendingShifts: 0,
      });
    }

    const group = employeeMap.get(key);
    if (!group.shopName && booking.shopName) group.shopName = booking.shopName;
    if (!group.mobileNumber && booking.mobileNumber) group.mobileNumber = booking.mobileNumber;
    if (!group.employeeId && booking.employeeId) group.employeeId = booking.employeeId;

    group.daysMap[booking.bookingDate].push(booking);
    group.totalShifts += 1;
    if (booking.status === BOOKING_STATUS.PENDING_REVIEW) {
      group.pendingShifts += 1;
    }
  }

  const employeeRows = Array.from(employeeMap.values()).map((row) => {
    for (const dateKey of Object.keys(row.daysMap)) {
      row.daysMap[dateKey].sort((a, b) => compareDutyTimes(a.dutyStartTime, b.dutyStartTime));
    }
    return row;
  });

  employeeRows.sort((a, b) => a.employeeName.localeCompare(b.employeeName));

  return {
    employeeRows,
    dayCounts,
    summary: {
      employeeCount: employeeRows.length,
      totalShifts,
      pendingCount,
      confirmedCount,
      assignedCount,
      cancelledCount,
    },
  };
}
