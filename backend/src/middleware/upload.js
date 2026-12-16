import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOADS_ROOT = path.resolve(__dirname, '../../uploads');

export function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

export function createDiskUpload({ subdir, allowedExtensions, maxSizeMb = 20 }) {
  const storage = multer.diskStorage({
    destination: (req, _file, cb) => {
      const userId = req.user?.id ? String(req.user.id) : 'anonymous';
      const targetDir = path.join(UPLOADS_ROOT, subdir, userId);
      ensureDir(targetDir);
      cb(null, targetDir);
    },
    filename: (_req, file, cb) => {
      const safeBase = path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');
      cb(null, `${Date.now()}-${safeBase}`);
    },
  });

  return multer({
    storage,
    limits: { fileSize: maxSizeMb * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      if (!allowedExtensions.includes(ext)) {
        const err = new Error(
          `Unsupported file type "${ext}". Allowed types: ${allowedExtensions.join(', ')}`
        );
        err.statusCode = 400;
        return cb(err);
      }
      return cb(null, true);
    },
  });
}

export const pdfUpload = createDiskUpload({
  subdir: 'research',
  allowedExtensions: ['.pdf'],
  maxSizeMb: 20,
});

export const moleculeUpload = createDiskUpload({
  subdir: 'molecules',
  allowedExtensions: ['.smi', '.sdf', '.mol', '.txt'],
  maxSizeMb: 5,
});

export const sequenceUpload = createDiskUpload({
  subdir: 'sequences',
  allowedExtensions: ['.fasta', '.fa', '.fna', '.txt'],
  maxSizeMb: 5,
});
