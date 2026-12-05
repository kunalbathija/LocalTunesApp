export function time(seconds: number) {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return Math.floor(safe / 60) + ':' + String(safe % 60).padStart(2, '0');
}

export function playlistTime(seconds: number) {
  const duration = Math.round(seconds);
  const hours = Math.floor(duration / 3600);
  const remainder = time(duration % 3600);
  return hours ? hours + ':' + remainder.padStart(5, '0') : remainder;
}
