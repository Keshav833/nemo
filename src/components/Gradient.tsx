// The Stitch "atmospheric" header/hero background: a vertical gradient from
// deep navy -> mint -> deep teal, plus a soft primary glow circle.
// Implemented with react-native-svg so Expo Go needs no new native modules.
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { GRADIENT, colors } from '../lib/theme';

let gid = 0;

export function GradientBg({
  style,
  glow = true,
  glowPosition = 'bottom-right',
}: {
  style?: StyleProp<ViewStyle>;
  glow?: boolean;
  // Where the soft teal glow sits inside the gradient area
  glowPosition?: 'bottom-right' | 'top-right';
}) {
  const id = `grad${++gid}`;
  const glowId = `glow${++gid}`;
  return (
    <View style={[StyleSheet.absoluteFill, style]} pointerEvents="none">
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={GRADIENT.from} />
            <Stop offset="0.5" stopColor={GRADIENT.mid} />
            <Stop offset="1" stopColor={GRADIENT.to} />
          </LinearGradient>
          <RadialGradient id={glowId} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={colors.primary} stopOpacity={0.35} />
            <Stop offset="1" stopColor={colors.primary} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
        {glow && (
          <Circle
            cx={glowPosition === 'bottom-right' ? '78%' : '80%'}
            cy={glowPosition === 'bottom-right' ? '95%' : '15%'}
            r="38%"
            fill={`url(#${glowId})`}
          />
        )}
      </Svg>
    </View>
  );
}
