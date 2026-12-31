import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { buildReportHtml, type PdfReportInput } from './exportPdfHtml';

export { buildReportHtml, type PdfReportInput };

export async function exportAndSharePdfReport(
  input: PdfReportInput
): Promise<void> {
  const html = buildReportHtml(input);

  if (Platform.OS === 'web') {
    await Print.printAsync({ html });
    return;
  }

  const { uri } = await Print.printToFileAsync({
    html,
    base64: false,
  });

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      UTI: 'com.adobe.pdf',
      dialogTitle: 'Share Routinely PDF Report',
    });
  } else {
    await Print.printAsync({ uri });
  }
}
