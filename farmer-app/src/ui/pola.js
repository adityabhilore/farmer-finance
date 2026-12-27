// The Bail Pola look: a door garland, the zigzag edge of a bullock's cloth, and the dressed bullock itself.
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { POLA } from '../theme';

export const usePageWidth = () => Math.min(useWindowDimensions().width, Platform.OS === 'web' ? 560 : Infinity);

/** Mango leaves and marigolds, as hung over a door on a festival day. */
export function Toran() {
  const width = usePageWidth();
  const n = Math.round(width / 34);
  const gap = width / n;
  return (
    <View aria-hidden style={{ height: 28 }}>
      <Svg width={width} height={28}>
        <Path d={`M0 0h${width}v4H0z`} fill={POLA.gulal} />
        {Array.from({ length: n }, (_, i) => (
          <G key={i}>
            <Path d={`M${(i + 0.5) * gap} 4c7 7 6 15 0 23-6-8-7-16 0-23z`} fill={i % 2 ? '#31AA48' : '#148A3D'} />
            <Circle cx={(i + 1) * gap} cy={8} r={6} fill={POLA.marigold} />
            <Circle cx={(i + 1) * gap} cy={8} r={2.7} fill={POLA.sun} />
          </G>
        ))}
      </Svg>
    </View>
  );
}

/** A row of cloth points in one colour. They hang down, or stand up with `up`. */
export function Zigzag({ color, up, style }) {
  const width = usePageWidth();
  const n = Math.round(width / 13);
  const step = width / n;
  const teeth = Array.from({ length: n }, () => `l${step / 2} ${up ? -9 : 9}l${step / 2} ${up ? 9 : -9}`).join('');
  return (
    <View aria-hidden style={[{ height: 10, pointerEvents: 'none' }, style]}>
      <Svg width={width} height={10}><Path d={up ? `M0 9${teeth}v1H0z` : `M0 1V0h${width}v1H0${teeth}z`} fill={color} /></Svg>
    </View>
  );
}

const BOX = '0 -22 216 172';
const HORN = 7;
const GARLAND = [[139, 50], [142, 58], [144, 66], [146, 74], [150, 81], [156, 76], [159, 68], [160, 60]];

const Layer = ({ children }) => <Svg width="100%" height="100%" viewBox={BOX} style={StyleSheet.absoluteFill}>{children}</Svg>;

// Each leg turns at the hip. The far pair is drawn behind the body and the near pair in front of it.
const FAR = [
  { hip: '28.7% 66%', side: 1, leg: 'M52 92l10 26-6 24h10l8-24-2-26z', hoof: 'M56 138h10v5H55z' },
  { hip: '67.6% 66%', side: -1, leg: 'M138 90l10 28-2 24h10l2-26-6-28z', hoof: 'M146 138h10v5h-11z' },
];
const NEAR = [
  { hip: '23% 66%', side: -1, leg: 'M40 88l-6 28 5 26h11l-2-26 14-20z', hoof: 'M39 138h11v5H38z' },
  { hip: '60% 68%', side: 1, leg: 'M122 94l2 24-4 24h11l6-24 1-26z', hoof: 'M120 138h11v5h-12z' },
];
const Leg = ({ part, color }) => <G><Path d={part.leg} fill={color} /><Path d={part.hoof} fill="#3A2C24" /></G>;

function Legs({ parts, color, walk }) {
  if (!walk) return <Layer>{parts.map((part) => <Leg key={part.leg} part={part} color={color} />)}</Layer>;
  return parts.map((part) => (
    <Animated.View key={part.leg} style={[StyleSheet.absoluteFill, { transformOrigin: part.hip, transform: [{ rotate: walk.interpolate({ inputRange: [-1, 1], outputRange: [`${-20 * part.side}deg`, `${20 * part.side}deg`] }) }] }]}>
      <Layer><Leg part={part} color={color} /></Layer>
    </Animated.View>
  ));
}

/** The bullock in its Pola dress. The tail swings now and then. `walk` is an animated value from -1 to 1 that moves the legs. */
export function Bullock({ width = 150, walk }) {
  const swing = useRef(new Animated.Value(0)).current;
  const [moving, setMoving] = useState(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((reduced) => { if (live) setMoving(!reduced); });
    return () => { live = false; };
  }, []);
  useEffect(() => {
    if (!moving) return undefined;
    const to = (toValue, duration) => Animated.timing(swing, { toValue, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web' });
    const loop = Animated.loop(Animated.sequence([Animated.delay(2200), to(1, 420), to(-0.4, 520), to(0.7, 480), to(0, 520)]));
    loop.start();
    return () => loop.stop();
  }, [moving, swing]);
  const { gulal, sun, marigold } = POLA;
  return (
    <View aria-hidden style={{ width, height: (width * 172) / 216, pointerEvents: 'none' }}>
      <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: '16.7% 52.3%', transform: [{ rotate: swing.interpolate({ inputRange: [-1, 1], outputRange: ['-16deg', '16deg'] }) }] }]}>
        <Svg width="100%" height="100%" viewBox={BOX}>
          <Path d="M36 68C22 78 25 98 27 112" stroke="#EFEAE0" strokeWidth={5} fill="none" strokeLinecap="round" />
          <Path d="M27 108c-7 8-6 17-1 22 6-5 8-14 1-22z" fill="#2B211B" />
        </Svg>
      </Animated.View>
      <Layer><Ellipse cx={96} cy={143} rx={78} ry={5} fill="#000000" opacity={0.18} /></Layer>
      <Legs parts={FAR} color="#D9D3C6" walk={walk} />
      <Layer>
        <Path d="M170 22C158 6 164-10 182-17" stroke="#C8370A" strokeWidth={6} fill="none" strokeLinecap="round" />
        <Path d="M174-12q4-4 8-5" stroke={sun} strokeWidth={6} fill="none" strokeLinecap="round" />
        <Path d="M34 70C38 54 78 60 104 55 104 34 126 28 134 48c10 0 16-8 22-18 6-9 20-9 25 1l11 19c4 8-2 15-11 13l-17-4c-2 12-4 22-10 32-5 9-14 11-26 11H60C42 102 31 92 34 70z" fill="#FFFDF7" />
        <Path d="M150 66c2 14-4 32-16 36-4 1-8 0-12 0 14-6 22-20 28-36zM60 102c-14 0-24-7-26-20 10 10 40 14 92 12-3 5-8 8-14 8z" fill="#E3DDD0" />
      </Layer>
      <Legs parts={NEAR} color="#F6F2E8" walk={walk} />
      <Layer>
        <Path d="M160 24C146 10 148-8 164-18" stroke={gulal} strokeWidth={HORN} fill="none" strokeLinecap="round" />
        <Path d="M156-12q3-4 8-6" stroke={sun} strokeWidth={HORN} fill="none" strokeLinecap="round" />
        <Path d="M154 32c-10-3-18 1-20 8 8 3 16 1 21-4z" fill="#EDE6D9" />
        <Circle cx={172} cy={36} r={2.8} fill="#1C1512" />
        <Path d="M180 50q3 6 10 4" stroke="#1C1512" strokeWidth={2.5} fill="none" strokeLinecap="round" />
        <Path d="M164 24c5 4 11 4 16 1" stroke={gulal} strokeWidth={4} fill="none" />
        {[[166, 27, sun], [173, 29, '#FFFFFF'], [180, 27, sun]].map(([x, y, fill]) => <Circle key={x} cx={x} cy={y} r={3} fill={fill} />)}
        <Path d="M50 60c18 2 36 0 52-4l4 36-7-5-7 7-7-7-7 7-7-7-7 7-7-7-7 6z" fill={gulal} />
        <Path d="M50 67c18 2 36 0 53-4M50 78c18 2 37 0 55-4" stroke={sun} strokeWidth={3.5} fill="none" />
        <Path d="M52 74l5-4 5 4 5-4 5 4 5-4.5 5 4 5-4.5 5 3.5 5-4.5 5 3" stroke="#FFFFFF" strokeWidth={2} fill="none" />
        {[57, 71, 85, 99].map((x) => <Circle key={x} cx={x} cy={97} r={4.2} fill={sun} />)}
        {GARLAND.map(([x, y], i) => <Circle key={y} cx={x} cy={y} r={5} fill={i % 2 ? marigold : sun} />)}
        <Path d="M146 84h9l2 9h-13z" fill="#D9A514" />
      </Layer>
    </View>
  );
}
