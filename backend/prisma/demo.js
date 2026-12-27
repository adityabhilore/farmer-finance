// Fills the development database with made-up farmers so the screens have something to show.
import { lineAmount, todayIST } from '@hishob/shared';
import { config } from '../src/config.js';
import { db } from '../src/lib/db.js';
import { hashPassword } from '../src/routes/auth.js';

if (config.isProduction) throw new Error('Demo data is only for development.');
const DEMO_MOBILE = '9876543210';
if (await db.user.findUnique({ where: { mobile: DEMO_MOBILE } })) {
  console.log('Demo data is already there.');
  process.exit(0);
}
const passwordHash = await hashPassword('demo1234');
const ago = (days) => new Date(Date.parse(todayIST()) - days * 86400_000);
const person = (name, mobile, village, taluka, district, crop, language) => ({
  name, mobile, passwordHash, village, taluka, district, state: 'Maharashtra', crop, language, lastSeenAt: new Date(),
});

const farmer = await db.user.create({
  data: person('Demo Shetkari', DEMO_MOBILE, 'Pimpalgaon Baswant', 'Niphad', 'Nashik', 'grape', 'en'),
});
const farmerId = farmer.id;
const shop = (name, ownerName, address) => db.shop.create({ data: { farmerId, name, ownerName, address } });
const shops = [
  await shop('Samarth Krushi Seva Kendra', 'Demo Owner', 'Market Yard Road, Pimpalgaon'),
  await shop('Balaji Agro Agency', null, 'Station Road, Niphad'),
  await shop('Godavari Beej Bhandar', null, 'Main Road, Lasalgaon'),
];

// [shop, days ago, bill no, [[product, category, qty, unit, rupees]], [[days ago, rupees, method]]]
const bills = [
  [0, 320, '1041', [['DAP 18:46', 'FERTILIZER', 8, 'BAG', 1350], ['Sulphate of Potash', 'FERTILIZER', 4, 'BAG', 1900]], [[290, 10000, 'CASH'], [230, 8400, 'UPI']]],
  [0, 210, '1187', [['Mancozeb 75 WP', 'FUNGICIDE', 6, 'KG', 480], ['Sulphur 80 WDG', 'FUNGICIDE', 10, 'KG', 120]], [[150, 2500, 'CASH']]],
  [0, 95, '1302', [['Calcium Nitrate', 'FERTILIZER', 5, 'BAG', 1250], ['Gibberellic Acid', 'OTHER', 10, 'GRAM', 95]], [[60, 3000, 'UPI']]],
  [0, 24, '1398', [['Imidacloprid 17.8 SL', 'INSECTICIDE', 2, 'LITRE', 1150], ['Urea', 'FERTILIZER', 6, 'BAG', 266.5]], []],
  [1, 130, 'B-77', [['Drip Lateral Pipe 16 mm', 'EQUIPMENT', 2, 'PIECE', 1850]], [[130, 3700, 'CASH']]],
  [1, 41, 'B-112', [['Copper Oxychloride', 'FUNGICIDE', 5, 'KG', 620], ['Neem Oil 1500 ppm', 'PESTICIDE', 3, 'LITRE', 540]], [[41, 2000, 'CASH'], [12, 1500, 'UPI']]],
  [2, 70, null, [['Onion Seed Fursungi', 'SEED', 2.5, 'KG', 1800]], [[70, 4500, 'UPI']]],
  [2, 6, '5521', [['Pendimethalin 30 EC', 'HERBICIDE', 2, 'LITRE', 640]], [[6, 1280, 'CASH']]],
];
for (const [s, days, billNumber, items, pays] of bills) {
  const rows = items.map(([productName, category, quantity, unit, rupees], position) => {
    const pricePaise = Math.round(rupees * 100);
    return { productName, category, quantity, unit, pricePaise, position, amountPaise: lineAmount(quantity, pricePaise) };
  });
  const totalPaise = rows.reduce((t, r) => t + r.amountPaise, 0);
  const bill = await db.purchase.create({
    data: {
      farmerId, shopId: shops[s].id, billNumber, purchaseDate: ago(days), totalPaise, originalTotalPaise: totalPaise,
      items: { create: rows },
    },
  });
  await db.history.create({
    data: { farmerId, entity: 'PURCHASE', entityId: bill.id, purchaseId: bill.id, action: 'CREATED', after: { totalPaise } },
  });
  for (const [paidDays, rupees, method] of pays) {
    const amountPaise = rupees * 100;
    const p = await db.payment.create({ data: { farmerId, purchaseId: bill.id, amountPaise, method, paidOn: ago(paidDays) } });
    await db.history.create({
      data: { farmerId, entity: 'PAYMENT', entityId: p.id, purchaseId: bill.id, action: 'CREATED', after: { amountPaise } },
    });
  }
}

const places = [
  ['Nashik', 'Dindori', 9, 'grape'], ['Pune', 'Junnar', 6, 'onion'], ['Solapur', 'Sangole', 5, 'pomegranate'],
  ['Kolhapur', 'Karvir', 5, 'sugarcane'], ['Ahilyanagar', 'Rahata', 4, 'onion'], ['Sangli', 'Tasgaon', 4, 'grape'], ['Satara', 'Karad', 2, 'sugarcane'],
];
let n = 0;
const others = places.flatMap(([district, taluka, count, crop]) =>
  Array.from({ length: count }, () => {
    n += 1;
    return person(`Demo Farmer ${n}`, `90000001${String(n).padStart(2, '0')}`, `${taluka} village`, taluka, district, crop, n % 4 ? 'mr' : 'hi');
  }),
);
await db.user.createMany({ data: others });
console.log(`Demo farmer ready: mobile ${DEMO_MOBILE}, password demo1234`);
await db.$disconnect();
