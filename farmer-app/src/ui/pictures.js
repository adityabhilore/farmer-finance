// Drawn pictures for the big choices: what was bought, from which shop, and how it was paid. All on a 100 x 100 board.
import { Text, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { useStore } from '../store/store';
import { F, POLA } from '../theme';

const { blue, sun, gulal, marigold } = POLA;
const INK = '#15203A';
const Shade = ({ d }) => <Path d={d} fill="#000000" opacity={0.13} />;
const Ground = ({ rx = 34 }) => <Ellipse cx={50} cy={92} rx={rx} ry={4} fill="#000000" opacity={0.14} />;
const Sprout = ({ x, y, s = 1, color = '#31AA48', dark = '#148A3D' }) => (
  <G transform={`translate(${x} ${y}) scale(${s})`}>
    <Path d="M0 0V-14" stroke={dark} strokeWidth={3} strokeLinecap="round" />
    <Path d="M0-9C-11-8-16-15-16-23-6-23 0-18 0-9z" fill={color} />
    <Path d="M0-12C10-12 16-19 16-28 6-27 0-21 0-12z" fill={dark} />
  </G>
);

const Bottle = ({ body, cap, label = '#FFFFFF', children }) => (
  <G>
    <Ground rx={26} />
    <Rect x={40} y={8} width={20} height={13} rx={3} fill={cap} />
    <Path d="M42 20h16v7c10 3 15 9 15 18v40c0 4-3 7-7 7H34c-4 0-7-3-7-7V45c0-9 5-15 15-18z" fill={body} />
    <Shade d="M62 29c7 3 11 8 11 16v40c0 4-3 7-7 7h-7c4 0 6-3 6-7V45c0-7-1-12-3-16z" />
    <Rect x={27} y={47} width={46} height={33} fill={label} />
    {children}
  </G>
);

const PRODUCTS = {
  FERTILIZER: (
    <G>
      <Ground />
      <Path d="M24 22c5-5 47-5 52 0l5 62c1 6-3 9-8 9H27c-5 0-9-3-8-9z" fill="#FFF6DF" />
      <Path d="M22 40h56l2 22H20z" fill={sun} />
      <Path d="M24 22c-3-6-1-12 4-13 4 4 9 1 12-1 5 4 9 4 13 1 5 3 9 3 13 0 5 2 9 6 10 13-13 4-39 4-52 0z" fill="#F0DDB4" />
      <Path d="M26 22c14 4 34 4 48 0" stroke={gulal} strokeWidth={4} fill="none" strokeLinecap="round" />
      <Shade d="M68 23l8-1 5 62c1 6-3 9-8 9h-9c6 0 8-3 7-9z" />
      <Sprout x={50} y={83} s={1.5} />
    </G>
  ),
  PESTICIDE: (
    <G>
      <Ground />
      <Path d="M34 12h15v12H34z" fill={gulal} />
      <Path d="M52 24c0-9 24-9 24 4v12h-8V30c0-5-8-5-8 0z" fill="#1F5FD0" />
      <Path d="M28 24h30l18 12c3 2 4 4 4 8v41c0 5-3 8-7 8H28c-5 0-8-3-8-8V34c0-6 3-10 8-10z" fill="#3E86F0" />
      <Shade d="M70 32l6 4c3 2 4 4 4 8v41c0 5-3 8-7 8h-9c5 0 7-3 7-8V44c0-5 0-9-1-12z" />
      <Rect x={28} y={47} width={36} height={34} rx={4} fill="#FFFFFF" />
      <Path d="M46 51c8 9 11 13 11 18a11 11 0 0 1-22 0c0-5 3-9 11-18z" fill={gulal} />
      <Path d="M40 70c0 4 3 6 6 6" stroke="#FFFFFF" strokeWidth={2.5} strokeLinecap="round" fill="none" />
    </G>
  ),
  INSECTICIDE: (
    <Bottle body={marigold} cap={INK}>
      <Path d="M31 77c4-14 16-22 38-24-1 10-4 17-9 22-4-6-9-5-11 1-6 3-12 3-18 1z" fill="#31AA48" />
      {[[37, 68, 5.5], [43, 63, 6], [50, 60, 6.3], [57, 62, 6.3]].map(([x, y, r], i) => <Circle key={x} cx={x} cy={y} r={r} fill={i % 2 ? '#F2C230' : '#D3182A'} stroke={INK} strokeWidth={1.4} />)}
      <Path d="M62 52l-2-4M66 53l3-4" stroke={INK} strokeWidth={2} strokeLinecap="round" />
      <Circle cx={63.5} cy={59} r={7} fill="#D3182A" stroke={INK} strokeWidth={1.4} />
      <Circle cx={66} cy={58} r={1.8} fill={INK} />
    </Bottle>
  ),
  FUNGICIDE: (
    <G>
      <Ground rx={30} />
      <Path d="M23 13h54l-3 7 3 6v60c0 4-3 6-6 6H29c-3 0-6-2-6-6V26l3-6z" fill="#8E1FB0" />
      <Path d="M23 13h54l-3 7H26z" fill="#74158F" />
      <Shade d="M68 20h6l3 6v60c0 4-3 6-6 6h-8c4 0 5-2 5-6z" />
      <Circle cx={50} cy={56} r={22} fill="#FFFFFF" />
      <Path d="M33 57c0-11 8-18 17-18s17 7 17 18c-10 3-24 3-34 0z" fill={gulal} />
      <Path d="M45 59h10l2 12c0 4-14 4-14 0z" fill="#F0DDB4" />
      <Circle cx={43} cy={50} r={3} fill="#FFFFFF" /><Circle cx={53} cy={46} r={3.5} fill="#FFFFFF" /><Circle cx={60} cy={53} r={2.5} fill="#FFFFFF" />
    </G>
  ),
  HERBICIDE: (
    <Bottle body="#1C8A3C" cap={sun}>
      <Path d="M50 77V59M50 72c-9 0-13-5-14-11 8-1 13 3 14 11zM50 66c1-8 5-13 13-13 1 8-4 13-13 13z" stroke="#8A6A1E" strokeWidth={2.6} fill="#D9B44A" strokeLinejoin="round" strokeLinecap="round" />
      <Path d="M35 51l30 26M65 51L35 77" stroke="#D3182A" strokeWidth={5} strokeLinecap="round" />
    </Bottle>
  ),
  SEED: (
    <G>
      <Ground />
      <Path d="M20 16h44l-3 6 3 6v56c0 4-2 6-6 6H26c-4 0-6-2-6-6V28l3-6z" fill="#31AA48" />
      <Path d="M20 16h44l-3 6H23z" fill="#148A3D" />
      <Shade d="M56 22h5l3 6v56c0 4-2 6-6 6h-7c4 0 5-2 5-6z" />
      <Rect x={26} y={36} width={32} height={40} rx={4} fill="#FFF6DF" />
      <Sprout x={42} y={71} s={0.92} />
      {[[70, 84, 20], [80, 88, -25], [76, 76, 60], [87, 80, 10], [67, 91, -10]].map(([x, y, r]) => <Ellipse key={x} cx={x} cy={y} rx={6} ry={4} fill={r > 15 ? '#C98A2B' : '#E2A63D'} transform={`rotate(${r} ${x} ${y})`} />)}
    </G>
  ),
  EQUIPMENT: (
    <G>
      <Ground rx={38} />
      <Circle cx={36} cy={64} r={22} stroke={INK} strokeWidth={9} fill="none" />
      <Circle cx={36} cy={64} r={22} stroke="#3E86F0" strokeWidth={5} fill="none" />
      <Circle cx={36} cy={64} r={12} stroke={INK} strokeWidth={8} fill="none" />
      <Circle cx={36} cy={64} r={12} stroke="#2A60D6" strokeWidth={4.5} fill="none" />
      <Path d="M88 16L58 62" stroke="#A9672E" strokeWidth={7} strokeLinecap="round" />
      <Path d="M80 9l15 10" stroke="#7C4519" strokeWidth={7} strokeLinecap="round" />
      <Path d="M66 57c8 5 10 14 1 24-4 5-10 8-18 9 1-9 2-15 5-21 4-10 8-14 12-12z" fill="#9AA7BD" />
      <Path d="M66 57c8 5 10 14 1 24-4 5-10 8-18 9 8-6 15-18 17-33z" fill="#6D7B95" />
    </G>
  ),
  OTHER: (
    <G>
      <Ground rx={36} />
      <Path d="M14 38l36 12v42L14 78z" fill="#D9954A" />
      <Path d="M86 38L50 50v42l36-14z" fill="#B87430" />
      <Path d="M14 38l36-12 36 12-36 12z" fill="#EDB76F" />
      <Path d="M14 38l-7 11 36 12 7-11zM86 38l7 11-36 12-7-11z" fill="#F3C98C" />
      <Path d="M30 14l5 12M50 8v13M70 14l-5 12" stroke={gulal} strokeWidth={5} strokeLinecap="round" />
    </G>
  ),
};

const Note = ({ x = 0, y = 0, turn = 0, color = '#3FA85B' }) => (
  <G transform={`translate(${x} ${y}) rotate(${turn} 50 50)`}>
    <Rect x={12} y={30} width={76} height={42} rx={4} fill={color} />
    <Rect x={16.5} y={34.5} width={67} height={33} rx={2} fill="none" stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={2} />
    <Circle cx={50} cy={51} r={13} fill="#FFFFFF" />
    <Path d="M44 44h12M44 49h12M46 44c9 0 9 9 0 9l7 6" stroke={color} strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </G>
);
const Coin = ({ x, y }) => <G><Circle cx={x} cy={y} r={11} fill="#C98A00" /><Circle cx={x} cy={y - 1.5} r={11} fill={sun} /><Circle cx={x} cy={y - 1.5} r={7.5} fill="none" stroke="#C98A00" strokeWidth={1.6} /></G>;

const PAY = {
  full: (
    <G>
      <Note y={-16} turn={-9} color="#2F8F4A" /><Note y={-6} turn={3} color="#58B96F" /><Note y={6} />
      <Circle cx={80} cy={76} r={17} fill="#FFFFFF" /><Circle cx={80} cy={76} r={14} fill="#0B8A3C" />
      <Path d="M73 76l5 5.5 9-11" stroke="#FFFFFF" strokeWidth={4.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </G>
  ),
  some: <G><Note y={-10} turn={-5} /><Coin x={34} y={80} /><Coin x={56} y={84} /></G>,
  later: (
    <G>
      <Ground rx={30} />
      <Rect x={16} y={20} width={68} height={70} rx={7} fill="#FFFFFF" stroke="#BFCAE3" strokeWidth={2} />
      <Path d="M16 40V27c0-4 3-7 7-7h54c4 0 7 3 7 7v13z" fill={gulal} />
      <Path d="M33 12v15M67 12v15" stroke={INK} strokeWidth={5} strokeLinecap="round" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <Circle key={i} cx={29 + (i % 4) * 14} cy={i < 4 ? 53 : 67} r={3.6} fill="#BFCAE3" />)}
      <Circle cx={71} cy={77} r={16} fill={sun} /><Path d="M71 68v9.5l6 4" stroke={INK} strokeWidth={3.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </G>
  ),
  CASH: <G><Note y={-7} turn={-7} color="#58B96F" /><Note y={5} /></G>,
  UPI: (
    <G>
      <Ground rx={24} />
      <Rect x={27} y={8} width={46} height={83} rx={8} fill={INK} /><Rect x={31} y={15} width={38} height={68} rx={3} fill="#FFFFFF" />
      <Path d="M36 21h10v10H36zM54 21h10v10H54zM36 39h10v10H36z" fill="none" stroke={blue} strokeWidth={3.5} />
      <Path d="M53 38h4v4h-4zM60 38h4v4h-4zM56.5 45h4v4h-4z" fill={blue} />
      <Circle cx={50} cy={67} r={10} fill="#0B8A3C" /><Path d="M45 67l4 4 6.5-7.5" stroke="#FFFFFF" strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </G>
  ),
  BANK: (
    <G>
      <Ground rx={40} />
      <Path d="M50 12l40 22v6H10v-6z" fill={marigold} /><Circle cx={50} cy={29} r={5.5} fill="#FFFFFF" />
      <Path d="M18 42h11v34H18zM37 42h10v34H37zM54 42h10v34H54zM71 42h11v34H71z" fill="#F0DDB4" />
      <Path d="M14 76h72v7H14zM9 83h82v8H9z" fill="#B87430" />
    </G>
  ),
  method_OTHER: <G><Coin x={30} y={70} /><Coin x={70} y={70} /><Coin x={50} y={50} /><Coin x={50} y={78} /></G>,
};

const AWNINGS = [[gulal, '#FFFFFF'], [blue, sun], ['#0B8A3C', '#FFFFFF'], [marigold, '#FFF1BF'], ['#8E1FB0', sun]];
function Shop({ colors: [a, b] }) {
  return (
    <G>
      <Ground rx={42} />
      <Rect x={15} y={36} width={70} height={56} fill="#FFF1D6" />
      <Rect x={20} y={12} width={60} height={13} rx={2} fill={INK} /><Path d="M30 18.5h40" stroke={sun} strokeWidth={3.5} strokeLinecap="round" />
      <Rect x={22} y={52} width={34} height={24} fill="#2C4A7C" />
      <Path d="M26 76V63h8v13zM36 76V58h7v18zM45 76V65h8v11z" fill={sun} /><Path d="M36 76V58h7v18z" fill="#31AA48" />
      <Rect x={18} y={76} width={42} height={6} fill="#B87430" /><Rect x={21} y={82} width={36} height={10} fill="#D9954A" />
      <Rect x={64} y={52} width={16} height={40} fill="#7C4519" /><Circle cx={76} cy={73} r={1.8} fill={sun} />
      {Array.from({ length: 6 }, (_, i) => <Path key={i} d={`M${17 + i * 11} 25h11L${23.33 + i * 13.33} 42a6.67 6.67 0 0 1-13.33 0z`} fill={i % 2 ? b : a} />)}
    </G>
  );
}

const FIELDS = [['M8 30L46 22V56L8 58z', '#31AA48', '#148A3D'], ['M54 21L92 28V57L54 56z', '#9A4E29', '#4F9A3A'], ['M8 66L46 64V94L8 88z', '#E2A63D', '#B87430'], ['M54 64L92 65V87L54 94z', '#8E1FB0', '#31AA48']];
/** All fields together, or the same fields with one sack given out in parts. */
const FARMS = {
  all: <G>{FIELDS.map(([d, fill]) => <Path key={d} d={d} fill={fill} />)}{FIELDS.map(([d, , row], i) => <Path key={d} d={`M${i % 2 ? 58 : 12} ${i < 2 ? 36 : 74}h30M${i % 2 ? 58 : 12} ${i < 2 ? 47 : 84}h30`} stroke={row} strokeWidth={4} strokeLinecap="round" strokeDasharray="1 8" />)}</G>,
  split: (
    <G>
      <G transform="translate(25 -4) scale(0.5)">{PRODUCTS.FERTILIZER}</G>
      <Path d="M36 46L25 58M64 46l11 12" stroke={INK} strokeWidth={4} strokeLinecap="round" /><Path d="M23 50v10h10M77 50v10H67" stroke={INK} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M6 70L46 67V94L6 90z" fill="#31AA48" /><Path d="M54 67l40 3v20l-40 4z" fill="#9A4E29" />
      <Path d="M12 77h28M12 86h28" stroke="#148A3D" strokeWidth={4} strokeLinecap="round" strokeDasharray="1 8" /><Path d="M60 77h28M60 86h28" stroke="#4F9A3A" strokeWidth={4} strokeLinecap="round" strokeDasharray="1 8" />
    </G>
  ),
};

const Board = ({ size, children }) => <Svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>{children}</Svg>;
export const ProductPicture = ({ category, size = 96 }) => <Board size={size}>{PRODUCTS[category] ?? PRODUCTS.OTHER}</Board>;
/** The first product of a bill, a second one beside it, and how many more there are. */
export function ProductPile({ items }) {
  if (items.length === 1) return <ProductPicture category={items[0].category} size={58} />;
  return (
    <View style={{ width: 72, height: 50 }}>
      <View style={{ position: 'absolute', right: 0, top: 0 }}><ProductPicture category={items[1].category} size={44} /></View>
      <View style={{ position: 'absolute', left: 0, top: 4 }}><ProductPicture category={items[0].category} size={46} /></View>
      {items.length > 2 ? (
        <View style={{ position: 'absolute', right: -2, bottom: -4, minWidth: 24, height: 22, borderRadius: 11, paddingHorizontal: 5, backgroundColor: blue, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.bold, fontSize: 13, lineHeight: 18, color: '#FFFFFF' }} maxFontSizeMultiplier={1.2}>{`+${items.length - 2}`}</Text>
        </View>
      ) : null}
    </View>
  );
}
export const PayPicture = ({ kind, size = 96 }) => <Board size={size}>{PAY[kind === 'OTHER' ? 'method_OTHER' : kind]}</Board>;

/** A shop front. Awning colours go by the order the shops were added, so the first five all look different. */
export function ShopPicture({ id, size = 96 }) {
  const place = useStore(({ shops }) => {
    const own = shops.find((s) => s.id === id);
    return own ? shops.filter((s) => s.createdAt < own.createdAt || (s.createdAt === own.createdAt && s.id < own.id)).length : 0;
  });
  return <Board size={size}><Shop colors={AWNINGS[place % AWNINGS.length]} /></Board>;
}
export const FarmsPicture = ({ kind, size = 96 }) => <Board size={size}>{FARMS[kind]}</Board>;
