import { isRunningInExpoGo } from 'expo';
import { setAudioModeAsync, useAudioPlaylist, useAudioPlaylistStatus } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { flushListening, recordListening } from '../services/listeningStats';
import { ListeningCursor, measureListening } from '../utils/listeningStats';
import { Playlist, Track } from '../types/music';
import { getCachedTrackMetadata, loadTrackMetadata, TrackMetadata } from '../services/trackMetadata';
import { useTrackMetadata } from './useTrackMetadata';

export type Bookmark = { playlistId: string; trackId: string; seconds: number };
const supportsMediaControls = !isRunningInExpoGo();
const playbackError = 'This track could not be played. Try another track or reconnect its folder.';

function metadata(list: Playlist, track: Track, tags?: TrackMetadata) {
  const singleLine = (value: string) => value.replace(/\s+/g, ' ').trim();
  return {
    title: singleLine(tags?.title ?? track.name),
    artist: singleLine(tags?.artist ?? list.name),
    albumTitle: singleLine(tags?.album ?? 'Local Tunes'),
    artworkUrl: tags?.artworkUri,
  };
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
  const statsTracks = useRef<Track[]>([]);
  const statsCursor = useRef<ListeningCursor | undefined>(undefined);
  const statsSeek = useRef(0);
  const lastSaved = useRef('');
  const track = opening ?? playlist?.tracks[status.currentIndex];
  const trackMetadata = useTrackMetadata(track?.uri);
  const nextTrack = playlist?.tracks[status.currentIndex + 1] ?? (repeat === 'all' ? playlist?.tracks[0] : undefined);
  const selection = playlist ? { playlist, index: status.currentIndex } : undefined;

  useEffect(() => {
    function flush() {
      void flushListening().catch(error => console.warn('Could not save listening stats', error));
    }
    const updates = player.addListener('playlistStatusUpdate', sample => {
      if (pending.current || statsSeek.current || !sample.isLoaded && !sample.didJustFinish) return;
      const item = statsTracks.current[sample.currentIndex];
      if (!item) return;
      const at = Date.now();
      const wasPlaying = statsCursor.current?.sample.playing;
      const result = measureListening(statsCursor.current, {
        uri: item.uri, index: sample.currentIndex, position: sample.currentTime, duration: sample.duration,
        playing: sample.playing, looping: sample.loop === 'single' || (sample.loop === 'all' && statsTracks.current.length === 1),
        rate: sample.playbackRate, time: at,
      });
      statsCursor.current = result.cursor;
      recordListening({ uri: item.uri, name: item.name, seconds: result.seconds, plays: result.plays }, at);
      if (wasPlaying && !sample.playing) flush();
    });
    const lifecycle = AppState.addEventListener('change', state => { if (state !== 'active') flush(); });
    return () => {
      updates.remove();
      lifecycle.remove();
      flush();
    };
  }, [player]);

  const start = useCallback(async (list: Playlist, index: number, seconds = 0) => {
    const chosen = list.tracks[index];
    if (!chosen) return;
    const request = ++generation.current;
    pending.current = true;
    statsCursor.current = undefined;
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
      if (supportsMediaControls) {
        player.setActiveForLockScreen(true, metadata(list, chosen, getCachedTrackMetadata(chosen.uri)), {
          showPreviousTrack: true,
          showNextTrack: true,
        });
      }
      statsTracks.current = list.tracks;
      player.play();
      setOpening(undefined);
    } catch {
      if (request === generation.current) setError(playbackError);
    } finally {
      if (request === generation.current) pending.current = false;
    }
  }, [player]);

  useEffect(() => {
    player.loop = repeat === 'one' ? 'single' : repeat;
  }, [player, repeat]);

  useEffect(() => {
    if (supportsMediaControls && playlist && track && !opening) player.updateLockScreenMetadata(metadata(playlist, track, trackMetadata));
  }, [player, playlist, track, opening, trackMetadata]);

  useEffect(() => {
    if (supportsMediaControls && status.playing && !opening && repeat !== 'one' && nextTrack && nextTrack.uri !== track?.uri) {
      void loadTrackMetadata(nextTrack.uri);
    }
  }, [nextTrack, opening, repeat, status.playing, track?.uri]);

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
      statsCursor.current = undefined;
      player.skipTo(index);
      player.play();
    }
  }

  function clear() {
    generation.current++;
    statsTracks.current = [];
    statsCursor.current = undefined;
    pending.current = false;
    player.clear();
    if (supportsMediaControls) player.clearLockScreenControls();
    setPlaylist(undefined);
    setOpening(undefined);
    setError('');
  }

  async function seek(seconds: number) {
    if (pending.current || !status.isLoaded) return;
    statsSeek.current++;
    const cursor = statsCursor.current;
    if (cursor) cursor.sample = { ...cursor.sample, playing: false };
    try {
      await player.seekTo(Math.max(0, Math.min(seconds, status.duration)));
    } catch {
      setError('Could not seek in this track.');
    } finally {
      statsSeek.current--;
    }
  }

  return { selection, track, trackMetadata, status, repeat, setRepeat, error, start, toggle, skip, clear, seek };
}
