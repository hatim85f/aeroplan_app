import { useCallback, useState } from 'react';
import * as ImagePicker from 'expo-image-picker';

import { uploadImageToCloudinary } from '../store/cloudinary/cloudinaryActions';

export default function useCloudinaryUpload(defaultOptions = {}) {
  const [asset, setAsset] = useState(null);
  const [result, setResult] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);

  const uploadAsset = useCallback(
    async (nextAsset, options = {}) => {
      try {
        setUploading(true);
        setError(null);
        const uploadResult = await uploadImageToCloudinary(nextAsset, {
          ...defaultOptions,
          ...options,
        });

        setResult(uploadResult);
        return uploadResult;
      } catch (uploadError) {
        setError(uploadError);
        throw uploadError;
      } finally {
        setUploading(false);
      }
    },
    [defaultOptions],
  );

  const pickAndUploadImage = useCallback(
    async (options = {}) => {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        throw new Error('Photo library permission is required.');
      }

      const pickerResult = await ImagePicker.launchImageLibraryAsync({
        allowsEditing: options.allowsEditing ?? true,
        aspect: options.aspect || [1, 1],
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: options.quality ?? 0.85,
      });

      if (pickerResult.canceled) {
        return null;
      }

      const pickedAsset = pickerResult.assets[0];
      setAsset(pickedAsset);
      return uploadAsset(pickedAsset, options.uploadOptions);
    },
    [uploadAsset],
  );

  const reset = useCallback(() => {
    setAsset(null);
    setResult(null);
    setError(null);
    setUploading(false);
  }, []);

  return {
    asset,
    error,
    imageUrl: result?.secureUrl || result?.url || null,
    pickAndUploadImage,
    reset,
    result,
    setAsset,
    uploadAsset,
    uploading,
  };
}
