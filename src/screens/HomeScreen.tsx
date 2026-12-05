import { Pressable, ScrollView, Text, View } from 'react-native';
import { Icon } from '../components/Icon';
import { renderButton, renderHeading } from '../components/controls';
import { Bookmark } from '../hooks/usePlayback';
import { styles } from '../theme/styles';
import { Palette } from '../theme/theme';
import { Playlist, Track } from '../types/music';
import { time } from '../utils/time';

export function HomeScreen({ c, displayName, savedList, savedTrack, bookmark, playlists, favoriteList, onSettings,
  onContinue, onOpen, onCreate, onStats }: {
  c: Palette; displayName: string; savedList?: Playlist; savedTrack?: Track; bookmark: Bookmark | null;
  playlists: Playlist[]; favoriteList: Playlist; onSettings: () => void; onStats: () => void;
  onContinue: () => void; onOpen: (list: Playlist) => void; onCreate: () => void;
}) {
  function libraryRow(list: Playlist, icon: 'playlist' | 'heart-filled') {
    return <Pressable key={list.id} accessibilityRole="button" onPress={() => onOpen(list)}
      android_ripple={{ color: c.line, foreground: true }}
      style={[styles.row, { backgroundColor: c.surface, borderColor: c.line, overflow: 'hidden' }]}>
      <View style={[styles.tile, { backgroundColor: c.soft }]}><Icon name={icon} color={c.accent} /></View>
      <View style={styles.flex}>
        <Text style={[styles.rowTitle, { color: c.ink }]}>{list.name}</Text>
        <Text style={[styles.detail, { color: c.muted }]}>{list.tracks.length} {list.tracks.length === 1 ? 'track' : 'tracks'}</Text>
      </View>
      <Icon name="chevron" color={c.accent} size={18} />
    </Pressable>;
  }

  return <ScrollView contentContainerStyle={styles.content}>
    <View style={styles.spread}>
      {renderHeading(c, 'Local Tunes', displayName ? `Welcome, ${displayName}` : undefined)}
      {renderButton(c, 'Settings', onSettings)}
    </View>
    <View style={styles.actions}>
      {renderButton(c, 'Listening Stats', onStats)}
      {!displayName && renderButton(c, 'Add your name', onSettings)}
    </View>
    {savedList && savedTrack && <View style={[styles.hero, { backgroundColor: c.soft }]}>
      <Text style={[styles.detail, { color: c.accent }]}>Continue listening</Text>
      <Text numberOfLines={2} style={[styles.heroTitle, { color: c.ink }]}>{savedTrack.name}</Text>
      <Text style={[styles.detail, { color: c.muted }]}>{savedList.name} · {time(bookmark?.seconds ?? 0)}</Text>
      {renderButton(c, 'Continue', onContinue, true)}
    </View>}
    <View style={styles.actions}>
      <Text style={[styles.section, styles.flex, { color: c.ink }]}>Your playlists</Text>
      {renderButton(c, 'New playlist', onCreate, true)}
    </View>
    {!playlists.length && <View style={[styles.hero, { backgroundColor: c.soft }]}>
      <Icon name="playlist" color={c.accent} size={30} />
      <Text style={[styles.rowTitle, { color: c.ink }]}>Make your first playlist</Text>
      <Text style={[styles.detail, { color: c.muted }]}>Give it a name and pick the songs you want to play.</Text>
    </View>}
    {playlists.map(list => libraryRow(list, 'playlist'))}
    {libraryRow(favoriteList, 'heart-filled')}
  </ScrollView>;
}
