import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

// 알림이 foreground에서 왔을 때 어떻게 보여줄지 설정
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function registerForPushNotificationsAsync(): Promise<string | null> {
  let token: string | null = null;

  try {
    // 실제 디바이스에서만 푸시 알림 가능
    if (!Device.isDevice) {
      console.log('Push notifications only work on physical devices');
      return null;
    }

    // 기존 권한 확인
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    // 권한이 없으면 요청
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    // 권한이 없으면 종료
    if (finalStatus !== 'granted') {
      console.log('Failed to get push token for push notification');
      return null;
    }

    try {
      // Expo Push Token 발급 (Expo Go에서는 작동 안 함)
      const tokenData = await Notifications.getExpoPushTokenAsync({
        projectId: 'a55ef28d-d727-44db-9dc5-695ae6e8e9c0',
      });
      token = tokenData.data;
      console.log('Push token:', token);
    } catch (error: any) {
      // Expo Go에서는 이 에러가 발생할 수 있음
      if (error.message?.includes('not available')) {
        console.log('Push notifications not available in Expo Go - use development build');
      } else {
        console.error('Error getting push token:', error);
      }
      return null;
    }

    // Android 채널 설정
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'default',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#FF231F7C',
      });
    }

    return token;
  } catch (error) {
    console.log('Push notifications setup failed - likely running in Expo Go');
    return null;
  }
}
