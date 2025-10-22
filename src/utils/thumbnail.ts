import * as ImageManipulator from 'expo-image-manipulator';
import * as VideoThumbnails from 'expo-video-thumbnails';

const THUMBNAIL_SIZE = 400; // 썸네일 최대 크기

/**
 * 이미지 썸네일 생성
 */
export const generateImageThumbnail = async (imageUri: string): Promise<string> => {
  try {
    const result = await ImageManipulator.manipulateAsync(
      imageUri,
      [{ resize: { width: THUMBNAIL_SIZE } }],
      { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG }
    );
    return result.uri;
  } catch (error) {
    console.error('Failed to generate image thumbnail:', error);
    return imageUri; // 실패 시 원본 사용
  }
};

/**
 * 비디오 썸네일 생성
 */
export const generateVideoThumbnail = async (videoUri: string): Promise<string> => {
  try {
    const { uri } = await VideoThumbnails.getThumbnailAsync(videoUri, {
      time: 0, // 첫 프레임
      quality: 0.7,
    });

    // 썸네일 리사이즈
    const resized = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: THUMBNAIL_SIZE } }],
      { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG }
    );

    return resized.uri;
  } catch (error) {
    console.error('Failed to generate video thumbnail:', error);
    return videoUri; // 실패 시 원본 사용
  }
};

/**
 * 파일 타입에 따라 자동으로 썸네일 생성
 */
export const generateThumbnail = async (
  fileUri: string,
  fileType: 'photo' | 'video'
): Promise<string> => {
  if (fileType === 'video') {
    return generateVideoThumbnail(fileUri);
  } else {
    return generateImageThumbnail(fileUri);
  }
};
