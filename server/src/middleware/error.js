import { AppError } from '../utils/errors.js';
import { config } from '../config.js';

export const notFoundHandler = (_req, res) => res.status(404).json({ error: 'Route not found' });

export function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) return res.status(err.status).json({ error: err.message, details: err.details });
  if (err?.name === 'MulterError') return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'File is too large' : err.message });
  if (err?.code === 'P2002') return res.status(409).json({ error: 'A record with that value already exists' });
  if (err?.code === 'P2025') return res.status(404).json({ error: 'Record not found' });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Malformed JSON' });
  console.error(err);
  res.status(500).json({ error: 'Internal server error', ...(config.isProd ? {} : { detail: err.message }) });
}
