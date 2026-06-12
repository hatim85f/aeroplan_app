const CLOUDINARY_CLOUD_NAME = process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME || 'dt3u7d1tv';
const CLOUDINARY_UPLOAD_PRESET =
  process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET || 'aeroplan_profile_unsigned';
// Dedicated unsigned preset for voice notes — must have NO incoming transformation
// and no allowed-formats restriction (the profile preset's g_auto crop breaks audio).
const CLOUDINARY_MEDIA_PRESET =
  process.env.EXPO_PUBLIC_CLOUDINARY_MEDIA_PRESET || 'aeroplan_media_unsigned';

const getFileName = (uri) => {
  const name = uri?.split('/').pop();
  return name || `upload-${Date.now()}.jpg`;
};

const getFileType = (asset) => {
  if (asset?.mimeType) {
    return asset.mimeType;
  }

  const fileName = getFileName(asset?.uri).toLowerCase();

  if (fileName.endsWith('.png')) {
    return 'image/png';
  }

  if (fileName.endsWith('.webp')) {
    return 'image/webp';
  }

  return 'image/jpeg';
};

const getUploadFileName = (asset) => {
  const fallbackName = getFileName(asset?.uri);
  const rawName = asset?.fileName || fallbackName;
  const baseName = rawName
    .replace(/\?.*$/, '')
    .replace(/[^a-zA-Z0-9._-]/g, '-')
    .replace(/\.(jpg|jpeg|png|webp)$/i, '');

  return baseName || `profile-${Date.now()}`;
};

export const uploadImageToCloudinary = async (asset, options = {}) => {
  if (!asset?.uri) {
    throw new Error('Image asset is required.');
  }

  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_UPLOAD_PRESET) {
    throw new Error('Cloudinary cloud name and upload preset are required.');
  }

  const formData = new FormData();
  const type = getFileType(asset);

  formData.append('file', {
    uri: asset.uri,
    name: getUploadFileName(asset),
    type,
  });
  formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
  formData.append('resource_type', 'image');

  if (options.folder) {
    formData.append('folder', options.folder);
  }

  if (options.publicId) {
    formData.append('public_id', options.publicId);
  }

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
    {
      method: 'POST',
      body: formData,
    },
  );
  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(result.error?.message || 'Image upload failed.');
  }

  return {
    url: result.secure_url || result.url,
    secureUrl: result.secure_url,
    publicId: result.public_id,
    width: result.width,
    height: result.height,
    format: result.format,
    resourceType: result.resource_type,
    original: result,
  };
};

// Upload a recorded voice note (local file uri) to Cloudinary via the auto endpoint.
export const uploadVoiceNoteToCloudinary = async (uri, options = {}) => {
  if (!uri) throw new Error('Audio file is required.');

  const name = (uri.split('/').pop() || `voice-${Date.now()}.m4a`).replace(/\?.*$/, '');
  const lower = name.toLowerCase();
  const type = lower.endsWith('.mp4') || lower.endsWith('.m4a')
    ? 'audio/m4a'
    : lower.endsWith('.caf')
      ? 'audio/x-caf'
      : lower.endsWith('.3gp')
        ? 'audio/3gpp'
        : 'audio/mpeg';

  const formData = new FormData();
  formData.append('file', { uri, name, type });
  formData.append('upload_preset', CLOUDINARY_MEDIA_PRESET);
  formData.append('folder', options.folder || 'aeroplan/task-voice');

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/auto/upload`,
    { method: 'POST', body: formData },
  );
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error?.message || 'Voice note upload failed.');

  return { url: result.secure_url || result.url, publicId: result.public_id, duration: result.duration };
};
