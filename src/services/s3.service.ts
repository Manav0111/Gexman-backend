import { S3Client, PutObjectCommand, GetObjectCommand, PutObjectAclCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env';

export interface UploadUrlResult {
  uploadUrl: string;
  objectUrl: string;
  key: string;
}

const s3Client = new S3Client({
  region: env.AWS_REGION,
  credentials: {
    accessKeyId: env.AWS_ACCESS_KEY_ID,
    secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
  },
});

export async function getPresignedPutUrl(originalName: string, contentType: string): Promise<UploadUrlResult> {
  const extension = originalName.split('.').pop() || 'bin';
  const key = `bills/${uuidv4()}.${extension}`;

  const command = new PutObjectCommand({
    Bucket: env.AWS_S3_BUCKET,
    Key: key,
    ContentType: contentType,
  });

  const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 300 });
  const objectUrl = `https://${env.AWS_S3_BUCKET}.s3.${env.AWS_REGION}.amazonaws.com/${key}`;

  return { uploadUrl, objectUrl, key };
}

export async function setObjectPublicRead(documentUrl: string): Promise<void> {
  const key = documentUrl.split('.amazonaws.com/')[1];
  try {
    await s3Client.send(new PutObjectAclCommand({
      Bucket: env.AWS_S3_BUCKET,
      Key: key,
      ACL: 'public-read',
    }));
  } catch (err) {
    console.error('[S3] Failed to set public-read ACL on:', key, err);
  }
}

export async function getSignedDownloadUrl(documentUrl: string): Promise<string> {
  const urlParts = documentUrl.split('.amazonaws.com/');
  const key = urlParts[1];

  const command = new GetObjectCommand({
    Bucket: env.AWS_S3_BUCKET,
    Key: key,
  });

  return getSignedUrl(s3Client, command, { expiresIn: 3600 });
}
