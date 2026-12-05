import { isRunningInExpoGo } from 'expo';
import { setAudioModeAsync, useAudioPlaylist, useAudioPlaylistStatus } from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { Playlist, Track } from '../types/music';

export type Bookmark = { playlistId: string; trackId: string; seconds: number };
const supportsMediaControls = !isRunningInExpoGo();
const playbackError = 'This track could not be played. Try another track or reconnect its folder.';

function metadata(list: Playlist, track: Track) {
  return { title: track.name, artist: list.name, albumTitle: 'Local Tunes' };
}

export function usePlayback(savePosition: (position: Bookmark) => void) {
  const player = useAudioPlaylist({ updateInterval: 250 });
  const status = useAudioPlaylistStatus(player);
  const [playlist, setPlaylist] = useState<Playlist>();
  const [opening, setOpening] = useState<Track>();
  const [repeat, setRepeat] = useState<'none' | 'all' | 'one'>('none');
  const [error, setError] = useState('');
  const configured = useRef<Promise<void> | undefined>(undefined);
  const generation = useRef(0);
  const pending = useRef(false);
  const lastSaved = useRef('');
  const track = opening ?? playlist?.tracks[status.currentIndex];
  const selection = playlist ? { playlist, index: status.currentIndex } : undefined;

  async function start(list: Playlist, index: number, seconds = 0) {
    const chosen = list.tracks[index];
    if (!chosen) return;
    const request = ++generation.current;
    pending.current = true;
    setError('');
    setOpening(chosen);
    setPlaylist(list);
    try {
      configured.current ??= setAudioModeAsync({
        shouldPlayInBackground: supportsMediaControls,
        playsInSilentMode: true,
        interruptionMode: 'doNotMix',
      }).catch((reason: unknown) => {
        configured.current = undefined;
        throw reason;
      });
      await configured.current;
      if (request !== generation.current) return;
      player.clear();
      list.tracks.forEach(item => player.add({ uri: item.uri, name: item.name }));
      player.skipTo(index);
      if (seconds > 0) await player.seekTo(seconds);
      if (request !== generation.current) return;
      if (supportsMediaControls) player.setActiveForLockScreen(true, metadata(list, chosen));
      player.play();
      setOpening(undefined);
    } catch {
      if (request === generation.current) setError(playbackError);
    } finally {
      if (request === generation.current) pending.current = false;
    }
  }

  useEffect(() => {
    player.loop = repeat === 'one' ? 'single' : repeat;
  }, [player, repeat]);

  useEffect(() => {
    if (supportsMediaControls && playlist && track && !opening) player.updateLockScreenMetadata(metadata(playlist, track));
  }, [player, playlist, track, opening]);

  useEffect(() => {
    if (pending.current) return;
    if (status.playing && !opening) setError('');
    else if ('error' in status && status.error) setError(playbackError);
  }, [status, opening]);

  useEffect(() => {
    if (!playlist || !track || opening || pending.current || !status.isLoaded || status.didJustFinish || error) return;
    const seconds = Math.max(0, Math.floor(status.currentTime));
    const key = JSON.stringify([playlist.id, track.id, status.playing, status.playing ? Math.floor(seconds / 5) : seconds]);
    if (key === lastSaved.current) return;
    lastSaved.current = key;
    savePosition({ playlistId: playlist.id, trackId: track.id, seconds });
  }, [playlist, track, opening, status, error, savePosition]);

  function toggle() {
    if (!playlist || pending.current) return;
    if (opening || error || status.didJustFinish || (status.duration > 0 && status.currentTime >= status.duration)) {
      void start(playlist, opening ? playlist.tracks.indexOf(opening) : status.currentIndex);
    } else if (status.playing) {
      player.pause();
    } else player.play();
  }

  function skip(offset: number) {
    if (!playlist || pending.current) return;
    const count = playlist.tracks.length;
    const next = status.currentIndex + offset;
    const index = repeat === 'all' ? (next + count) % count : next;
    if (index < 0 || index >= count) return;
    if (error || status.didJustFinish) void start(playlist, index);
    else {
      player.skipTo(index);
      player.play();
    }
  }

  function clear() {
    generation.current++;
    pending.current = false;
    player.clear();
    if (supportsMediaControls) player.clearLockScreenControls();
    setPlaylist(undefined);
    setOpening(undefined);
    setError('');
  }

  async function seek(seconds: number) {
    if (pending.current || !status.isLoaded) return;
    try {
      await player.seekTo(Math.max(0, Math.min(seconds, status.duration)));
    } catch {
      setError('Could not seek in this track.');
    }
  }

  return { selection, track, status, repeat, setRepeat, error, start, toggle, skip, clear, seek };
}
