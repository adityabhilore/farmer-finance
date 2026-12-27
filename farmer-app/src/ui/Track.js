// How far a new bill is: the bullock walks from post to post as parts are finished.
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, View } from 'react-native';
import { C, POLA } from '../theme';
import { T } from './kit';
import { Bullock, usePageWidth, Zigzag } from './pola';

const NATIVE = Platform.OS !== 'web';
const BULL = 50;

/** `at` is the place on the way: 0 is the first post, 1.5 is halfway between the second and the third. */
export function Track({ labels, at }) {
  const width = usePageWidth();
  const gap = width / labels.length;
  const place = useRef(new Animated.Value(at)).current;
  const walk = useRef(new Animated.Value(0)).current;
  const [reduced, setReduced] = useState(false);
  useEffect(() => { AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then(setReduced); }, []);
  useEffect(() => {
    if (reduced) { place.setValue(at); return undefined; }
    const step = (toValue) => Animated.timing(walk, { toValue, duration: 90, easing: Easing.linear, useNativeDriver: NATIVE });
    const go = Animated.parallel([
      Animated.timing(place, { toValue: at, duration: 540, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE }),
      Animated.sequence([step(1), step(-1), step(1), step(-1), step(1), step(0)]),
    ]);
    go.start();
    return () => go.stop();
  }, [at, reduced, place, walk]);
  const now = Math.floor(at);
  return (
    <View accessible accessibilityLabel={`${labels[now]}, ${now + 1}/${labels.length}`}>
      <View style={{ height: 34, backgroundColor: POLA.blue }}>
        {labels.map((label, i) => (
          <View key={label} style={{ position: 'absolute', left: (i + 0.5) * gap - 2, bottom: 0, width: 4, height: 22, backgroundColor: i <= at ? POLA.sun : '#FFFFFF80' }}>
            <View style={{ position: 'absolute', left: 4, top: 0, width: 13, height: 10, backgroundColor: i <= at ? POLA.gulal : '#FFFFFF80', borderTopRightRadius: 5, borderBottomRightRadius: 5 }} />
          </View>
        ))}
        <Animated.View style={{ position: 'absolute', bottom: -5, left: gap / 2 - BULL * 0.55, zIndex: 1, transform: [{ translateX: Animated.multiply(place, gap) }] }}>
          <Bullock width={BULL} walk={walk} />
        </Animated.View>
      </View>
      <View style={{ backgroundColor: POLA.leaf, flexDirection: 'row', paddingVertical: 3, zIndex: -1 }}>
        {labels.map((label, i) => <T key={label} size={14} weight={i === now ? 'bold' : 'regular'} color={i === now ? POLA.sun : C.white} numberOfLines={1} style={{ width: gap, textAlign: 'center' }}>{label}</T>)}
      </View>
      <Zigzag color={POLA.leaf} style={{ marginTop: -1 }} />
    </View>
  );
}
