import AsyncStorage from '@react-native-async-storage/async-storage';
import { ListeningDay, ListeningTrack, localDay } from '../utils/listeningStats';

const prefix = '@local-tunes/listening/v1/';
let pending = new Map<string, Map<string, ListeningTrack>>();
let writing = Promise.resolve();
let timer: ReturnType<typeof setTimeout> | undefined;

function accumulate(target: Map<string, ListeningTrack>, entry: ListeningTrack) {
  const previous = target.get(entry.uri);
  target.set(entry.uri, previous ? {
    ...entry, seconds: previous.seconds + entry.seconds, plays: previous.plays + entry.plays,
  } : entry);
}

function queueDay(date: string, entry: ListeningTrack) {
  const bucket = pending.get(date) ?? new Map<string, ListeningTrack>();
  accumulate(bucket, entry);
  pending.set(date, bucket);
}

export function recordListening(entry: ListeningTrack, at: number) {
  if (!entry.seconds && !entry.plays) return;
  const midnight = new Date(at);
  midnight.setHours(0, 0, 0, 0);
  const beforeMidnight = Math.max(0, entry.seconds - (at - midnight.getTime()) / 1000);
  if (beforeMidnight > 0) {
    queueDay(localDay(midnight.getTime() - 1), { ...entry, seconds: beforeMidnight, plays: 0 });
  }
  if (entry.seconds > beforeMidnight || entry.plays) {
    queueDay(localDay(at), { ...entry, seconds: entry.seconds - beforeMidnight });
  }
  timer ??= setTimeout(() => {
    timer = undefined;
    void flushListening().catch(error => console.warn('Could not save listening stats', error));
  }, 5000);
}

export function flushListening(): Promise<void> {
  const task = writing.then(async () => {
    const batch = pending;
    pending = new Map();
    for (const [date, entries] of batch) {
      const key = prefix + date;
      try {
        const raw = await AsyncStorage.getItem(key);
        const stored: ListeningTrack[] = raw ? JSON.parse(raw) : [];
        const merged = new Map(stored.map(entry => [entry.uri, entry]));
        entries.forEach(entry => accumulate(merged, entry));
        await AsyncStorage.setItem(key, JSON.stringify([...merged.values()]));
      } catch (error) {
        for (const [remainingDate, remaining] of batch) remaining.forEach(entry => queueDay(remainingDate, entry));
        throw error;
      }
      batch.delete(date);
    }
  });
  writing = task.catch(() => {});
  return task;
}

export async function loadListening(start?: string): Promise<ListeningDay[]> {
  await flushListening();
  const keys = (await AsyncStorage.getAllKeys()).filter(key => key.startsWith(prefix) && (!start || key.slice(prefix.length) >= start));
  const rows = await AsyncStorage.multiGet(keys.sort());
  return rows.flatMap(([key, raw]) => raw ? [{ date: key.slice(prefix.length), tracks: JSON.parse(raw) as ListeningTrack[] }] : []);
}
