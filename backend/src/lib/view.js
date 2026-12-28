// Turns database rows into the JSON the apps receive.
const day = (d) => d.toISOString().slice(0, 10);

export const userView = (u) => ({
  id: u.id, role: u.role, name: u.name, mobile: u.mobile,
  village: u.village, taluka: u.taluka, district: u.district, state: u.state,
  crop: u.crop, language: u.language, mustChangePassword: u.mustChangePassword, supportUntil: u.supportUntil,
});
export const adminView = ({ id, name, mobile, rights, isActive, mustChangePassword, lastSeenAt }) => ({ id, name, mobile, rights, isActive, mustChangePassword, lastSeenAt });
export const shopView = ({ farmerId, ...shop }) => shop;
export const farmView = ({ farmerId, ...farm }) => ({ ...farm, areaAcres: farm.areaAcres === null ? null : Number(farm.areaAcres) });
export const paymentView = ({ farmerId, ...p }) => ({ ...p, paidOn: day(p.paidOn) });
export const purchaseView = ({ farmerId, photoKey, items, payments, ...p }) => ({
  ...p,
  purchaseDate: day(p.purchaseDate),
  hasPhoto: Boolean(photoKey),
  isPdf: Boolean(photoKey?.endsWith('.pdf')),
  items: items
    .slice()
    .sort((a, b) => a.position - b.position)
    .map(({ purchaseId, position, ...i }) => ({
      ...i,
      quantity: Number(i.quantity),
      shares: i.shares.map((s) => ({ farmId: s.farmId, quantity: Number(s.quantity) })),
    })),
});
export const helpView = ({ farmerId, ...h }) => h;
export const historyView = ({ farmerId, ...h }) => h;
