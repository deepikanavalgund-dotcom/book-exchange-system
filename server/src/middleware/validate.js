import { badRequest } from '../utils/errors.js';

export const validate = (schema, where = 'body') => (req, _res, next) => {
  const r = schema.safeParse(req[where]);
  if (!r.success) {
    const details = r.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    throw badRequest(details[0] ? `${details[0].field ? details[0].field + ': ' : ''}${details[0].message}` : 'Invalid input', details);
  }
  req[where] = r.data; // validated + stripped of unknown keys (prevents mass-assignment, e.g. "role")
  next();
};
