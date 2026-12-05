import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, Keyboard, useColorScheme, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { loadPlaylists, savePlaylists, readLocal, writeLocal } from './src/services/storage';
import { Playlist, Track } from './src/types/music';
import { Bookmark, usePlayback } from './src/hooks/usePlayback';
import { useReducedMotion } from './src/hooks/useReducedMotion';
import { dark, light, Theme } from './src/theme/theme';
import { styles } from './src/theme/styles';
import { MiniPlayer } from './src/components/MiniPlayer';
import { ScreenTransition } from './src/components/ScreenTransition';
import { HomeScreen } from './src/screens/HomeScreen';
import { ListeningStatsScreen } from './src/screens/ListeningStatsScreen';
import { PlaylistScreen } from './src/screens/PlaylistScreen';
import { PlaylistEditorScreen } from './src/screens/PlaylistEditorScreen';
import { NowPlayingScreen } from './src/screens/NowPlayingScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';

type Screen = 'home' | 'playlist' | 'player' | 'settings' | 'playlistEditor' | 'stats';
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
  const [screen, setScreen] = useState<Screen>('home');
  const [beforePlayer, setBeforePlayer] = useState<Screen>('home');
  const [id, setId] = useState('');
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [displayName, setDisplayName] = useState('');
  const [bookmark, setBookmark] = useState<Bookmark | null>(null);
  const [loading, setLoading] = useState(true);
  const [customDraft, setCustomDraft] = useState<Playlist>();
  const [editorBack, setEditorBack] = useState<Screen>('home');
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
  const currentList = id === favoritesId ? favoriteList : playlists.find(item => item.id === id);
  const savedList = bookmark?.playlistId === favoritesId ? favoriteList : playlists.find(item => item.id === bookmark?.playlistId);
  const savedIndex = savedList?.tracks.findIndex(track => track.id === bookmark?.trackId) ?? -1;
  const savedTrack = savedIndex >= 0 ? savedList?.tracks[savedIndex] : undefined;

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (screen === 'home') return false;
      if (saving) return true;
      setScreen(screen === 'player' ? beforePlayer : screen === 'playlistEditor' ? editorBack : 'home');
      return true;
    });
    return () => subscription.remove();
  }, [screen, beforePlayer, editorBack, saving]);

  function openPlayer() {
    Keyboard.dismiss();
    if (screen !== 'player') setBeforePlayer(screen);
    setScreen('player');
  }

  function play(list: Playlist, index: number, seconds = 0) {
    if (!list.tracks[index]) return;
    void playback.start(list, index, seconds);
    openPlayer();
  }

  function openList(list: Playlist) {
    setId(list.id);
    setScreen('playlist');
  }

  function openEditor(existing?: Playlist) {
    setCustomDraft(existing);
    setEditorBack(screen);
    setScreen('playlistEditor');
  }

  async function saveCustomPlaylist(title: string, tracks: Track[]) {
    if (!title || (!customDraft && !tracks.length)) return;
    const timestamp = Date.now();
    const list: Playlist = {
      id: customDraft?.id ?? 'custom:' + timestamp + ':' + Math.random().toString(36).slice(2),
      name: title,
      tracks,
      createdAt: customDraft?.createdAt ?? timestamp,
    };
    const success = await replaceLists(customDraft ? playlists.map(item => item.id === list.id ? list : item) : [...playlists, list]);
    if (success) openList(list);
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
      openPlayer();
    } else play(savedList, savedIndex, bookmark?.seconds);
  }

  const baseScreen = screen === 'player' ? beforePlayer : screen;
  const showPlayer = screen === 'player' && !!track;
  const showMiniPlayer = baseScreen !== 'playlistEditor' && !!track;
  return <View style={[styles.safe, { backgroundColor: c.bg }]}>
    <StatusBar style={isDark ? 'light' : 'dark'} />
    {loading ? <ActivityIndicator style={styles.flex} color={c.accent} size="large" /> : <>
      <View style={styles.flex}>
        <View style={styles.flex} pointerEvents={showPlayer ? 'none' : 'auto'} accessibilityElementsHidden={showPlayer}
          importantForAccessibility={showPlayer ? 'no-hide-descendants' : 'auto'}>
          <ScreenTransition key={baseScreen} reduced={reduced}>
            {baseScreen === 'home' && <HomeScreen c={c} displayName={displayName} savedList={savedList} savedTrack={savedTrack}
              bookmark={bookmark} playlists={playlists} favoriteList={favoriteList} onSettings={() => setScreen('settings')} onStats={() => setScreen('stats')}
              onContinue={continueListening} onOpen={openList} onCreate={() => openEditor()} />}
            {baseScreen === 'playlist' && currentList && <PlaylistScreen c={c} reduced={reduced} currentList={currentList}
              track={track} playing={status.playing} favorites={favorites} favorite={favorite}
              play={play} onBack={() => setScreen('home')}
              onEdit={currentList.id !== favoritesId ? () => openEditor(currentList) : undefined}
              onReorder={currentList.id !== favoritesId ? ordered =>
                replaceLists(playlists.map(list => list.id === currentList.id ? { ...list, tracks: ordered } : list)) : undefined} />}
            {baseScreen === 'playlistEditor' && <PlaylistEditorScreen c={c} reduced={reduced} existing={customDraft}
              saving={saving} onCancel={() => setScreen(editorBack)} onSave={(title, tracks) => void saveCustomPlaylist(title, tracks)} />}
            {baseScreen === 'stats' && <ListeningStatsScreen c={c} reduced={reduced} displayName={displayName} onBack={() => setScreen('home')} />}
            {baseScreen === 'settings' && <SettingsScreen c={c} reduced={reduced} theme={theme} displayName={displayName} onSaveName={saveDisplayName}
              playlists={playlists} busy={saving}
              remove={remove} onBack={() => setScreen('home')} onEdit={openEditor}
              onTheme={value => updatePreferences(value, favorites)} />}
          </ScreenTransition>
          {showMiniPlayer && track && <MiniPlayer c={c} track={track} playback={playback}
            openPlayer={openPlayer} reduced={reduced || showPlayer} />}
        </View>
        <ScreenTransition reduced={reduced} distance={18} visible={showPlayer} overlay backgroundColor={c.bg}>
          {track && <NowPlayingScreen c={c} track={track} playback={playback} favorites={favorites}
            favorite={favorite} onBack={() => setScreen(beforePlayer)} reduced={reduced} />}
        </ScreenTransition>
      </View>
    </>}
  </View>;
}
