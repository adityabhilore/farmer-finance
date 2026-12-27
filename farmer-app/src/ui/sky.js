// The sky over every farm view. It follows the clock on the phone, and it rains in the monsoon months.
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { POLA } from '../theme';

// Every sky is deep enough at the top for white text. `shade` darkens the hills and fields.
const SUN = { x: 350, y: 226, r: 30 };
const PHASES = {
  dawn: { sky: ['#7B2F86', '#F08A66'], sun: { ...SUN, y: 244, color: '#FFD76A' }, cloud: '#C77BAE', shade: ['#5A1F55', 0.16] },
  day: { sky: ['#1746B8', '#4FB4F5'], sun: { ...SUN, color: POLA.sun }, cloud: '#8CC6F7' },
  dusk: { sky: ['#7A1F5C', '#FF8A3C'], sun: { ...SUN, y: 240, r: 38, color: '#FFB52E' }, cloud: '#C9607A', shade: ['#4A1238', 0.26] },
  night: { sky: ['#0B1636', '#2B3F7C'], cloud: '#4A5C94', shade: ['#0B1534', 0.5] },
};
const CLOUDY = { sky: ['#30486E', '#8DA9C4'], sun: null, cloud: '#9DB2CB' };
export const DAY = { phase: 'day', ...PHASES.day };

function readSky() {
  const now = new Date();
  const hour = now.getHours();
  const phase = hour < 5 || hour >= 19 ? 'night' : hour < 7 ? 'dawn' : hour < 17 ? 'day' : 'dusk';
  return { phase, rain: now.getMonth() >= 5 && now.getMonth() <= 8 };
}

/** What the sky looks like now. */
export function useSky() {
  const [sky, setSky] = useState(readSky);
  useEffect(() => {
    const timer = setInterval(() => setSky((old) => {
      const next = readSky();
      return next.phase === old.phase && next.rain === old.rain ? old : next;
    }), 60000);
    return () => clearInterval(timer);
  }, []);
  return { ...sky, ...PHASES[sky.phase], ...(sky.rain && sky.phase === 'day' && CLOUDY) };
}

/** Stays behind the phone's clock and battery, so they can be read while the page scrolls. */
export function SkyStrip() {
  const insets = useSafeAreaInsets();
  const { sky } = useSky();
  return <View style={{ height: insets.top, backgroundColor: sky[0] }} />;
}

const STARS = Array.from({ length: 46 }, (_, i) => ({ x: (i * 83) % 640 - 120, y: (i * 47) % 236 - 40, r: 0.7 + (i % 3) * 0.5 }));

/** Moon and stars, drawn inside the scene behind the hills. */
export function NightLights() {
  return (
    <G>
      {STARS.map((s, i) => <Circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#FFFFFF" opacity={0.45 + (i % 4) * 0.15} />)}
      <Path d="M340 194a23 23 0 1 0 17 32 19 19 0 1 1-17-32z" fill="#F8F1CF" />
    </G>
  );
}

const NATIVE = Platform.OS !== 'web';
const Cloud = ({ color, width }) => (
  <Svg width={width} height={width * 0.36} viewBox="0 0 100 36">
    <Path d="M14 34a12 12 0 0 1 1-24 18 18 0 0 1 33-3 14 14 0 0 1 22 6 11 11 0 0 1 16 21z" fill={color} />
  </Svg>
);
const FLOCK = [[0, 14], [16, 6], [34, 0], [30, 18], [52, 9]];
const RAIN = Array.from({ length: 60 }, (_, i) => ({ x: (i * 67) % 400, y: (i * 41) % 200 }));

/** Everything that moves: two slow clouds, birds that cross once, and rain in the monsoon. */
export function SkyMotion({ sky }) {
  const [moving, setMoving] = useState(false);
  const drift = useRef(new Animated.Value(0)).current;
  const flight = useRef(new Animated.Value(0)).current;
  const fall = useRef(new Animated.Value(0)).current;
  const birds = sky.phase !== 'night' && !sky.rain;

  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((reduced) => { if (live) setMoving(!reduced); });
    return () => { live = false; };
  }, []);
  useEffect(() => {
    if (!moving) return undefined;
    const go = (value, toValue, duration, easing) => Animated.timing(value, { toValue, duration, easing, useNativeDriver: NATIVE });
    const running = [Animated.loop(Animated.sequence([go(drift, 1, 32000, Easing.inOut(Easing.sin)), go(drift, 0, 32000, Easing.inOut(Easing.sin))]))];
    if (birds) running.push(Animated.sequence([Animated.delay(900), go(flight, 1, 13000, Easing.linear)]));
    if (sky.rain) running.push(Animated.loop(go(fall, 1, 1100, Easing.linear)));
    running.forEach((a) => a.start());
    return () => running.forEach((a) => a.stop());
  }, [moving, birds, sky.rain, drift, flight, fall]);

  const slide = (value, from, to) => value.interpolate({ inputRange: [0, 1], outputRange: [from, to] });
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      <Animated.View style={{ position: 'absolute', top: '13%', left: '62%', opacity: 0.6, transform: [{ translateX: slide(drift, 0, 40) }] }}><Cloud color={sky.cloud} width={92} /></Animated.View>
      <Animated.View style={{ position: 'absolute', top: '27%', left: '76%', opacity: 0.6, transform: [{ translateX: slide(drift, 24, -20) }] }}><Cloud color={sky.cloud} width={64} /></Animated.View>
      {birds && moving ? (
        <Animated.View style={{ position: 'absolute', top: '34%', left: '70%', opacity: flight.interpolate({ inputRange: [0, 0.12, 1], outputRange: [0, 1, 1] }), transform: [{ translateX: slide(flight, 0, 420) }, { translateY: slide(flight, 0, -60) }] }}>
          <Svg width={66} height={30} viewBox="0 0 66 30">
            {FLOCK.map(([x, y]) => <Path key={x} d={`M${x} ${y + 3}q3-4 6 0q3-4 6 0`} stroke="#FFFFFF" strokeWidth={1.6} strokeLinecap="round" fill="none" />)}
          </Svg>
        </Animated.View>
      ) : null}
      {sky.rain ? (
        <Animated.View style={{ position: 'absolute', top: -200, left: 0, right: 0, bottom: 0, opacity: 0.5, transform: [{ translateY: slide(fall, 0, 200) }] }}>
          <Svg width="100%" height={1000} viewBox="0 0 400 1000" preserveAspectRatio="xMidYMin slice">
            {[0, 200, 400, 600, 800].map((top) => RAIN.map((d, i) => (
              <Path key={`${top}-${i}`} d={`M${d.x} ${top + d.y}l-3 13`} stroke="#EAF4FA" strokeWidth={1.3} strokeLinecap="round" />
            )))}
          </Svg>
        </Animated.View>
      ) : null}
    </View>
  );
}

/** The farmer's house at the edge of the field. */
export function House() {
  return (
    <G>
      <Ellipse cx={46} cy={305} rx={34} ry={4} fill="#000000" opacity={0.14} />
      <Path d="M22 280h48v25H22z" fill="#F3E3C6" />
      <Path d="M15 282l13-17h36l13 17z" fill="#B4472E" />
      <Path d="M52 305v-15h10v15z" fill="#6B4226" />
      <Path d="M30 287h11v9H30z" fill="#6E93A6" />
      <Path d="M88 305v-22" stroke="#5B3B22" strokeWidth={4} />
      <Circle cx={88} cy={272} r={14} fill="#3F7A3A" />
      <Circle cx={98} cy={280} r={9} fill="#35692F" />
    </G>
  );
}
