import { doc, getDocs, writeBatch } from 'firebase/firestore';
import * as firebaseConfig from '../config/firebase';
import {
  startDemoSession,
  stopDemoSession,
} from '../demo/demoStore';
import {
  assignBookingsToDriver,
  fetchAssignments,
  unassignBookingFromDriver,
} from './assignmentsService';
import { fetchBookings } from './bookingsService';
import { fetchDrivers } from './driversService';

describe('assignmentsService', () => {
  afterEach(() => {
    stopDemoSession();
    jest.clearAllMocks();
  });

  it('assigns multiple bookings, handles reassignment, and unassigns in demo mode', async () => {
    startDemoSession();

    const drivers = await fetchDrivers({ activeOnly: true });
    const bookings = await fetchBookings();
    const targetDriver = drivers[0];
    const secondDriver = drivers[drivers.length - 1];
    const pendingOrConfirmed = bookings.filter(
      (b) => !b.driverId && b.status !== 'completed' && b.status !== 'cancelled'
    );

    expect(targetDriver).toBeDefined();
    expect(pendingOrConfirmed.length).toBeGreaterThanOrEqual(2);

    const pickedIds = pendingOrConfirmed.slice(0, 2).map((b) => b.id);
    await assignBookingsToDriver({
      driverId: targetDriver.id,
      bookingIds: pickedIds,
      bookings,
      notes: 'Airport road loop',
    });

    let updatedBookings = await fetchBookings();
    pickedIds.forEach((id) => {
      const bk = updatedBookings.find((b) => b.id === id);
      expect(bk.driverId).toBe(targetDriver.id);
      expect(bk.status).toBe('assigned');
    });

    // Reassign first booking to another driver
    await assignBookingsToDriver({
      driverId: secondDriver.id,
      bookingIds: [pickedIds[0]],
      bookings: updatedBookings,
    });

    updatedBookings = await fetchBookings();
    expect(updatedBookings.find((b) => b.id === pickedIds[0]).driverId).toBe(
      secondDriver.id
    );

    const secondAssignments = await fetchAssignments({ driverId: secondDriver.id });
    expect(
      secondAssignments.some((a) => a.bookingIds.includes(pickedIds[0]))
    ).toBe(true);

    // Unassign booking
    const targetBk = updatedBookings.find((b) => b.id === pickedIds[0]);
    await unassignBookingFromDriver({ booking: targetBk });

    updatedBookings = await fetchBookings();
    const unassignedBk = updatedBookings.find((b) => b.id === pickedIds[0]);
    expect(unassignedBk.driverId).toBe('');
    expect(unassignedBk.status).toBe('confirmed');
  });

  it('commits a batched Firestore write when assigning bookings in live mode', async () => {
    stopDemoSession();
    jest.spyOn(firebaseConfig, 'getFirebaseInstances').mockReturnValue({
      db: { __mockDb: true },
      isConfigured: true,
    });

    const mockBatch = {
      set: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      commit: jest.fn(() => Promise.resolve()),
    };
    writeBatch.mockReturnValue(mockBatch);
    doc.mockImplementation((_colOrDb, _colName, id) => ({
      id: id || 'assign-live-1',
    }));
    getDocs.mockResolvedValue({ docs: [], forEach: jest.fn() });

    const saved = await assignBookingsToDriver({
      driverId: 'drv-live-1',
      bookingIds: ['bk-live-1', 'bk-live-2'],
      bookings: [
        { id: 'bk-live-1', bookingDate: '2026-12-18', status: 'confirmed' },
        { id: 'bk-live-2', bookingDate: '2026-12-18', status: 'pending_review' },
      ],
      notes: 'Morning run',
    });

    expect(mockBatch.update).toHaveBeenCalledTimes(2);
    expect(mockBatch.set).toHaveBeenCalledTimes(1);
    expect(mockBatch.commit).toHaveBeenCalledTimes(1);
    expect(saved).toHaveLength(1);
    expect(saved[0].bookingIds).toEqual(['bk-live-1', 'bk-live-2']);
  });
});
