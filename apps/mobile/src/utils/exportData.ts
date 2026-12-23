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
