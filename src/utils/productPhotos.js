import * as ImagePicker from 'expo-image-picker';
import { File } from 'expo-file-system';
import { isSupabaseConfigured, supabase } from '../config/supabase';

export const PHOTO_BUCKET = 'fixture-photos';

export function isRemotePhotoUrl(url) {
  return /^https?:\/\//i.test(String(url || '').trim());
}

function toSafeSlug(value) {
  return (
    String(value || 'fixture')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'fixture'
  );
}

/**
 * Opens camera or photo library with 1:1 square crop and balanced JPEG compression
 * so thumbnails load fast in mobile lists and embed cleanly in A4 catalog PDFs.
 */
export async function pickProductPhoto(source = 'library') {
  const permission =
    source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();

  if (!permission.granted) {
    throw new Error(
      source === 'camera'
        ? 'Camera permission is required to photograph fixtures.'
        : 'Photo library permission is required to select fixture images.'
    );
  }

  const options = {
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.7,
  };

  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);

  if (result.canceled || !result.assets?.[0]?.uri) {
    return { canceled: true, uri: null };
  }

  return { canceled: false, uri: result.assets[0].uri };
}

/**
 * Uploads a local picked image to Supabase Storage under `<userId>/<sku>-<ts>.jpg`.
 * Returns the public URL (or keeps the local URI in Demo Mode when unauthenticated).
 */
export async function uploadProductPhoto({ uri, sku, userId }) {
  const cleanUri = String(uri || '').trim();
  if (!cleanUri) return null;
  if (isRemotePhotoUrl(cleanUri)) return cleanUri;

  // Demo Mode / unconfigured backend keeps the local file URI for preview
  if (!isSupabaseConfigured || !supabase || !userId) {
    return cleanUri;
  }

  const file = new File(cleanUri);
  const bytes = await file.bytes();
  const storagePath = `${userId}/${toSafeSlug(sku)}-${Date.now()}.jpg`;

  const { error: uploadError } = await supabase.storage
    .from(PHOTO_BUCKET)
    .upload(storagePath, bytes, {
      contentType: 'image/jpeg',
      upsert: true,
    });

  if (uploadError) {
    throw uploadError;
  }

  const { data } = supabase.storage
    .from(PHOTO_BUCKET)
    .getPublicUrl(storagePath);

  if (!data?.publicUrl) {
    throw new Error('Could not retrieve public URL for uploaded photo.');
  }

  return data.publicUrl;
}

/**
 * Best-effort cleanup of a previously uploaded Supabase Storage photo owned by `userId`.
 */
export async function removeProductPhoto(imageUrl, userId) {
  if (!imageUrl || !userId || !isSupabaseConfigured || !supabase) return;
  const marker = `/object/public/${PHOTO_BUCKET}/`;
  const idx = String(imageUrl).indexOf(marker);
  if (idx === -1) return;

  const objectPath = decodeURIComponent(
    String(imageUrl).slice(idx + marker.length).split('?')[0]
  );
  if (!objectPath.startsWith(`${userId}/`)) return;

  try {
    await supabase.storage.from(PHOTO_BUCKET).remove([objectPath]);
  } catch (err) {
    console.warn('Could not delete old fixture photo:', err?.message);
  }
}
