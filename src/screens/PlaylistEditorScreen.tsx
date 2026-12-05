import { memo, useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Alert, FlatList, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { renderButton, renderHeading } from '../components/controls';
import { Icon } from '../components/Icon';
import { PlaylistSequenceEditor } from '../components/PlaylistSequenceEditor';
import { pickAudioFiles } from '../services/files';
import { styles } from '../theme/styles';
import { Palette } from '../theme/theme';
import { Playlist, Track } from '../types/music';
import { animateLayout } from '../utils/animateLayout';

const SelectedTrack = memo(function SelectedTrack({ c, track, onRemove, disabled }: {
  c: Palette; track: Track; onRemove: (id: string) => void; disabled: boolean;
}) {
  return <View style={[styles.row, { backgroundColor: c.surface, borderColor: c.line }]}>
    <Icon name="check" color={c.accent} size={20} />
    <Text style={[styles.rowTitle, styles.flex, { color: c.ink }]}>{track.name}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={'Remove ' + track.name} disabled={disabled}
      onPress={() => onRemove(track.id)} android_ripple={{ color: c.line, borderless: false }}
      style={[styles.button, local.remove, { backgroundColor: c.soft }]}>
      <Text style={[styles.rowTitle, { color: c.accent }]}>×</Text>
    </Pressable>
  </View>;
});

export const PlaylistEditorScreen = memo(function PlaylistEditorScreen({ c, existing, saving, onCancel, onSave, reduced, ready }: {
  c: Palette; existing?: Playlist; saving: boolean; reduced: boolean; ready: boolean;
  onCancel: () => void; onSave: (name: string, tracks: Track[]) => void;
}) {
  const [name, setName] = useState(existing?.name ?? '');
  const [tracks, setTracks] = useState<Track[]>(existing?.tracks ?? []);
  const [picking, setPicking] = useState(false);
  const [reordering, setReordering] = useState(false);
  const pickerInProgress = useRef(false);
  const nameInput = useRef<ComponentRef<typeof TextInput>>(null);
  const title = name.trim();
  const busy = picking || saving;

  useEffect(() => {
    if (ready && !existing) nameInput.current?.focus();
  }, [existing, ready]);

  async function addSongs() {
    if (!title || saving || pickerInProgress.current) return;
    pickerInProgress.current = true;
    setPicking(true);
    Keyboard.dismiss();
    try {
      const picked = await pickAudioFiles();
      if (picked.length) {
        animateLayout(reduced);
        setTracks(previous => [...new Map([...previous, ...picked].map(track => [track.id, track])).values()]);
      }
    } catch {
      Alert.alert('Could not add songs', 'Open Files again and select audio files stored on this phone.');
    } finally {
      pickerInProgress.current = false;
      setPicking(false);
    }
  }

  const removeTrack = useCallback((id: string) => {
    animateLayout(reduced);
    setTracks(previous => previous.filter(track => track.id !== id));
  }, [reduced]);

  return <View style={[styles.flex, styles.content]}>
    <FlatList data={tracks} style={styles.flex} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
      ListHeaderComponent={<View style={local.header}>
        <View style={styles.actions}>{renderButton(c, 'Cancel', onCancel, false, busy)}</View>
        {renderHeading(c, existing ? 'Edit playlist' : 'New playlist')}
        <View style={local.nameField}>
          <Text style={[styles.detail, { color: c.ink, fontWeight: '700' }]}>Playlist name</Text>
          <TextInput ref={nameInput} accessibilityLabel="Playlist name" placeholder="e.g. Morning favourites" placeholderTextColor={c.muted}
            value={name} onChangeText={setName} maxLength={80} editable={!busy}
            returnKeyType="done" style={[styles.input, { borderColor: c.line, color: c.ink, backgroundColor: c.surface }]} />
        </View>
        <View style={[styles.hero, local.picker, { backgroundColor: c.soft }]}>
          <Icon name="folder" size={25} color={c.accent} />
          <View style={local.pickerText}>
            <Text style={[styles.rowTitle, { color: c.ink }]}>Add songs</Text>
            <Text style={[styles.detail, { color: c.muted }]}>Open a folder in Files. Touch and hold a song to select several at once.</Text>
          </View>
          {renderButton(c, picking ? 'Opening Files…' : 'Choose files', () => void addSongs(), true, busy || !title)}
        </View>
        {tracks.length > 1 && <View style={styles.actions}>
          {renderButton(c, 'Reorder songs', () => { Keyboard.dismiss(); setReordering(true); }, false, busy)}
        </View>}
      </View>}
      keyExtractor={track => track.id}
      ListEmptyComponent={<Text style={[styles.detail, { color: c.muted }]}>Your selected songs will appear here.</Text>}
      renderItem={({ item }) => <SelectedTrack track={item} c={c} onRemove={removeTrack} disabled={busy} />} />
    <View style={[local.footer, { borderTopColor: c.line }]}>
      <Text accessibilityLiveRegion="polite" style={[styles.detail, styles.flex, { color: c.ink }]}>
        {tracks.length} {tracks.length === 1 ? 'song' : 'songs'}
      </Text>
      {renderButton(c, saving ? 'Saving…' : 'Save playlist', () => onSave(title, tracks),
        true, busy || !title || (!existing && tracks.length === 0))}
    </View>
    {reordering && <PlaylistSequenceEditor c={c} reduced={reduced} tracks={tracks}
      onCancel={() => setReordering(false)} onApply={ordered => { setTracks(ordered); setReordering(false); }} />}
  </View>;
});

const local = StyleSheet.create({
  header: { gap: 14, paddingBottom: 14 },
  nameField: { gap: 6 },
  picker: { padding: 14, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  pickerText: { flexGrow: 1, flexBasis: 180, gap: 2 },
  remove: { minWidth: 48, minHeight: 48, overflow: 'hidden' },
  footer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, paddingTop: 10, borderTopWidth: 1 },
});
