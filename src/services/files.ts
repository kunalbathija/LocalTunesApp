import { File } from 'expo-file-system';
import { Track } from '../types/music';

export async function pickAudioFiles(): Promise<Track[]> {
  const selection = await File.pickFileAsync({ mimeTypes: 'audio/*', multipleFiles: true });
  if (selection.canceled) return [];
  return selection.result.map((file, index) => {
    let basename = file.name;
    try {
      basename = decodeURIComponent(basename);
    } catch {
      // Some providers return literal percent signs in filenames.
    }
    basename = basename.split(/[/\\]/).pop() ?? basename;
    basename = basename.replace(/^(?:primary|raw):/i, '');
    const extension = basename.match(/\.[^.]+$/)?.[0] ?? '';
    const name = (extension ? basename.slice(0, -extension.length) : basename).trim();
    const opaque = /^(?:[\w-]+:)*\d+$/i.test(name);
    return { id: file.uri, uri: file.uri, extension: extension.toLowerCase(), name: !name || opaque ? 'Track ' + (index + 1) : name };
  });
}
