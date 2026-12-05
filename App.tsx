import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, Keyboard, StyleSheet, useColorScheme, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { loadPlaylists, savePlaylists, readLocal, writeLocal } from './src/services/storage';
import { Playlist, Track } from './src/types/music';
import { Bookmark, usePlayback } from './src/hooks/usePlayback';
import { useReducedMotion } from './src/hooks/useReducedMotion';
import { dark, light, Theme } from './src/theme/theme';
import { styles } from './src/theme/styles';
import { MiniPlayer } from './src/components/MiniPlayer';
import { PlayerTransition } from './src/components/PlayerTransition';
import { ScreenTransition } from './src/components/ScreenTransition';
import { HomeScreen } from './src/screens/HomeScreen';
import { ListeningStatsScreen } from './src/screens/ListeningStatsScreen';
import { PlaylistScreen } from './src/screens/PlaylistScreen';
import { PlaylistEditorScreen } from './src/screens/PlaylistEditorScreen';
import { NowPlayingScreen } from './src/screens/NowPlayingScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';

type Page = { key: 'home' | 'settings' | 'stats'; screen: 'home' | 'settings' | 'stats' }
  | { key: string; screen: 'playlist'; id: string }
  | { key: string; screen: 'playlistEditor'; id?: string };
type Navigation = { pages: Page[]; animated: boolean };
const preferencesKey = '@bhajan-player/preferences/v1';
const bookmarkKey = '@bhajan-player/bookmark/v1';
const displayNameKey = '@local-tunes/display-name/v1';
const favoritesId = 'favorites';

export default function App() {
  const system = useColorScheme();
  const reduced = useReducedMotion();
  const [theme, setTheme] = useState<Theme>('Light');
  const isDark = theme === 'Dark' || (theme === 'System' && system === 'dark');
  const c = isDark ? dark : light;
  const [navigation, setNavigation] = useState<Navigation>({ pages: [{ key: 'home', screen: 'home' }], animated: false });
  const [player, setPlayer] = useState<{ playlistId: string; closing: boolean } | null>(null);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [displayName, setDisplayName] = useState('');
  const [bookmark, setBookmark] = useState<Bookmark | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const working = useRef(false);

  const savePosition = useCallback((position: Bookmark) => {
    setBookmark(position);
    void writeLocal(bookmarkKey, position).catch((error: unknown) => console.warn('Could not save playback position', error));
  }, []);
  const playback = usePlayback(savePosition);

  useEffect(() => {
    void Promise.all([
      loadPlaylists(),
      readLocal<{ theme: Theme; favorites: string[] }>(preferencesKey, { theme: 'Light', favorites: [] }),
      readLocal<Bookmark | null>(bookmarkKey, null),
      readLocal<string>(displayNameKey, '').catch(() => ''),
    ]).then(([folders, preferences, saved, name]) => {
      setPlaylists(folders);
      setTheme(preferences.theme);
      setFavorites(preferences.favorites);
      setBookmark(saved);
      setDisplayName(typeof name === 'string' ? name : '');
    }).catch(() => Alert.alert('Saved library unavailable', 'Close and reopen the app to try again.'))
      .finally(() => setLoading(false));
  }, []);

  function updatePreferences(nextTheme: Theme, nextFavorites: string[]) {
    setTheme(nextTheme);
    setFavorites(nextFavorites);
    void writeLocal(preferencesKey, { theme: nextTheme, favorites: nextFavorites })
      .catch(() => Alert.alert('Could not save settings'));
  }

  async function saveDisplayName(name: string) {
    try {
      await writeLocal(displayNameKey, name);
      setDisplayName(name);
      return true;
    } catch {
      Alert.alert('Could not save your name', 'Try again in Settings.');
      return false;
    }
  }

  function favorite(track: Track) {
    updatePreferences(theme, favorites.includes(track.id) ? favorites.filter(value => value !== track.id) : [...favorites, track.id]);
  }

  const favoriteTracks = useMemo(() => {
    const favoriteIds = new Set(favorites);
    return [...new Map(playlists.flatMap(item => item.tracks)
      .filter(track => favoriteIds.has(track.id)).map(track => [track.id, track])).values()];
  }, [favorites, playlists]);
  const favoriteList: Playlist = { id: favoritesId, name: 'Favorites', tracks: favoriteTracks, createdAt: 0 };
  const getPlaylist = (id?: string) => id === favoritesId ? favoriteList : playlists.find(item => item.id === id);
  const sourcesByUri = useMemo(() => {
    const sources = new Map<string, { list: Playlist; index: number }>();
    for (const list of playlists) {
      list.tracks.forEach((track, index) => {
        if (!sources.has(track.uri)) sources.set(track.uri, { list, index });
      });
    }
    return sources;
  }, [playlists]);
  const savedList = bookmark?.playlistId === favoritesId ? favoriteList : playlists.find(item => item.id === bookmark?.playlistId);
  const savedIndex = savedList?.tracks.findIndex(track => track.id === bookmark?.trackId) ?? -1;
  const savedTrack = savedIndex >= 0 ? savedList?.tracks[savedIndex] : undefined;

  const navigate = useCallback((page: Page, animated = true) => {
    setNavigation(previous => {
      const index = previous.pages.findIndex(item => item.key === page.key);
      if (index === previous.pages.length - 1) return previous;
      return { pages: index >= 0 ? previous.pages.slice(0, index + 1) : [...previous.pages, page], animated };
    });
  }, []);

  const goBack = useCallback(() => {
    Keyboard.dismiss();
    setNavigation(previous => previous.pages.length === 1 ? previous : { pages: previous.pages.slice(0, -1), animated: true });
  }, []);

  const showSourcePlaylist = useCallback((id: string) => {
    navigate({ key: 'playlist:' + id, screen: 'playlist', id }, false);
  }, [navigate]);

  const closePlayer = useCallback(() => {
    if (!player || player.closing) return;
    showSourcePlaylist(player.playlistId);
    setPlayer({ ...player, closing: true });
  }, [player, showSourcePlaylist]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (saving) return true;
      if (player) {
        closePlayer();
        return true;
      }
      if (navigation.pages.length === 1) return false;
      goBack();
      return true;
    });
    return () => subscription.remove();
  }, [closePlayer, goBack, navigation.pages.length, player, saving]);

  const openPlayer = useCallback((playlistId: string) => {
    Keyboard.dismiss();
    setPlayer({ playlistId, closing: false });
  }, []);

  const startPlayback = playback.start;
  const play = useCallback((list: Playlist, index: number, seconds = 0) => {
    if (!list.tracks[index]) return;
    void startPlayback(list, index, seconds);
    openPlayer(list.id);
  }, [openPlayer, startPlayback]);

  const selectedListId = playback.selection?.playlist.id;
  const playFromStats = useCallback((uri: string) => {
    const current = playlists.find(list => list.id === selectedListId);
    const index = current?.tracks.findIndex(item => item.uri === uri) ?? -1;
    if (current && index >= 0) {
      play(current, index);
      return;
    }
    const source = sourcesByUri.get(uri);
    if (source) play(source.list, source.index);
  }, [play, playlists, selectedListId, sourcesByUri]);

  function openList(list: Playlist) {
    navigate({ key: 'playlist:' + list.id, screen: 'playlist', id: list.id });
  }

  function openEditor(existing?: Playlist) {
    navigate({ key: 'editor:' + (existing?.id ?? 'new'), screen: 'playlistEditor', id: existing?.id });
  }

  async function saveCustomPlaylist(title: string, tracks: Track[], customDraft?: Playlist) {
    if (!title || (!customDraft && !tracks.length)) return;
    const timestamp = Date.now();
    const list: Playlist = {
      id: customDraft?.id ?? 'custom:' + timestamp + ':' + Math.random().toString(36).slice(2),
      name: title,
      tracks,
      createdAt: customDraft?.createdAt ?? timestamp,
    };
    const success = await replaceLists(customDraft ? playlists.map(item => item.id === list.id ? list : item) : [...playlists, list]);
    if (success) {
      Keyboard.dismiss();
      const page: Page = { key: 'playlist:' + list.id, screen: 'playlist', id: list.id };
      setNavigation(({ pages }) => {
        const index = pages.findIndex(item => item.key === page.key);
        return { pages: index >= 0 ? pages.slice(0, index + 1) : [...pages.slice(0, -1), page], animated: true };
      });
    }
  }

  async function replaceLists(next: Playlist[]) {
    if (working.current) return false;
    working.current = true;
    setSaving(true);
    try {
      await savePlaylists(next);
      setPlaylists(next);
      return true;
    } catch {
      Alert.alert('Could not save playlists');
      return false;
    } finally {
      working.current = false;
      setSaving(false);
    }
  }

  function remove(list: Playlist) {
    Alert.alert('Remove playlist?', list.name + ' will be removed from the app. The audio files will stay on the phone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => {
        void replaceLists(playlists.filter(item => item.id !== list.id)).then(success => {
          if (success && playback.selection?.playlist.id === list.id) playback.clear();
        });
      } },
    ]);
  }


  const { track, status } = playback;
  function continueListening() {
    if (!savedList || !savedTrack) return;
    if (track?.id === savedTrack.id && playback.selection?.playlist.id === savedList.id) {
      if (!status.playing) playback.toggle();
      openPlayer(savedList.id);
    } else play(savedList, savedIndex, bookmark?.seconds);
  }

  const showPlayer = !!player && !player.closing && !!track;
  function renderPage(page: Page, active: boolean, settled: boolean) {
    switch (page.screen) {
      case 'home':
        return <HomeScreen c={c} displayName={displayName} savedList={savedList} savedTrack={savedTrack}
          bookmark={bookmark} playlists={playlists} favoriteList={favoriteList}
          onSettings={() => navigate({ key: 'settings', screen: 'settings' })}
          onStats={() => navigate({ key: 'stats', screen: 'stats' })}
          onContinue={continueListening} onOpen={openList} onCreate={() => openEditor()} />;
      case 'playlist': {
        const list = getPlaylist(page.id);
        return list && <PlaylistScreen c={c} reduced={reduced} currentList={list}
          track={track} playing={status.playing} favorites={favorites} favorite={favorite} play={play} onBack={goBack}
          onEdit={list.id !== favoritesId ? () => openEditor(list) : undefined}
          onReorder={list.id !== favoritesId ? ordered =>
            replaceLists(playlists.map(item => item.id === list.id ? { ...item, tracks: ordered } : item)) : undefined} />;
      }
      case 'playlistEditor': {
        const draft = getPlaylist(page.id);
        return <PlaylistEditorScreen c={c} ready={settled} reduced={reduced} existing={draft} saving={saving}
          onCancel={goBack} onSave={(title, tracks) => void saveCustomPlaylist(title, tracks, draft)} />;
      }
      case 'stats':
        return <ListeningStatsScreen c={c} active={active && !player} reduced={reduced} displayName={displayName}
          sources={sourcesByUri} onBack={goBack} onPlay={playFromStats} />;
      case 'settings':
        return <SettingsScreen c={c} reduced={reduced} theme={theme} displayName={displayName} onSaveName={saveDisplayName}
          playlists={playlists} busy={saving} remove={remove} onBack={goBack} onEdit={openEditor}
          onTheme={value => updatePreferences(value, favorites)} />;
    }
  }

  return <View style={[styles.safe, { backgroundColor: c.bg }]}>
    <StatusBar style={isDark ? 'light' : 'dark'} />
    {loading ? <ActivityIndicator style={styles.flex} color={c.accent} size="large" /> : <>
      <View style={local.viewport}>
        <View style={styles.flex} pointerEvents={player ? 'none' : 'auto'} accessibilityElementsHidden={!!player}
          importantForAccessibility={player ? 'no-hide-descendants' : 'auto'}>
          <ScreenTransition pages={navigation.pages} animated={navigation.animated} reduced={reduced} backgroundColor={c.bg}
            renderPage={(page, active, settled) => <>
              {renderPage(page, active, settled)}
              {page.screen !== 'playlistEditor' && track && selectedListId && <MiniPlayer c={c} track={track} playback={playback}
                openPlayer={() => openPlayer(selectedListId)} reduced={reduced || !active || showPlayer} />}
            </>} />
        </View>
        <PlayerTransition reduced={reduced} visible={showPlayer} backgroundColor={c.bg} onClose={closePlayer}
          onOpened={() => { if (player) showSourcePlaylist(player.playlistId); }} onClosed={() => setPlayer(null)}>
          {drag => track && <NowPlayingScreen c={c} track={track} playback={playback} favorites={favorites}
            favorite={favorite} onBack={closePlayer} reduced={reduced} drag={drag} />}
        </PlayerTransition>
      </View>
    </>}
  </View>;
}

const local = StyleSheet.create({
  viewport: { flex: 1, overflow: 'hidden' },
});
