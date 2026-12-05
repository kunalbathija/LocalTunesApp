import { useState, type ReactNode } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Palette } from '../theme/theme';
import { Icon } from './Icon';

export function ArtworkThumbnail({ c, uri, size, raised, fallback, onError, children }: {
  c: Palette; uri?: string; size: number; raised?: boolean; fallback?: ReactNode;
  onError?: () => void; children?: ReactNode;
}) {
  const [failedUri, setFailedUri] = useState<string>();
  const cover = uri && uri !== failedUri ? uri : undefined;
  const borderRadius = Math.min(22, Math.round(size * 0.19));

  return <View importantForAccessibility="no-hide-descendants" style={[
    local.tile, raised && local.raised, { width: size, height: size, borderRadius, backgroundColor: c.soft },
  ]}>
    {cover ? <Image accessible={false} source={{ uri: cover }} resizeMode="cover" fadeDuration={0}
      style={[StyleSheet.absoluteFill, { borderRadius }]}
      onError={() => { setFailedUri(cover); onError?.(); }} />
      : fallback ?? <Icon name="note" color={c.accent} size={Math.round(size * 0.43)} />}
    {children}
  </View>;
}

const local = StyleSheet.create({
  tile: { flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
  raised: {
    elevation: 7, shadowColor: '#261610', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.2, shadowRadius: 12,
  },
});
