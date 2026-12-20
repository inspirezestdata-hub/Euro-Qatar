import {
  startDemoSession,
  stopDemoSession,
} from '../demo/demoStore';
import { fetchBookings } from './bookingsService';
import {
  createDriver,
  deleteDriver,
  fetchDrivers,
  setDriverActiveStatus,
  updateDriver,
} from './driversService';

describe('driversService (demo mode)', () => {
  beforeEach(() => {
    startDemoSession();
  });

  afterEach(() => {
    stopDemoSession();
  });

  it('fetches, creates, updates, toggles active status, and deletes a driver cleanly', async () => {
    const initial = await fetchDrivers();
    expect(initial.length).toBeGreaterThanOrEqual(2);

    const created = await createDriver({
      name: 'Nasser Al-Kuwari',
      mobileNumber: '55998877',
      vehicleNumber: 'QA-7788',
      vehicleType: 'Minibus',
      notes: 'Evening shift',
      isActive: true,
    });
    expect(created.id).toBeTruthy();
    expect(created.name).toBe('Nasser Al-Kuwari');

    await updateDriver(created.id, {
      name: 'Nasser K.',
      mobileNumber: '55998877',
      vehicleNumber: 'QA-7799',
      vehicleType: 'Van',
      notes: 'Updated notes',
      isActive: true,
    });

    await setDriverActiveStatus(created.id, false);
    const activeOnly = await fetchDrivers({ activeOnly: true });
    expect(activeOnly.some((d) => d.id === created.id)).toBe(false);

    const allDrivers = await fetchDrivers();
    const updated = allDrivers.find((d) => d.id === created.id);
    expect(updated.name).toBe('Nasser K.');
    expect(updated.vehicleNumber).toBe('QA-7799');
    expect(updated.isActive).toBe(false);

    // Deleting a driver that has an assigned booking returns that booking to confirmed
    const bookingsBefore = await fetchBookings();
    const assignedDrv = bookingsBefore.find((b) => b.driverId && b.status === 'assigned')?.driverId;
    if (assignedDrv) {
      await deleteDriver(assignedDrv);
      const bookingsAfter = await fetchBookings();
      expect(
        bookingsAfter.some((b) => b.driverId === assignedDrv && b.status === 'assigned')
      ).toBe(false);
    }
  });
});
