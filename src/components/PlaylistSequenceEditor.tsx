import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Animated, FlatList, Modal, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { Icon } from './Icon';
import { renderButton, renderHeading } from './controls';
import { styles } from '../theme/styles';
import { Palette } from '../theme/theme';
import { Track } from '../types/music';
import { animateLayout } from '../utils/animateLayout';
import { moveTrack } from '../utils/playlistOrder';

const ROW_HEIGHT = 68;
const HOLD_MS = 300;
const EDGE = 52;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));

type Gesture = { from: number; startY: number; y: number; grab: number; to: number; dragging: boolean };

export function PlaylistSequenceEditor({ c, tracks, initialIndex = 0, onCancel, onApply, reduced }: {
  c: Palette; tracks: Track[]; initialIndex?: number; onCancel: () => void; onApply: (ordered: Track[]) => void | Promise<void>;
  reduced: boolean;
}) {
  const [ordered, setOrdered] = useState(tracks);
  const [selected, setSelected] = useState(initialIndex);
  const [drag, setDrag] = useState<{ from: number; to: number }>();
  const [applying, setApplying] = useState(false);
  const saveInProgress = useRef(false);
  const list = useRef<FlatList<Track>>(null);
  const viewport = useRef<ComponentRef<typeof View>>(null);
  const viewportY = useRef(0);
  const height = useRef(0);
  const offset = useRef(0);
  const gesture = useRef<Gesture | null>(null);
  const hold = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const scroll = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const overlayY = useRef(new Animated.Value(0)).current;

  useEffect(() => () => {
    clearTimeout(hold.current);
    clearInterval(scroll.current);
  }, []);

  function move(from: number, to: number) {
    if (saveInProgress.current || from === to || to < 0 || to >= ordered.length) return;
    animateLayout(reduced);
    setOrdered(moveTrack(ordered, from, to));
    setSelected(to);
    const top = to * ROW_HEIGHT;
    if (top < offset.current || top + ROW_HEIGHT > offset.current + height.current) {
      list.current?.scrollToIndex({ index: to, viewPosition: 0.5, animated: !reduced });
    }
  }

  function position(active: Gesture) {
    const localY = active.y - viewportY.current;
    const top = clamp(localY - active.grab, 0, Math.max(0, height.current - ROW_HEIGHT));
    overlayY.setValue(top);
    const target = clamp(Math.round((top + offset.current) / ROW_HEIGHT), 0, ordered.length - 1);
    if (target !== active.to) {
      active.to = target;
      setDrag({ from: active.from, to: target });
    }
  }

  function begin(event: GestureResponderEvent) {
    if (saveInProgress.current) return;
    const y = event.nativeEvent.pageY;
    viewport.current?.measure((_x, _y, _width, measuredHeight, _pageX, pageY) => {
      viewportY.current = pageY;
      height.current = measuredHeight;
    });
    const listY = y - viewportY.current + offset.current;
    const index = Math.floor(listY / ROW_HEIGHT);
    if (index < 0 || index >= ordered.length) return;
    const active: Gesture = { from: index, startY: y, y, grab: listY - index * ROW_HEIGHT, to: index, dragging: false };
    gesture.current = active;
    hold.current = setTimeout(() => {
      if (gesture.current !== active) return;
      active.dragging = true;
      setSelected(index);
      position(active);
      setDrag({ from: index, to: active.to });
      scroll.current = setInterval(() => {
        const localY = active.y - viewportY.current;
        const speed = localY < EDGE ? -12 : localY > height.current - EDGE ? 12 : 0;
        if (!speed) return;
        const next = clamp(offset.current + speed, 0, Math.max(0, ordered.length * ROW_HEIGHT - height.current));
        if (next === offset.current) return;
        offset.current = next;
        list.current?.scrollToOffset({ offset: next, animated: false });
        position(active);
      }, 28);
    }, HOLD_MS);
  }

  function update(event: GestureResponderEvent) {
    const active = gesture.current;
    if (!active) return;
    active.y = event.nativeEvent.pageY;
    if (active.dragging) position(active);
    else if (Math.abs(active.y - active.startY) > 12) {
      clearTimeout(hold.current);
      gesture.current = null;
    }
  }

  function finish(apply: boolean) {
    clearTimeout(hold.current);
    clearInterval(scroll.current);
    const active = gesture.current;
    gesture.current = null;
    setDrag(undefined);
    if (!active || !apply) return;
    if (active.dragging) move(active.from, active.to);
    else setSelected(active.from);
  }

  async function applyOrder() {
    if (saveInProgress.current) return;
    saveInProgress.current = true;
    setApplying(true);
    try {
      await onApply(ordered);
    } finally {
      saveInProgress.current = false;
      setApplying(false);
    }
  }

  return <Modal visible animationType={reduced ? 'none' : 'fade'} onRequestClose={() => { if (!applying) onCancel(); }}>
    <View style={[styles.safe, styles.content, { backgroundColor: c.bg }]}>
      <View style={styles.actions}>
        {renderButton(c, 'Cancel', onCancel, false, applying)}
        {renderButton(c, applying ? 'Saving…' : 'Done', () => void applyOrder(), true, !!drag || applying)}
      </View>
      {renderHeading(c, 'Reorder songs', 'Hold a song and drag it to a new position.')}
      <View style={local.viewport} ref={viewport} collapsable={false}
        onLayout={() => viewport.current?.measure((_x, _y, _width, h, _pageX, y) => {
          viewportY.current = y;
          height.current = h;
        })}
        onStartShouldSetResponderCapture={() => !applying} onResponderGrant={begin} onResponderMove={update}
        onResponderTerminationRequest={() => !gesture.current?.dragging}
        onResponderTerminate={() => finish(false)} onResponderRelease={() => finish(true)}>
        <FlatList ref={list} data={ordered} keyExtractor={item => item.id} scrollEnabled={!drag}
          initialScrollIndex={initialIndex}
          getItemLayout={(_data, index) => ({ index, length: ROW_HEIGHT, offset: ROW_HEIGHT * index })}
          onScroll={event => { offset.current = event.nativeEvent.contentOffset.y; }}
          scrollEventThrottle={16}
          renderItem={({ item, index }) => {
            const active = (drag?.to ?? selected) === index;
            return <View style={local.slot} accessible accessibilityLabel={item.name + ', position ' + (index + 1)}
              accessibilityState={{ selected: active }}
              accessibilityActions={[{ name: 'moveUp', label: 'Move up' }, { name: 'moveDown', label: 'Move down' }]}
              onAccessibilityAction={event => move(index, index + (event.nativeEvent.actionName === 'moveUp' ? -1 : 1))}>
              <View style={[local.row, { borderColor: active ? c.accent : c.line, backgroundColor: active ? c.soft : c.surface,
                opacity: drag?.from === index ? 0.35 : 1 }]}>
                <Text style={[styles.detail, { color: c.muted }]}>{index + 1}</Text>
                <Text numberOfLines={2} style={[styles.rowTitle, styles.flex, { color: c.ink }]}>{item.name}</Text>
                <Icon name="playlist" color={c.accent} />
              </View>
            </View>;
          }} />
        {drag && <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants"
          style={[local.overlay, local.row, { transform: [{ translateY: overlayY }], backgroundColor: c.surface, borderColor: c.accent }]}>
          <Text numberOfLines={2} style={[styles.rowTitle, styles.flex, { color: c.ink }]}>{ordered[drag.from].name}</Text>
          <Icon name="playlist" color={c.accent} />
        </Animated.View>}
      </View>
      <View style={styles.actions}>
        {renderButton(c, 'Move up', () => move(selected, selected - 1), false, !!drag || applying || selected === 0)}
        {renderButton(c, 'Move down', () => move(selected, selected + 1), false, !!drag || applying || selected === ordered.length - 1)}
      </View>
    </View>
  </Modal>;
}

const local = StyleSheet.create({
  viewport: { flex: 1, overflow: 'hidden', position: 'relative' },
  slot: { height: ROW_HEIGHT, paddingBottom: 6 },
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, borderWidth: 1, borderRadius: 14 },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, height: ROW_HEIGHT - 6, elevation: 5 },
});
