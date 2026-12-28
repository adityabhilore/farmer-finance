// What an admin can change for the whole app: the settings and the messages to farmers.
import { z } from 'zod';
import { CROPS, LANGUAGES } from './schemas.js';

const realDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;
const line = (max) => z.string({ error: 'required' }).trim().max(max, 'tooLong');

/** Everything is public: the app and the website show it. An empty text means it is not filled in yet. */
export const settingsSchema = z.object({
  supportPhone: line(20).refine((v) => !v || /^\+?\d[\d -]{4,}$/.test(v), 'badPhone'),
  owner: line(100), // the person or company that runs Hishob
  contact: line(120), // a phone number or email address
  updated: line(10).refine((v) => !v || realDate(v), 'badDate'), // the date of the privacy policy
  backupDays: line(3).refine((v) => !v || /^[1-9]\d*$/.test(v), 'badDays'), // how long database backups are kept
});
export const SETTINGS = Object.keys(settingsSchema.shape);

/** Closes a question from a farmer. The answer can be left out, for example after a phone call. */
export const answerSchema = z.object({ answer: line(500) });

/** Who gets a message. An empty list means everyone. */
export const audienceSchema = z.object({
  districts: z.array(z.string().min(1).max(80)).max(100).default([]),
  crops: z.array(z.enum(CROPS)).default([]),
  languages: z.array(z.enum(LANGUAGES)).default([]),
});

const words = z.object({ title: line(80).min(1, 'required'), text: line(500).min(1, 'required') }).optional();
export const noticeSchema = audienceSchema.extend({
  id: z.uuid('invalidId').optional(),
  texts: z.object({ mr: words, hi: words, en: words }).refine((t) => LANGUAGES.some((code) => t[code]), 'needText'),
  endsOn: z.string({ error: 'badDate' }).refine(realDate, 'badDate'), // the last day it is shown
});

/** The language a farmer reads a message in: their own, or the first one that was written. */
export const noticeLanguage = (texts, language) => [language, ...LANGUAGES].find((code) => texts[code]);
