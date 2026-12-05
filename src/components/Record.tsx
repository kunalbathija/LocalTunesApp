import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { Palette } from '../theme/theme';
import { Icon } from './Icon';

export function Record({ c, playing, reduced, compact = false }: { c: Palette; playing: boolean; reduced: boolean; compact?: boolean }) {
  const phase = useRef(new Animated.Value(0)).current;
  const position = useRef(0);
  const size = compact ? 46 : 206;

  useEffect(() => {
    if (!playing || reduced) return;
    let active = true;
    let animation: Animated.CompositeAnimation;
    function spin() {
      animation = Animated.timing(phase, {
        toValue: 1,
        duration: Math.max(1, 9000 * (1 - position.current)),
        easing: Easing.linear,
        useNativeDriver: true,
        isInteraction: false,
      });
      animation.start(({ finished }) => {
        if (!active || !finished) return;
        position.current = 0;
        phase.setValue(0);
        spin();
      });
    }
    spin();
    return () => {
      active = false;
      animation.stop();
      phase.stopAnimation(value => { position.current = value; });
    };
  }, [phase, playing, reduced]);

  return <Animated.View accessible={false} style={[styles.disc, { backgroundColor: c.surface, width: size, height: size, borderRadius: size / 2, transform: [
    { rotate: phase.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) },
  ] }]}>
    {[0.92, 0.78, 0.66].map(scale => <View key={scale} style={[styles.groove, { borderColor: c.accent, width: size * scale, height: size * scale, borderRadius: size / 2 }]} />)}
    <View style={[styles.label, { backgroundColor: c.accent, width: size * 0.49, height: size * 0.49, borderRadius: size / 2 }]}>
      <Icon name="note" color={c.onAccent} size={size * 0.27} />
    </View>
    {compact
      ? <View style={[styles.marker, { backgroundColor: c.accent }]} />
      : <Text accessible={false} allowFontScaling={false} style={[styles.signature, { color: c.accent }]}>K</Text>}
  </Animated.View>;
}

const styles = StyleSheet.create({
  disc: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  groove: { position: 'absolute', borderWidth: StyleSheet.hairlineWidth },
  label: { alignItems: 'center', justifyContent: 'center' },
  marker: { position: 'absolute', top: '15%', left: '27%', width: '8%', height: '8%', borderRadius: 20 },
  signature: { position: 'absolute', bottom: 8, fontSize: 11, fontWeight: '800', includeFontPadding: false },
});
