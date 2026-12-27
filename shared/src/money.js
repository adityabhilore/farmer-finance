// All money is held as whole paise (integers) so balances never drift from rounding.

export const MAX_PAISE = 1_000_000_000; // ₹1 crore per bill

/** "1,250.50" or 1250.5 -> 125050. Returns null when it is not a valid amount. */
export function toPaise(value) {
  const text = String(value ?? '').replace(/[₹,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const [rupees, fraction = ''] = text.split('.');
  return Number(rupees) * 100 + Number(fraction.padEnd(2, '0'));
}

/** 12345678 -> "₹1,23,456.78" (Indian grouping; paise shown only when present). */
export function formatRupees(paise, { symbol = true } = {}) {
  const negative = paise < 0;
  const abs = Math.abs(Math.round(paise));
  const digits = String(Math.floor(abs / 100));
  const last3 = digits.slice(-3);
  const rest = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  const fraction = abs % 100;
  return (
    (negative ? '-' : '') +
    (symbol ? '₹' : '') +
    (rest ? `${rest},${last3}` : last3) +
    (fraction ? `.${String(fraction).padStart(2, '0')}` : '')
  );
}

/** Quantity may have up to 3 decimals. Integer maths avoids 0.1 + 0.2 problems. */
export function lineAmount(quantity, pricePaise) {
  return Math.round((Math.round(Number(quantity) * 1000) * pricePaise) / 1000);
}
