// Gulal thrown in the air, and the small tools for animations that run on one clock in milliseconds.
import { Animated, Easing, View } from 'react-native';
import { POLA } from '../theme';

/** A value that goes from `a` to `b` between two times. The easing is sampled, so the phone can run it without JavaScript. */
export function move(clock, start, end, a, b, easing = Easing.out(Easing.cubic), unit) {
  const n = easing === Easing.linear ? 1 : 16;
  const at = Array.from({ length: n + 1 }, (_, i) => i / n);
  return clock.interpolate({
    inputRange: at.map((x) => start + (end - start) * x),
    outputRange: at.map((x) => { const v = a + (b - a) * easing(x); return unit ? `${v}${unit}` : v; }),
    extrapolate: 'clamp',
  });
}
export const keys = (clock, points, unit) => clock.interpolate({
  inputRange: points.map((p) => p[0]), outputRange: points.map((p) => (unit ? `${p[1]}${unit}` : p[1])), extrapolate: 'clamp',
});

/** Steps of a walking bullock: its legs swing between -1 and 1. Each run is [from, to, time of one step]. */
export function steps(runs) {
  const points = [[0, 0]];
  for (const [from, to, half] of runs) {
    points.push([from, 0]);
    for (let t = from + half / 2, side = 1; t < to - half / 2; t += half, side = -side) points.push([t, side]);
    points.push([to, 0]);
  }
  return points;
}

const BITS = Array.from({ length: 20 }, (_, i) => {
  const angle = (i / 20) * Math.PI * 2 + (i % 3) * 0.12;
  const far = 120 + ((i * 53) % 5) * 22;
  return { x: Math.cos(angle) * far, y: Math.sin(angle) * far * 0.85, size: 8 + (i % 4) * 4, color: [POLA.gulal, POLA.sun, POLA.marigold, '#FFFFFF'][i % 4], turn: i % 2 ? 260 : -260 };
});
const FEW = BITS.filter((_, i) => i % 5 < 2);
const PUFFS = [{ x: -86, y: 10, size: 150 }, { x: 80, y: -16, size: 170 }, { x: 0, y: 34, size: 190 }];

/** One throw of gulal at time `at`, from the middle of its parent or from `style`. A `small` one has fewer pieces. */
export function Burst({ clock, at, color = POLA.gulal, small, style }) {
  const end = at + 700;
  return (
    <View style={[{ position: 'absolute', left: '50%', top: '50%' }, small && { transform: [{ scale: 0.62 }] }, style]}>
      {PUFFS.map((p) => (
        <Animated.View
          key={p.x}
          style={{
            position: 'absolute', left: -p.size / 2, top: -p.size / 2, width: p.size, height: p.size, borderRadius: p.size / 2, backgroundColor: color,
            opacity: keys(clock, [[at - 1, 0], [at, 0.9], [at + 260, 0.75], [end, 0]]),
            transform: [{ translateX: move(clock, at, end, 0, p.x) }, { translateY: move(clock, at, end, 0, p.y) }, { scale: move(clock, at, end, 0.3, 1.25) }],
          }}
        />
      ))}
      {(small ? FEW : BITS).map((b, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute', left: -b.size / 2, top: -b.size / 2, width: b.size, height: b.size, borderRadius: i % 3 ? b.size / 2 : 2, backgroundColor: b.color,
            opacity: keys(clock, [[at - 1, 0], [at, 1], [end - 160, 1], [end + 40, 0]]),
            transform: [
              { translateX: move(clock, at, end, 0, b.x) },
              { translateY: move(clock, at, end + 60, 0, b.y + 40, (x) => 1.7 * x * (2 - x) - 0.7 * x) },
              { rotate: move(clock, at, end, 0, b.turn, Easing.linear, 'deg') },
            ],
          }}
        />
      ))}
    </View>
  );
}
