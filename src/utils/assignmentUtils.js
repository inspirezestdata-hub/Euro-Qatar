import { BOOKING_STATUS } from '../constants/collections';
import { getEffectivePickupLocation, sortBookingsByDateAndTime } from './bookingFilters';
import { compareDutyTimes } from './dateTime';

export function isBookingAssignable(booking) {
  if (!booking) return false;
  return (
    booking.status !== BOOKING_STATUS.CANCELLED &&
    booking.status !== BOOKING_STATUS.COMPLETED
  );
}

export function partitionBookingsByAssignment(bookings = []) {
  const unassigned = [];
  const assigned = [];
  const completedOrCancelled = [];

  for (const booking of bookings) {
    if (
      booking.status === BOOKING_STATUS.COMPLETED ||
      booking.status === BOOKING_STATUS.CANCELLED
    ) {
      completedOrCancelled.push(booking);
      continue;
    }

    if (booking.driverId) {
      assigned.push(booking);
    } else {
      unassigned.push(booking);
    }
  }

  return {
    unassigned: sortBookingsByDateAndTime(unassigned),
    assigned: sortBookingsByDateAndTime(assigned),
    completedOrCancelled: sortBookingsByDateAndTime(completedOrCancelled),
  };
}

export function compareBookingsByPickupThenTime(a, b) {
  const pickupA = getEffectivePickupLocation(a).toLowerCase();
  const pickupB = getEffectivePickupLocation(b).toLowerCase();
  const pickupCmp = pickupA.localeCompare(pickupB);
  if (pickupCmp !== 0) return pickupCmp;

  const dateCmp = (a?.bookingDate || '').localeCompare(b?.bookingDate || '');
  if (dateCmp !== 0) return dateCmp;

  const timeCmp = compareDutyTimes(a?.dutyStartTime, b?.dutyStartTime);
  if (timeCmp !== 0) return timeCmp;

  return (a?.employeeName || '').localeCompare(b?.employeeName || '');
}

export function computeDriverBookingCounts(bookings = [], todayDate = '') {
  const counts = {};

  for (const bk of bookings) {
    if (!bk?.driverId || bk.status === BOOKING_STATUS.CANCELLED) continue;

    if (!counts[bk.driverId]) {
      counts[bk.driverId] = {
        total: 0,
        active: 0,
        completed: 0,
        today: 0,
      };
    }

    counts[bk.driverId].total += 1;
    if (bk.status === BOOKING_STATUS.COMPLETED) {
      counts[bk.driverId].completed += 1;
    } else {
      counts[bk.driverId].active += 1;
    }
    if (todayDate && bk.bookingDate === todayDate) {
      counts[bk.driverId].today += 1;
    }
  }

  return counts;
}

export function groupDriverSchedules(
  bookings = [],
  drivers = [],
  assignments = [],
  { sortBy = 'time', driverIdFilter = 'all' } = {}
) {
  const driversById = new Map(drivers.map((d) => [d.id, d]));
  const assignmentByBookingId = new Map();
  const notesByDriverId = new Map();

  for (const assign of assignments) {
    if (!assign?.driverId || assign.status === 'cancelled') continue;
    if (assign.notes) {
      notesByDriverId.set(assign.driverId, assign.notes);
    }
    for (const bkId of assign.bookingIds || []) {
      assignmentByBookingId.set(bkId, assign.id);
    }
  }

  const grouped = new Map();

  for (const bk of bookings) {
    if (!bk?.driverId || bk.status === BOOKING_STATUS.CANCELLED) continue;
    if (driverIdFilter && driverIdFilter !== 'all' && bk.driverId !== driverIdFilter) {
      continue;
    }

    if (!grouped.has(bk.driverId)) {
      grouped.set(bk.driverId, []);
    }
    grouped.get(bk.driverId).push({
      ...bk,
      assignmentId: assignmentByBookingId.get(bk.id) || '',
    });
  }

  const result = [];
  for (const [driverId, driverBookings] of grouped.entries()) {
    const driver = driversById.get(driverId) || {
      id: driverId,
      driverId,
      name: 'Unlisted Driver',
      mobileNumber: '',
      vehicleNumber: '',
      vehicleType: '',
      isActive: false,
    };

    const sortedBookings =
      sortBy === 'pickup'
        ? [...driverBookings].sort(compareBookingsByPickupThenTime)
        : sortBookingsByDateAndTime(driverBookings);

    const activeCount = sortedBookings.filter(
      (b) => b.status !== BOOKING_STATUS.COMPLETED
    ).length;

    result.push({
      driver,
      bookings: sortedBookings,
      totalCount: sortedBookings.length,
      activeCount,
      assignmentNotes: notesByDriverId.get(driverId) || '',
    });
  }

  return result.sort((a, b) => (a.driver.name || '').localeCompare(b.driver.name || ''));
}
