import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SegmentedControl } from '../components/SegmentedControl';
import { renderButton, renderHeading } from '../components/controls';
import { styles } from '../theme/styles';
import { Palette, Theme } from '../theme/theme';
import { Playlist } from '../types/music';

const appearance = (['System', 'Light', 'Dark'] as const).map(value => ({ value, label: value }));

export function SettingsScreen({ c, theme, displayName, onSaveName, playlists, busy, remove, onBack, onTheme, onEdit, reduced }: {
  c: Palette; theme: Theme; displayName: string; onSaveName: (name: string) => Promise<boolean>; reduced: boolean;
  playlists: Playlist[]; busy: boolean;
  remove: (list: Playlist) => void; onBack: () => void; onTheme: (theme: Theme) => void;
  onEdit: (list: Playlist) => void;
}) {
  const [draftName, setDraftName] = useState<string>();
  const [savingName, setSavingName] = useState(false);
  const name = draftName ?? displayName;
  const cleanName = name.trim().replace(/\s+/g, ' ');
  const canSaveName = cleanName !== displayName && !savingName;

  async function saveName() {
    if (!canSaveName) return;
    setSavingName(true);
    try {
      if (await onSaveName(cleanName)) setDraftName(undefined);
    } finally {
      setSavingName(false);
    }
  }

  return <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <View style={styles.actions}>{renderButton(c, '‹ Home', onBack)}</View>
    {renderHeading(c, 'Settings')}
    <View style={[local.profile, { backgroundColor: c.surface, borderColor: c.line }]}>
      <Text style={[styles.section, { color: c.ink }]}>Profile</Text>
      <Text style={[styles.detail, { color: c.muted }]}>{displayName ? 'Display name' : 'What should we call you?'}</Text>
      <View style={local.nameRow}>
        <TextInput accessibilityLabel="Display name" placeholder="Your name" placeholderTextColor={c.muted}
          value={name} onChangeText={setDraftName} maxLength={40} autoCapitalize="words" autoCorrect={false}
          editable={!savingName} returnKeyType="done" onSubmitEditing={() => void saveName()}
          style={[styles.input, local.nameInput, { backgroundColor: c.bg, color: c.ink, borderColor: c.line }]} />
        {renderButton(c, savingName ? 'Saving…' : 'Save', () => void saveName(), true, !canSaveName, 'Save display name')}
      </View>
    </View>
    <Text style={[styles.section, { color: c.ink }]}>Appearance</Text>
    <SegmentedControl c={c} options={appearance} value={theme} onChange={onTheme} reduced={reduced} />
    {!!playlists.length && <Text style={[styles.section, { color: c.ink }]}>Manage playlists</Text>}
    {playlists.map(list => <View key={list.id} style={[styles.hero, { backgroundColor: c.surface }]}>
      <Text style={[styles.rowTitle, { color: c.ink }]}>{list.name}</Text>
      <View style={styles.actions}>
        {renderButton(c, 'Edit playlist', () => onEdit(list), false, busy)}
        {renderButton(c, 'Remove', () => remove(list), false, busy)}
      </View>
    </View>)}
    <Text style={[styles.detail, { color: c.muted, textAlign: 'center', marginVertical: 12 }]}>
      Developed by Kunal Bathija
    </Text>
  </ScrollView>;
}

const local = StyleSheet.create({
  profile: { padding: 16, borderWidth: StyleSheet.hairlineWidth, borderRadius: 22, gap: 8 },
  nameRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  nameInput: { flexGrow: 1, flexBasis: 160, minWidth: 0 },
});
