import AsyncStorage from '@react-native-async-storage/async-storage';
import { Playlist } from '../types/music';

const KEY = '@bhajan-player/playlists/v1';

export async function loadPlaylists(): Promise<Playlist[]> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return [];
  try {
    const saved = JSON.parse(raw) as Playlist[];
    return saved.map(({ id, name, tracks, createdAt }) => ({ id, name, tracks, createdAt }));
  } catch {
    return [];
  }
}

export async function savePlaylists(playlists: Playlist[]) {
  await AsyncStorage.setItem(KEY, JSON.stringify(playlists));
}

export async function readLocal<T>(key: string, fallback: T): Promise<T> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeLocal<T>(key: string, value: T): Promise<void> {
  return AsyncStorage.setItem(key, JSON.stringify(value));
}
