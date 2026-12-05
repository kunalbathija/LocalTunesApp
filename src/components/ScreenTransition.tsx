import { ReactNode, useLayoutEffect, useMemo, useState } from 'react';
import { Animated, Easing, I18nManager, StyleSheet, View, useWindowDimensions } from 'react-native';

export function ScreenTransition<Page extends { key: string }>({ pages, animated, reduced, backgroundColor, renderPage }: {
  pages: Page[]; animated: boolean; reduced: boolean; backgroundColor: string;
  renderPage: (page: Page, active: boolean, settled: boolean) => ReactNode;
}) {
  const { width } = useWindowDimensions();
  const distance = I18nManager.isRTL ? -width : width;
  const [previous, setPrevious] = useState(pages);
  const [transition, setTransition] = useState<{ from: Page; moving: Page; back: boolean; progress: Animated.Value }>();
  const progress = transition?.progress;
  const translateX = useMemo(() => progress?.interpolate({ inputRange: [0, 1], outputRange: [0, distance] }), [distance, progress]);
  const current = pages[pages.length - 1];

  if (pages !== previous) {
    const from = previous[previous.length - 1];
    setPrevious(pages);
    if (animated && !reduced && from.key !== current.key) {
      const back = previous.some(page => page.key === current.key);
      const moving = back ? from : current;
      // Back can reverse the same slide before the incoming page settles.
      setTransition({ from, moving, back, progress: transition?.moving.key === moving.key
        ? transition.progress : new Animated.Value(back ? 0 : 1) });
    } else {
      setTransition(undefined);
    }
  }

  useLayoutEffect(() => {
    if (!transition || reduced) {
      if (transition) setTransition(undefined);
      return;
    }
    const { back, progress } = transition;
    const animation = Animated.timing(progress, {
      toValue: back ? 1 : 0, duration: back ? 245 : 285,
      easing: Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false,
    });
    animation.start(({ finished }) => {
      if (finished) setTransition(undefined);
    });
    return () => animation.stop();
  }, [reduced, transition]);

  const outgoing = transition?.from;
  const layers = [...pages];
  if (transition && outgoing && !layers.some(page => page.key === outgoing.key)) {
    layers.splice(transition.back ? layers.length : layers.length - 1, 0, outgoing);
  }
  return <View style={local.viewport}>
    {layers.map(page => {
      const active = page.key === current.key;
      const visible = active || page.key === outgoing?.key;
      return <Animated.View key={page.key} pointerEvents={active ? 'auto' : 'none'}
        accessibilityElementsHidden={!active} importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
        style={[StyleSheet.absoluteFill, { backgroundColor }, !visible && local.hidden,
          page.key === transition?.moving.key && translateX && { transform: [{ translateX }] }]}>
        {renderPage(page, active, active && !transition)}
      </Animated.View>;
    })}
  </View>;
}

const local = StyleSheet.create({
  viewport: { flex: 1, overflow: 'hidden' },
  hidden: { opacity: 0 },
});
