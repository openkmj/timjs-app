import * as ImageManipulator from 'expo-image-manipulator';

export const resizeProfileImage = async (uri: string): Promise<string> => {
  try {
    const result = await ImageManipulator.manipulateAsync(
      uri,
      [
        {
          resize: {
            width: 400, // 최대 너비만 지정하여 비율 유지
          },
        },
      ],
      {
        compress: 0.8, // 80% quality
        format: ImageManipulator.SaveFormat.JPEG,
      }
    );

    return result.uri;
  } catch (error) {
    console.error('Failed to resize image:', error);
    throw error;
  }
};