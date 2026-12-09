import { z } from 'zod';

/** "Reportar un problema": the comment is required for "Otro". */
export const driverReportBody = z
  .object({
    kind: z.enum(['breakdown', 'road_closed', 'other'], { error: 'Elige el tipo de problema' }),
    comment: z.string().trim().max(500, 'Máximo 500 caracteres').optional(),
  })
  .refine((body) => body.kind !== 'other' || Boolean(body.comment), {
    path: ['comment'],
    message: 'Cuéntanos qué pasó',
  });
