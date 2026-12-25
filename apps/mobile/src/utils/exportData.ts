import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform, Share } from 'react-native';

export { buildExportJson, buildLogsCsv, type ExportPayload } from './exportSerializers';

export async function exportAndShareTextFile(params: {
  filename: string;
  content: string;
  mimeType: string;
}): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof document !== 'undefined') {
      const blob = new Blob([params.content], { type: params.mimeType });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = params.filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      return;
    }
    await Share.share({ message: params.content, title: params.filename });
    return;
  }

  const file = new File(Paths.cache, params.filename);
  file.create({ overwrite: true });
  await file.write(params.content);

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(file.uri, {
      mimeType: params.mimeType,
      dialogTitle: `Export ${params.filename}`,
    });
  } else {
    await Share.share({ message: params.content, title: params.filename });
  }
}
