import { memo, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { ArtworkThumbnail } from '../components/ArtworkThumbnail';
import { Icon } from '../components/Icon';
import { SegmentedControl } from '../components/SegmentedControl';
import { useTrackMetadata } from '../hooks/useTrackMetadata';
import { loadListening } from '../services/listeningStats';
import { Palette } from '../theme/theme';
import { animateLayout } from '../utils/animateLayout';
import { ListeningDay, ListeningTrack, localDay, summarizeListening } from '../utils/listeningStats';

type Range = 7 | 30 | 'all';
type Sort = 'seconds' | 'plays';

const ranges = [{ value: 7, label: '7 days' }, { value: 30, label: '30 days' }, { value: 'all', label: 'All time' }] as const;
const sorts = [{ value: 'seconds', label: 'By time' }, { value: 'plays', label: 'By plays' }] as const;
const shortDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });

function duration(seconds: number) {
  const whole = Math.floor(seconds);
  if (whole < 60) return whole + ' sec';
  const minutes = Math.floor(whole / 60);
  return minutes < 60 ? minutes + ' min' : Math.floor(minutes / 60) + ' h ' + minutes % 60 + ' min';
}

function playCount(plays: number) {
  return `${plays.toLocaleString()} ${plays === 1 ? 'play' : 'plays'}`;
}

function dateAgo(offset: number) {
  const day = new Date();
  day.setDate(day.getDate() - offset);
  return localDay(day);
}

const Song = memo(function Song({ c, song, featured = false, caption, available, onPlay }: {
  c: Palette; song: ListeningTrack; featured?: boolean; caption: string; available: boolean;
  onPlay: (uri: string) => void;
}) {
  const metadata = useTrackMetadata(song.uri);
  const title = (metadata?.title ?? song.name).replace(/\s+/g, ' ').trim();
  return <Pressable accessibilityRole={available ? 'button' : undefined}
    accessibilityLabel={available ? `Play ${title}. ${caption}` : undefined}
    disabled={!available} onPress={() => onPlay(song.uri)}
    style={({ pressed }) => [local.song, pressed && { opacity: 0.72 }]}>
    <ArtworkThumbnail c={c} uri={metadata?.artworkUri} size={featured ? 60 : 42} />
    <View style={local.songText}>
      <Text numberOfLines={featured ? 2 : 1} style={[featured ? local.featuredTitle : local.songTitle, { color: c.ink }]}>{title}</Text>
      <Text style={[local.caption, { color: c.muted }]}>{available ? caption : caption + ' · Unavailable'}</Text>
    </View>
    {available && <View style={[local.playIcon, { backgroundColor: c.soft }]}>
      <Icon name="play" color={c.accent} size={16} />
    </View>}
  </Pressable>;
});

export const ListeningStatsScreen = memo(function ListeningStatsScreen({ c, displayName, onBack, onPlay, reduced, sources, active }: {
  c: Palette; displayName: string; onBack: () => void; onPlay: (uri: string) => void; reduced: boolean;
  sources: { has: (uri: string) => boolean }; active: boolean;
}) {
  const [range, setRange] = useState<Range>(7);
  const [sort, setSort] = useState<Sort>('seconds');
  const [history, setHistory] = useState<ListeningDay[]>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!active) return;
    let subscribed = true;
    let loaded = false;
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      const start = loaded ? dateAgo(1) : undefined;
      try {
        const days = await loadListening(start);
        if (subscribed) {
          setHistory(previous => start && previous
            ? [...previous.filter(day => day.date < start), ...days] : days);
          loaded = true;
          setFailed(false);
        }
      } catch {
        if (subscribed) setFailed(true);
      } finally {
        if (subscribed) timer = setTimeout(refresh, 5000);
      }
    }
    void refresh();
    return () => {
      subscribed = false;
      clearTimeout(timer);
    };
  }, [active]);

  const start = range === 'all' ? undefined : dateAgo(range - 1);
  const { summary, byTime, byPlays } = useMemo(() => {
    const days = history ?? [];
    const summary = summarizeListening(start ? days.filter(day => day.date >= start) : days);
    const byTime = [...summary.songs].sort((a, b) => b.seconds - a.seconds || b.plays - a.plays || a.name.localeCompare(b.name));
    const byPlays = [...summary.songs].sort((a, b) => b.plays - a.plays || b.seconds - a.seconds || a.name.localeCompare(b.name));
    return { summary, byTime, byPlays };
  }, [history, start]);
  const chartLength = range === 7 ? 7 : 30;
  const chart = Array.from({ length: chartLength }, (_, index) => {
    const date = dateAgo(chartLength - index - 1);
    return { date, seconds: summary.daily.get(date) ?? 0 };
  });
  const max = Math.max(1, ...chart.map(day => day.seconds));
  const card = { backgroundColor: c.surface, borderColor: c.line };
  const rows = sort === 'seconds' ? byTime : byPlays;
  const topSong = byTime[0];
  const mostPlayed = byPlays[0]?.plays > 0 ? byPlays[0] : undefined;
  const isSameSong = mostPlayed?.uri === topSong?.uri;

  return <FlatList style={local.screen} contentContainerStyle={local.content} showsVerticalScrollIndicator={false}
    data={rows} keyExtractor={song => song.uri}
    ListHeaderComponent={<View style={local.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back to Home" onPress={onBack} style={local.back}>
        <View style={local.backIcon}><Icon name="chevron" color={c.accent} size={18} /></View>
        <Text style={[local.backLabel, { color: c.accent }]}>Home</Text>
      </Pressable>
      <Text accessibilityRole="header" style={[local.title, { color: c.ink }]}>Listening Stats</Text>
      <SegmentedControl c={c} options={ranges} value={range} reduced={reduced} onChange={value => {
        animateLayout(reduced);
        setRange(value);
      }} />
      {failed && <Text accessibilityLiveRegion="polite" style={[local.caption, { color: c.muted }]}>Could not read listening history. Retrying.</Text>}
      {!history && !failed && <ActivityIndicator color={c.accent} style={local.loading} />}
      {history && !topSong && <View style={[local.card, card, local.empty]}>
        <ArtworkThumbnail c={c} size={54} />
        <Text style={[local.heading, { color: c.ink }]}>No listening yet</Text>
        <Text style={[local.caption, { color: c.muted }]}>Play some music to see your listening stats here.</Text>
      </View>}
      {topSong && <>
        <View style={local.total}>
          <Text style={local.totalLabel}>Time listened</Text>
          <Text style={local.totalValue}>{duration(summary.seconds)}</Text>
          <View style={local.totalMetrics}>
            <Text style={local.totalLabel}>{playCount(summary.plays)}</Text>
            <Text style={local.totalLabel}>{summary.songs.length.toLocaleString()} {summary.songs.length === 1 ? 'song' : 'songs'}</Text>
          </View>
        </View>
        <View style={[local.card, card]}>
          <Text accessibilityRole="header" style={[local.heading, { color: c.ink }]}>
            {displayName ? `${displayName}’s top song` : 'Your top song'}
          </Text>
          <Song c={c} song={topSong} featured available={sources.has(topSong.uri)} onPlay={onPlay} caption={isSameSong && mostPlayed
            ? `${duration(topSong.seconds)} listened · ${playCount(mostPlayed.plays)}` : `${duration(topSong.seconds)} listened`} />
          {mostPlayed && !isSameSong && <View style={[local.secondarySong, { borderColor: c.line }]}>
            <Text style={[local.caption, { color: c.muted }]}>Most played</Text>
            <Song c={c} song={mostPlayed} available={sources.has(mostPlayed.uri)} onPlay={onPlay} caption={playCount(mostPlayed.plays)} />
          </View>}
        </View>
        <View style={[local.card, card]}>
          <View style={local.chartTitle}>
            <Text accessibilityRole="header" style={[local.heading, { color: c.ink }]}>Daily listening</Text>
            {range === 'all' && <Text style={[local.caption, { color: c.muted }]}>Last 30 days</Text>}
          </View>
          <View style={local.chart}>
            <View pointerEvents="none" style={local.grid}>
              {[0, 1, 2].map(line => <View key={line} style={[local.gridLine, { backgroundColor: c.line }]} />)}
            </View>
            <View style={[local.bars, { gap: chartLength === 7 ? 7 : 3 }]}>
              {chart.map(day => <View key={day.date} accessible
                accessibilityLabel={`${shortDate.format(new Date(day.date + 'T12:00:00'))}, ${duration(day.seconds)}`}
                style={[local.bar, { height: Math.max(3, (day.seconds / max) * 84), backgroundColor: day.seconds ? c.accent : c.line }]} />)}
            </View>
          </View>
          <View style={local.axis}>
            <Text style={[local.caption, { color: c.muted }]}>{shortDate.format(new Date(chart[0].date + 'T12:00:00'))}</Text>
            <Text style={[local.caption, { color: c.muted }]}>Today</Text>
          </View>
        </View>
        <Text accessibilityRole="header" style={[local.heading, { color: c.ink }]}>Songs</Text>
        <SegmentedControl c={c} options={sorts} value={sort} reduced={reduced} onChange={value => {
          animateLayout(reduced);
          setSort(value);
        }} />
      </>}
    </View>}
    renderItem={({ item, index }) => <View style={[local.songRow, card,
      index === 0 && local.firstRow, index === rows.length - 1 && local.lastRow]}>
      <Text style={[local.rank, { color: c.muted }]}>{index + 1}</Text>
      <Song c={c} song={item} available={sources.has(item.uri)} onPlay={onPlay} caption={`${duration(item.seconds)} · ${playCount(item.plays)}`} />
    </View>} />;
});

const local = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 20 },
  header: { gap: 14, marginBottom: 12 },
  back: { alignSelf: 'flex-start', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 3 },
  backIcon: { transform: [{ rotate: '180deg' }] },
  backLabel: { fontSize: 16, fontWeight: '600' },
  title: { fontSize: 36, fontWeight: '800', letterSpacing: -1.3 },
  heading: { fontSize: 20, fontWeight: '700', letterSpacing: -0.35 },
  caption: { fontSize: 13, lineHeight: 19 },
  loading: { paddingVertical: 24 },
  total: { borderRadius: 24, padding: 20, gap: 5, backgroundColor: '#623526' },
  totalLabel: { color: '#F3DCCB', fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  totalValue: { color: '#FFF7EE', fontSize: 40, fontWeight: '800', letterSpacing: -1.5, fontVariant: ['tabular-nums'] },
  totalMetrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 9 },
  card: { borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, padding: 15, gap: 12 },
  empty: { alignItems: 'center', paddingVertical: 22 },
  secondarySong: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 11, gap: 7 },
  song: { flexGrow: 1, flexShrink: 1, minWidth: 0, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 11 },
  songText: { flex: 1, minWidth: 0, gap: 2 },
  playIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  songTitle: { fontSize: 15, fontWeight: '600' },
  featuredTitle: { fontSize: 18, fontWeight: '700' },
  chartTitle: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  chart: { height: 84 },
  grid: { ...StyleSheet.absoluteFill, justifyContent: 'space-between' },
  gridLine: { height: StyleSheet.hairlineWidth },
  bars: { flex: 1, flexDirection: 'row', alignItems: 'flex-end' },
  bar: { flex: 1, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  axis: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
  songRow: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 10,
    borderLeftWidth: StyleSheet.hairlineWidth, borderRightWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth },
  rank: { minWidth: 23, fontSize: 13, textAlign: 'center', fontVariant: ['tabular-nums'] },
  firstRow: { borderTopWidth: StyleSheet.hairlineWidth, borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  lastRow: { borderBottomLeftRadius: 18, borderBottomRightRadius: 18 },
});
