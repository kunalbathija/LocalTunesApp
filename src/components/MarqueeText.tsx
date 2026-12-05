import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';

const GAP = 36;
const SPEED = 32;

export function MarqueeText({ text, style, reduced, heading = false }: {
  text: string; style?: StyleProp<TextStyle>; reduced: boolean; heading?: boolean;
}) {
  const label = text.replace(/\s+/g, ' ').trim();
  const [viewportWidth, setViewportWidth] = useState(0);
  const [measured, setMeasured] = useState({ label: '', width: 0 });
  const translateX = useRef(new Animated.Value(0)).current;
  const textWidth = measured.label === label ? measured.width : 0;
  const shouldScroll = !reduced && viewportWidth > 0 && textWidth > viewportWidth + 1;
  const distance = textWidth + GAP;

  useEffect(() => {
    translateX.setValue(0);
    if (!shouldScroll) return;
    const animation = Animated.loop(Animated.sequence([
      Animated.delay(1100),
      Animated.timing(translateX, {
        toValue: -distance,
        duration: (distance / SPEED) * 1000,
        easing: Easing.linear,
        useNativeDriver: true,
        isInteraction: false,
      }),
    ]));
    animation.start();
    return () => animation.stop();
  }, [distance, label, shouldScroll, translateX]);

  return <View accessible accessibilityLabel={label} accessibilityRole={heading ? 'header' : undefined}
    style={local.viewport} onLayout={event => setViewportWidth(event.nativeEvent.layout.width)}>
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Text numberOfLines={1} style={[style, local.center, shouldScroll && local.hidden]}>{label}</Text>
      {!reduced && <ScrollView horizontal scrollEnabled={false} showsHorizontalScrollIndicator={false}
        style={local.measure} pointerEvents="none">
        <Text numberOfLines={1} style={[style, local.line]} onLayout={event => {
          const width = Math.ceil(event.nativeEvent.layout.width);
          setMeasured(previous => previous.label === label && previous.width === width ? previous : { label, width });
        }}>{label}</Text>
      </ScrollView>}
      {shouldScroll && <Animated.View pointerEvents="none" style={[
        local.lane, { width: distance + textWidth, transform: [{ translateX }] },
      ]}>
        <Text numberOfLines={1} style={[style, local.line, { width: textWidth, marginRight: GAP }]}>{label}</Text>
        <Text numberOfLines={1} style={[style, local.line, { width: textWidth }]}>{label}</Text>
      </Animated.View>}
    </View>
  </View>;
}

const local = StyleSheet.create({
  viewport: { alignSelf: 'stretch', overflow: 'hidden' },
  center: { textAlign: 'center' },
  line: { flexShrink: 0, textAlign: 'left' },
  hidden: { opacity: 0 },
  measure: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, opacity: 0 },
  lane: { position: 'absolute', top: 0, left: 0, flexDirection: 'row', direction: 'ltr' },
});
