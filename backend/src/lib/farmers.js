import { cleanText } from './errors.js';

export const FARMER = { role: 'FARMER' };
export const monthBack = () => new Date(Date.now() - 30 * 86400_000);

const typed = (v) => (typeof v === 'string' ? cleanText(v.trim().slice(0, 80)) : '');
/** Finds these letters anywhere. % and _ mean "anything" to the database, so they are marked as plain letters. */
const like = (text) => ({ contains: text.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' });

/** A mobile number in any way of writing it, or words in any order. */
function searchFor(search) {
  if (/\d/.test(search) && /^\+?[\d\s-]+$/.test(search)) return { mobile: like(search.replace(/[\s-]/g, '').replace(/^(\+91|0)/, '').replace(/^\+/, '')) };
  return { AND: search.split(/\s+/).map((word) => ({ OR: ['name', 'mobile', 'village', 'taluka'].map((key) => ({ [key]: like(word) })) })) };
}

/** The farmers that the list or a download asks for. */
export function farmerFilter(query) {
  const [search, district, status] = [typed(query.search), typed(query.district), typed(query.status)];
  const parts = [search && searchFor(search), status === 'quiet' && { OR: [{ lastSeenAt: null }, { lastSeenAt: { lt: monthBack() } }] }].filter(Boolean); // quiet: also those who never opened it
  return {
    ...FARMER,
    ...(parts.length && { AND: parts }),
    ...(district && { district }),
    ...(status === 'paused' && { isActive: false }),
    ...(status === 'active' && { isActive: true }),
  };
}
