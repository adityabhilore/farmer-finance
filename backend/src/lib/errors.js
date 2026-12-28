import { check } from '@hishob/shared';

export class ApiError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    Object.assign(this, { status, code, fields });
  }
}
export const notFound = (what) => new ApiError(404, 'NOT_FOUND', `${what} was not found.`);

/** Without the null character and halves of an emoji. PostgreSQL cannot save those. */
export const cleanText = (text) => text.replaceAll('\0', '').toWellFormed();

/** Validates with a shared Zod schema or throws a 400 that lists each wrong field. */
export function parse(schema, body) {
  const { data, errors } = check(schema, body ?? {});
  if (errors) throw new ApiError(400, 'INVALID', 'Some details are missing or wrong.', errors);
  return data;
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function idParam(req, what) {
  if (!uuid.test(req.params.id)) throw notFound(what);
  return req.params.id;
}
