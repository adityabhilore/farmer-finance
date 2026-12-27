// The moment a shop is fully paid. Its fruit turns ripe, gulal flies, petals fall and the Pola bullock dances.
// When no shop is left to pay, a pair of bullocks comes. The words and the button are there from the start.
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatRupees } from '@hishob/shared';
import { useI18n } from '../i18n';
import { C, POLA } from '../theme';
import { CropMeter, useRipening } from './crops';
import { Burst, keys, move, steps } from './gulal';
import { Button, T, useTheme } from './kit';
import { Bullock, Toran } from './pola';
import { FarmScene } from './scene';

const NATIVE = Platform.OS !== 'web';

// Everything runs on one clock, in milliseconds.
const RIPE = 1200;
const THROW = 1300;
const WALK = [250, 1300];
const HOP = 330;
const HOPS = [30, 22, 30, 22, 26, 12];
const END = 5200;

const danceFrom = (late) => THROW + 60 + late;
/** Small jumps, each one an arc. */
const hops = (late) => [[0, 0], ...HOPS.flatMap((high, n) =>
  Array.from({ length: 9 }, (_, i) => [danceFrom(late) + (n + i / 9) * HOP, -high * 4 * (i / 9) * (1 - i / 9)])), [danceFrom(late) + HOPS.length * HOP, 0]];
const sways = (late) => [[0, 0], [danceFrom(late), 0], ...HOPS.map((_, n) => [danceFrom(late) + (n + 0.5) * HOP, n % 2 ? 4 : -5]), [danceFrom(late) + HOPS.length * HOP, 0]];

function Dancer({ clock, width, left, late = 0, fromRight }) {
  const away = (left + width + 40) * (fromRight ? 1 : -1);
  const walk = keys(clock, steps([[WALK[0], WALK[1], 130], [danceFrom(late), danceFrom(late) + HOPS.length * HOP, HOP / 2]]));
  return (
    <Animated.View
      style={{
        position: 'absolute', bottom: 6, width, [fromRight ? 'right' : 'left']: left, transformOrigin: '50% 90%',
        transform: [
          { translateX: move(clock, WALK[0], WALK[1], away, 0, Easing.out(Easing.quad)) },
          { translateY: keys(clock, hops(late)) },
          { rotate: keys(clock, sways(late), 'deg') },
          { scaleX: fromRight ? -1 : 1 },
        ],
      }}
    >
      <Bullock width={width} walk={walk} />
    </Animated.View>
  );
}

// Marigold petals. `rest` ones stay on the field, the others fall past it.
const PETALS = Array.from({ length: 32 }, (_, i) => ({
  rest: i % 2 === 0,
  x: ((i * 0.618) + 0.05) % 1, // spread evenly, never in a row
  start: THROW + ((i * 197) % 1500),
  time: 1700 + ((i * 131) % 600),
  size: 15 + (i % 3) * 4,
  sway: (i % 4 < 2 ? 1 : -1) * (12 + (i % 5) * 4),
  color: [POLA.marigold, POLA.sun, POLA.gulal][(i >> 1) % 3],
  turn: (i % 3 ? 1 : -1) * (200 + (i % 5) * 60),
}));

function Petals({ clock, rest, width, height }) {
  return PETALS.map((p, i) => {
    if (p.rest !== rest) return null;
    const end = p.start + p.time;
    const floor = rest ? height - 16 - ((i * 23) % 62) : height + 20;
    return (
      <Animated.View
        key={i}
        style={{
          position: 'absolute', top: 0, left: p.x * (width - 16), width: p.size, height: p.size * 0.72, backgroundColor: p.color,
          borderTopLeftRadius: p.size, borderBottomRightRadius: p.size, borderTopRightRadius: 3, borderBottomLeftRadius: 3,
          transform: [
            { translateY: move(clock, p.start, end, -30, floor, Easing.linear) },
            { translateX: keys(clock, [0, 1, 2, 3, 4].map((n) => [p.start + (p.time * n) / 4, n % 2 ? p.sway * (n === 1 ? 1 : -1) : 0])) },
            { rotate: move(clock, p.start, end, 0, p.turn, Easing.linear, 'deg') },
          ],
        }}
      />
    );
  });
}

function Fruit({ crop, before, width }) {
  return <CropMeter crop={crop} width={width} ratio={useRipening(before, 1, 300, RIPE - 300)} />;
}

function Party({ clock, before, crop, all, width, height, top }) {
  const bull = Math.min(all ? 178 : 200, width * (all ? 0.46 : 0.5), height * 0.42);
  const room = height - top - bull * 0.7;
  const fruit = Math.max(70, Math.min(220, room / 1.3 - 8));
  const middle = top + room / 2;
  return (
    <>
      <Burst clock={clock} at={THROW + 480} color={POLA.sun} small style={{ left: width * 0.14, top: middle + room * 0.1 }} />
      <Burst clock={clock} at={THROW + 900} small style={{ left: width * 0.86, top: middle - room * 0.12 }} />
      <View style={{ position: 'absolute', left: (width - fruit) / 2, top: middle - fruit * 0.65, width: fruit, height: fruit * 1.3 }}>
        <Burst clock={clock} at={THROW} />
        <Animated.View
          style={{
            transformOrigin: '50% 50%',
            transform: [
              { scale: keys(clock, [[RIPE - 60, 1], [THROW - 20, 0.9], [THROW + 110, 1.16], [THROW + 240, 0.97], [THROW + 340, 1]]) },
              { rotate: keys(clock, [[THROW, 0], [THROW + 160, -7], [THROW + 400, 6], [THROW + 640, -3], [THROW + 860, 0]], 'deg') },
            ],
          }}
        >
          <Fruit crop={crop} before={before} width={fruit} />
        </Animated.View>
      </View>
      <Petals clock={clock} rest width={width} height={height} />
      {all ? (
        <>
          <Dancer clock={clock} width={bull} left={width * 0.03} />
          <Dancer clock={clock} width={bull} left={width * 0.03} late={HOP / 2} fromRight />
        </>
      ) : <Dancer clock={clock} width={bull} left={(width - bull) / 2} />}
      <Petals clock={clock} width={width} height={height} />
    </>
  );
}

/** `before` is the paid share before this payment, `all` means no shop is left to pay, `many` that there is more than one shop. */
export function Cleared({ amountPaise, before, shop, all, many }) {
  const { t } = useI18n();
  const { crop } = useTheme();
  const insets = useSafeAreaInsets();
  const [size, setSize] = useState(null);
  const clock = useRef(new Animated.Value(0)).current;
  const dancing = useRef(true);
  const timer = useRef(null);
  const ready = Boolean(size);

  const play = useRef((from) => {
    dancing.current = true;
    clock.setValue(from);
    Animated.timing(clock, { toValue: END, duration: END - from, easing: Easing.linear, useNativeDriver: NATIVE }).start(({ finished }) => { if (finished) dancing.current = false; });
    if (NATIVE) timer.current = setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {}), THROW - from);
  }).current;

  useEffect(() => {
    if (!ready) return undefined;
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((reduced) => {
      if (!live) return;
      if (reduced) clock.setValue(END); // the last picture, standing still
      else play(0);
    });
    return () => { live = false; clearTimeout(timer.current); clock.stopAnimation(); };
  }, [ready, clock, play]);

  return (
    <View style={{ flex: 1 }}>
      {/* A tap on the picture throws the gulal again. */}
      <Pressable
        aria-hidden accessible={false} focusable={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden
        onPress={() => { if (!dancing.current) play(THROW - 60); }}
        onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
        style={{ flex: 1, minHeight: 200, overflow: 'hidden' }}
      >
        <FarmScene crop={crop} />
        <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
          {size ? <Party clock={clock} before={before} crop={crop} all={all} {...size} top={insets.top + 34} /> : null}
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, paddingTop: insets.top }}><Toran /></View>
        </View>
      </Pressable>
      <View style={{ backgroundColor: C.white, padding: 24, paddingBottom: insets.bottom + 24, gap: 6 }} accessibilityLiveRegion="polite">
        <T display size={30} color={C.paid}>{t('shopCleared', { shop: shop.name })}</T>
        {all && many ? <T size={18} weight="bold">{t('allShopsClear')}</T> : null}
        <T size={17}>{t('paymentSaved', { amount: formatRupees(amountPaise) })}</T>
        {shop.paidPaise !== amountPaise ? <T size={17}>{t('paidInAll', { amount: formatRupees(shop.paidPaise) })}</T> : null}
        <Button title={t('done')} onPress={() => router.back()} style={{ marginTop: 10 }} />
      </View>
    </View>
  );
}
