import multer from 'multer';
import { AppError } from './errorHandler.js';

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PHOTO_BYTES, files: 1 },
  fileFilter(_req, file, done) {
    if (ALLOWED_TYPES.has(file.mimetype)) return done(null, true);
    return done(
      new AppError(415, 'VALIDATION_ERROR', 'Usa una foto JPG, PNG o WebP', {
        photo: 'Usa una foto JPG, PNG o WebP',
      }),
    );
  },
}).single('photo');

/** Reads the `photo` field (jpg/png/webp, at most 5 MB) into req.file.buffer. */
export function photoUpload(req, res, next) {
  upload(req, res, (error) => {
    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
      return next(
        new AppError(413, 'VALIDATION_ERROR', 'La foto no puede pesar más de 5 MB', {
          photo: 'La foto no puede pesar más de 5 MB',
        }),
      );
    }
    if (error)
      return next(
        error instanceof AppError
          ? error
          : new AppError(400, 'VALIDATION_ERROR', 'No pudimos recibir la foto'),
      );
    if (!req.file) {
      return next(
        new AppError(400, 'VALIDATION_ERROR', 'Elige una foto', { photo: 'Elige una foto' }),
      );
    }
    return next();
  });
}
