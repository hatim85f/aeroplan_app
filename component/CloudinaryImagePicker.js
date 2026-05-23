import { Alert, Image, StyleSheet, Text, View } from 'react-native';

import AppButton from './AppButton';
import { colors } from '../constants/colors';
import { scaleFont } from '../constants/globalWidth';
import useCloudinaryUpload from '../hooks/useCloudinaryUpload';

export default function CloudinaryImagePicker({
  buttonTitle = 'Upload Image',
  folder,
  onUploaded,
  previewSize = 96,
  showPreview = true,
}) {
  const { asset, error, imageUrl, pickAndUploadImage, uploading } = useCloudinaryUpload({
    folder,
  });

  const handlePickImage = async () => {
    try {
      const uploadResult = await pickAndUploadImage();

      if (uploadResult) {
        onUploaded?.(uploadResult);
      }
    } catch (uploadError) {
      Alert.alert('Image upload failed', uploadError.message);
    }
  };

  return (
    <View style={styles.container}>
      {showPreview && (imageUrl || asset?.uri) && (
        <Image
          source={{ uri: imageUrl || asset.uri }}
          style={[
            styles.preview,
            {
              height: previewSize,
              width: previewSize,
            },
          ]}
        />
      )}

      <AppButton
        disabled={uploading}
        onPress={handlePickImage}
        title={uploading ? 'Uploading...' : buttonTitle}
        variant="outline"
      />

      {error && <Text style={styles.error}>{error.message}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
    width: '100%',
  },
  preview: {
    alignSelf: 'center',
    backgroundColor: colors.surfaceSoft,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
  },
  url: {
    color: colors.textSecondary,
    fontSize: scaleFont(12),
  },
  error: {
    color: colors.danger,
    fontSize: scaleFont(12),
  },
});
