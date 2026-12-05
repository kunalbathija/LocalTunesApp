import { ReactNode, useCallback, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions } from 'react-native';

export type PlayerDrag = {
  enabled: boolean;
  onMove: (distance: number) => void;
  onEnd: (distance: number, velocity: number) => void;
};

export function PlayerTransition({ visible, reduced, backgroundColor, onOpened, onClose, onClosed, children }: {
  visible: boolean; reduced: boolean; backgroundColor: string;
  onOpened: () => void; onClose: () => void; onClosed: () => void; children: (drag: PlayerDrag) => ReactNode;
}) {
  const { height } = useWindowDimensions();
  const offset = useRef(new Animated.Value(1)).current;
  const translateY = useMemo(() => offset.interpolate({ inputRange: [0, 1], outputRange: [0, height] }), [height, offset]);
  const snapBack = useRef<Animated.CompositeAnimation | undefined>(undefined);
  const releaseVelocity = useRef(0);
  const mounted = useRef(visible);
  const [present, setPresent] = useState(visible);
  const [ready, setReady] = useState(false);
  const notifyOpened = useEffectEvent(onOpened);
  const notifyClosed = useEffectEvent(onClosed);

  useLayoutEffect(() => {
    setReady(false);
    snapBack.current?.stop();
    snapBack.current = undefined;
    if (visible) {
      mounted.current = true;
      setPresent(true);
    }
    if (!mounted.current) return;

    function finish() {
      if (visible) {
        notifyOpened();
        setReady(true);
      } else {
        mounted.current = false;
        setPresent(false);
        notifyClosed();
      }
    }
    if (reduced) {
      offset.setValue(visible ? 0 : 1);
      finish();
      return;
    }

    const animation = Animated.timing(offset, {
      toValue: visible ? 0 : 1,
      duration: visible ? 320 : releaseVelocity.current > 0.9 ? 200 : 275,
      easing: Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false,
    });
    releaseVelocity.current = 0;
    animation.start(({ finished }) => {
      if (finished) finish();
    });
    return () => animation.stop();
  }, [offset, reduced, visible]);

  const onMove = useCallback((distance: number) => {
    if (reduced) return;
    snapBack.current?.stop();
    snapBack.current = undefined;
    offset.setValue(Math.min(1, Math.max(0, distance / height)));
  }, [height, offset, reduced]);

  const onEnd = useCallback((distance: number, velocity: number) => {
    if (distance >= Math.min(140, height * 0.2) || (distance > 22 && velocity > 0.65)) {
      releaseVelocity.current = velocity;
      onClose();
    } else if (!reduced) {
      snapBack.current = Animated.spring(offset, {
        toValue: 0, velocity: velocity * 1000 / height, speed: 18, bounciness: 0,
        overshootClamping: true, useNativeDriver: true, isInteraction: false,
      });
      snapBack.current.start();
    }
  }, [height, offset, onClose, reduced]);

  if (!visible && !present) return null;
  return <Animated.View pointerEvents={visible ? 'auto' : 'none'}
    accessibilityElementsHidden={!visible} importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
    accessibilityViewIsModal={visible}
    style={[StyleSheet.absoluteFill, { backgroundColor, transform: [{ translateY }] }]}>
    {children({ enabled: visible && ready, onMove, onEnd })}
  </Animated.View>;
}
