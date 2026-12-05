import { Fragment } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { renderButton, renderHeading } from '../components/controls';
import { styles } from '../theme/styles';
import { Palette, Theme } from '../theme/theme';
import { Playlist } from '../types/music';

export function SettingsScreen({ c, theme, playlists, busy, remove, onBack, onTheme, onEdit }: {
  c: Palette; theme: Theme; playlists: Playlist[]; busy: boolean;
  remove: (list: Playlist) => void; onBack: () => void; onTheme: (theme: Theme) => void;
  onEdit: (list: Playlist) => void;
}) {
  return <ScrollView contentContainerStyle={styles.content}>
    <View style={styles.actions}>{renderButton(c, '‹ Home', onBack)}</View>
    {renderHeading(c, 'Settings')}
    <Text style={[styles.section, { color: c.ink }]}>Appearance</Text>
    <View style={styles.actions}>
      {(['System', 'Light', 'Dark'] as const).map(value => <Fragment key={value}>
        {renderButton(c, value, () => onTheme(value), theme === value)}
      </Fragment>)}
    </View>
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
