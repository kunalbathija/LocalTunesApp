import { File, FileMode, Paths } from 'expo-file-system';
import { AudioTags, readAudioTags } from '../utils/audioTags';

export type TrackMetadata = Omit<AudioTags, 'artwork'> & { artworkUri?: string };

const cache = new Map<string, { pending: Promise<TrackMetadata>; value?: TrackMetadata }>();
let queue = Promise.resolve();

async function readMetadata(uri: string): Promise<TrackMetadata> {
  try {
    const handle = new File(uri).open(FileMode.ReadOnly);
    let tags: AudioTags;
    let size: number;
    try {
      size = handle.size ?? 0;
      tags = await readAudioTags((offset, length) => {
        handle.offset = offset;
        return handle.readBytes(Math.min(length, Math.max(0, size - offset)));
      }, size);
    } finally {
      handle.close();
    }
    const { artwork, ...metadata } = tags;
    if (!artwork) return metadata;
    try {
      let hash = 2166136261;
      for (let i = 0; i < uri.length; i++) hash = Math.imul(hash ^ uri.charCodeAt(i), 16777619);
      const ext = artwork[0] === 255 ? 'jpg' : 'png';
      const cover = new File(Paths.cache, 'local-tunes-cover-v2-' + (hash >>> 0).toString(16) + '-' + size + '.' + ext);
      if (!cover.exists) {
        try {
          await cover.write(artwork.slice());
        } catch (error) {
          if (cover.exists) cover.delete();
          throw error;
        }
      }
      return { ...metadata, artworkUri: cover.uri };
    } catch {
      return metadata;
    }
  } catch {
    return {};
  }
}

export function getCachedTrackMetadata(uri: string) {
  return cache.get(uri)?.value;
}

export function loadTrackMetadata(uri: string) {
  const existing = cache.get(uri);
  if (existing) return existing.pending;
  const pending = queue.then(() => readMetadata(uri));
  queue = pending.then(() => {});
  const entry: { pending: Promise<TrackMetadata>; value?: TrackMetadata } = { pending };
  cache.set(uri, entry);
  void pending.then(metadata => { entry.value = metadata; });
  if (cache.size > 256) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  return pending;
}
