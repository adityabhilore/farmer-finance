// The farmer's land from above. Every farm is a field planted with its own crop; more acres make a wider field.
import { useId } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Path, Polygon, Rect } from 'react-native-svg';
import { C, CROP_THEMES, POLA } from '../theme';
import { useI18n } from '../i18n';
import { CropMeter } from './crops';
import { Icon } from './icons';
import { T } from './kit';

const W = 360;
const LANE = 4; // half the width of the path between two fields
const ROW = 132;
const SLANTS = [-8, 7, -5, 9];

// Rows of plants are dashed lines: each dash is one plant. [colour, width, dash]
const PLANTING = {
  grape: { soil: '#8CC25A', gap: 21, angle: -16, rows: (c) => [['#4F9A3A', 15, null, 3], [c.leafDark, 13, '9 2'], [c.leaf, 8, '5 6'], [c.ripe[1], 5.5, '0.1 13']] },
  onion: { soil: '#A85A2C', gap: 13, angle: 12, rows: (c) => [['#86431D', 7], [c.leaf, 5.5, '0.1 9'], ['#A9CF74', 2.4, '0.1 9']] },
  pomegranate: { soil: '#B98A5C', gap: 27, angle: -8, rows: (c) => [['#8F653E', 20, '0.1 27', 2.500], [c.leafDark, 20, '0.1 27'], [c.leaf, 13, '0.1 27'], [c.ripe[1], 4.5, '0.1 9']] },
  sugarcane: { soil: '#4FA83C', gap: 14, angle: 18, rows: (c) => [[c.leafDark, 9], [c.leaf, 7, '8 3'], ['#A9D06B', 2.6, '6 5']] },
  other: { soil: '#935524', gap: 19, angle: 9, rows: (c) => [['#743F16', 9], [c.leafDark, 11, '0.1 15'], [c.leaf, 6, '0.1 15']] },
};

function Planted({ crop, box }) {
  const plan = PLANTING[crop] ?? PLANTING.other;
  const c = CROP_THEMES[crop] ?? CROP_THEMES.other;
  const cx = (box.left + box.right) / 2;
  const cy = (box.top + box.bottom) / 2;
  const reach = Math.hypot(box.right - box.left, box.bottom - box.top) / 2 + 12;
  const lines = Math.ceil(reach / plan.gap);
  return (
    <G transform={`rotate(${plan.angle} ${cx} ${cy})`}>
      {Array.from({ length: lines * 2 + 1 }, (_, i) => cy + (i - lines) * plan.gap).map((y, i) => (
        <G key={y}>
          {plan.rows(c).map(([color, width, dash, drop = 0], n) => (
            <Path key={n} d={`M${cx - reach - (i % 2) * 6} ${y + drop}H${cx + reach}`} stroke={color} strokeWidth={width} strokeDasharray={dash} strokeLinecap={dash ? 'round' : 'butt'} />
          ))}
        </G>
      ))}
    </G>
  );
}

/** Puts fields two in a row. Returns each field's corners and the box its label sits in. */
function survey(farms, canAdd) {
  const fields = [...farms.map((farm) => ({ farm })), ...(canAdd ? [{ farm: null }] : [])];
  const plots = [];
  const corners = [];
  let top = 0;
  for (let i = 0; i < fields.length; i += 2) {
    const pair = fields.slice(i, i + 2);
    const r = i / 2;
    const last = i + 2 >= fields.length;
    const height = pair.length === 1 && !pair[0].farm ? 96 : ROW;
    const tilt = (row, edge) => (edge ? 0 : row % 2 ? 5 : -5);
    const [topTilt, bottomTilt] = [tilt(r, r === 0), tilt(r + 1, last)];
    const [a, b] = pair.map((p) => p.farm?.areaAcres);
    const share = pair[1] && !pair[1].farm ? 0.6 : a && b ? Math.min(0.6, Math.max(0.4, a / (a + b))) : 0.5;
    const split = pair.length === 1 ? null : share * W;
    const slant = SLANTS[r % SLANTS.length];
    // The edges of a row lean a little, like real field boundaries.
    const yTop = (x) => top + topTilt * (1 - (2 * x) / W) + (r === 0 ? 0 : LANE);
    const yBottom = (x) => top + height + bottomTilt * (1 - (2 * x) / W) - (last ? 0 : LANE);
    pair.forEach((field, side) => {
      const x0 = side ? [split + slant + LANE, split - slant + LANE] : [0, 0];
      const x1 = side || split === null ? [W, W] : [split + slant - LANE, split - slant - LANE];
      plots.push({
        ...field,
        key: field.farm?.id ?? 'add',
        points: [[x0[0], yTop(x0[0])], [x1[0], yTop(x1[0])], [x1[1], yBottom(x1[1])], [x0[1], yBottom(x0[1])]],
        box: { left: Math.max(...x0), right: Math.min(...x1), top: top + 6, bottom: top + height - 6 },
      });
    });
    if (split !== null && !last) corners.push([split - slant, top + height]);
    top += height;
  }
  return { plots, corners, height: top };
}

/** Fields stay in the order they were added, so the farmer always finds them in the same place. */
export function LandMap({ farms, max = farms.length, amount, onOpen, onAdd }) {
  const { t } = useI18n();
  const id = `land${useId().replace(/\W/g, '')}`;
  const { plots, corners, height } = survey(farms.slice().sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(0, max), Boolean(onAdd));
  const percent = (n, of) => `${(n / of) * 100}%`;
  return (
    <View style={{ width: '100%', aspectRatio: W / height, borderRadius: 16, overflow: 'hidden', backgroundColor: '#D9B982' }}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${height}`} aria-hidden>
        <Defs>
          {plots.map((p) => <ClipPath key={p.key} id={`${id}-${p.key}`}><Polygon points={p.points.join(' ')} /></ClipPath>)}
        </Defs>
        {plots.map((p) => (
          <G key={p.key}>
            <G clipPath={`url(#${id}-${p.key})`}>
              <Rect x={0} y={p.box.top - 20} width={W} height={ROW + 40} fill={p.farm ? (PLANTING[p.farm.crop] ?? PLANTING.other).soil : '#FFF0B8'} />
              {p.farm ? <Planted crop={p.farm.crop} box={p.box} /> : null}
            </G>
            <Polygon points={p.points.join(' ')} fill="none" stroke={p.farm ? '#5D4326' : '#A88B2C'} strokeWidth={2.5} strokeDasharray={p.farm ? undefined : '9 6'} strokeLinejoin="round" />
          </G>
        ))}
        {corners.map(([x, y], i) => (i % 2 ? (
          <G key={i}><Circle cx={x + 2} cy={y + 3} r={15} fill="#000000" opacity={0.18} /><Circle cx={x} cy={y} r={14} fill="#35692F" /><Circle cx={x - 3} cy={y - 3} r={9} fill="#4F8F45" /></G>
        ) : (
          <G key={i}><Circle cx={x + 1.5} cy={y + 2.5} r={12} fill="#000000" opacity={0.2} /><Circle cx={x} cy={y} r={11.5} fill="#B9B2A4" /><Circle cx={x} cy={y} r={7.5} fill="#2F7FA8" /><Path d={`M${x - 4} ${y - 2}q3-3 7-2`} stroke="#BFE3F2" strokeWidth={1.6} strokeLinecap="round" fill="none" /></G>
        )))}
      </Svg>
      {plots.map((p) => {
        const place = { position: 'absolute', left: percent(p.box.left, W), top: percent(p.box.top, height), width: percent(p.box.right - p.box.left, W), height: percent(p.box.bottom - p.box.top, height), alignItems: 'center', justifyContent: 'center' };
        const press = ({ pressed }) => [place, { transform: [{ scale: pressed ? 0.96 : 1 }] }];
        if (!p.farm) {
          return (
            <Pressable key={p.key} accessibilityRole="button" accessibilityLabel={t('addFarm')} onPress={onAdd} style={press}>
              <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: POLA.sun, alignItems: 'center', justifyContent: 'center', marginBottom: 4 }}><Icon name="plus" size={26} weight={3} /></View>
              <T weight="bold" size={17} numberOfLines={1}>{t('addFarm')}</T>
            </Pressable>
          );
        }
        const long = amount(p.farm).length > 8; // smaller text, so an amount is never cut short
        return (
          <Pressable key={p.key} accessibilityRole="button" accessibilityLabel={`${p.farm.name}, ${amount(p.farm)}`} onPress={() => onOpen(p.farm)} style={press}>
            <View style={{ marginBottom: -7, zIndex: 1 }}><CropMeter crop={p.farm.crop} ratio={1} width={44} /></View>
            <View style={{ maxWidth: '100%', backgroundColor: C.white, borderRadius: 8, paddingHorizontal: long ? 6 : 11, paddingTop: 7, paddingBottom: 4, alignItems: 'center' }}>
              <T size={15} weight="semi" numberOfLines={1} style={{ lineHeight: 19 }}>{p.farm.name}</T>
              <T size={long ? 14 : 17} weight="bold" numberOfLines={1} style={{ lineHeight: 22 }}>{amount(p.farm)}</T>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
