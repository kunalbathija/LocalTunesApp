export function moveTrack<T>(tracks: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= tracks.length || to >= tracks.length) return tracks;
  const ordered = tracks.slice();
  const [track] = ordered.splice(from, 1);
  ordered.splice(to, 0, track);
  return ordered;
}
