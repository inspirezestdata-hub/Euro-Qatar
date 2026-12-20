import { Directory } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import {
  generateReportPdfFile,
  previewAndPrintReportHtml,
  savePdfToDeviceFolder,
  sharePdfFile,
} from './pdfReportService';

describe('pdfReportService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('generateReportPdfFile creates an A4 PDF with safe filename', async () => {
    Print.printToFileAsync.mockResolvedValue({
      uri: 'file:///mock-cache/print-123.pdf',
      numberOfPages: 2,
    });

    const result = await generateReportPdfFile({
      html: '<html><body>Test</body></html>',
      fileName: 'Daily_Report_2026-12-18',
    });

    expect(Print.printToFileAsync).toHaveBeenCalledWith({
      html: '<html><body>Test</body></html>',
      width: 595,
      height: 842,
    });
    expect(result.fileName).toBe('Daily_Report_2026-12-18.pdf');
    expect(result.numberOfPages).toBe(2);
    expect(result.uri).toContain('Daily_Report_2026-12-18.pdf');
  });

  test('previewAndPrintReportHtml calls expo-print printAsync', async () => {
    await previewAndPrintReportHtml({ html: '<html><body>Preview</body></html>' });
    expect(Print.printAsync).toHaveBeenCalledWith({
      html: '<html><body>Preview</body></html>',
    });
  });

  test('sharePdfFile invokes Android Share Sheet for PDF when sharing is available', async () => {
    Sharing.isAvailableAsync.mockResolvedValue(true);

    await sharePdfFile({
      uri: 'file:///mock-cache/Daily_Report_2026-12-18.pdf',
      fileName: 'Daily_Report_2026-12-18.pdf',
    });

    expect(Sharing.shareAsync).toHaveBeenCalledWith(
      'file:///mock-cache/Daily_Report_2026-12-18.pdf',
      expect.objectContaining({
        mimeType: 'application/pdf',
        dialogTitle: 'Share Daily_Report_2026-12-18.pdf',
      })
    );
  });

  test('sharePdfFile throws descriptive error when sharing is unavailable', async () => {
    Sharing.isAvailableAsync.mockResolvedValue(false);

    await expect(
      sharePdfFile({ uri: 'file:///mock.pdf', fileName: 'test.pdf' })
    ).rejects.toThrow('Sharing is not available');
  });

  test('savePdfToDeviceFolder copies bytes into user-selected directory or handles cancel', async () => {
    const saved = await savePdfToDeviceFolder({
      uri: 'file:///mock-cache/Daily_Report_2026-12-18.pdf',
      fileName: 'Daily_Report_2026-12-18.pdf',
    });

    expect(saved.cancelled).toBe(false);
    expect(saved.fileName).toBe('Daily_Report_2026-12-18.pdf');
    expect(saved.savedUri).toContain('Daily_Report_2026-12-18.pdf');

    jest
      .spyOn(Directory, 'pickDirectoryAsync')
      .mockRejectedValueOnce(new Error('User cancelled picker'));

    const cancelled = await savePdfToDeviceFolder({
      uri: 'file:///mock-cache/Daily_Report_2026-12-18.pdf',
      fileName: 'Daily_Report_2026-12-18.pdf',
    });
    expect(cancelled.cancelled).toBe(true);
  });
});
