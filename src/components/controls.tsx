import { Pressable, Text, View } from 'react-native';
import { Palette } from '../theme/theme';
import { styles } from '../theme/styles';

export function renderButton(c: Palette, label: string, onPress: () => void, primary = false, disabled = false, accessibilityLabel = label) {
    return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} disabled={disabled}
      onPress={onPress} android_ripple={{ color: primary ? '#FFFFFF28' : c.line, foreground: true }}
      style={({ pressed }) => [styles.button, {
        backgroundColor: primary ? c.accent : c.soft, opacity: disabled ? 0.45 : pressed ? 0.92 : 1, overflow: 'hidden',
      }]}>
      <Text style={{ color: primary ? c.onAccent : c.accent, fontSize: 16, fontWeight: '700' }}>{label}</Text>
    </Pressable>;
  }

export function renderHeading(c: Palette, title: string, subtitle?: string) {
    return <View style={styles.heading}>
      <Text accessibilityRole="header" style={[styles.title, { color: c.ink }]}>{title}</Text>
      {!!subtitle && <Text style={[styles.detail, { color: c.muted }]}>{subtitle}</Text>}
    </View>;
  }
