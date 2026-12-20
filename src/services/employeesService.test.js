import { startDemoSession, stopDemoSession } from '../demo/demoStore';
import {
  createEmployee,
  deleteEmployee,
  fetchEmployees,
  updateEmployee,
  upsertEmployeeFromBooking,
} from './employeesService';

describe('employeesService (Demo Mode integration)', () => {
  afterEach(() => {
    stopDemoSession();
  });

  it('supports CRUD operations and reuses employees across bookings', async () => {
    startDemoSession();

    const initial = await fetchEmployees();
    expect(initial.length).toBeGreaterThanOrEqual(4);

    const created = await createEmployee({
      name: 'NADIA HASSAN',
      mobileNumber: '55443322',
      shopName: 'Sephora DFC',
      defaultLivingLocation: 'Al Wakrah',
    });

    expect((await fetchEmployees()).some((e) => e.id === created.id)).toBe(true);

    const reusedId = await upsertEmployeeFromBooking({
      employeeName: 'NADIA HASSAN',
      mobileNumber: '55443322',
    });
    expect(reusedId).toBe(created.id);

    const updated = await updateEmployee(created.id, { shopName: 'Sephora Vendome' });
    expect(updated.shopName).toBe('Sephora Vendome');

    await deleteEmployee(created.id);
    expect((await fetchEmployees()).some((e) => e.id === created.id)).toBe(false);
  });
});
