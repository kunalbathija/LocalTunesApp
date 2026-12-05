import { createAudioPlayer, type AudioStatus } from 'expo-audio';
import { useEffect, useState } from 'react';
import { Track } from '../types/music';

const durationCache = new Map<string, number>();

function readDuration(uri: string, signal: AbortSignal): Promise<number | undefined> {
  return new Promise(resolve => {
    if (signal.aborted) return resolve(undefined);
    const player = createAudioPlayer({ uri }, { updateInterval: 200 });
    let finished = false;
    const timeout = setTimeout(() => finish(), 4000);
    const subscription = player.addListener('playbackStatusUpdate', inspect);

    function finish(duration?: number) {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      signal.removeEventListener('abort', abort);
      subscription.remove();
      player.release();
      resolve(duration);
    }

    function abort() {
      finish();
    }

    function inspect(status: AudioStatus) {
      if (status.error) finish();
      else if (status.isLoaded && Number.isFinite(status.duration) && status.duration > 0) finish(status.duration);
    }

    signal.addEventListener('abort', abort);
    try {
      inspect(player.currentStatus);
    } catch {
      finish();
    }
  });
}

export function usePlaylistDuration(tracks: Track[]) {
  const [result, setResult] = useState<{ tracks: Track[]; total: number; missing: number }>();

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      let total = 0;
      let missing = 0;
      for (const { uri } of tracks) {
        if (controller.signal.aborted) return;
        const seconds = durationCache.get(uri) ?? await readDuration(uri, controller.signal).catch(() => undefined);
        if (controller.signal.aborted) return;
        if (seconds === undefined) missing++;
        else {
          durationCache.set(uri, seconds);
          total += seconds;
        }
      }
      setResult({ tracks, total, missing });
    })();
    return () => controller.abort();
  }, [tracks]);

  return result?.tracks === tracks ? result : undefined;
}
