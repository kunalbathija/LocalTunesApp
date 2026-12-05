import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Animated, I18nManager, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { Palette } from '../theme/theme';
import { ArtworkThumbnail } from './ArtworkThumbnail';
import { Record } from './Record';

const dotStep = I18nManager.isRTL ? -16 : 16;

export function NowPlayingArtwork({ c, artworkUri, playing, reduced, maxWidth }: {
  c: Palette; artworkUri?: string; playing: boolean; reduced: boolean; maxWidth: number;
}) {
  const pager = useRef<ComponentRef<typeof Animated.ScrollView>>(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  const onScroll = useMemo(() => Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }],
    { useNativeDriver: true }), [scrollX]);
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);
  const [failedUri, setFailedUri] = useState<string>();
  const cover = artworkUri && artworkUri !== failedUri ? artworkUri : undefined;
  const canPage = !!cover && width > 0;
  const artworkSize = Math.min(300, width * 0.9);

  useEffect(() => {
    if (!canPage) {
      setPage(0);
      scrollX.setValue(0);
    }
  }, [canPage, scrollX]);

  function updatePage(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const offset = Math.abs(event.nativeEvent.contentOffset.x);
    setPage(offset >= width / 2 ? 1 : 0);
  }

  function switchPage() {
    const next = 1 - page;
    pager.current?.scrollTo({ x: next * width, animated: !reduced });
    setPage(next);
  }

  return <View style={local.group}>
    <View style={[local.frame, { maxWidth }]}
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      accessible={canPage}
      accessibilityRole={canPage ? 'adjustable' : undefined}
      accessibilityLabel={canPage ? 'Now playing artwork' : undefined}
      accessibilityHint={canPage ? 'Swipe horizontally to change artwork' : undefined}
      accessibilityValue={canPage ? { text: page === 0 ? 'Cover art, page 1 of 2' : 'Spinning record, page 2 of 2' } : undefined}
      accessibilityActions={canPage ? [{ name: page === 0 ? 'increment' : 'decrement', label: page === 0 ? 'Show spinning record' : 'Show cover art' }] : undefined}
      onAccessibilityAction={canPage ? switchPage : undefined}>
      {canPage ? <Animated.ScrollView ref={pager} horizontal pagingEnabled
        showsHorizontalScrollIndicator={false} bounces={false} overScrollMode="never"
        onScroll={onScroll} onScrollEndDrag={updatePage} onMomentumScrollEnd={updatePage} scrollEventThrottle={16}
        importantForAccessibility="no-hide-descendants"
        style={StyleSheet.absoluteFill}>
        <View style={[local.page, { width }]}>
          <ArtworkThumbnail c={c} uri={cover} size={artworkSize} raised onError={() => setFailedUri(cover)} />
        </View>
        <View style={[local.page, { width }]}>
          <Record c={c} diameter={artworkSize} playing={playing && page === 1} reduced={reduced} />
        </View>
      </Animated.ScrollView> : !cover && width > 0 && <Record c={c} diameter={artworkSize} playing={playing} reduced={reduced} />}
    </View>
    <View style={local.indicators} accessible={false} importantForAccessibility="no-hide-descendants">
      {canPage && <View style={local.dotTrack}>
        <View style={[local.dot, { backgroundColor: c.line }]} />
        <View style={[local.dot, { backgroundColor: c.line }]} />
        <Animated.View style={[local.activeDot, { backgroundColor: c.accent, transform: [{
          translateX: reduced ? page * dotStep : scrollX.interpolate({
            inputRange: [-width, 0, width], outputRange: [dotStep, 0, dotStep], extrapolate: 'clamp',
          }),
        }] }]} />
      </View>}
    </View>
  </View>;
}

const local = StyleSheet.create({
  group: { alignItems: 'center', gap: 4 },
  frame: {
    width: '100%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center',
  },
  page: { height: '100%', alignItems: 'center', justifyContent: 'center' },
  indicators: { height: 16, justifyContent: 'center' },
  dotTrack: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  activeDot: { position: 'absolute', start: 0, top: 0, width: 14, height: 6, borderRadius: 3 },
});
