import React, { useState, useEffect, useRef } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator, TransitionPresets } from '@react-navigation/stack';
import { View, ActivityIndicator, StyleSheet, Platform, Alert } from 'react-native';
import * as Notifications from 'expo-notifications';
import { RootStackParamList } from '../types';
import { colors } from '../constants/theme';
import { authService } from '../services/auth';
import { AuthProvider } from '../contexts/AuthContext';
import { registerForPushNotificationsAsync } from '../services/notifications';
import { api, clearAllCache } from '../services/api';
import { queryClient, setAuthErrorHandler } from '../lib/queryClient';

// Screens
import LoginScreen from '../screens/LoginScreen';
import HomeScreen from '../screens/HomeScreen';
import UploadScreen from '../screens/UploadScreen';
import EventSelectScreen from '../screens/EventSelectScreen';
import DetailScreen from '../screens/DetailScreen';
import EventFormScreen from '../screens/EventFormScreen';
import SettingsScreen from '../screens/SettingsScreen';
import FriendsListScreen from '../screens/FriendsListScreen';

const Stack = createStackNavigator<RootStackParamList>();

export default function AppNavigator() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const notificationListener = useRef<Notifications.EventSubscription | undefined>();
  const responseListener = useRef<Notifications.EventSubscription | undefined>();

  useEffect(() => {
    checkLoginStatus();
  }, []);

  // Set up global auth error handler
  useEffect(() => {
    setAuthErrorHandler(handleAuthError);
  }, []);

  useEffect(() => {
    if (isLoggedIn) {
      // 푸시 토큰 등록 (Expo Go에서는 작동하지 않을 수 있음)
      registerPushToken();

      try {
        // 알림 리스너 설정 (Expo Go에서는 지원 안 됨)
        notificationListener.current = Notifications.addNotificationReceivedListener(notification => {
          console.log('Notification received:', notification);
        });

        responseListener.current = Notifications.addNotificationResponseReceivedListener(response => {
          console.log('Notification tapped:', response);
          // TODO: 알림 탭 시 해당 화면으로 이동 (예: 새 미디어가 업로드된 이벤트)
        });
      } catch (error) {
        console.log('Push notifications not available in Expo Go');
      }

      return () => {
        try {
          if (notificationListener.current) {
            notificationListener.current.remove();
          }
          if (responseListener.current) {
            responseListener.current.remove();
          }
        } catch (error) {
          // Ignore cleanup errors
        }
      };
    }
  }, [isLoggedIn]);

  const checkLoginStatus = async () => {
    try {
      const hasKey = await authService.hasAccessKey();

      if (hasKey) {
        // Access key가 있으면 유효성 검증
        try {
          await api.getMe();
          // 검증 성공 - 로그인 상태 유지
          setIsLoggedIn(true);
        } catch (error) {
          // 검증 실패 - 저장된 키가 유효하지 않음
          console.error('Stored access key is invalid:', error);
          await authService.removeAccessKey();
          await clearAllCache(queryClient);
          setIsLoggedIn(false);
        }
      } else {
        setIsLoggedIn(false);
      }
    } catch (error) {
      console.error('Failed to check login status:', error);
      setIsLoggedIn(false);
    } finally {
      setIsLoading(false);
    }
  };

  const registerPushToken = async () => {
    try {
      const token = await registerForPushNotificationsAsync();
      if (token) {
        await api.updatePushToken(token);
        console.log('Push token registered successfully');
      }
    } catch (error) {
      console.error('Failed to register push token:', error);
    }
  };

  const handleLogin = () => {
    setIsLoggedIn(true);
  };

  const handleLogout = async () => {
    try {
      await clearAllCache(queryClient);
    } catch (error) {
      console.error('Failed to clear cache on logout:', error);
    }
    setIsLoggedIn(false);
  };

  const handleAuthError = async () => {
    // 인증 실패 시 즉시 로그아웃 처리 (Alert 없이)
    console.log('⚠️ Authentication failed - logging out immediately');

    // Alert를 보여주되, 확인을 누르면 로그아웃
    Alert.alert(
      '세션 만료',
      '인증에 실패했습니다. 다시 로그인해주세요.',
      [
        {
          text: '확인',
          onPress: async () => {
            await handleLogout();
          },
        },
      ],
      {
        cancelable: false,
        onDismiss: async () => {
          // Alert가 dismiss되어도 로그아웃
          await handleLogout();
        }
      }
    );
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <AuthProvider value={{ logout: handleLogout, handleAuthError }}>
      <NavigationContainer
        theme={{
          dark: true,
          colors: {
            primary: colors.primary,
            background: colors.background,
            card: colors.background,
            text: colors.text,
            border: colors.border,
            notification: colors.primary,
          },
        }}
      >
        <Stack.Navigator
          initialRouteName={isLoggedIn ? 'Home' : 'Login'}
          screenOptions={{
            headerShown: false,
            cardStyle: { backgroundColor: colors.background },
            ...(Platform.OS === 'android' && {
              transitionSpec: {
                open: {
                  animation: 'timing',
                  config: {
                    duration: 250,
                  },
                },
                close: {
                  animation: 'timing',
                  config: {
                    duration: 250,
                  },
                },
              },
            }),
          }}
        >
          {!isLoggedIn ? (
            <Stack.Screen name="Login">
              {(props) => <LoginScreen {...props} onLogin={handleLogin} />}
            </Stack.Screen>
          ) : (
            <>
              <Stack.Screen name="Home" component={HomeScreen} />
              <Stack.Screen name="Upload" component={UploadScreen} />
              <Stack.Screen
                name="EventSelect"
                component={EventSelectScreen}
              />
              <Stack.Screen
                name="Detail"
                component={DetailScreen}
                options={{
                  presentation: Platform.OS === 'ios' ? 'transparentModal' : 'modal',
                  gestureEnabled: true,
                  gestureDirection: 'vertical',
                  ...(Platform.OS === 'android' && {
                    cardStyle: { backgroundColor: 'transparent' },
                    cardOverlayEnabled: true,
                    cardStyleInterpolator: ({ current: { progress } }) => ({
                      cardStyle: {
                        opacity: progress,
                      },
                    }),
                  }),
                }}
              />
              <Stack.Screen name="CreateEvent" component={EventFormScreen} />
              <Stack.Screen name="EditEvent" component={EventFormScreen} />
              <Stack.Screen
                name="Settings"
                component={SettingsScreen}
                options={{
                  presentation: 'modal',
                  gestureEnabled: true,
                  gestureDirection: 'vertical',
                }}
              />
              <Stack.Screen
                name="FriendsList"
                component={FriendsListScreen}
                options={{
                  presentation: 'card',
                  gestureEnabled: true,
                }}
              />
            </>
          )}
        </Stack.Navigator>
      </NavigationContainer>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
});
