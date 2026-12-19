// Nemo: a layered vector mascot (react-native-svg) animated with Reanimated.
// Works in Expo Go: no Rive, no extra native code, no image assets.
//
//   <Nemo size={160} mood="happy" />
//
// Moods: happy (waves), thinking, worried, celebrating (jumps, sparkles).
// Layers: waving arm (rotates) -> body + face (floats, blinks) -> sparkles.
import { useEffect, useMemo, useState } from 'react';
import { Image, Platform, StyleSheet } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';

export type Mood = 'happy' | 'thinking' | 'worried' | 'celebrating';

// Drawing coordinates (the artwork is drawn on a 400 x 360 canvas)
const W = 400;
const H = 360;
const ARM_PIVOT = { x: 300, y: 215 }; // where the right arm joins the body
const REST_ANGLE = 70; // arm angle when Nemo is not waving

const INK = '#3A2220';
const BROW = '#2C8F78';
const ARM = '#47D3B1';

let instanceCounter = 0; // gives every Nemo its own gradient ids

const Line = ({ d, w = 4, color = INK }: { d: string; w?: number; color?: string }) => (
  <Path d={d} stroke={color} strokeWidth={w} fill="none" strokeLinecap="round" />
);

const sparkle = (x: number, y: number, r: number) =>
  `M${x} ${y - r} L${x + r * 0.3} ${y - r * 0.3} L${x + r} ${y} L${x + r * 0.3} ${y + r * 0.3} ` +
  `L${x} ${y + r} L${x - r * 0.3} ${y + r * 0.3} L${x - r} ${y} L${x - r * 0.3} ${y - r * 0.3} Z`;

function Eyes({ mood, blink }: { mood: Mood; blink: boolean }) {
  if (mood === 'celebrating') {
    // happy closed eyes ^ ^
    return (
      <>
        <Line d="M137 206 Q155 184 173 206" w={6} />
        <Line d="M233 202 Q251 180 269 202" w={6} />
      </>
    );
  }
  const ox = mood === 'thinking' ? 6 : 0; // thinking: looks up and to the side
  const oy = mood === 'thinking' ? -7 : 0;
  const centers: [number, number][] = [
    [155, 202],
    [251, 198],
  ];
  return (
    <>
      {centers.map(([cx, cy]) =>
        blink ? (
          <Line key={cx} d={`M${cx - 17} ${cy} Q${cx} ${cy + 9} ${cx + 17} ${cy}`} w={5} />
        ) : (
          <G key={cx}>
            <Ellipse cx={cx + ox} cy={cy + oy} rx={19} ry={24} fill={INK} />
            <Circle cx={cx + ox - 6} cy={cy + oy - 8} r={7.5} fill="#fff" />
            <Circle cx={cx + ox + 6} cy={cy + oy + 9} r={3.6} fill="#fff" opacity={0.9} />
          </G>
        )
      )}
    </>
  );
}

function Brows({ mood }: { mood: Mood }) {
  if (mood === 'celebrating') return null;
  if (mood === 'worried') {
    return (
      <>
        <Line d="M136 172 Q150 170 166 158" color={BROW} />
        <Line d="M236 154 Q252 168 268 170" color={BROW} />
      </>
    );
  }
  if (mood === 'thinking') {
    return (
      <>
        <Line d="M138 158 Q152 148 168 156" color={BROW} />
        <Line d="M238 166 Q252 164 266 168" color={BROW} />
      </>
    );
  }
  return (
    <>
      <Line d="M139 168 Q153 158 167 165" w={3.5} color={BROW} />
      <Line d="M237 164 Q251 154 265 161" w={3.5} color={BROW} />
    </>
  );
}

function Mouth({ mood }: { mood: Mood }) {
  if (mood === 'celebrating') {
    return (
      <>
        <Path d="M184 222 Q205 262 226 222 Z" fill={INK} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
        <Ellipse cx={205} cy={244} rx={11} ry={6} fill="#F08A8A" />
      </>
    );
  }
  if (mood === 'worried') return <Line d="M188 236 Q205 222 222 236" />;
  if (mood === 'thinking') return <Line d="M192 234 Q205 230 218 227" />;
  return <Line d="M188 226 Q205 242 222 226" />;
}

function Extras({ mood }: { mood: Mood }) {
  if (mood === 'worried') {
    // sweat drop
    return <Path d="M300 138 Q312 160 300 168 Q288 160 300 138 Z" fill="#9FE3F5" stroke="#6CC6E0" strokeWidth={2} />;
  }
  if (mood === 'celebrating') {
    return (
      <>
        {([[70, 90, 14], [335, 80, 12], [352, 200, 9], [48, 190, 9]] as [number, number, number][]).map(
          ([x, y, r]) => (
            <Path key={`${x}-${y}`} d={sparkle(x, y, r)} fill="#FFD54A" />
          )
        )}
      </>
    );
  }
  return null;
}

export function Nemo({ size = 160, mood = 'happy' }: { size?: number; mood?: Mood }) {
  const id = useMemo(() => `nemo${++instanceCounter}`, []);
  const w = size;
  const h = size * (H / W);
  const k = w / W; // drawing units -> pixels

  const resting = mood === 'thinking' || mood === 'worried';
  const [blink, setBlink] = useState(false);

  const wave = useSharedValue(REST_ANGLE); // arm angle in degrees
  const pop = useSharedValue(0.8); // entrance scale

  // Entrance: Nemo pops in
  useEffect(() => {
    pop.value = withSpring(1, { damping: 8, stiffness: 120 });
  }, []);

  // Motion changes with mood
  useEffect(() => {
    const celebrating = mood === 'celebrating';

    if (mood === 'thinking' || mood === 'worried') {
      wave.value = withTiming(REST_ANGLE, { duration: 400 });
    } else if (celebrating) {
      wave.value = withSequence(
        withTiming(-20, { duration: 200 }),
        withRepeat(withTiming(18, { duration: 260 }), -1, true)
      );
    } else {
      wave.value = withSequence(
        withTiming(-6, { duration: 300 }),
        withRepeat(withTiming(12, { duration: 450 }), -1, true)
      );
    }
  }, [mood]);

  // Random blinking (celebrating already has closed eyes)
  useEffect(() => {
    if (mood === 'celebrating') return;
    let t1: ReturnType<typeof setTimeout> | undefined;
    let t2: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      t1 = setTimeout(() => {
        setBlink(true);
        t2 = setTimeout(() => {
          setBlink(false);
          schedule();
        }, 130);
      }, 2200 + Math.random() * 2800);
    };
    schedule();
    return () => {
      if (t1) clearTimeout(t1);
      if (t2) clearTimeout(t2);
    };
  }, [mood]);

  const bodyStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pop.value }],
  }));
  const armStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${wave.value}deg` }],
  }));

  const viewBox = `0 0 ${W} ${H}`;

  // react-native-svg gradients don't render on web — fall back to the static mascot
  if (Platform.OS === 'web') {
    return (
      <Image
        accessibilityLabel="Nemo"
        source={require('../assets/CheerfulNemo.png')}
        style={{ width: w, height: h }}
        resizeMode="contain"
      />
    );
  }

  return (
    <Animated.View
      accessibilityLabel="Nemo"
      style={[{ width: w, height: h, transformOrigin: '50% 100%' }, bodyStyle]}
    >
      {/* Layer 1: the waving arm (behind the body, rotates around the shoulder) */}
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { transformOrigin: `${ARM_PIVOT.x * k}px ${ARM_PIVOT.y * k}px` },
          armStyle,
        ]}
      >
        <Svg width={w} height={h} viewBox={viewBox}>
          <Path d="M300 215 L343 152" stroke={ARM} strokeWidth={42} strokeLinecap="round" />
          <Path d="M296 212 L338 150" stroke="#8EF0D9" strokeWidth={9} strokeLinecap="round" opacity={0.7} />
          {!resting && (
            <>
              <Line d="M356 118 L366 98" w={7} color="#FFD54A" />
              <Line d="M374 140 L394 130" w={7} color="#FFD54A" />
              <Line d="M378 168 L398 168" w={7} color="#FFD54A" />
            </>
          )}
        </Svg>
      </Animated.View>

      {/* Layer 2: body + face */}
      <Svg style={StyleSheet.absoluteFill} width={w} height={h} viewBox={viewBox}>
        <Defs>
          <RadialGradient id={`${id}b`} cx="36%" cy="28%" r="85%">
            <Stop offset="0" stopColor="#B8F8E6" />
            <Stop offset="0.5" stopColor="#63E2C2" />
            <Stop offset="1" stopColor="#2DBB9A" />
          </RadialGradient>
          <LinearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#4FD9B8" />
            <Stop offset="1" stopColor="#27AD8F" />
          </LinearGradient>
          <ClipPath id={`${id}c`}>
            <Ellipse cx={200} cy={205} rx={128} ry={112} />
          </ClipPath>
        </Defs>

        {/* ground shadow, left arm, feet */}
        <Ellipse cx={200} cy={344} rx={108} ry={13} fill="#0F1B2D" opacity={0.12} />
        <Path d="M114 228 L82 266" stroke={ARM} strokeWidth={38} strokeLinecap="round" />
        <Ellipse cx={158} cy={322} rx={27} ry={17} fill={`url(#${id}f)`} />
        <Ellipse cx={246} cy={322} rx={27} ry={17} fill={`url(#${id}f)`} />

        {/* body */}
        <Ellipse cx={200} cy={205} rx={128} ry={112} fill={`url(#${id}b)`} />
        <Ellipse cx={200} cy={296} rx={130} ry={40} fill="#1B9C7E" opacity={0.2} clipPath={`url(#${id}c)`} />
        <G rotation={-35} origin="140, 138">
          <Ellipse cx={140} cy={138} rx={36} ry={15} fill="#fff" opacity={0.55} />
        </G>
        <Circle cx={106} cy={172} r={5} fill="#fff" opacity={0.5} />

        {/* face */}
        <Ellipse cx={124} cy={228} rx={25} ry={15} fill="#F9A3AE" opacity={0.85} />
        <Ellipse cx={282} cy={222} rx={25} ry={15} fill="#F9A3AE" opacity={0.85} />
        <Brows mood={mood} />
        <Eyes mood={mood} blink={blink} />
        <Mouth mood={mood} />
        <Extras mood={mood} />
      </Svg>
    </Animated.View>
  );
}
