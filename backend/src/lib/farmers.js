export const FARMER = { role: 'FARMER' };
export const monthBack = () => new Date(Date.now() - 30 * 86400_000);

/** The farmers that the list or a download asks for. */
export function farmerFilter(query) {
  const text = (v) => (typeof v === 'string' ? v.trim().slice(0, 80) : '');
  const [search, district, status] = [text(query.search), text(query.district), text(query.status)];
  const like = { contains: search, mode: 'insensitive' };
  return {
    ...FARMER,
    ...(search && { OR: [{ name: like }, { mobile: like }, { village: like }, { taluka: like }] }),
    ...(district && { district }),
    ...(status === 'paused' && { isActive: false }),
    ...(status === 'active' && { isActive: true }),
    ...(status === 'quiet' && { AND: { OR: [{ lastSeenAt: null }, { lastSeenAt: { lt: monthBack() } }] } }), // also those who never opened it
  };
}
