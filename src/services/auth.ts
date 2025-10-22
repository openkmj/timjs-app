import AsyncStorage from '@react-native-async-storage/async-storage';

const ACCESS_KEY_STORAGE_KEY = '@timjs_access_key';

export const authService = {
  // Access key 저장
  saveAccessKey: async (accessKey: string): Promise<void> => {
    await AsyncStorage.setItem(ACCESS_KEY_STORAGE_KEY, accessKey);
  },

  // Access key 가져오기
  getAccessKey: async (): Promise<string | null> => {
    return await AsyncStorage.getItem(ACCESS_KEY_STORAGE_KEY);
  },

  // Access key 삭제 (로그아웃)
  removeAccessKey: async (): Promise<void> => {
    await AsyncStorage.removeItem(ACCESS_KEY_STORAGE_KEY);
  },

  // Access key 존재 여부 확인
  hasAccessKey: async (): Promise<boolean> => {
    const key = await AsyncStorage.getItem(ACCESS_KEY_STORAGE_KEY);
    return key !== null;
  },
};
