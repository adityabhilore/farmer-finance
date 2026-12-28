// A fruit that ripens with money: the ripe share equals the paid share of a shop or bill.
import { useEffect, useId, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, Rect } from 'react-native-svg';
import { CROP_THEMES, cropLook } from '../theme';

/** Whole parts only. Never shows fully ripe while money is due, or fully green once some is paid. */
function ripeCount(ratio, parts) {
  if (ratio >= 1) return parts;
  if (ratio <= 0) return 0;
  return Math.min(parts - 1, Math.max(1, Math.round(ratio * parts)));
}

export const GRAPES = [4, 5, 4, 3, 2, 1].flatMap((n, row) =>
  Array.from({ length: n }, (_, i) => ({ x: 50 + (i - (n - 1) / 2) * 17, y: 44 + row * 14.5 })),
);
export const GRAPE_ORDER = [18, 12, 16, 9, 14, 4, 17, 7, 11, 1, 15, 5, 10, 13, 2, 8, 0, 6, 3];
const ARILS = [3, 4, 5, 4, 3].flatMap((n, row) =>
  Array.from({ length: n }, (_, i) => ({ x: 50 + (i - (n - 1) / 2) * 12.5, y: 52 + row * 11 })),
);
const ARIL_ORDER = [9, 5, 13, 8, 10, 4, 14, 1, 17, 6, 12, 3, 15, 0, 18, 7, 11, 2, 16];

/** The stem and two leaves of a bunch. */
export function GrapeTop({ c }) {
  return (
    <G>
      <Path d="M50 4C50 16 49 24 50 38" stroke={c.soil} strokeWidth={4} strokeLinecap="round" fill="none" />
      <Path d="M50 22C38 8 20 10 10 20c4 2 4 5 3 9 5-1 8 1 10 5 4-4 8-4 12-1 3-4 9-6 15-11z" fill={c.leaf} />
      <Path d="M50 22C62 10 78 12 88 24c-5 1-6 4-6 8-5-2-9 0-11 3-5-5-13-7-21-13z" fill={c.leafDark} />
    </G>
  );
}

function Grape({ c, ratio }) {
  const ripe = new Set(GRAPE_ORDER.slice(0, ripeCount(ratio, 19)));
  return (
    <G>
      <GrapeTop c={c} />
      {GRAPES.map((g, i) => {
        const tones = ripe.has(i) ? c.ripe : c.unripe;
        return (
          <G key={i}>
            <Circle cx={g.x} cy={g.y} r={10} fill={tones[i % 3]} stroke={tones[2]} strokeWidth={1} />
            <Ellipse cx={g.x - 3} cy={g.y - 3.5} rx={2.8} ry={1.9} fill="#FFFFFF" opacity={0.45} />
          </G>
        );
      })}
    </G>
  );
}

const BULB = 'M50 34C56 48 90 54 90 84c0 24-20 35-40 35S10 108 10 84C10 54 44 48 50 34z';
function Onion({ c, ratio }) {
  const id = `b${useId().replace(/\W/g, '')}`;
  const top = 119 - (ripeCount(ratio, 12) / 12) * 85;
  return (
    <G>
      <Path d="M48 42C40 28 30 16 16 8c18 2 30 12 34 26C50 20 54 8 62 2c-2 12-4 22-8 32 6-10 16-18 30-18-14 6-24 14-30 26z" fill={c.leaf} />
      <Path d="M50 42C50 28 54 12 62 2c-2 12-4 22-8 40z" fill={c.leafDark} />
      <Path d="M42 118l-5 9M50 119v10M58 118l5 9M46 119l-2 8M54 119l3 8" stroke="#C9B79A" strokeWidth={2} strokeLinecap="round" />
      <Defs>
        <ClipPath id={id}><Rect x="0" y={top} width="100" height={130 - top} /></ClipPath>
      </Defs>
      <Path d={BULB} fill={c.unripe[0]} stroke={c.unripe[2]} strokeWidth={1.5} />
      <Path d={BULB} fill={c.ripe[0]} clipPath={`url(#${id})`} />
      <Path d="M50 36C30 56 26 98 44 118M50 36c20 20 24 62 6 82M50 36C22 54 12 76 22 106M50 36c28 18 38 40 28 70" stroke={c.ripe[2]} strokeOpacity={0.45} strokeWidth={1.5} fill="none" />
      <Path d="M24 74c2-8 7-13 13-17" stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={4} strokeLinecap="round" fill="none" />
    </G>
  );
}

function Pomegranate({ c, ratio }) {
  const ripe = new Set(ARIL_ORDER.slice(0, ripeCount(ratio, 19)));
  return (
    <G>
      <Path d="M50 4v24" stroke={c.soil} strokeWidth={4} strokeLinecap="round" />
      <Path d="M50 14C62 4 78 6 88 14 76 24 60 24 50 14z" fill={c.leaf} />
      <Path d="M50 18C40 10 24 12 16 20c12 8 26 8 34-2z" fill={c.leafDark} />
      <Path d="M50 26c26 0 42 20 42 46 0 24-18 42-36 45l4 11-10-5-10 5 4-11C26 114 8 96 8 72 8 46 24 26 50 26z" fill="#D9573F" />
      <Path d="M50 26c26 0 42 20 42 46 0 24-18 42-36 45 14-10 22-26 22-46S66 32 50 26z" fill="#B93F2F" />
      <Path d="M50 40c20-2 35 12 34 33-1 19-15 33-34 33S17 92 16 73c-1-21 14-35 34-33z" fill="#FFF3DC" />
      {ARILS.map((a, i) => {
        const tones = ripe.has(i) ? c.ripe : c.unripe;
        return (
          <G key={i}>
            <Ellipse cx={a.x} cy={a.y} rx={6} ry={5.6} fill={tones[i % 3]} stroke={ripe.has(i) ? tones[2] : '#D9AE86'} strokeWidth={0.9} />
            <Circle cx={a.x - 1.8} cy={a.y - 1.8} r={1.3} fill="#FFFFFF" opacity={0.7} />
          </G>
        );
      })}
    </G>
  );
}

function Sugarcane({ c, ratio }) {
  const ripe = ripeCount(ratio, 18);
  return (
    <G>
      {[24, 50, 76].map((x, cane) => (
        <G key={x}>
          <Path d={`M${x} 40C${x - 4} 22 ${x - 14} 12 ${x - 22} 12c10-4 19 2 22 12 2-12 8-20 16-22-6 8-8 20-10 38z`} fill={cane === 1 ? c.leaf : c.leafDark} />
          <Path d={`M${x + 4} 44c4-12 12-16 20-14-8 2-13 8-16 18z`} fill={c.leaf} />
          {Array.from({ length: 6 }, (_, i) => {
            const isRipe = i * 3 + cane < ripe; // all three canes ripen upwards together
            const tones = isRipe ? c.ripe : c.unripe;
            const y = 114 - i * 15;
            return (
              <G key={i}>
                <Rect x={x - 7.5} y={y} width={15} height={14} rx={3} fill={tones[(i + cane) % 2]} />
                <Rect x={x - 5} y={y + 2} width={2.5} height={10} rx={1.2} fill="#FFFFFF" opacity={0.4} />
                <Rect x={x - 8.5} y={y + 12.5} width={17} height={2.5} rx={1.2} fill={tones[2]} />
              </G>
            );
          })}
        </G>
      ))}
    </G>
  );
}

/** A leafy plant for every other crop. It has no parts to ripen. */
function Plant({ c }) {
  const leaf = (d, fill) => <Path d={d} fill={fill} />;
  return (
    <G>
      <Path d="M50 118C48 90 52 60 50 26" stroke={c.leafDark} strokeWidth={5} strokeLinecap="round" fill="none" />
      {leaf('M50 92C34 94 16 86 8 68c20-2 36 6 42 24z', c.leaf)}
      {leaf('M50 92c16 2 34-6 42-24-20-2-36 6-42 24z', c.leafDark)}
      {leaf('M50 64C36 64 22 54 18 38c18 0 30 10 32 26z', c.leafDark)}
      {leaf('M50 64c14 0 28-10 32-26-18 0-30 10-32 26z', c.leaf)}
      {leaf('M50 36C40 28 40 14 50 4c10 10 10 24 0 32z', c.leaf)}
      <Path d="M24 122c6-10 16-12 26-12s20 2 26 12z" fill={c.soil} />
    </G>
  );
}

const SHAPES = { grape: Grape, onion: Onion, pomegranate: Pomegranate, sugarcane: Sugarcane, other: Plant };
/** Grapes and pomegranates hang from above. Onions and cane stand on the soil. */
export const HANGS = { grape: true, pomegranate: true, onion: false, sugarcane: false, other: false };

export function CropMeter({ crop, ratio, width = 96 }) {
  const look = cropLook(crop);
  const Shape = SHAPES[look];
  return (
    <Svg width={width} height={width * 1.3} viewBox="0 0 100 130">
      <Shape c={CROP_THEMES[look]} ratio={ratio} />
    </Svg>
  );
}

/** Moves from one value to another once, for the moment a payment is saved. */
export function useRipening(from, to, delay = 500, duration = 1400) {
  const [value, setValue] = useState(from);
  useEffect(() => {
    let frame;
    let timer;
    let stopped = false;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((reduced) => {
      if (stopped) return;
      if (reduced) return setValue(to);
      timer = setTimeout(() => {
        const began = Date.now();
        const step = () => {
          const p = Math.min(1, (Date.now() - began) / duration);
          setValue(from + (to - from) * p);
          if (p < 1) frame = requestAnimationFrame(step);
        };
        step();
      }, delay);
    });
    return () => {
      stopped = true;
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [from, to, delay, duration]);
  return value;
}
