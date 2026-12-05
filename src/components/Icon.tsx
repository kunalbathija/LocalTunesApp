import { Image, Pressable } from 'react-native';
import { Palette } from '../theme/theme';
import { styles } from '../theme/styles';

const glyphs = {
  heart: require('../../assets/icons/heart.png'),
  'heart-filled': require('../../assets/icons/heart-filled.png'),
  play: require('../../assets/icons/play.png'),
  pause: require('../../assets/icons/pause.png'),
  next: require('../../assets/icons/next.png'),
  previous: require('../../assets/icons/previous.png'),
  check: require('../../assets/icons/check.png'),
  chevron: require('../../assets/icons/chevron.png'),
  folder: require('../../assets/icons/folder.png'),
  playlist: require('../../assets/icons/playlist.png'),
  note: require('../../assets/icons/note.png'),
};

type Glyph = keyof typeof glyphs;

export function Icon({ name, color, size = 22 }: { name: Glyph; color: string; size?: number }) {
  return <Image accessible={false} source={glyphs[name]} style={{ width: size, height: size, tintColor: color }} />;
}

export function IconButton({ name, label, onPress, c, primary = false, quiet = false, selected }: {
  name: Glyph; label: string; onPress: () => void; c: Palette; primary?: boolean; quiet?: boolean; selected?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }}
    onPress={onPress} style={({ pressed }) => [styles.button, {
      backgroundColor: primary ? c.accent : quiet ? 'transparent' : c.soft, opacity: pressed ? 0.76 : 1,
    }]}>
    <Icon name={name} color={primary ? c.onAccent : c.accent} />
  </Pressable>;
}
