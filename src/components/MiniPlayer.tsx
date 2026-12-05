import React from 'react';
import { Palette } from '../theme/theme';
import { styles } from '../theme/styles';
import { IconButton } from './Icon';
import { Pressable, Text, View } from 'react-native';
import { Track } from '../types/music';
import { usePlayback } from '../hooks/usePlayback';
import { Record } from './Record';

export function MiniPlayer({ c, track, playback, openPlayer, reduced }: { c: Palette; track: Track; playback: ReturnType<typeof usePlayback>; openPlayer: () => void; reduced: boolean; }) {

  const { status } = playback;
  return <View style={[styles.mini, { backgroundColor: c.surface, borderColor: c.line }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Open now playing" onPress={openPlayer} style={styles.trackRow}>
          <Record c={c} compact playing={status.playing} reduced={reduced} />
          <View style={styles.flex}>
            <Text numberOfLines={1} style={[styles.rowTitle, { color: c.ink }]}>{track.name}</Text>
            <Text numberOfLines={1} style={[styles.detail, { color: c.muted }]}>{playback.selection?.playlist.name}</Text>
          </View>
        </Pressable>
        <IconButton name={status.playing ? 'pause' : 'play'} label={status.playing ? 'Pause' : 'Play'} c={c} primary onPress={playback.toggle} />
        <IconButton name="next" label="Next track" c={c} onPress={() => playback.skip(1)} />
      </View>;
}
