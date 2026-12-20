export const COLLECTIONS = Object.freeze({
  USERS: 'users',
  EMPLOYEES: 'employees',
  BOOKINGS: 'bookings',
  INCOMING_MESSAGES: 'incomingMessages',
  DRIVERS: 'drivers',
  ASSIGNMENTS: 'assignments',
  SETTINGS: 'settings',
});

export const USER_ROLES = Object.freeze({
  MANAGER: 'manager',
});

export const BOOKING_STATUS = Object.freeze({
  PENDING_REVIEW: 'pending_review',
  CONFIRMED: 'confirmed',
  ASSIGNED: 'assigned',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
});

export const BOOKING_STATUS_LABELS = Object.freeze({
  [BOOKING_STATUS.PENDING_REVIEW]: 'Pending Review',
  [BOOKING_STATUS.CONFIRMED]: 'Confirmed',
  [BOOKING_STATUS.ASSIGNED]: 'Assigned',
  [BOOKING_STATUS.COMPLETED]: 'Completed',
  [BOOKING_STATUS.CANCELLED]: 'Cancelled',
});

export const MESSAGE_PROCESSING_STATUS = Object.freeze({
  RECEIVED: 'received',
  PARSED: 'parsed',
  NEEDS_REVIEW: 'needs_review',
  FAILED: 'failed',
  DUPLICATE: 'duplicate',
});

export const DEFAULT_TIMEZONE = 'Asia/Qatar';
