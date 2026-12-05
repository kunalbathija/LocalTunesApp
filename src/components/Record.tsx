import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { Palette } from '../theme/theme';
import { Icon } from './Icon';

const grooves = [0.94, 0.90, 0.86, 0.82, 0.78, 0.74, 0.70, 0.66, 0.62, 0.58, 0.54, 0.50];
const compactGrooves = [0.88, 0.74, 0.60];

export function Record({ c, playing, reduced, compact = false, diameter = 206 }: { c: Palette; playing: boolean; reduced: boolean; compact?: boolean; diameter?: number }) {
  const phase = useRef(new Animated.Value(0)).current;
  const position = useRef(0);
  const size = compact ? 46 : diameter;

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

  const disc = circle(size);
  return <View accessible={false} style={[disc, !compact && styles.shadow]}>
    <Animated.View style={[styles.disc, disc, { transform: [
      { rotate: phase.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) },
    ] }]}>
      {(compact ? compactGrooves : grooves).map(scale => <View key={scale} style={[styles.groove, circle(size * scale)]} />)}
      {!compact && <View style={[styles.highlight, circle(size * 0.96)]} />}
      <View style={[styles.label, circle(size * (compact ? 0.48 : 0.40)), compact && { backgroundColor: c.accent }]}>
        {compact ? <Icon name="note" color={c.onAccent} size={size * 0.26} /> : <>
          <View style={[styles.labelRing, circle(size * 0.34)]} />
          <Text accessible={false} allowFontScaling={false} style={[styles.signature, { fontSize: size * 0.20 }]}>K</Text>
        </>}
      </View>
    </Animated.View>
  </View>;
}

function circle(diameter: number) {
  return { width: diameter, height: diameter, borderRadius: diameter / 2 };
}

const styles = StyleSheet.create({
  shadow: {
    backgroundColor: '#211B19', elevation: 9, shadowColor: '#2B1711',
    shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.28, shadowRadius: 14,
  },
  disc: {
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
    backgroundColor: '#211B19', borderWidth: StyleSheet.hairlineWidth, borderColor: '#796252',
  },
  groove: {
    position: 'absolute', borderWidth: StyleSheet.hairlineWidth, borderColor: '#F5D4B426',
    borderTopColor: '#F5D4B442', borderBottomColor: '#080605', transform: [{ rotate: '-35deg' }],
  },
  highlight: {
    position: 'absolute', borderWidth: 1, borderColor: 'transparent',
    borderTopColor: '#F8D5B383', transform: [{ rotate: '-35deg' }],
  },
  label: {
    alignItems: 'center', justifyContent: 'center', backgroundColor: '#702E21',
    borderWidth: 1, borderColor: '#C1855B',
  },
  labelRing: { position: 'absolute', borderWidth: StyleSheet.hairlineWidth, borderColor: '#E2AF7B8C' },
  signature: { color: '#F9E4C9', fontFamily: 'serif', fontWeight: '500', includeFontPadding: false },
});
