// The opening. Grapes fall and stack into the logo, they ripen, the name lands with a burst of gulal,
// and the Pola bullock pulls the whole sheet away so the app shows behind it. A tap skips to the pull.
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaFrame, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { CROP_THEMES, F, POLA } from '../theme';
import { GRAPE_ORDER, GRAPES, GrapeTop } from './crops';
import { Bullock, Toran, usePageWidth, Zigzag } from './pola';

const NATIVE = Platform.OS !== 'web';
const c = CROP_THEMES.grape;

// Everything runs on one clock, in milliseconds.
const RIPEN = 1050;
const LAND = 1500;
const WALK = [850, 1700];
const PULL = 2250;
const END = 3000;
const GROUND = 118;

// Plays once each time the app is started, not when the farmer comes back to it. A browser tab counts as one start.
const KEY = 'hishob-intro';
const seen = () => NATIVE ? false : globalThis.sessionStorage?.getItem(KEY) === '1';
let played = seen();
const markPlayed = () => { played = true; if (!NATIVE) globalThis.sessionStorage?.setItem(KEY, '1'); };

/** A value that goes from `a` to `b` between two times. The easing is sampled, so the phone can run it without JavaScript. */
function move(clock, start, end, a, b, easing = Easing.out(Easing.cubic), unit) {
  const n = easing === Easing.linear ? 1 : 16;
  const at = Array.from({ length: n + 1 }, (_, i) => i / n);
  return clock.interpolate({
    inputRange: at.map((x) => start + (end - start) * x),
    outputRange: at.map((x) => { const v = a + (b - a) * easing(x); return unit ? `${v}${unit}` : v; }),
    extrapolate: 'clamp',
  });
}
const keys = (clock, points, unit) => clock.interpolate({
  inputRange: points.map((p) => p[0]), outputRange: points.map((p) => (unit ? `${p[1]}${unit}` : p[1])), extrapolate: 'clamp',
});

// Steps of the bullock: legs swing between -1 and 1 while it walks in, and faster while it pulls.
const STEPS = (() => {
  const points = [[0, 0]];
  const run = (from, to, half) => {
    points.push([from, 0]);
    for (let t = from + half / 2, side = 1; t < to - half / 2; t += half, side = -side) points.push([t, side]);
    points.push([to, 0]);
  };
  run(WALK[0], WALK[1], 130);
  run(PULL, END, 90);
  return points;
})();

function Berry({ clock, berry, index, scale, drop }) {
  const size = 21 * scale;
  const start = 120 + (GRAPES.length - 1 - index) * 34; // the lowest grape lands first
  const ripe = c.ripe[index % 3];
  const ripens = RIPEN + GRAPE_ORDER.indexOf(index) * 20;
  const ball = { position: 'absolute', width: size, height: size, borderRadius: size / 2, borderWidth: 1 };
  return (
    <Animated.View
      style={{
        position: 'absolute', left: berry.x * scale - size / 2, top: berry.y * scale - size / 2, width: size, height: size,
        transform: [
          { translateX: move(clock, start, start + 330, ((index * 37) % 9 - 4) * 16, 0) },
          { translateY: move(clock, start, start + 520, -drop, 0, Easing.bounce) },
        ],
      }}
    >
      <View style={[ball, { backgroundColor: c.unripe[index % 3], borderColor: c.unripe[2] }]} />
      <Animated.View style={[ball, { backgroundColor: ripe, borderColor: c.ripe[2], opacity: move(clock, ripens, ripens + 90, 0, 1, Easing.linear) }]} />
      <View style={{ position: 'absolute', left: size * 0.22, top: size * 0.23, width: size * 0.27, height: size * 0.18, borderRadius: size, backgroundColor: '#FFFFFF', opacity: 0.45 }} />
    </Animated.View>
  );
}

const BITS = Array.from({ length: 20 }, (_, i) => {
  const angle = (i / 20) * Math.PI * 2 + (i % 3) * 0.12;
  const far = 120 + ((i * 53) % 5) * 22;
  return { x: Math.cos(angle) * far, y: Math.sin(angle) * far * 0.85, size: 8 + (i % 4) * 4, color: [POLA.gulal, POLA.sun, POLA.marigold, '#FFFFFF'][i % 4], turn: i % 2 ? 260 : -260 };
});
const PUFFS = [{ x: -86, y: 10, size: 150 }, { x: 80, y: -16, size: 170 }, { x: 0, y: 34, size: 190 }];

/** Gulal thrown up when the name lands. */
function Burst({ clock }) {
  const end = LAND + 700;
  return (
    <View style={{ position: 'absolute', left: '50%', top: '50%' }}>
      {PUFFS.map((p) => (
        <Animated.View
          key={p.x}
          style={{
            position: 'absolute', left: -p.size / 2, top: -p.size / 2, width: p.size, height: p.size, borderRadius: p.size / 2, backgroundColor: POLA.gulal,
            opacity: keys(clock, [[LAND - 1, 0], [LAND, 0.9], [LAND + 260, 0.75], [end, 0]]),
            transform: [{ translateX: move(clock, LAND, end, 0, p.x) }, { translateY: move(clock, LAND, end, 0, p.y) }, { scale: move(clock, LAND, end, 0.3, 1.25) }],
          }}
        />
      ))}
      {BITS.map((b, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute', left: -b.size / 2, top: -b.size / 2, width: b.size, height: b.size, borderRadius: i % 3 ? b.size / 2 : 2, backgroundColor: b.color,
            opacity: keys(clock, [[LAND - 1, 0], [LAND, 1], [end - 160, 1], [end + 40, 0]]),
            transform: [
              { translateX: move(clock, LAND, end, 0, b.x) },
              { translateY: move(clock, LAND, end + 60, 0, b.y + 40, (x) => 1.7 * x * (2 - x) - 0.7 * x) },
              { rotate: move(clock, LAND, end, 0, b.turn, Easing.linear, 'deg') },
            ],
          }}
        />
      ))}
    </View>
  );
}

const RAYS = Array.from({ length: 14 }, (_, i) => {
  const at = (turn) => { const a = ((i + turn) / 14) * Math.PI * 2; return `${100 + Math.cos(a) * 100} ${100 + Math.sin(a) * 100}`; };
  return `M100 100L${at(0)}L${at(0.5)}z`;
}).join('');

function Sheet({ clock, width, height }) {
  const insets = useSafeAreaInsets();
  const logo = Math.min(width * 0.5, 210, height * 0.27);
  const scale = logo / 100;
  const word = Math.min(84, width * 0.2);
  const drop = height * 0.62;
  const walk = keys(clock, STEPS);
  const cloth = Math.round(height / 13);
  const rays = Math.max(width, height) * 1.5;
  const bull = Math.min(190, width * 0.46);
  return (
    <Animated.View
      style={{ position: 'absolute', top: 0, left: 0, width, height, backgroundColor: POLA.blue, transform: [{ translateX: move(clock, PULL, END, 0, width + 40, Easing.in(Easing.quad)) }] }}
    >
      {/* The torn-cloth edge that shows when the sheet is pulled. */}
      <Animated.View style={{ position: 'absolute', left: -11, top: 0, opacity: keys(clock, [[PULL - 1, 0], [PULL, 1]]) }}>
        <Svg width={12} height={height}>
          <Path d={`M12 0${Array.from({ length: cloth }, () => `l-11 ${height / cloth / 2}l11 ${height / cloth / 2}`).join('')}z`} fill={POLA.gulal} />
        </Svg>
      </Animated.View>
      <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
        <Animated.View
          style={{
            position: 'absolute', width: rays, height: rays, left: (width - rays) / 2, top: height * 0.38 - rays / 2,
            opacity: keys(clock, [[LAND - 30, 0], [LAND + 60, 1]]),
            transform: [{ scale: move(clock, LAND - 30, LAND + 420, 0.2, 1) }, { rotate: move(clock, LAND - 30, END, 0, 34, Easing.linear, 'deg') }],
          }}
        >
          <Svg width={rays} height={rays} viewBox="0 0 200 200"><Path d={RAYS} fill="#2A60D6" /></Svg>
        </Animated.View>

        <Animated.View style={{ position: 'absolute', top: 0, left: 0, right: 0, paddingTop: insets.top, transform: [{ translateY: move(clock, 0, 420, -(insets.top + 40), 0, Easing.out(Easing.back(1.6))) }] }}><Toran /></Animated.View>

        <View style={{ position: 'absolute', left: 0, right: 0, top: height * 0.38 - (logo * 1.3 + word * 1.3) / 2, alignItems: 'center' }}>
          <View style={{ width: logo, height: logo * 1.22 }}>
            <Burst clock={clock} />
            <Animated.View
              style={{
                flex: 1, transformOrigin: '50% 100%',
                transform: [
                  { scaleY: keys(clock, [[LAND, 1], [LAND + 70, 0.86], [LAND + 190, 1.07], [LAND + 300, 0.98], [LAND + 380, 1]]) },
                  { scaleX: keys(clock, [[LAND, 1], [LAND + 70, 1.1], [LAND + 190, 0.96], [LAND + 300, 1.01], [LAND + 380, 1]]) },
                ],
              }}
            >
              <Animated.View style={{ position: 'absolute', left: 0, top: 0, transformOrigin: '50% 12%', transform: [{ scale: move(clock, 60, 480, 0, 1, Easing.out(Easing.back(2.4))) }] }}>
                <Svg width={logo} height={logo * 1.3} viewBox="0 0 100 130"><GrapeTop c={c} /></Svg>
              </Animated.View>
              {GRAPES.map((berry, i) => <Berry key={i} clock={clock} berry={berry} index={i} scale={scale} drop={drop} />)}
            </Animated.View>
          </View>
          <Animated.Text
            style={{
              fontFamily: F.display, fontSize: word, lineHeight: word * 1.35, color: POLA.amount,
              opacity: keys(clock, [[LAND - 230, 0], [LAND - 150, 1]]),
              transform: [{ scale: keys(clock, [[LAND - 230, 3.2], [LAND, 0.9], [LAND + 110, 1.1], [LAND + 220, 1]]) }, { rotate: keys(clock, [[LAND - 230, -14], [LAND, 0]], 'deg') }],
            }}
            maxFontSizeMultiplier={1}
          >
            हिशोब
          </Animated.Text>
        </View>

        <Animated.View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: GROUND, backgroundColor: POLA.leaf, transform: [{ translateY: move(clock, 0, 420, GROUND + 12, 0) }] }}>
          <Zigzag color={POLA.leaf} up style={{ position: 'absolute', top: -9 }} />
          <Svg width={width} height={GROUND} viewBox="0 0 400 118" preserveAspectRatio="none">
            <G stroke="#1A8036" strokeWidth={9} strokeLinecap="round" strokeDasharray="1 24">
              {[34, 62, 94].map((y, i) => <Path key={y} d={`M${-8 - i * 9} ${y}H420`} />)}
            </G>
          </Svg>
        </Animated.View>
      </View>

      <Animated.View style={{ position: 'absolute', left: 30, bottom: GROUND - 34, opacity: keys(clock, [[WALK[0] - 1, 0], [WALK[0], 1]]), transform: [{ translateX: keys(clock, [[WALK[0], -bull - 50], [WALK[1], 14], [PULL - 180, 14], [PULL, 0]]) }] }}>
        {/* The rope from its cloth to the edge of the sheet goes tight just before the pull. */}
        <Animated.View style={{ position: 'absolute', left: -32, top: bull * 0.36, opacity: keys(clock, [[PULL - 200, 0], [PULL - 120, 1]]) }}>
          <Svg width={34 + bull * 0.25} height={14}><Path d={`M4 9H${32 + bull * 0.25}`} stroke={POLA.sun} strokeWidth={5} strokeLinecap="round" /><Circle cx={5} cy={9} r={5} fill={POLA.sun} /></Svg>
        </Animated.View>
        <Bullock width={bull} walk={walk} />
      </Animated.View>
    </Animated.View>
  );
}

export function Intro() {
  const [show, setShow] = useState(!played);
  const width = usePageWidth();
  const { height } = useSafeAreaFrame(); // the whole screen, also behind Android's own bars
  const clock = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;
  const pulling = useRef(false);
  const calm = useRef(false);

  const pull = useRef(() => {
    if (pulling.current || calm.current) return;
    pulling.current = true;
    clock.stopAnimation((now) => {
      const from = Math.max(now, PULL - 200);
      clock.setValue(from);
      Animated.timing(clock, { toValue: END, duration: END - from, easing: Easing.linear, useNativeDriver: NATIVE }).start(() => setShow(false));
    });
  }).current;

  useEffect(() => {
    if (!show) return undefined;
    markPlayed();
    let stopped = false;
    const timers = [setTimeout(() => setShow(false), END + 2500)]; // the app must always open, even if the animation is stopped
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((reduced) => {
      if (stopped) return;
      if (reduced) {
        calm.current = true;
        clock.setValue(PULL - 1);
        Animated.timing(fade, { toValue: 0, delay: 900, duration: 300, useNativeDriver: NATIVE }).start(() => setShow(false));
        return;
      }
      // The first frames belong to the app being built behind the sheet.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (stopped) return;
        Animated.timing(clock, { toValue: END, duration: END, easing: Easing.linear, useNativeDriver: NATIVE }).start(({ finished }) => { if (finished) setShow(false); });
        if (NATIVE) timers.push(setTimeout(() => { if (!pulling.current) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); }, LAND));
      }));
    });
    return () => { stopped = true; timers.forEach(clearTimeout); };
  }, [show, clock, fade]);

  if (!show) return null;
  return (
    <Animated.View aria-hidden importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={[StyleSheet.absoluteFill, { opacity: fade, overflow: 'hidden' }]}>
      <Pressable onPress={pull} style={StyleSheet.absoluteFill}><Sheet clock={clock} width={width} height={height} /></Pressable>
    </Animated.View>
  );
}
