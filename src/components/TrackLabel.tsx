import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTrackMetadata } from '../hooks/useTrackMetadata';
import { Palette } from '../theme/theme';
import { Track } from '../types/music';
import { ArtworkThumbnail } from './ArtworkThumbnail';
import { Icon } from './Icon';

export const TrackLabel = memo(function TrackLabel({ track, c, playing }: {
  track: Track; c: Palette; playing: boolean;
}) {
  const metadata = useTrackMetadata(track.uri);
  const title = (metadata?.title ?? track.name).replace(/\s+/g, ' ').trim();
  const artist = metadata?.artist?.replace(/\s+/g, ' ').trim();

  return <>
    <ArtworkThumbnail c={c} uri={metadata?.artworkUri} size={44}>
      {playing && <View style={[local.playing, { backgroundColor: c.accent }]}>
        <Icon name="note" color={c.onAccent} size={12} />
      </View>}
    </ArtworkThumbnail>
    <View style={local.labels}>
      <Text numberOfLines={1} style={[local.title, { color: c.ink }]}>{title}</Text>
      <Text numberOfLines={1} accessible={!!artist} style={[local.artist, { color: c.muted }]}>{artist || ' '}</Text>
    </View>
  </>;
});

const local = StyleSheet.create({
  playing: { position: 'absolute', bottom: 3, right: 3, width: 17, height: 17, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  labels: { flex: 1, minWidth: 0 },
  title: { fontSize: 16, lineHeight: 21, fontWeight: '600' },
  artist: { fontSize: 13, lineHeight: 18 },
});
