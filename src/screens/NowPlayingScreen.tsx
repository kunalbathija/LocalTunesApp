import React from 'react';
import { Palette } from '../theme/theme';
import { styles } from '../theme/styles';
import { renderButton } from '../components/controls';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Track } from '../types/music';
import { usePlayback } from '../hooks/usePlayback';
import { Icon, IconButton } from '../components/Icon';
import { NowPlayingArtwork } from '../components/NowPlayingArtwork';
import { MarqueeText } from '../components/MarqueeText';
import { time } from '../utils/time';

export function NowPlayingScreen({ c, track, playback, favorites, favorite, onBack, reduced }: { c: Palette; track: Track; playback: ReturnType<typeof usePlayback>; favorites: string[]; favorite: (track: Track) => void; onBack: () => void; reduced: boolean; }) {
  const button = renderButton.bind(null, c);
  const { status, trackMetadata } = playback;
  const title = trackMetadata?.title ?? track.name;
  const artist = trackMetadata?.artist;
  const album = trackMetadata?.album;
  const playlistName = playback.selection?.playlist.name;
  const [progressWidth, setProgressWidth] = useState(0);
  return <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.actions}>{button('< Back', () => onBack())}</View>
        <NowPlayingArtwork key={track.uri} c={c} artworkUri={trackMetadata?.artworkUri}
          playing={status.playing} reduced={reduced} />
        <View style={styles.playerHeading}>
          <Text style={[styles.detail, { color: c.accent }]}>{status.isBuffering ? 'Loading…' : status.playing ? 'Now playing' : 'Paused'}</Text>
          <MarqueeText text={title} reduced={reduced} heading style={[styles.playerTitle, { color: c.ink }]} />
          {!!artist && <MarqueeText text={artist} reduced={reduced} style={[styles.detail, { color: c.ink }]} />}
          {!!album && <MarqueeText text={album} reduced={reduced} style={[styles.detail, { color: c.muted }]} />}
          {!artist && !album && !!playlistName &&
            <MarqueeText text={playlistName} reduced={reduced} style={[styles.detail, { color: c.muted }]} />}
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
