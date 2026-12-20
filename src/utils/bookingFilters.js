import { BOOKING_STATUS } from '../constants/collections';
import { compareDutyTimes, getCurrentTimeMinutes, parseTimeToMinutes } from './dateTime';

export const MANDATORY_BOOKING_FIELDS = [
  ['employeeName', 'Employee name'],
  ['shopName', 'Shop / Workplace'],
  ['pickupLocation', 'Pickup location'],
  ['destination', 'Destination'],
  ['bookingDate', 'Booking date'],
  ['dutyStartTime', 'Duty start time'],
  ['dutyEndTime', 'Duty end time'],
  ['mobileNumber', 'Mobile number'],
];

export function getMissingBookingFields(booking) {
  if (!booking) return MANDATORY_BOOKING_FIELDS.map(([, label]) => label);
  const missing = [];

  for (const [key, label] of MANDATORY_BOOKING_FIELDS) {
    const value = booking[key];
    if (typeof value !== 'string' || !value.trim()) {
      // Allow livingLocation as fallback only if checking legacy shape, otherwise flag pickupLocation
      if (key === 'pickupLocation' && typeof booking.livingLocation === 'string' && booking.livingLocation.trim()) {
        continue;
      }
      missing.push(label);
    }
  }

  return missing;
}

export function bookingRequiresAttention(booking) {
  if (!booking) return false;
  if (booking.status === BOOKING_STATUS.CANCELLED || booking.status === BOOKING_STATUS.COMPLETED) {
    return false;
  }
  if (booking.status === BOOKING_STATUS.PENDING_REVIEW) return true;
  if (booking.parsingStatus === 'needs_review' || booking.parsingStatus === 'incomplete') {
    return true;
  }
  return getMissingBookingFields(booking).length > 0;
}

export function getEffectivePickupLocation(booking) {
  return booking?.pickupLocation?.trim() || booking?.livingLocation?.trim() || '';
}

export function computeDashboardMetrics(todayBookings = [], allPendingBookings = [], activeDrivers = []) {
  const nonCancelledToday = todayBookings.filter(
    (b) => b.status !== BOOKING_STATUS.CANCELLED
  );

  const pendingTodayCount = todayBookings.filter(
    (b) => b.status === BOOKING_STATUS.PENDING_REVIEW
  ).length;

  const confirmedCount = todayBookings.filter(
    (b) => b.status === BOOKING_STATUS.CONFIRMED
  ).length;

  const assignedCount = todayBookings.filter(
    (b) => b.status === BOOKING_STATUS.ASSIGNED
  ).length;

  const pendingReviewTotal = Math.max(allPendingBookings.length, pendingTodayCount);

  return {
    totalToday: nonCancelledToday.length,
    pendingReview: pendingReviewTotal,
    confirmed: confirmedCount,
    assigned: assignedCount,
    activeDrivers: activeDrivers.length,
  };
}

export function sortBookingsByDateAndTime(bookings = [], dateDirection = 'desc') {
  return [...bookings].sort((a, b) => {
    const dateA = a.bookingDate || '';
    const dateB = b.bookingDate || '';
    if (dateA !== dateB) {
      if (!dateA) return 1;
      if (!dateB) return -1;
      return dateDirection === 'asc'
        ? dateA.localeCompare(dateB)
        : dateB.localeCompare(dateA);
    }

    const timeDiff = compareDutyTimes(a.dutyStartTime, b.dutyStartTime);
    if (timeDiff !== 0) return timeDiff;

    return (a.employeeName || '').localeCompare(b.employeeName || '');
  });
}

export function getUpcomingTodayBookings(todayBookings = [], timeZone) {
  const currentMinutes = getCurrentTimeMinutes(timeZone);
  return sortBookingsByDateAndTime(
    todayBookings.filter((booking) => {
      if (
        booking.status === BOOKING_STATUS.CANCELLED ||
        booking.status === BOOKING_STATUS.COMPLETED
      ) {
        return false;
      }
      const startMinutes = parseTimeToMinutes(booking.dutyStartTime);
      return startMinutes === null || startMinutes >= currentMinutes;
    }),
    'asc'
  );
}

export function matchesDutyTimeWindow(dutyStartTime, windowKey) {
  if (!windowKey || windowKey === 'all') return true;
  const minutes = parseTimeToMinutes(dutyStartTime);
  if (minutes === null) return windowKey === 'unassigned_time';

  switch (windowKey) {
    case 'morning': // 05:00 - 11:59
      return minutes >= 300 && minutes < 720;
    case 'afternoon': // 12:00 - 16:59
      return minutes >= 720 && minutes < 1020;
    case 'evening': // 17:00 - 21:59
      return minutes >= 1020 && minutes < 1320;
    case 'night': // 22:00 - 04:59
      return minutes >= 1320 || minutes < 300;
    case 'unassigned_time':
      return false;
    default:
      return true;
  }
}

export function filterBookings(bookings = [], filters = {}) {
  const {
    search = '',
    date = '',
    status = 'all',
    shop = '',
    pickupLocation = '',
    destination = '',
    dutyTimeWindow = 'all',
    driverId = 'all',
    employeeId = 'all',
  } = filters;

  const normalizedSearch = search.trim().toLowerCase();
  const normalizedShop = shop.trim().toLowerCase();
  const normalizedPickup = pickupLocation.trim().toLowerCase();
  const normalizedDest = destination.trim().toLowerCase();

  return bookings.filter((booking) => {
    if (date && booking.bookingDate !== date) {
      return false;
    }

    if (status && status !== 'all' && booking.status !== status) {
      return false;
    }

    if (employeeId && employeeId !== 'all' && booking.employeeId !== employeeId) {
      return false;
    }

    if (driverId === 'unassigned') {
      if (booking.driverId) return false;
    } else if (driverId && driverId !== 'all' && booking.driverId !== driverId) {
      return false;
    }

    if (normalizedShop) {
      const shopVal = (booking.shopName || '').toLowerCase();
      if (!shopVal.includes(normalizedShop)) return false;
    }

    if (normalizedPickup) {
      const pickupVal = getEffectivePickupLocation(booking).toLowerCase();
      if (!pickupVal.includes(normalizedPickup)) return false;
    }

    if (normalizedDest) {
      const destVal = (booking.destination || '').toLowerCase();
      if (!destVal.includes(normalizedDest)) return false;
    }

    if (!matchesDutyTimeWindow(booking.dutyStartTime, dutyTimeWindow)) {
      return false;
    }

    if (normalizedSearch) {
      const haystack = [
        booking.employeeName,
        booking.mobileNumber,
        booking.shopName,
        getEffectivePickupLocation(booking),
        booking.destination,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      if (!haystack.includes(normalizedSearch)) {
        return false;
      }
    }

    return true;
  });
}

export function paginateItems(items = [], page = 1, pageSize = 10) {
  const safePageSize = Math.max(1, pageSize);
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const startIndex = (currentPage - 1) * safePageSize;
  const endIndex = startIndex + safePageSize;

  return {
    items: items.slice(startIndex, endIndex),
    currentPage,
    totalPages,
    totalItems,
    startIndex: totalItems === 0 ? 0 : startIndex + 1,
    endIndex: Math.min(endIndex, totalItems),
  };
}

export function extractUniqueValues(bookings = [], fieldName) {
  const values = new Set();
  for (const booking of bookings) {
    const raw =
      fieldName === 'pickupLocation'
        ? getEffectivePickupLocation(booking)
        : booking?.[fieldName];
    if (typeof raw === 'string' && raw.trim()) {
      values.add(raw.trim());
    }
  }
  return Array.from(values).sort((a, b) => a.localeCompare(b));
}
