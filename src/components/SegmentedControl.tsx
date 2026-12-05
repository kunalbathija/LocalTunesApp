import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, I18nManager, Pressable, StyleSheet, Text, View } from 'react-native';
import { Palette } from '../theme/theme';

const padding = 4;
const gap = 3;

export function SegmentedControl<T extends string | number>({ c, options, value, onChange, reduced }: {
  c: Palette; options: readonly { value: T; label: string }[]; value: T; onChange: (value: T) => void; reduced: boolean;
}) {
  const [width, setWidth] = useState(0);
  const selectedIndex = Math.max(0, options.findIndex(option => option.value === value));
  const position = useRef(new Animated.Value(selectedIndex)).current;
  const segmentWidth = (width - 2 * padding - (options.length - 1) * gap) / options.length;
  const step = (segmentWidth + gap) * (I18nManager.isRTL ? -1 : 1);

  useEffect(() => {
    if (reduced) {
      position.setValue(selectedIndex);
      return;
    }
    const animation = Animated.timing(position, {
      toValue: selectedIndex, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false,
    });
    animation.start();
    return () => animation.stop();
  }, [position, reduced, selectedIndex]);

  return <View style={[local.segments, { backgroundColor: c.soft }]}
    onLayout={event => setWidth(event.nativeEvent.layout.width)}>
    {segmentWidth > 0 && <Animated.View pointerEvents="none" style={[local.selection, {
      backgroundColor: c.surface, width: segmentWidth, transform: [{ translateX: reduced ? selectedIndex * step
        : position.interpolate({ inputRange: [0, 1], outputRange: [0, step] }) }],
    }]} />}
    {options.map(option => {
      const selected = option.value === value;
      return <Pressable key={option.value} accessibilityRole="button" accessibilityState={{ selected }}
        onPress={() => { if (!selected) onChange(option.value); }} style={({ pressed }) => [local.segment,
          selected && segmentWidth <= 0 && { backgroundColor: c.surface }, { opacity: pressed ? 0.75 : 1 }]}>
        <Text style={[local.label, { color: selected ? c.ink : c.muted }]}>{option.label}</Text>
      </Pressable>;
    })}
  </View>;
}

const local = StyleSheet.create({
  segments: { flexDirection: 'row', padding, gap, borderRadius: 14 },
  selection: { position: 'absolute', start: padding, top: padding, bottom: padding, borderRadius: 11 },
  segment: { flex: 1, minWidth: 0, minHeight: 44, borderRadius: 11, justifyContent: 'center', paddingHorizontal: 3, paddingVertical: 5 },
  label: { fontSize: 14, fontWeight: '600', textAlign: 'center' },
});
