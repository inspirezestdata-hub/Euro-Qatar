const COLLECTIONS = Object.freeze({
  USERS: 'users',
  EMPLOYEES: 'employees',
  BOOKINGS: 'bookings',
  INCOMING_MESSAGES: 'incomingMessages',
  DRIVERS: 'drivers',
  ASSIGNMENTS: 'assignments',
  SETTINGS: 'settings',
});

const BOOKING_STATUSES = Object.freeze({
  PENDING_REVIEW: 'pending_review',
  CONFIRMED: 'confirmed',
  ASSIGNED: 'assigned',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
});

const MESSAGE_PROCESSING_STATUSES = Object.freeze({
  RECEIVED: 'received',
  PARSED: 'parsed',
  NEEDS_REVIEW: 'needs_review',
  FAILED: 'failed',
  DUPLICATE: 'duplicate',
});

module.exports = {
  COLLECTIONS,
  BOOKING_STATUSES,
  MESSAGE_PROCESSING_STATUSES,
};
