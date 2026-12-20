import { BOOKING_STATUS } from '../constants/collections';
import {
  approveDemoBooking,
  createDemoBooking,
  deleteDemoBooking,
  getDemoBookings,
  getDemoDrivers,
  getDemoMessages,
  isDemoSessionActive,
  startDemoSession,
  stopDemoSession,
  updateDemoBooking,
} from './demoStore';

describe('demoStore', () => {
  afterEach(() => {
    stopDemoSession();
  });

  it('seeds sample bookings, drivers, and messages on startDemoSession and clears on stop', () => {
    expect(isDemoSessionActive()).toBe(false);
    startDemoSession();
    expect(isDemoSessionActive()).toBe(true);

    expect(getDemoBookings().length).toBeGreaterThanOrEqual(3);
    expect(getDemoDrivers().length).toBeGreaterThanOrEqual(2);
    expect(getDemoMessages().length).toBeGreaterThanOrEqual(1);

    stopDemoSession();
    expect(isDemoSessionActive()).toBe(false);
    expect(getDemoBookings()).toEqual([]);
  });

  it('supports create, update, approve, and delete mutations in memory', () => {
    startDemoSession();

    const created = createDemoBooking({
      employeeName: 'TEST WORKER',
      mobileNumber: '55001122',
      shopName: 'Test Shop',
      pickupLocation: 'Area A',
      destination: 'Area B',
      bookingDate: '2026-12-15',
      dutyStartTime: '10:00',
      dutyEndTime: '18:00',
      status: BOOKING_STATUS.PENDING_REVIEW,
    });

    expect(getDemoBookings().some((b) => b.id === created.id)).toBe(true);

    const updated = updateDemoBooking(created.id, { shopName: 'Updated Shop' });
    expect(updated.shopName).toBe('Updated Shop');

    const nextStatus = approveDemoBooking(created.id, '');
    expect(nextStatus).toBe(BOOKING_STATUS.CONFIRMED);

    deleteDemoBooking(created.id);
    expect(getDemoBookings().some((b) => b.id === created.id)).toBe(false);
  });
});
