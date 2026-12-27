// The farm behind the numbers: sky, flat-topped Sahyadri hills, and rows of the farmer's crop.
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';
import { CROP_THEMES } from '../theme';
import { DAY, House, NightLights, SkyMotion, useSky } from './sky';

const HORIZON = 300;
// Planted rows meet at one far point, the way they look from the edge of a field.
const ROWS = Array.from({ length: 13 }, (_, i) => (i - 6) * 95);

// Vines are trained on wires, so from the road each row reads as one long hedge with bunches under it.
function Vines({ c }) {
  return (
    <G>
      {[0, 1, 2, 3].map((row) => {
        const depth = (row + 1) / 4;
        const y = HORIZON + 8 + depth * depth * 92;
        const r = 5 + depth * 13;
        const side = Math.ceil(300 / (r * 1.25));
        const plants = Array.from({ length: side * 2 + 1 }, (_, i) => ({ i, x: 200 + (i - side) * r * 1.25 }));
        return (
          <G key={row}>
            <Path d={`M-300 ${y + r * 1.5}h1000v${r * 0.5}h-1000z`} fill={c.soil} opacity={0.45} />
            {plants.filter((p) => p.i % 5 === 0).map((p) => (
              <Path key={p.i} d={`M${p.x} ${y - r * 1.5}v${r * 3.2}`} stroke={c.soilDark} strokeWidth={r * 0.18} />
            ))}
            {plants.map((p) => (
              <Circle key={p.i} cx={p.x} cy={y + (p.i % 3) * r * 0.12} r={r} fill={p.i % 2 ? c.leaf : c.leafDark} />
            ))}
            {plants.filter((p) => p.i % 3 === 1).map((p) => (
              <Path key={p.i} d={`M${p.x - r * 0.38} ${y + r * 0.55}h${r * 0.76}l${-r * 0.38} ${r * 0.95}z`} fill={c.ripe[1]} stroke={c.ripe[1]} strokeWidth={r * 0.2} strokeLinejoin="round" />
            ))}
          </G>
        );
      })}
    </G>
  );
}

// Pomegranates grow on separate round bushes.
function Orchard({ c }) {
  return (
    <G>
      {[0, 1, 2, 3].flatMap((row) => {
        const depth = (row + 1) / 4;
        const y = HORIZON + 2 + depth * depth * 88;
        const r = 5 + depth * 17;
        return Array.from({ length: 21 }, (_, i) => {
          const x = 200 + (i - 10) * r * 2.9 + (row % 2 ? r * 1.4 : 0);
          return (
            <G key={`${row}-${i}`}>
              <Path d={`M${x} ${y}v${r * 1.5}`} stroke={c.soilDark} strokeWidth={r * 0.2} />
              <Circle cx={x - r * 0.55} cy={y + r * 0.2} r={r * 0.75} fill={c.leafDark} />
              <Circle cx={x + r * 0.55} cy={y + r * 0.2} r={r * 0.75} fill={c.leafDark} />
              <Circle cx={x} cy={y - r * 0.2} r={r * 0.95} fill={c.leaf} />
              {[[-0.6, 0.3], [0.1, -0.4], [0.55, 0.35], [-0.05, 0.4]].map(([fx, fy]) => (
                <Circle key={fx} cx={x + fx * r} cy={y + fy * r} r={r * 0.17} fill={c.ripe[1]} />
              ))}
            </G>
          );
        });
      })}
    </G>
  );
}

function Sprouts({ c, tall }) {
  return (
    <G>
      {[0, 1, 2, 3, 4].flatMap((row) => {
        const depth = (row + 1) / 5;
        const y = HORIZON + 8 + depth * depth * 105;
        const gap = 14 + depth * 30;
        const h = (tall ? 34 : 12) * (0.4 + depth);
        return Array.from({ length: 31 }, (_, i) => {
          const x = 200 + (i - 15) * gap + (row % 2 ? gap / 2 : 0);
          return (
            <Path
              key={`${row}-${i}`}
              d={`M${x} ${y}q${-h * 0.15} ${-h * 0.6} ${-h * 0.5} ${-h}M${x} ${y}q0 ${-h * 0.7} ${h * 0.08} ${-h * 1.2}M${x} ${y}q${h * 0.15} ${-h * 0.6} ${h * 0.55} ${-h * 0.9}`}
              stroke={(i + row) % 2 ? c.leaf : c.leafDark}
              strokeWidth={1 + depth * 1.8}
              strokeLinecap="round"
              fill="none"
            />
          );
        });
      })}
    </G>
  );
}

/** `live` follows the time of day and moves. `strip` is the low, wide view on top of a tab. `house` can be left out. */
export function FarmScene({ crop, live, strip, house = live, style }) {
  const c = CROP_THEMES[crop] ?? CROP_THEMES.grape;
  const now = useSky();
  const sky = live ? now : DAY;
  const colors = sky.sky;
  const id = `sky-${crop}-${sky.phase}`;
  return (
    <View style={[StyleSheet.absoluteFill, style]} pointerEvents="none" aria-hidden>
      <Svg width="100%" height="100%" viewBox={strip ? '-60 90 520 245' : '0 0 400 440'} preserveAspectRatio="xMidYMax slice">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors[0]} />
            <Stop offset="0.7" stopColor={colors[1]} />
          </LinearGradient>
        </Defs>
        <Path d="M-300-900h1000v1400h-1000z" fill={colors[0]} />
        <Path d="M-300 0h1000v440h-1000z" fill={`url(#${id})`} />
        {sky.sun ? <Circle cx={sky.sun.x} cy={sky.sun.y} r={sky.sun.r} fill={sky.sun.color} /> : null}
        {sky.phase === 'night' ? <NightLights /> : null}
        <Path d="M-300 262l60-30h70l24-18h60l30 34 40 6 34-40h74l20 20h36l26-44h60l22 40 42 8 30-26h76l24 30 60 6 40-24h80l40 30v80h-1000z" fill={c.far} />
        <Path d="M-300 290l90-22h60l40 14 60-26h90l36 22 64 8 52-24h78l40 18 70-14h70l80 26h110v60h-940z" fill={c.near} />
        <Path d={`M-300 ${HORIZON}h1000v200h-1000z`} fill={c.field} />
        {ROWS.map((dx) => (
          <Path key={dx} d={`M200 ${HORIZON}L${200 + dx * 2.2 - 14} 460h28z`} fill={c.row} opacity={0.55} />
        ))}
        {crop === 'grape' ? <Vines c={c} /> : crop === 'pomegranate' ? <Orchard c={c} /> : <Sprouts c={c} tall={crop === 'sugarcane'} />}
        {house ? <G transform="translate(136 0)"><House /></G> : null}
        {sky.shade ? <Path d="M-300 262l60-30h70l24-18h60l30 34 40 6 34-40h74l20 20h36l26-44h60l22 40 42 8 30-26h76l24 30 60 6 40-24h80l40 30v400h-1000z" fill={sky.shade[0]} opacity={sky.shade[1]} /> : null}
        {house && ['dusk', 'night'].includes(sky.phase) ? <Path d="M166 287h11v9h-11z" fill="#FFD45E" /> : null}
      </Svg>
      {live ? <SkyMotion sky={sky} /> : null}
    </View>
  );
}
