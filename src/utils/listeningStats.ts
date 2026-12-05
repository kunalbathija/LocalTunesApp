export type ListeningTrack = { uri: string; name: string; seconds: number; plays: number };
export type ListeningDay = { date: string; tracks: ListeningTrack[] };
export type ListeningSample = {
  uri: string; index: number; position: number; duration: number;
  playing: boolean; looping: boolean; rate: number; time: number;
};
export type ListeningCursor = { sample: ListeningSample; seconds: number; counted: boolean };

export function localDay(time: number | Date) {
  const date = new Date(time);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

function addListeningTime(cursor: ListeningCursor, seconds: number) {
  cursor.seconds += seconds;
  const { duration } = cursor.sample;
  const threshold = duration > 0 ? Math.min(30, duration / 2) : 30;
  if (cursor.counted || cursor.seconds < threshold - 0.001) return 0;
  cursor.counted = true;
  return 1;
}

export function measureListening(previous: ListeningCursor | undefined, sample: ListeningSample) {
  const fresh = { sample, seconds: 0, counted: false };
  if (!previous || previous.sample.uri !== sample.uri || previous.sample.index !== sample.index) {
    return { cursor: fresh, seconds: 0, plays: 0 };
  }
  const last = previous.sample;
  const elapsed = (sample.time - last.time) / 1000;
  const rate = last.rate > 0 ? last.rate : 1;
  const progress = sample.position - last.position;
  const tail = last.duration - last.position;
  const repeated = sample.looping && last.playing && sample.playing && progress < -0.1 && tail >= 0
    && tail <= 1 && sample.position <= 1 && tail + sample.position <= elapsed * rate + 0.15;
  if (repeated && elapsed > 0) {
    const tailSeconds = Math.min(elapsed, tail / rate);
    const headSeconds = Math.min(elapsed - tailSeconds, sample.position / rate);
    const plays = addListeningTime({ ...previous }, tailSeconds) + addListeningTime(fresh, headSeconds);
    return { cursor: fresh, seconds: tailSeconds + headSeconds, plays };
  }
  const seconds = last.playing && elapsed > 0 && progress > 0 && progress <= elapsed * rate + 0.15
    ? Math.min(elapsed, progress / rate) : 0;
  const cursor = { ...previous, sample };
  return { cursor, seconds, plays: addListeningTime(cursor, seconds) };
}

export function summarizeListening(days: ListeningDay[]) {
  const tracks = new Map<string, ListeningTrack>();
  const daily = new Map<string, number>();
  for (const day of days) {
    let seconds = 0;
    for (const track of day.tracks) {
      const total = tracks.get(track.uri);
      tracks.set(track.uri, total ? {
        ...track, seconds: total.seconds + track.seconds, plays: total.plays + track.plays,
      } : track);
      seconds += track.seconds;
    }
    daily.set(day.date, seconds);
  }
  const songs = [...tracks.values()];
  return {
    songs, daily,
    seconds: songs.reduce((sum, song) => sum + song.seconds, 0),
    plays: songs.reduce((sum, song) => sum + song.plays, 0),
  };
}
