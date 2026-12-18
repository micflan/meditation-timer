// The ring: it empties clockwise from 12 o'clock, a dot marks each bell,
// and a larger dot travels round with the time.
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { C } from './theme';

const CIRC = 2 * Math.PI * 45;   // circumference of the ring

type Props = {
  size: number;
  done: number;        // fraction of the sit gone, 0 to 1
  bells: number[];     // bell positions as fractions of the sit, 0 to 1
  rung: number;        // how many of those bells have rung
  time: string;
  status: string;
  stage: string;
};

export function Dial({ size, done, bells, rung, time, status, stage }: Props) {
  const at = (f: number) => {
    const a = 2 * Math.PI * f;
    return { cx: 50 + 45 * Math.cos(a), cy: 50 + 45 * Math.sin(a) };
  };
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        {/* turned a quarter back, so 0 is at 12 o'clock */}
        <G rotation={-90} origin="50, 50">
          <Circle cx={50} cy={50} r={45} fill="none" stroke={C.ring} strokeWidth={2} />
          {/* A negative offset slides the drawn stretch forward, leaving a gap behind it. */}
          <Circle cx={50} cy={50} r={45} fill="none" stroke={C.glow} strokeWidth={2.5} strokeLinecap="round"
            strokeDasharray={CIRC} strokeDashoffset={-CIRC * done} />
          <Circle {...at(done)} r={3.6} fill={C.ink} />
          {bells.map((f, i) => <Circle key={i} {...at(f)} r={1.8} fill={i < rung ? C.ring : C.ink} />)}
        </G>
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.face]}>
        <View style={styles.readout}>
          <Text style={[styles.time, { fontSize: Math.min(84, size * 0.2) }]}>{time}</Text>
          <Text style={styles.status}>{status}</Text>
          {/* hangs below the status, so the digits stay put when it appears */}
          <Text style={[styles.stage, { width: size * 0.56, left: '50%', marginLeft: -size * 0.28 }]}>{stage}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  face: { alignItems: 'center', justifyContent: 'center' },
  time: { color: C.ink, fontWeight: '200', fontVariant: ['tabular-nums'] },
  status: { color: C.dim, fontSize: 16, marginTop: 4 },
  readout: { alignItems: 'center' },
  stage: { position: 'absolute', top: '100%', marginTop: 6, color: C.glow, fontSize: 15, lineHeight: 20, textAlign: 'center' },
});
