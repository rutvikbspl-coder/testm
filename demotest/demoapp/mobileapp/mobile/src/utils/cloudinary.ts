import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { roamverlyApi } from '../services/api';

export interface UploadedImageResult {
  url: string;
  fileName: string;
  provider: 'cloudinary' | 'local_test_cloudinary' | 'local_preview';
}

/**
 * Picks an image from the user's device / browser and uploads it to Cloudinary
 * (via signed upload when Cloudinary env keys are set, or backend test upload / data URI fallback).
 */
export async function pickAndUploadImage(options?: {
  folder?: string;
  aspect?: [number, number];
  appMode?: 'demo' | 'live';
}): Promise<UploadedImageResult | null> {
  const folder = options?.folder || 'roamverly/uploads';

  if (Platform.OS !== 'web') {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      throw new Error('Photo library permission is required to upload images.');
    }
  }

  const picked = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: options?.aspect,
    quality: 0.72,
    base64: true,
  });

  if (picked.canceled || !picked.assets || picked.assets.length === 0) {
    return null;
  }

  const asset = picked.assets[0];
  const mimeType = asset.mimeType || 'image/jpeg';
  const ext = mimeType.includes('png') ? 'png' : 'jpg';
  const fileName = asset.fileName || `roamverly_${Date.now()}.${ext}`;
  const dataUri = asset.base64
    ? `data:${mimeType};base64,${asset.base64}`
    : asset.uri;

  // Try signed Cloudinary direct upload or backend media upload when in live mode
  if (options?.appMode === 'live') {
    try {
      const sigRes = await roamverlyApi.getUploadSignature(folder);
      const sig = sigRes.data;

      if (sig?.mode === 'cloudinary' && sig.uploadUrl && sig.signature) {
        const form = new FormData();
        form.append('file', dataUri);
        form.append('api_key', String(sig.apiKey));
        form.append('timestamp', String(sig.timestamp));
        form.append('folder', String(sig.folder || folder));
        form.append('signature', String(sig.signature));

        const res = await fetch(sig.uploadUrl, { method: 'POST', body: form });
        if (res.ok) {
          const json = (await res.json()) as { secure_url?: string };
          if (json.secure_url) {
            return {
              url: json.secure_url,
              fileName,
              provider: 'cloudinary',
            };
          }
        }
      }

      const uploadRes = await roamverlyApi.uploadMediaAsset({
        dataUri,
        folder,
        fileName,
      });
      if (uploadRes.data?.url) {
        return {
          url: uploadRes.data.url,
          fileName,
          provider: uploadRes.data.provider || 'local_test_cloudinary',
        };
      }
    } catch {
      // Fall back cleanly to local preview URI / data URI if offline
    }
  }

  return {
    url: dataUri,
    fileName,
    provider: 'local_preview',
  };
}

