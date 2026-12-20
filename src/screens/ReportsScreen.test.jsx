import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ROUTES } from '../constants/navigation';
import * as bookingsService from '../services/bookingsService';
import * as driversService from '../services/driversService';
import * as pdfReportService from '../services/pdfReportService';
import * as settingsService from '../services/settingsService';
import { getTodayDateString } from '../utils/dateTime';
import { ReportsScreen } from './ReportsScreen';

jest.mock('../services/bookingsService');
jest.mock('../services/driversService');
jest.mock('../services/settingsService');
jest.mock('../services/pdfReportService');

describe('ReportsScreen', () => {
  const mockNavigation = { navigate: jest.fn() };
  const today = getTodayDateString('Asia/Qatar');

  beforeEach(() => {
    jest.clearAllMocks();
    settingsService.fetchAppSettings.mockResolvedValue({
      agencyName: 'Doha Premier Cabs',
      agencyAddress: 'West Bay, Doha',
      reportHeader: 'Shift Transportation Roster',
      timezone: 'Asia/Qatar',
    });
    driversService.fetchDrivers.mockResolvedValue([
      {
        id: 'drv-1',
        name: 'Tariq Al-Mansoor',
        mobileNumber: '55110011',
        vehicleNumber: 'QA-101',
        vehicleType: 'Sedan',
        isActive: true,
      },
    ]);
    bookingsService.fetchBookings.mockResolvedValue([
      {
        id: 'bk-1',
        employeeName: 'Sheinna Reyes',
        mobileNumber: '55780991',
        shopName: 'Rnb Doha Mall',
        pickupLocation: 'Al Ezz Compound',
        destination: 'Doha Mall',
        bookingDate: today,
        dutyStartTime: '20:00',
        dutyEndTime: '00:00',
        driverId: 'drv-1',
        status: 'assigned',
      },
      {
        id: 'bk-2',
        employeeName: 'Pending Employee',
        mobileNumber: '77001122',
        shopName: 'City Center',
        pickupLocation: 'Al Sadd',
        destination: 'City Center',
        bookingDate: today,
        dutyStartTime: '09:00',
        dutyEndTime: '17:00',
        driverId: '',
        status: 'pending_review',
      },
    ]);
  });

  it('previews agency report types and generates/shares/saves/prints A4 PDFs', async () => {
    pdfReportService.generateReportPdfFile.mockResolvedValue({
      uri: 'file:///mock-cache/Daily_Report.pdf',
      fileName: 'Daily_Report.pdf',
      numberOfPages: 1,
    });
    pdfReportService.sharePdfFile.mockResolvedValue();
    pdfReportService.previewAndPrintReportHtml.mockResolvedValue();
    pdfReportService.savePdfToDeviceFolder.mockResolvedValue({
      cancelled: false,
      savedUri: 'content://downloads/Daily_Report.pdf',
      fileName: 'Daily_Report.pdf',
    });

    await render(<ReportsScreen navigation={mockNavigation} />);

    await waitFor(() => {
      expect(screen.getByText('Doha Premier Cabs')).toBeOnTheScreen();
    });
    expect(screen.getByText('Daily Booking Report')).toBeOnTheScreen();
    expect(screen.getByText('1. Pending Employee')).toBeOnTheScreen();
    expect(screen.getByText('2. Sheinna Reyes')).toBeOnTheScreen();

    // Toggle Confirmed & Assigned Only excludes pending_review
    await fireEvent.press(screen.getByText('Including Pending Review'));
    expect(screen.queryByText('1. Pending Employee')).toBeNull();
    expect(screen.getByText('1. Sheinna Reyes')).toBeOnTheScreen();

    // Switch to Driver-wise and select Tariq Al-Mansoor
    await fireEvent.press(screen.getByText('Driver-wise'));
    expect(screen.getByText('Driver-Wise Transportation Report')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Tariq Al-Mansoor (QA-101)'));
    expect(screen.getByText('Driver Trip Sheet · Tariq Al-Mansoor')).toBeOnTheScreen();

    // Print / Preview PDF
    await fireEvent.press(screen.getByText('Print / Preview'));
    await waitFor(() => {
      expect(pdfReportService.previewAndPrintReportHtml).toHaveBeenCalledWith({
        html: expect.stringContaining('Doha Premier Cabs'),
      });
    });

    // Save PDF locally
    await fireEvent.press(screen.getByText('Save PDF'));
    await waitFor(() => {
      expect(pdfReportService.savePdfToDeviceFolder).toHaveBeenCalled();
    });

    // Generate & Share PDF via Android share sheet
    await fireEvent.press(screen.getByText('Share PDF'));
    await waitFor(() => {
      expect(pdfReportService.generateReportPdfFile).toHaveBeenCalled();
      expect(pdfReportService.sharePdfFile).toHaveBeenCalledWith({
        uri: 'file:///mock-cache/Daily_Report.pdf',
        fileName: 'Daily_Report.pdf',
      });
    });

    // Jump to Agency Branding settings
    await fireEvent.press(screen.getByText('Edit Agency Header'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith(ROUTES.SETTINGS);
  });

  it('respects route parameters when opened directly for a driver from Assignments', async () => {
    await render(
      <ReportsScreen
        navigation={mockNavigation}
        route={{
          params: {
            reportType: 'driver',
            driverId: 'drv-1',
            date: today,
          },
        }}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Driver Trip Sheet · Tariq Al-Mansoor')).toBeOnTheScreen();
    });
  });
});
