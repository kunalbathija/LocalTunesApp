import React from 'react';
import { Palette } from '../theme/theme';
import { styles } from '../theme/styles';
import { renderButton } from '../components/controls';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Track } from '../types/music';
import { usePlayback } from '../hooks/usePlayback';
import { Icon, IconButton } from '../components/Icon';
import { Record } from '../components/Record';
import { time } from '../utils/time';

export function NowPlayingScreen({ c, track, playback, favorites, favorite, onBack, reduced }: { c: Palette; track: Track; playback: ReturnType<typeof usePlayback>; favorites: string[]; favorite: (track: Track) => void; onBack: () => void; reduced: boolean; }) {
  const button = renderButton.bind(null, c);
  const { status } = playback;
  const [progressWidth, setProgressWidth] = useState(0);
  return <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.actions}>{button('< Back', () => onBack())}</View>
        <View style={[styles.art, { backgroundColor: c.soft }]}>
          <Record c={c} playing={status.playing} reduced={reduced} />
        </View>
        <View style={styles.playerHeading}>
          <Text style={[styles.detail, { color: c.accent }]}>{status.isBuffering ? 'Loading…' : status.playing ? 'Now playing' : 'Paused'}</Text>
          <Text accessibilityRole="header" style={[styles.playerTitle, { color: c.ink }]}>{track.name}</Text>
          <Text style={[styles.detail, { color: c.muted }]}>{playback.selection?.playlist.name}</Text>
        </View>
        <Pressable accessibilityRole="adjustable" accessibilityLabel="Track position"
          accessibilityActions={[{ name: 'increment', label: 'Forward 15 seconds' }, { name: 'decrement', label: 'Back 15 seconds' }]}
          onAccessibilityAction={event => void playback.seek(status.currentTime + (event.nativeEvent.actionName === 'increment' ? 15 : -15))}
          onPress={event => {
            const width = progressWidth;
            if (width > 0) void playback.seek(status.duration * event.nativeEvent.locationX / width);
          }} onLayout={event => { setProgressWidth(event.nativeEvent.layout.width); }}
          style={styles.scrub}>
          <View pointerEvents="none" style={[styles.progress, { backgroundColor: c.soft }]}>
            <View style={{ height: '100%', backgroundColor: c.accent, width: status.duration > 0 ? progressWidth * Math.min(1, Math.max(0, status.currentTime / status.duration)) : 0 }} />
          </View>
        </Pressable>
        <View style={styles.spread}>
          <Text style={{ color: c.muted }}>{time(status.currentTime)}</Text>
          <Text style={{ color: c.muted }}>{time(status.duration)}</Text>
        </View>
        <View style={styles.controls}>
          <IconButton name="previous" label="Previous track" c={c} onPress={() => playback.skip(-1)} />
          <Pressable accessibilityRole="button" accessibilityLabel={status.playing ? 'Pause' : 'Play'}
            onPress={playback.toggle} style={({ pressed }) => [styles.playButton, { backgroundColor: c.accent, opacity: pressed ? 0.82 : 1 }]}>
            <Icon name={status.playing ? 'pause' : 'play'} color={c.onAccent} size={32} />
          </Pressable>
          <IconButton name="next" label="Next track" c={c} onPress={() => playback.skip(1)} />
        </View>
        <View style={styles.controls}>
          <IconButton name={favorites.includes(track.id) ? 'heart-filled' : 'heart'} c={c}
            selected={favorites.includes(track.id)}
            label={favorites.includes(track.id) ? 'Remove from favorites' : 'Add to favorites'} onPress={() => favorite(track)} />
          {button('Repeat ' + (playback.repeat === 'none' ? 'off' : playback.repeat), () =>
            playback.setRepeat(playback.repeat === 'none' ? 'all' : playback.repeat === 'all' ? 'one' : 'none'))}
        </View>
        {!!playback.error && <Text accessibilityLiveRegion="polite" style={[styles.detail, { color: c.accent }]}>{playback.error}</Text>}
      </ScrollView>;
}
