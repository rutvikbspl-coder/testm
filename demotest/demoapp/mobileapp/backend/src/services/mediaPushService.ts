import crypto from 'crypto';
import axios from 'axios';
import { env } from '../config/env';
import { DeviceTokenModel } from '../models/Social';

/**
 * Generates a Cloudinary direct-upload signature (or local mock payload when unconfigured).
 */
export function createCloudinaryUploadSignature(folder = 'roamverly/properties') {
  const timestamp = Math.floor(Date.now() / 1000);
  if (!env.cloudinaryCloudName || !env.cloudinaryApiKey || !env.cloudinaryApiSecret) {
    return {
      mode: 'mock' as const,
      cloudName: 'roamverly-demo',
      apiKey: 'demo_key',
      timestamp,
      folder,
      signature: 'mock_cloudinary_signature',
      uploadUrl: 'https://api.cloudinary.com/v1_1/roamverly-demo/auto/upload',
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

