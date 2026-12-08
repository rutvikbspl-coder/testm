import crypto from 'crypto';
import axios from 'axios';
import { env } from '../config/env';
import { DeviceTokenModel } from '../models/Social';

const localUploadedMedia = new Map<string, { buffer: Buffer; mimeType: string; fileName: string }>();

/**
 * Generates a Cloudinary direct-upload signature (or test fallback payload when unconfigured).
 */
export function createCloudinaryUploadSignature(folder = 'roamverly/properties') {
  const timestamp = Math.floor(Date.now() / 1000);
  if (!env.cloudinaryCloudName || !env.cloudinaryApiKey || !env.cloudinaryApiSecret) {
    return {
      mode: 'mock' as const,
      cloudName: 'roamverly-test',
      apiKey: 'demo_key',
      timestamp,
      folder,
      signature: 'mock_cloudinary_signature',
      uploadUrl: 'https://api.cloudinary.com/v1_1/roamverly-test/auto/upload',
    };
  }

  const toSign = `folder=${folder}&timestamp=${timestamp}${env.cloudinaryApiSecret}`;
  const signature = crypto.createHash('sha1').update(toSign).digest('hex');

  return {
    mode: 'cloudinary' as const,
    cloudName: env.cloudinaryCloudName,
    apiKey: env.cloudinaryApiKey,
    timestamp,
    folder,
    signature,
    uploadUrl: `https://api.cloudinary.com/v1_1/${env.cloudinaryCloudName}/auto/upload`,
  };
}

/**
 * Uploads a base64 / data-URI image to Cloudinary when configured, or stores it in the
 * local test media store and returns a directly renderable URL.
 */
export async function uploadImageAsset(params: {
  dataUri: string;
  folder?: string;
  fileName?: string;
  publicBaseUrl: string;
}): Promise<{ url: string; provider: 'cloudinary' | 'local_test_cloudinary'; publicId: string }> {
  const folder = params.folder || 'roamverly/uploads';
  const cleanName = params.fileName || `img_${Date.now()}.jpg`;

  if (env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret) {
    const timestamp = Math.floor(Date.now() / 1000);
    const toSign = `folder=${folder}&timestamp=${timestamp}${env.cloudinaryApiSecret}`;
    const signature = crypto.createHash('sha1').update(toSign).digest('hex');

    const form = new URLSearchParams();
    form.append('file', params.dataUri);
    form.append('api_key', env.cloudinaryApiKey);
    form.append('timestamp', String(timestamp));
    form.append('folder', folder);
    form.append('signature', signature);

    const { data } = await axios.post<{ secure_url: string; public_id: string }>(
      `https://api.cloudinary.com/v1_1/${env.cloudinaryCloudName}/image/upload`,
      form.toString(),
      {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        timeout: 15000,
      }
    );

    return {
      url: data.secure_url,
      provider: 'cloudinary',
      publicId: data.public_id,
    };
  }

  // Test-mode fallback: decode data URI and serve from /api/v1/media/files/:id
  const match = /^data:([^;]+);base64,(.+)$/i.exec(params.dataUri.trim());
  const mimeType = match?.[1] || 'image/jpeg';
  const b64 = match?.[2] || params.dataUri;
  const buffer = Buffer.from(b64, 'base64');
  const id = `cld_test_${Date.now()}_${Math.floor(1000 + Math.random() * 8999)}`;
  localUploadedMedia.set(id, { buffer, mimeType, fileName: cleanName });

  return {
    url: `${params.publicBaseUrl}/api/v1/media/files/${id}`,
    provider: 'local_test_cloudinary',
    publicId: `${folder}/${id}`,
  };
}

export function getLocalUploadedMedia(id: string) {
  return localUploadedMedia.get(id);
}

/**
 * Dispatches push notifications to a user's registered Expo device tokens.
 */
export async function sendExpoPushToUser(params: {
  userId: string;
  title: string;
  body: string;
  deepLink: string;
}): Promise<{ sentCount: number; mode: 'expo' | 'local_mock' }> {
  const tokens = await DeviceTokenModel.find({ userId: params.userId }).lean();
  if (tokens.length === 0) {
    return { sentCount: 0, mode: 'local_mock' };
  }

  if (!env.expoAccessToken && env.nodeEnv !== 'production') {
    return { sentCount: tokens.length, mode: 'local_mock' };
  }

  const messages = tokens.map((t) => ({
    to: t.expoPushToken,
    sound: 'default',
    title: params.title,
    body: params.body,
    data: { deepLink: params.deepLink },
  }));

  await axios.post('https://exp.host/--/api/v2/push/send', messages, {
    headers: {
      'Content-Type': 'application/json',
      ...(env.expoAccessToken ? { Authorization: `Bearer ${env.expoAccessToken}` } : {}),
    },
    timeout: 8000,
  });

  return { sentCount: messages.length, mode: 'expo' };
}
