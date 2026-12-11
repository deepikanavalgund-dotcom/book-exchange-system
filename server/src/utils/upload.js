import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { v2 as cloudinary } from 'cloudinary';
import { config } from '../config.js';
import { badRequest } from './errors.js';

export const UPLOAD_DIR = path.resolve('uploads');
export const EBOOK_DIR = path.join(UPLOAD_DIR, 'ebooks');
fs.mkdirSync(EBOOK_DIR, { recursive: true });
fs.mkdirSync(path.join(UPLOAD_DIR, 'images'), { recursive: true });

const useCloud = !!(config.cloudinary.cloudName && config.cloudinary.apiKey && config.cloudinary.apiSecret);
if (useCloud) cloudinary.config({ cloud_name: config.cloudinary.cloudName, api_key: config.cloudinary.apiKey, api_secret: config.cloudinary.apiSecret, secure: true });

// Memory storage + magic-byte check: the client-declared MIME type / extension is never trusted.
const mem = (maxMB) => multer({ storage: multer.memoryStorage(), limits: { fileSize: maxMB * 1024 * 1024, files: 1 } });
export const imageUpload = mem(4).single('image');
export const pdfUpload = mem(50).single('file');

export function sniffImage(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return 'webp';
  return null;
}
export const isPdf = (buf) => buf.length > 5 && buf.slice(0, 5).toString() === '%PDF-';

/** Validates + stores an uploaded image. Returns a URL (Cloudinary https URL, or /uploads/... for local dev). */
export async function storeImage(file, folder = 'covers') {
  if (!file) return null;
  const ext = sniffImage(file.buffer);
  if (!ext) throw badRequest('Only JPEG, PNG or WebP images are allowed');
  if (useCloud) {
    return await new Promise((resolve, reject) => {
      cloudinary.uploader.upload_stream({ folder: `dpl/${folder}`, resource_type: 'image' }, (err, r) => (err ? reject(err) : resolve(r.secure_url))).end(file.buffer);
    });
  }
  const name = `${crypto.randomUUID()}.${ext}`;
  await fs.promises.writeFile(path.join(UPLOAD_DIR, 'images', name), file.buffer);
  return `/uploads/images/${name}`;
}

export async function storePdf(file) {
  if (!file) throw badRequest('PDF file is required');
  if (!isPdf(file.buffer)) throw badRequest('File is not a valid PDF');
  const name = `${crypto.randomUUID()}.pdf`;
  await fs.promises.writeFile(path.join(EBOOK_DIR, name), file.buffer);
  return name;
}
