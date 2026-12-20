import { BOOKING_STATUS } from '../constants/collections';
import {
  REPORT_TYPES,
  buildReportData,
  buildReportHtml,
  escapeHtml,
} from './reportBuilders';

describe('reportBuilders', () => {
  const sampleSettings = {
    agencyName: 'Doha Executive Transit & <Co>',
    agencyAddress: 'Al Sadd, Doha, Qatar',
    reportHeader: 'Official Dispatch Sheet',
    timezone: 'Asia/Qatar',
  };

  const sampleDrivers = [
    {
      id: 'drv-1',
      name: 'Tariq Al-Mansoor',
      mobileNumber: '55110011',
      vehicleNumber: 'QA-101',
      vehicleType: 'Sedan',
      isActive: true,
    },
    {
      id: 'drv-2',
      name: 'Imran Khan',
      mobileNumber: '55220022',
      vehicleNumber: 'QA-202',
      vehicleType: 'Van',
      isActive: true,
    },
  ];

  const sampleBookings = [
    {
      id: 'bk-1',
      employeeName: 'Sheinna Reyes',
      mobileNumber: '55780991',
      shopName: 'Rnb Doha mall',
      pickupLocation: 'AL EZZ COMPOUND',
      destination: 'Doha mall',
      bookingDate: '2026-12-18',
      dutyStartTime: '20:00',
      dutyEndTime: '00:00',
      driverId: 'drv-1',
      status: BOOKING_STATUS.ASSIGNED,
    },
    {
      id: 'bk-2',
      employeeName: 'Arjun Nair',
      mobileNumber: '66112233',
      shopName: 'City Center',
      pickupLocation: 'Al Sadd Tower',
      destination: 'City Center',
      bookingDate: '2026-12-18',
      dutyStartTime: '08:00',
      dutyEndTime: '16:00',
      driverId: 'drv-2',
      status: BOOKING_STATUS.ASSIGNED,
    },
    {
      id: 'bk-3',
      employeeName: 'Pending Worker',
      mobileNumber: '77445566',
      shopName: 'Lagoona',
      pickupLocation: 'Al Sadd Tower',
      destination: 'Lagoona Mall',
      bookingDate: '2026-12-19',
      dutyStartTime: '14:00',
      dutyEndTime: '22:00',
      driverId: '',
      status: BOOKING_STATUS.PENDING_REVIEW,
    },
    {
      id: 'bk-4',
      employeeName: 'Cancelled Rider',
      mobileNumber: '55000000',
      shopName: 'Mall',
      pickupLocation: 'Lusail',
      destination: 'Mall',
      bookingDate: '2026-12-18',
      dutyStartTime: '10:00',
      dutyEndTime: '18:00',
      driverId: 'drv-1',
      status: BOOKING_STATUS.CANCELLED,
    },
  ];

  test('builds Daily Booking Report excluding cancelled trips', () => {
    const data = buildReportData({
      reportType: REPORT_TYPES.DAILY,
      bookings: sampleBookings,
      drivers: sampleDrivers,
      settings: sampleSettings,
      date: '2026-12-18',
    });

    expect(data.title).toBe('Daily Booking Report');
    expect(data.fileName).toBe('Daily_Report_2026-12-18.pdf');
    expect(data.summary.totalTrips).toBe(2);
    expect(data.summary.driverCount).toBe(2);
    expect(data.sections[0].rows.map((r) => r.id)).toEqual(['bk-2', 'bk-1']);
  });

  test('builds Weekly Booking Report for Mon-Sun range', () => {
    const data = buildReportData({
      reportType: REPORT_TYPES.WEEKLY,
      bookings: sampleBookings,
      drivers: sampleDrivers,
      settings: sampleSettings,
      weekMonday: '2026-12-14',
      includePending: true,
    });

    expect(data.title).toBe('Weekly Booking Report');
    expect(data.showDateColumn).toBe(true);
    expect(data.summary.totalTrips).toBe(3);
    expect(data.sections).toHaveLength(2); // 2026-12-18 and 2026-12-19
  });

  test('builds Driver-wise Report with driver mobile and vehicle metadata', () => {
    const data = buildReportData({
      reportType: REPORT_TYPES.DRIVER,
      bookings: sampleBookings,
      drivers: sampleDrivers,
      settings: sampleSettings,
      date: '2026-12-18',
      driverId: 'drv-1',
    });

    expect(data.title).toContain('Tariq Al-Mansoor');
    expect(data.sections).toHaveLength(1);
    expect(data.sections[0].driverInfo).toEqual({
      driverId: 'drv-1',
      name: 'Tariq Al-Mansoor',
      mobileNumber: '55110011',
      vehicleNumber: 'QA-101',
      vehicleType: 'Sedan',
      tripCount: 1,
    });
  });

  test('builds Time-wise Pickup Report into shift windows', () => {
    const data = buildReportData({
      reportType: REPORT_TYPES.TIME,
      bookings: sampleBookings,
      drivers: sampleDrivers,
      settings: sampleSettings,
      date: '2026-12-18',
    });

    expect(data.sections.map((s) => s.key)).toEqual(['time-morning', 'time-evening']);
  });

  test('builds Location-wise Report grouped alphabetically and filtered by locationQuery', () => {
    const allLoc = buildReportData({
      reportType: REPORT_TYPES.LOCATION,
      bookings: sampleBookings,
      drivers: sampleDrivers,
      settings: sampleSettings,
      date: '2026-12-18',
    });
    expect(allLoc.sections).toHaveLength(2);

    const filteredLoc = buildReportData({
      reportType: REPORT_TYPES.LOCATION,
      bookings: sampleBookings,
      drivers: sampleDrivers,
      settings: sampleSettings,
      date: '2026-12-18',
      locationQuery: 'sadd',
    });
    expect(filteredLoc.summary.totalTrips).toBe(1);
    expect(filteredLoc.sections[0].rows[0].employeeName).toBe('Arjun Nair');
  });

  test('buildReportHtml outputs A4 layout with required PRD fields and escapes HTML', () => {
    const report = buildReportData({
      reportType: REPORT_TYPES.DRIVER,
      bookings: sampleBookings,
      drivers: sampleDrivers,
      settings: sampleSettings,
      date: '2026-12-18',
      driverId: 'drv-1',
    });

    const html = buildReportHtml(report);
    expect(html).toContain('size: A4 portrait');
    expect(html).toContain(escapeHtml(sampleSettings.agencyName));
    expect(html).toContain('Tariq Al-Mansoor');
    expect(html).toContain('55110011');
    expect(html).toContain('QA-101');
    expect(html).toContain('Sheinna Reyes');
    expect(html).toContain('55780991');
    expect(html).toContain('Rnb Doha mall');
    expect(html).toContain('AL EZZ COMPOUND');
    expect(html).toContain('Doha mall');
  });
});
