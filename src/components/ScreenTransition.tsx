import { PropsWithChildren, useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';

export function ScreenTransition({ children, reduced, distance = 7 }: PropsWithChildren<{ reduced: boolean; distance?: number }>) {
  const progress = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) {
      progress.setValue(1);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: 1, duration: 210, easing: Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false,
    });
    animation.start();
    return () => animation.stop();
  }, [progress, reduced]);
  return <Animated.View style={{ flex: 1, opacity: progress, transform: [
    { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) },
  ] }}>{children}</Animated.View>;
}
