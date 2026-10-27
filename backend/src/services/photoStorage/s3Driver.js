import { randomUUID } from 'node:crypto';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';

// Profile photos in an S3-compatible bucket (Cloudflare R2 in deployment.md). Same interface as
// the disk driver; the key stored in the database is the object key.

const KEY_PATTERN = /^photos\/\d+\/[0-9a-f-]{36}\.webp$/;

export function s3Driver({ endpoint, region, bucket, accessKeyId, secretAccessKey, client }) {
  const s3 =
    client ??
    new S3Client({
      endpoint,
      region,
      credentials: { accessKeyId, secretAccessKey },
      // R2 and most S3-compatible services expect path-style URLs.
      forcePathStyle: true,
    });

  const checkKey = (key) => {
    // Keys come from the database, but never touch objects outside photos/.
    if (!KEY_PATTERN.test(key)) throw new Error('invalid photo path');
    return key;
  };

  return {
    async save(userId, buffer) {
      const key = checkKey(`photos/${userId}/${randomUUID()}.webp`);
      await s3.send(
        new PutObjectCommand({ Bucket: bucket, Key: key, Body: buffer, ContentType: 'image/webp' }),
      );
      return key;
    },
    async read(key) {
      try {
        const object = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: checkKey(key) }));
        return Buffer.from(await object.Body.transformToByteArray());
      } catch (error) {
        if (error.name === 'NoSuchKey' || error.$metadata?.httpStatusCode === 404) return null;
        throw error;
      }
    },
    async remove(key) {
      if (!key) return;
      await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: checkKey(key) }));
    },
  };
}
