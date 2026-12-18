// Just Bells: the one screen. Settings and the log scroll as a page; during
// a sit the ring moves to the centre of a black screen and the rest fades.
import { ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated, Easing, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View,
  useWindowDimensions, AccessibilityInfo,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Svg, { Path, Circle } from 'react-native-svg';
import {
  BREATH_SPLITS, PATTERNS, PRESETS, WARMS, PatternKey, Settings, Sit, SplitKey, DEFAULTS,
  bellTimes, fmt, ownSummary, stageLabel, stageLengths, stageName, stageSummary, stats,
} from './src/sit';
import { useSit } from './src/useSit';
import { Dial } from './src/Dial';
import { C } from './src/theme';
import { exportSits, loadSettings, loadSits, pickBackup, saveSettings, saveSits } from './src/storage';

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Screen />
    </SafeAreaProvider>
  );
}

function Screen() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [s, setS] = useState<Settings>(DEFAULTS);
  const [sits, setSits] = useState<Sit[]>([]);
  const [note, setNote] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    Promise.all([loadSettings(), loadSits()]).then(([settings, log]) => {
      setS(settings); setSits(log); setReady(true);
    });
  }, []);

  const logSit = (sit: Sit) => setSits(list => {
    const next = [...list, sit];
    saveSits(next).then(ok => { if (!ok) setNote('That sit could not be saved: storage is full or unavailable.'); });
    return next;
  });
  const sit = useSit(logSit);

  // Change a setting (not during a sit: the queue is already built).
  const update = (patch: Partial<Settings>) => {
    const next = { ...s, ...patch };
    setS(next); saveSettings(next); sit.reset();
  };

  /* ----- What the ring shows ----- */
  const busy = sit.status === 'running' || sit.status === 'paused';
  const total = s.minutes * 60000;
  const q = sit.queue;
  const warming = busy && !!q && sit.position < q.sitStart;
  const elapsed = busy && q ? Math.max(0, sit.position - q.sitStart) : sit.status === 'done' ? total : 0;
  const left = warming && q ? q.sitStart - sit.position : total - elapsed;
  const bells = bellTimes(s);
  const status = sit.status === 'paused' ? 'Paused'
    : warming ? 'Settling in'
    : sit.status === 'running' ? stageLabel(s, elapsed)
    : sit.status === 'done' ? 'Sit complete' : 'Ready';
  const dialProps = {
    size: Math.min(width * 0.78, 420),
    done: warming ? 0 : Math.min(1, elapsed / total),
    bells: bells.map(t => t / total),
    rung: busy && !warming ? bells.filter(t => elapsed >= t).length : 0,
    time: fmt(left), status,
    stage: busy && !warming ? stageName(s, elapsed) : '',
  };
  const mainLabel = sit.status === 'running' ? 'Pause' : sit.status === 'paused' ? 'Resume' : 'Begin';
  const onMain = () => sit.status === 'running' ? sit.pause()
    : sit.status === 'paused' ? sit.resume() : sit.begin(s);

  /* ----- Sitting mode: slide the ring group to the centre, fade the rest ----- */
  const focusRef = useRef<ComponentRef<typeof View>>(null);
  const [focusH, setFocusH] = useState(0);
  const [overlay, setOverlay] = useState(false);
  const [offset, setOffset] = useState(0);
  const anim = useRef(new Animated.Value(0)).current;
  const stopAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then(calm => {
      if (cancelled) return;
      const centreTop = (height - focusH) / 2;
      const go = () => {
        Animated.parallel([
          Animated.timing(anim, { toValue: busy ? 1 : 0, duration: calm ? 0 : 800, easing: Easing.bezier(.2, .7, .2, 1), useNativeDriver: true }),
          // End sit slides down from under the main button, a beat after it
          Animated.timing(stopAnim, { toValue: busy ? 1 : 0, duration: calm ? 0 : busy ? 600 : 300, delay: busy && !calm ? 250 : 0, easing: Easing.bezier(.2, .7, .2, 1), useNativeDriver: true }),
        ]).start(({ finished }) => { if (finished && !busy) setOverlay(false); });
      };
      // Where the ring group sits on the page, so the move starts (or ends) there.
      focusRef.current?.measureInWindow((_x, y) => {
        if (cancelled) return;
        setOffset(y - centreTop);
        if (busy) setOverlay(true);
        go();
      });
    });
    return () => { cancelled = true; };
  }, [busy]);  // eslint-disable-line react-hooks/exhaustive-deps

  const fadeOut = anim.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const slide = anim.interpolate({ inputRange: [0, 1], outputRange: [offset, 0] });

  const actions = (inOverlay: boolean) => (
    <View style={st.actions}>
      <Pressable style={st.main} onPress={onMain} accessibilityRole="button">
        <Text style={st.mainText}>{mainLabel}</Text>
      </Pressable>
      {inOverlay && (
        <Animated.View style={{ opacity: stopAnim, transform: [{ translateY: stopAnim.interpolate({ inputRange: [0, 1], outputRange: [-36, 0] }) }] }}>
          <Pressable style={st.quiet} onPress={sit.end} accessibilityRole="button">
            <Text style={st.quietText}>End sit</Text>
          </Pressable>
        </Animated.View>
      )}
    </View>
  );

  if (!ready) return <View style={st.page} />;

  return (
    <View style={st.page}>
      <Animated.ScrollView
        style={{ opacity: fadeOut }}
        contentContainerStyle={{ paddingTop: insets.top + 28 }}
        keyboardShouldPersistTaps="handled"
        scrollEnabled={!busy}
        pointerEvents={busy ? 'none' : 'auto'}>
        <View style={st.band}>
          <View style={st.nameRow}>
            <BellIcon />
            <Text style={st.name}>Just Bells</Text>
          </View>
          <Text style={st.tag}>meditation timer</Text>
        </View>

        {/* The ring group. During a sit a copy of it moves to the centre. */}
        <View ref={focusRef} collapsable={false} style={[st.focus, overlay && { opacity: 0 }]}
          onLayout={e => setFocusH(e.nativeEvent.layout.height)}>
          <Dial {...dialProps} />
          {actions(false)}
        </View>
        <Text style={st.foot}>Bells ring on time with the screen locked.</Text>

        <Setup s={s} update={update} />
        <Log sits={sits} setSits={setSits} note={note} setNote={setNote} bottom={insets.bottom + 32} />
      </Animated.ScrollView>

      {overlay && (
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: anim }]} />
      )}
      {overlay && (
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <Animated.View style={[st.focus, { position: 'absolute', left: 0, right: 0, top: (height - focusH) / 2, transform: [{ translateY: slide }] }]}>
            <Dial {...dialProps} />
            {actions(true)}
          </Animated.View>
        </View>
      )}
    </View>
  );
}

/* ---------- Settings ---------- */
function Setup({ s, update }: { s: Settings; update: (p: Partial<Settings>) => void }) {
  const [custom, setCustom] = useState('');
  const [markIn, setMarkIn] = useState('');
  const applyCustom = () => {
    const m = Math.round(+custom);
    if (custom && m >= 1 && m <= 180) update({ minutes: m });
    setCustom('');
  };
  const addMark = () => {
    const m = Math.round(+markIn);
    if (m >= 1 && m <= 179) {
      update({ marks: [...new Set([...s.marks, m])].sort((a, b) => a - b) });
      setMarkIn('');
    }
  };
  return (
    <View style={st.card}>
      <View>
        <Text style={st.h3}>Length (minutes)</Text>
        <Seg options={PRESETS.map(m => [m, String(m)])} value={s.minutes} onPick={m => update({ minutes: m })} />
        <View style={st.inline}>
          <Text style={st.dim}>Other</Text>
          <TextInput style={st.num} keyboardType="number-pad" returnKeyType="done" maxLength={3}
            value={custom || (PRESETS.includes(s.minutes) ? '' : String(s.minutes))}
            onChangeText={setCustom} onBlur={applyCustom} onSubmitEditing={applyCustom} />
          <Text style={st.dim}>min</Text>
        </View>
      </View>

      <View>
        <Text style={st.h3}>Warm up</Text>
        <Seg options={WARMS} value={s.warm} onPick={w => update({ warm: w })} />
      </View>

      <View>
        <Text style={st.h3}>Bells</Text>
        <View style={st.list}>
          {(Object.keys(PATTERNS) as PatternKey[]).map((k, i) => {
            const on = k === s.pattern;
            return (
              <Pressable key={k} onPress={() => update({ pattern: k })} accessibilityRole="radio" accessibilityState={{ selected: on }}
                style={[st.listItem, i > 0 && st.listBorder, on && { backgroundColor: C.ring }]}>
                <View style={st.listRow}>
                  <View style={[st.dot, on && { backgroundColor: C.glow }]} />
                  <Text style={st.ink}>{PATTERNS[k].name}</Text>
                </View>
                <Text style={st.small}>{k === 'custom' ? ownSummary(s) : stageSummary(stageLengths(s, k)!)}</Text>
              </Pressable>
            );
          })}
        </View>

        {s.pattern === 'breath' && (
          <View style={{ marginTop: 14 }}>
            <Text style={st.h3}>Stage lengths</Text>
            <Seg options={(Object.keys(BREATH_SPLITS) as SplitKey[]).map(k => [k, BREATH_SPLITS[k].name])}
              value={s.breathSplit} onPick={k => update({ breathSplit: k })} />
          </View>
        )}

        {s.pattern === 'custom' && (
          <View style={{ marginTop: 8, gap: 8 }}>
            <View style={st.inline}>
              <Switch value={s.midBell} onValueChange={v => update({ midBell: v })}
                trackColor={{ true: C.glow, false: C.ring }} thumbColor={C.ink} />
              <Text style={st.ink}>Bell at halfway</Text>
            </View>
            <View style={st.chips}>
              {s.marks.map(m => {
                const out = m >= s.minutes;
                return (
                  <View key={m} style={[st.chip, out && { opacity: .5 }]}>
                    <Text style={st.chipText}>{m} min{out ? ' (after end)' : ''}</Text>
                    <Pressable onPress={() => update({ marks: s.marks.filter(x => x !== m) })} style={st.chipX}
                      accessibilityLabel={`Remove bell at ${m} minutes`}>
                      <Text style={st.dim}>✕</Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
            <View style={st.inline}>
              <Text style={st.ink}>Bell at</Text>
              <TextInput style={st.num} keyboardType="number-pad" returnKeyType="done" maxLength={3}
                value={markIn} onChangeText={setMarkIn} onSubmitEditing={addMark} />
              <Text style={st.ink}>min</Text>
              <Pressable style={st.pill} onPress={addMark}><Text style={st.ink}>Add</Text></Pressable>
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

// Segmented control: Length, Warm up, Stage lengths.
function Seg<T extends string | number>({ options, value, onPick }:
  { options: [T, string][]; value: T; onPick: (v: T) => void }) {
  return (
    <View style={st.seg}>
      {options.map(([v, label]) => {
        const on = v === value;
        return (
          <Pressable key={String(v)} onPress={() => onPick(v)} accessibilityRole="button" accessibilityState={{ selected: on }}
            style={[st.segBtn, on && { backgroundColor: C.ring }]}>
            <Text style={[st.segText, on && { color: C.ink, fontWeight: '600' }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------- The log ---------- */
function Log({ sits, setSits, note, setNote, bottom }:
  { sits: Sit[]; setSits: (s: Sit[]) => void; note: string; setNote: (n: string) => void; bottom: number }) {
  const sorted = useMemo(() => [...sits].sort((a, b) => b.start - a.start), [sits]);
  const { week, count, streak } = stats(sits);
  const save = (next: Sit[]) => { setSits(next); saveSits(next); };
  const importLog = async () => {
    try {
      const incoming = await pickBackup();
      if (!incoming) return;
      const have = new Set(sits.map(x => x.start));   // sits already here are kept
      save([...sits, ...incoming.filter(x => !have.has(x.start))]);
      setNote('');
    } catch { setNote('That file is not a log backup.'); }
  };
  return (
    <View style={[st.band, st.log, { paddingBottom: bottom }]}>
      <Text style={st.h2}>Your sits</Text>
      <View style={st.stats}>
        <Stat n={week} label="minutes in the last 7 days" />
        <Stat n={count} label="sits in the last 7 days" />
        <Stat n={streak} label="day streak" />
      </View>
      {sorted.slice(0, 14).map(x => (
        <View key={x.start} style={st.li}>
          <Text style={[st.ink, { flex: 1 }]}>
            {new Date(x.start).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
          </Text>
          <Text style={st.ink}>{x.minutes === x.planned ? x.minutes + ' min' : x.minutes + ' of ' + x.planned + ' min'}</Text>
          <Pressable style={st.quiet} onPress={() => save(sits.filter(y => y !== x))}>
            <Text style={st.quietText}>Remove</Text>
          </Pressable>
        </View>
      ))}
      {(note || !sits.length) && (
        <Text style={[st.dim, { fontSize: 14, marginTop: 16 }]}>{note || 'No sits yet. Your first one will appear here.'}</Text>
      )}
      <View style={[st.inline, { marginTop: 16 }]}>
        <Pressable style={st.pill} onPress={() => exportSits(sits)}><Text style={st.ink}>Export log</Text></Pressable>
        <Pressable style={st.pill} onPress={importLog}><Text style={st.ink}>Import log</Text></Pressable>
      </View>
    </View>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={st.statN}>{n}</Text>
      <Text style={st.dim}>{label}</Text>
    </View>
  );
}

function BellIcon() {
  return (
    <Svg width={16} height={16} viewBox="0 0 16 16">
      <Path fill={C.glow} d="M8 1.5a1 1 0 0 1 1 1v.6c2.3.5 3.8 2.5 3.8 4.9v2.5l1.4 1.6v.9H1.8V12l1.4-1.6V8c0-2.4 1.5-4.4 3.8-4.9v-.6a1 1 0 0 1 1-1z" />
      <Circle fill={C.glow} cx={8} cy={14.3} r={1.4} />
    </Svg>
  );
}

const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  band: { paddingHorizontal: 20 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 10 },
  name: { color: C.glow, fontSize: 16, fontWeight: '600' },
  tag: { color: C.ink, fontSize: 38, fontWeight: '200', lineHeight: 42 },
  focus: { alignItems: 'center', paddingTop: 24, paddingHorizontal: 20 },
  // (the foot line sits outside the group, so centring ignores it)
  actions: { alignItems: 'center', gap: 4, marginTop: 24, width: '100%' },
  main: { width: '100%', maxWidth: 320, minHeight: 56, borderRadius: 999, backgroundColor: C.glow, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  mainText: { color: C.deep, fontSize: 18, fontWeight: '600' },
  quiet: { minHeight: 44, paddingHorizontal: 16, justifyContent: 'center' },
  quietText: { color: C.dim, fontSize: 16 },
  foot: { color: C.dim, fontSize: 13, textAlign: 'center', marginTop: 16, paddingHorizontal: 20 },
  card: { marginTop: 28, marginHorizontal: 20, padding: 20, borderRadius: 20, backgroundColor: C.deep, gap: 24, alignSelf: 'center', width: '90%', maxWidth: 520 },
  h2: { color: C.ink, fontSize: 24, fontWeight: '400', marginBottom: 16 },
  h3: { color: C.dim, fontSize: 14, fontWeight: '600', marginBottom: 8 },
  seg: { flexDirection: 'row', gap: 2, padding: 3, borderRadius: 12, backgroundColor: C.bg },
  segBtn: { flexGrow: 1, minHeight: 40, paddingHorizontal: 4, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  segText: { color: C.dim, fontSize: 15, fontVariant: ['tabular-nums'] },
  list: { borderRadius: 12, backgroundColor: C.bg, overflow: 'hidden' },
  listItem: { minHeight: 52, paddingVertical: 10, paddingHorizontal: 14, gap: 2 },
  listBorder: { borderTopWidth: 1, borderTopColor: C.line },
  listRow: { flexDirection: 'row', alignItems: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 10 },
  small: { color: C.dim, fontSize: 13, paddingLeft: 18, fontVariant: ['tabular-nums'] },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, flexWrap: 'wrap', marginTop: 6 },
  num: { width: 68, minHeight: 40, borderRadius: 10, backgroundColor: C.bg, color: C.ink, textAlign: 'center', fontSize: 16 },
  pill: { minHeight: 40, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderColor: C.line, justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', minHeight: 36, paddingLeft: 12, paddingRight: 4, borderRadius: 999, backgroundColor: C.ring },
  chipText: { color: C.ink, fontSize: 14 },
  chipX: { minWidth: 32, minHeight: 32, alignItems: 'center', justifyContent: 'center' },
  log: { marginTop: 32, paddingTop: 32, backgroundColor: C.deep },
  stats: { flexDirection: 'row', gap: 16, marginBottom: 24 },
  statN: { color: C.glow, fontSize: 36, fontWeight: '200' },
  li: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: C.line },
  ink: { color: C.ink, fontSize: 16 },
  dim: { color: C.dim, fontSize: 15 },
});
