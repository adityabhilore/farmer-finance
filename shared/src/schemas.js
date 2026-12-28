import { z } from 'zod';
import { NO_FARM, SHARED } from './ledger.js';
import { MAX_PAISE } from './money.js';

export const CATEGORIES = ['FERTILIZER', 'PESTICIDE', 'INSECTICIDE', 'FUNGICIDE', 'HERBICIDE', 'SEED', 'EQUIPMENT', 'OTHER'];
export const UNITS = ['BAG', 'KG', 'GRAM', 'LITRE', 'ML', 'PACKET', 'BOTTLE', 'PIECE'];
export const METHODS = ['CASH', 'UPI', 'BANK', 'OTHER'];
export const CROPS = ['grape', 'onion', 'pomegranate', 'sugarcane'];
export const FARM_CROPS = [...CROPS, 'other'];
export const LANGUAGES = ['mr', 'hi', 'en'];
/** The largest bill photo or PDF: 8 MB. */
export const MAX_BILL_FILE_BYTES = 8 * 1024 * 1024;

// Messages are keys. The app translates them; the API returns them with an English fallback.
const text = (max, key = 'required') => z.string({ error: key }).trim().min(1, key).max(max, 'tooLong');
const optionalText = (max) =>
  z.string().trim().max(max, 'tooLong').nullish().transform((v) => v || null);
const id = z.uuid('invalidId');
const paise = z.number({ error: 'badAmount' }).int('badAmount').positive('badAmount').max(MAX_PAISE, 'amountTooBig');

/** Today's date in India, whatever the server or phone time zone is. */
export function todayIST(now = new Date()) {
  return new Date(now.getTime() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

const pastDate = z
  .string({ error: 'badDate' })
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'badDate')
  .refine((d) => !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d, 'badDate')
  .refine((d) => d >= '2000-01-01', 'badDate')
  .refine((d) => d <= todayIST(), 'futureDate');

export const mobile = z
  .string({ error: 'badMobile' })
  .transform((v) => v.replace(/[\s-]/g, '').replace(/^(\+91|0)(?=\d{10}$)/, ''))
  .pipe(z.string().regex(/^[6-9]\d{9}$/, 'badMobile'));
const password = z.string({ error: 'shortPassword' }).min(8, 'shortPassword').max(72, 'tooLong');

export const registerSchema = z.object({
  name: text(80),
  mobile,
  password,
  village: text(80),
  taluka: text(80),
  district: text(80),
  state: text(80),
  crop: z.enum(CROPS).default('grape'),
  language: z.enum(LANGUAGES).default('mr'),
});
export const loginSchema = z.object({ mobile, password: z.string({ error: 'required' }).min(1, 'required') });
export const profileSchema = registerSchema
  .omit({ mobile: true, password: true })
  .extend({ crop: z.enum(CROPS), language: z.enum(LANGUAGES) })
  .partial();
/** The details of a farmer when an admin adds or corrects an account. */
export const farmerSchema = registerSchema.omit({ password: true }).extend({ crop: z.enum(CROPS), language: z.enum(LANGUAGES) });
export const deleteFarmerSchema = farmerSchema.pick({ mobile: true });
export const changePasswordSchema = z.object({ currentPassword: text(200), newPassword: password });
export const deleteAccountSchema = loginSchema.pick({ password: true });

export const shopSchema = z.object({
  id: id.optional(),
  name: text(100),
  ownerName: optionalText(80),
  mobile: z
    .union([mobile, z.literal('')], { error: 'badMobile' })
    .nullish()
    .transform((v) => v || null),
  address: optionalText(300),
  notes: optionalText(500),
});

export const farmSchema = z.object({
  id: id.optional(),
  name: text(60),
  crop: z.union([z.enum(FARM_CROPS), z.uuid('required')], { error: 'required' }), // one of the drawn crops, or one that an admin added
  areaAcres: z
    .number({ error: 'badArea' })
    .positive('badArea')
    .max(10000, 'badArea')
    .refine((a) => Math.abs(a * 100 - Math.round(a * 100)) < 1e-6, 'badArea')
    .nullish()
    .transform((v) => v ?? null),
});

const thousandths = (n) => Math.round(n * 1000);
// Which farm a product went to. Empty shares and isShared false means the farmer has not said.
const farmUse = {
  shares: z.array(z.object({ farmId: id, quantity: z.number().positive('splitMismatch').max(100000, 'splitMismatch') })).max(20, 'splitMismatch').default([]),
  isShared: z.boolean().default(false),
};
/** The parts given to farms must add up to the whole quantity, with each farm listed once. */
export function splitIsRight({ shares, isShared }, quantity) {
  if (!shares.length) return true;
  if (isShared || new Set(shares.map((s) => s.farmId)).size !== shares.length) return false;
  return shares.reduce((t, s) => t + thousandths(s.quantity), 0) === thousandths(quantity);
}

export const itemSchema = z.object({
  productName: text(120),
  category: z.enum(CATEGORIES, { error: 'required' }),
  quantity: z
    .number({ error: 'badQuantity' })
    .positive('badQuantity')
    .max(100000, 'badQuantity')
    .refine((q) => Math.abs(q * 1000 - Math.round(q * 1000)) < 1e-6, 'badQuantity'),
  unit: z.enum(UNITS, { error: 'required' }),
  pricePaise: paise,
  ...farmUse,
}).refine((item) => splitIsRight(item, item.quantity), { path: ['shares'], error: 'splitMismatch' });

const billFields = {
  shopId: id,
  billNumber: optionalText(60),
  purchaseDate: pastDate,
  notes: optionalText(500),
  items: z.array(itemSchema).min(1, 'needItem').max(50, 'tooManyItems'),
};
// Whose part of the bill was paid. Empty means the farmer has not said.
const forFarms = z.array(z.union([id, z.literal(SHARED), z.literal(NO_FARM)])).max(30).transform((keys) => [...new Set(keys)]).default([]);
const paymentFields = {
  id: id.optional(),
  amountPaise: paise,
  method: z.enum(METHODS, { error: 'required' }),
  paidOn: pastDate,
  note: optionalText(200),
  forFarms,
};

export const purchaseSchema = z.object({
  id: id.optional(),
  ...billFields,
  // Money handed over at the counter. It is saved as its own payment entry.
  payment: z.object(paymentFields).nullish(),
});
export const correctionSchema = z.object({ operationId: id.optional(), reason: text(300, 'needReason'), ...billFields });
export const paymentSchema = z.object({ purchaseId: id, ...paymentFields });
/** Chooses farms for a saved bill: one entry per product, in the order of the bill. */
export const billFarmsSchema = z.object({ operationId: id.optional(), items: z.array(z.object(farmUse)).min(1).max(50) });
export const paymentFarmsSchema = z.object({ operationId: id.optional(), forFarms });
export const voidSchema = z.object({ operationId: id.optional(), reason: text(300, 'needReason') });

export const HELP_TOPICS = ['BILL', 'PAYMENT', 'DETAILS', 'APP', 'OTHER'];
/** How many questions of one farmer can wait at the same time. */
export const MAX_WAITING_HELP = 5;
export const helpSchema = z.object({
  id: id.optional(),
  topic: z.enum(HELP_TOPICS, { error: 'chooseOne' }),
  text: optionalText(500),
}).refine((h) => h.topic !== 'OTHER' || h.text, { path: ['text'], error: 'required' });

/** Runs a schema and returns { data } or { errors: { 'items.0.productName': 'required' } }. */
export function check(schema, value) {
  const result = schema.safeParse(value);
  if (result.success) return { data: result.data, errors: null };
  const errors = {};
  for (const issue of result.error.issues) errors[issue.path.join('.')] ??= issue.message;
  return { data: null, errors };
}
