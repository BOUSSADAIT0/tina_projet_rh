import fs from 'fs';
import path from 'path';
import { pipeline } from 'stream/promises';
import { createReadStream, createWriteStream } from 'fs';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  HeadObjectCommand,
  DeleteObjectCommand,
  CreateBucketCommand,
  HeadBucketCommand,
  CopyObjectCommand,
} from '@aws-sdk/client-s3';

function buildClient() {
  const endpoint = process.env.MINIO_ENDPOINT || 'localhost';
  const port = process.env.MINIO_PORT || '9000';
  const useSsl = process.env.MINIO_USE_SSL === 'true';
  const protocol = useSsl ? 'https' : 'http';
  return new S3Client({
    endpoint: `${protocol}://${endpoint}:${port}`,
    region: process.env.MINIO_REGION || 'us-east-1',
    credentials: {
      accessKeyId: process.env.MINIO_ACCESS_KEY || 'rh_minio_dev',
      secretAccessKey: process.env.MINIO_SECRET_KEY || 'rh_minio_dev_secret',
    },
    forcePathStyle: true,
  });
}

function getBucket() {
  return process.env.MINIO_BUCKET || 'rh-a3s-documents';
}

export function createMinioProvider() {
  const client = buildClient();
  const bucket = getBucket();

  return {
    backend: 'minio',
    bucket,

    async ensureReady() {
      try {
        await client.send(new HeadBucketCommand({ Bucket: bucket }));
      } catch (err) {
        const code = err?.$metadata?.httpStatusCode;
        if (code === 404 || err?.name === 'NotFound') {
          await client.send(new CreateBucketCommand({ Bucket: bucket }));
        } else if (code === 403) {
          return;
        } else {
          throw err;
        }
      }
    },

    async findFolderIn(parentPrefix, folderPrefix) {
      const prefix = `${parentPrefix}/${folderPrefix}`;
      const res = await client.send(new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: prefix,
        Delimiter: '/',
      }));
      if (res.CommonPrefixes?.length) {
        return res.CommonPrefixes[0].Prefix
          .replace(`${parentPrefix}/`, '')
          .replace(/\/$/, '');
      }
      return null;
    },

    async putFile(key, source, contentType) {
      let body;
      if (Buffer.isBuffer(source)) {
        body = source;
      } else if (typeof source === 'string') {
        body = createReadStream(source);
      } else {
        throw new Error('Invalid source for putFile');
      }
      await client.send(new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
      }));
      return { key, contentType };
    },

    async putText(key, text, contentType = 'text/plain') {
      await client.send(new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: text == null ? '' : String(text),
        ContentType: contentType,
      }));
      return { key, contentType };
    },

    async getFileStream(key) {
      const res = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      return res.Body;
    },

    async downloadToPath(key, destPath) {
      const stream = await this.getFileStream(key);
      fs.mkdirSync(path.dirname(destPath), { recursive: true });
      await pipeline(stream, createWriteStream(destPath));
      return destPath;
    },

    async listFiles(prefix) {
      const normalized = prefix.endsWith('/') ? prefix : `${prefix}/`;
      const res = await client.send(new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: normalized,
      }));
      return (res.Contents || [])
        .map((o) => o.Key?.slice(normalized.length))
        .filter((name) => name && !name.includes('/'))
        .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
    },

    async exists(key) {
      try {
        await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
        return true;
      } catch {
        return false;
      }
    },

    async deleteFile(key) {
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    },

    async copyFile(srcKey, destKey) {
      await client.send(new CopyObjectCommand({
        Bucket: bucket,
        CopySource: `${bucket}/${srcKey}`,
        Key: destKey,
      }));
    },

    async healthCheck() {
      await client.send(new HeadBucketCommand({ Bucket: bucket }));
      return { ok: true, backend: 'minio', bucket };
    },
  };
}
