import * as ImagePicker from 'expo-image-picker';
import {
  isRemotePhotoUrl,
  pickProductPhoto,
  uploadProductPhoto,
} from '../src/utils/productPhotos';

describe('productPhotos helpers', () => {
  test('isRemotePhotoUrl detects http/https URLs accurately', () => {
    expect(isRemotePhotoUrl('https://cdn.example.com/a.jpg')).toBe(true);
    expect(isRemotePhotoUrl('http://example.com/a.png')).toBe(true);
    expect(isRemotePhotoUrl('file:///data/user/0/photo.jpg')).toBe(false);
    expect(isRemotePhotoUrl('')).toBe(false);
  });

  test('pickProductPhoto opens camera and library with square crop', async () => {
    const cam = await pickProductPhoto('camera');
    expect(ImagePicker.requestCameraPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(ImagePicker.launchCameraAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
      })
    );
    expect(cam).toEqual({
      canceled: false,
      uri: 'file:///tmp/camera-fixture.jpg',
    });

    const lib = await pickProductPhoto('library');
    expect(ImagePicker.requestMediaLibraryPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(lib).toEqual({
      canceled: false,
      uri: 'file:///tmp/gallery-fixture.jpg',
    });
  });

  test('pickProductPhoto throws clear error when permission denied', async () => {
    ImagePicker.requestCameraPermissionsAsync.mockResolvedValueOnce({
      granted: false,
    });
    await expect(pickProductPhoto('camera')).rejects.toThrow(
      'Camera permission is required to photograph fixtures.'
    );
  });

  test('uploadProductPhoto returns remote URLs untouched and keeps local URI when unauthenticated', async () => {
    await expect(
      uploadProductPhoto({
        uri: 'https://cdn.example.com/lamp.jpg',
        sku: 'CHN-1',
        userId: 'u1',
      })
    ).resolves.toBe('https://cdn.example.com/lamp.jpg');

    await expect(
      uploadProductPhoto({
        uri: 'file:///tmp/local.jpg',
        sku: 'CHN-1',
        userId: null,
      })
    ).resolves.toBe('file:///tmp/local.jpg');
  });
});
