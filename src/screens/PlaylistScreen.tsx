import { useState } from 'react';
import { FlatList, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Icon, IconButton } from '../components/Icon';
import { renderButton, renderHeading } from '../components/controls';
import { PlaylistSequenceEditor } from '../components/PlaylistSequenceEditor';
import { usePlaylistDuration } from '../hooks/usePlaylistDuration';
import { styles } from '../theme/styles';
import { Palette } from '../theme/theme';
import { Playlist, Track } from '../types/music';
import { playlistTime } from '../utils/time';

export function PlaylistScreen({ c, currentList, track, playing, favorites, favorite, play, onBack, onEdit, onReorder }: {
  c: Palette; currentList: Playlist; track?: Track; playing: boolean; favorites: string[];
  favorite: (track: Track) => void; play: (list: Playlist, index: number) => void;
  onBack: () => void; onEdit?: () => void; onReorder?: (tracks: Track[]) => Promise<boolean>;
}) {
  const [query, setQuery] = useState('');
  const [reorderIndex, setReorderIndex] = useState<number>();
  const search = query.trim().toLocaleLowerCase();
  const tracks = currentList.tracks;
  const duration = usePlaylistDuration(tracks);
  const durationLabel = !duration ? 'Calculating time…'
    : duration.missing === tracks.length ? 'Time unavailable'
    : duration.missing ? playlistTime(duration.total) + ' counted · ' + duration.missing + ' unknown'
    : playlistTime(duration.total) + ' total';
  const results = tracks.map((item, index) => ({ item, index }))
    .filter(({ item }) => item.name.toLocaleLowerCase().includes(search));
  const canReorder = !!onReorder && tracks.length > 1;
  function openReorder(index: number) {
    Keyboard.dismiss();
    setReorderIndex(index);
  }
  return <View style={[styles.flex, styles.content]}>
    <View style={styles.actions}>{renderButton(c, '‹ Home', onBack)}</View>
    <View style={local.header}>
      {renderHeading(c, currentList.name)}
      <Text style={[styles.detail, { color: c.muted }]}>
        {tracks.length} {tracks.length === 1 ? 'track' : 'tracks'}{tracks.length > 0 ? ' · ' + durationLabel : ''}
      </Text>
    </View>
    <View style={styles.actions}>
      {!!tracks.length && renderButton(c, 'Play all', () => play(currentList, 0), true)}
      {onEdit && renderButton(c, 'Edit playlist', onEdit)}
      {canReorder && renderButton(c, 'Reorder', () => openReorder(0))}
    </View>
    {!!tracks.length && <TextInput accessibilityLabel="Search tracks" placeholder="Search tracks"
      placeholderTextColor={c.muted} value={query} onChangeText={setQuery}
      style={[styles.input, { backgroundColor: c.surface, borderColor: c.line, color: c.ink }]} />}
    <FlatList style={styles.flex} data={results} keyExtractor={({ item }) => item.id} keyboardShouldPersistTaps="handled"
      ListEmptyComponent={<Text style={[styles.detail, { color: c.muted }]}>{search ? 'No matching tracks.' : 'No tracks in this playlist yet.'}</Text>}
      renderItem={({ item: { item, index } }) => {
        const saved = favorites.includes(item.id);
        return <View style={[styles.row, { backgroundColor: c.surface, borderColor: c.line }]}>
          <Pressable accessibilityRole="button" style={styles.trackRow} onPress={() => play(currentList, index)}
            onLongPress={canReorder ? () => openReorder(index) : undefined}
            accessibilityHint={canReorder ? 'Touch and hold to open playlist order' : undefined}>
            <Icon name={track?.id === item.id && playing ? 'pause' : 'play'} color={c.accent} size={19} />
            <Text style={[styles.rowTitle, styles.flex, { color: c.ink }]}>{item.name}</Text>
          </Pressable>
          <IconButton name={saved ? 'heart-filled' : 'heart'} c={c} selected={saved}
            label={saved ? 'Remove ' + item.name + ' from favorites' : 'Add ' + item.name + ' to favorites'}
            onPress={() => favorite(item)} />
        </View>;
      }} />
    {reorderIndex !== undefined && onReorder && <PlaylistSequenceEditor c={c} tracks={tracks} initialIndex={reorderIndex}
      onCancel={() => setReorderIndex(undefined)} onApply={async ordered => {
        if (await onReorder(ordered)) setReorderIndex(undefined);
      }} />}
  </View>;
}

const local = StyleSheet.create({
  header: { flexShrink: 0, alignSelf: 'stretch', gap: 6, marginBottom: 2 },
});
