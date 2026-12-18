import type { RequestHandler } from 'express';
import multer from "multer";
import { AppError } from '../utils/AppError';
import { ALLOWED_RESUME_MIME, MAX_RESUME_BYTES } from '../utils/resumeFile';

/**
 * memoryStorage: the file lives only in RAM for this request.
 * Nothing is ever written to disk, and nothing is stored in the database.
 */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_RESUME_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_RESUME_MIME.has(file.mimetype)) return cb(null, true);
    cb(new AppError('Resume must be a PDF, DOC or DOCX file', 400));
  },
});

export const uploadResume: RequestHandler = upload.single('resume');