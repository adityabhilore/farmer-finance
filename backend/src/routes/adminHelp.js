// Questions from farmers, and their answers.
import { Router } from 'express';
import { answerSchema } from '@hishob/shared';
import { db } from '../lib/db.js';
import { allow } from '../lib/auth.js';
import { ApiError, idParam, notFound, parse } from '../lib/errors.js';
import { helpView } from '../lib/view.js';
import { logAction, paging } from './adminContent.js';

export const adminHelpRoutes = Router();

const farmer = { select: { id: true, name: true, mobile: true, village: true, district: true, language: true, supportUntil: true } };

/** The oldest question first while they wait, the newest answer first when they are done. */
adminHelpRoutes.get('/help', allow('HELP'), async (req, res) => {
  const { range, numbers } = paging(req);
  const done = req.query.status === 'done';
  const where = { doneAt: done ? { not: null } : null };
  const [total, rows] = await Promise.all([
    db.helpRequest.count({ where }),
    db.helpRequest.findMany({ where, include: { farmer }, orderBy: done ? { doneAt: 'desc' } : { createdAt: 'asc' }, ...range }),
  ]);
  res.json({ help: rows.map(helpView), ...numbers(total) });
});

adminHelpRoutes.get('/help/waiting', allow('HELP'), async (_req, res) => res.json({ waiting: await db.helpRequest.count({ where: { doneAt: null } }) }));

adminHelpRoutes.post('/help/:id/done', allow('HELP'), async (req, res) => {
  const id = idParam(req, 'Question');
  const { answer } = parse(answerSchema, req.body);
  const help = await db.$transaction(async (tx) => {
    const { count } = await tx.helpRequest.updateMany({ where: { id, doneAt: null }, data: { doneAt: new Date(), answer: answer || null } });
    const row = await tx.helpRequest.findUnique({ where: { id }, include: { farmer } });
    if (!row) throw notFound('Question');
    if (!count) throw new ApiError(409, 'ALREADY_DONE', 'This question is already done.');
    await logAction(tx, req, 'HELP_DONE', { farmerId: row.farmerId });
    return row;
  });
  res.json({ help: helpView(help) });
});
