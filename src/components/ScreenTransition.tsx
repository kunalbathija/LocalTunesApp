import { PropsWithChildren, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';

type TransitionProps = PropsWithChildren<{
  reduced: boolean; distance?: number; visible?: boolean; overlay?: boolean; backgroundColor?: string;
}>;

export function ScreenTransition({ children, reduced, distance = 7, visible = true, overlay = false, backgroundColor }: TransitionProps) {
  const progress = useRef(new Animated.Value(visible && reduced ? 1 : 0)).current;
  const [present, setPresent] = useState(visible);

  useLayoutEffect(() => {
    if (visible) setPresent(true);
    if (reduced) {
      progress.setValue(visible ? 1 : 0);
      if (!visible) setPresent(false);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: visible ? 1 : 0, duration: visible ? 220 : 190,
      easing: Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false,
    });
    animation.start(({ finished }) => {
      if (finished && !visible) setPresent(false);
    });
    return () => animation.stop();
  }, [progress, reduced, visible]);

  if (!visible && (reduced || !present)) return null;
  const opacity = reduced ? 1 : overlay ? progress : progress.interpolate({ inputRange: [0, 1], outputRange: [0.82, 1] });
  return <Animated.View pointerEvents={visible ? 'auto' : 'none'} accessibilityElementsHidden={!visible}
    importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'} accessibilityViewIsModal={overlay && visible}
    style={[overlay ? StyleSheet.absoluteFill : { flex: 1 }, { backgroundColor, opacity, transform: [
      { translateY: reduced ? 0 : progress.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) },
    ] }]}>{children}</Animated.View>;
}
