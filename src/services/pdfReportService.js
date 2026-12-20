import { Directory, File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

function ensurePdfFilename(fileName) {
  const clean = String(fileName || 'TMS_Report.pdf').trim() || 'TMS_Report.pdf';
  return clean.toLowerCase().endsWith('.pdf') ? clean : `${clean}.pdf`;
}

export async function generateReportPdfFile({
  html,
  fileName = 'TMS_Report.pdf',
} = {}) {
  if (!html || typeof html !== 'string') {
    throw new Error('Report HTML content is required to generate a PDF.');
  }

  const safeName = ensurePdfFilename(fileName);
  // 595 x 842 pt matches standard A4 portrait dimensions.
  const printed = await Print.printToFileAsync({
    html,
    width: 595,
    height: 842,
  });

  let finalUri = printed?.uri;
  if (!finalUri) {
    throw new Error('Failed to generate PDF file URI.');
  }

  try {
    const destFile = new File(Paths.cache, safeName);
    if (destFile.exists) {
      destFile.delete();
    }
    const sourceFile = new File(printed.uri);
    await sourceFile.move(destFile);
    finalUri = destFile.uri;
  } catch {
    // Keep original print cache URI if file relocation is unsupported in this runtime.
  }

  return {
    uri: finalUri,
    fileName: safeName,
    numberOfPages: printed?.numberOfPages || 1,
  };
}

export async function previewAndPrintReportHtml({ html } = {}) {
  if (!html || typeof html !== 'string') {
    throw new Error('Report HTML content is required to preview.');
  }
  await Print.printAsync({ html });
}

export async function sharePdfFile({
  uri,
  fileName = 'TMS_Report.pdf',
} = {}) {
  if (!uri) {
    throw new Error('Generated PDF URI is missing.');
  }

  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new Error('Sharing is not available on this device.');
  }

  await Sharing.shareAsync(uri, {
    mimeType: 'application/pdf',
    UTI: 'com.adobe.pdf',
    dialogTitle: `Share ${ensurePdfFilename(fileName)}`,
  });
}

export async function savePdfToDeviceFolder({
  uri,
  fileName = 'TMS_Report.pdf',
} = {}) {
  if (!uri) {
    throw new Error('Generated PDF URI is missing.');
  }

  const safeName = ensurePdfFilename(fileName);

  try {
    const pickedDir = await Directory.pickDirectoryAsync();
    if (!pickedDir) {
      return { cancelled: true, savedUri: '', fileName: safeName };
    }

    const sourceFile = new File(uri);
    const bytes = await sourceFile.bytes();
    const targetFile = pickedDir.createFile(safeName, 'application/pdf');
    await targetFile.write(bytes);

    return {
      cancelled: false,
      savedUri: targetFile.uri,
      fileName: safeName,
    };
  } catch (err) {
    const msg = String(err?.message || '').toLowerCase();
    if (msg.includes('cancel')) {
      return { cancelled: true, savedUri: '', fileName: safeName };
    }
    throw err;
  }
}
