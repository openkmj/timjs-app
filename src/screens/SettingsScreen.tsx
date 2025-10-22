import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  Alert,
  Switch,
  BackHandler,
  FlatList,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { StackNavigationProp } from '@react-navigation/stack';
import { CommonActions } from '@react-navigation/native';
import { Avatar, IconButton, Button } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { RootStackParamList } from '../types';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';
import { authService } from '../services/auth';
import { clearAllCache } from '../services/api';
import { colors, spacing, typography } from '../constants/theme';
import { useAuth } from '../contexts/AuthContext';
import { resizeProfileImage } from '../utils/imageResize';
import { useUserProfile, useUploadProfileImage } from '../hooks/useApi';

type SettingsScreenNavigationProp = StackNavigationProp<RootStackParamList, 'Settings'>;

interface Props {
  navigation: SettingsScreenNavigationProp;
}

// Format storage size from KB to human-readable format
const formatStorageSize = (sizeInKB: number): string => {
  if (sizeInKB === 0) return '0MB';

  const sizeInMB = sizeInKB / 1024;
  const sizeInGB = sizeInMB / 1024;

  if (sizeInGB >= 1) {
    return `${sizeInGB.toFixed(2)}GB`;
  } else {
    return `${sizeInMB.toFixed(2)}MB`;
  }
};

export default function SettingsScreen({ navigation }: Props) {
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const insets = useSafeAreaInsets();
  const { logout } = useAuth();
  const queryClient = useQueryClient();

  // Use React Query hooks for user profile
  const { data: userProfile } = useUserProfile();
  const uploadProfileImageMutation = useUploadProfileImage();

  useEffect(() => {
    loadNotificationSettings();
  }, []);

  const loadNotificationSettings = async () => {
    try {
      const enabled = await AsyncStorage.getItem('@notifications_enabled');
      if (enabled !== null) {
        setNotificationsEnabled(enabled === 'true');
      }
    } catch (error) {
      console.error('Failed to load notification settings:', error);
    }
  };

  const toggleNotifications = async (value: boolean) => {
    if (!value) {
      Alert.alert('실패', '알림을 켜서 다른 회원이 업로드한 사진도 구경해주세요.');
      return;
    }
    setNotificationsEnabled(value);
  };

  const handleClearCache = () => {
    Alert.alert(
      '캐시 삭제',
      '캐시를 삭제하시겠습니까?',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '삭제',
          style: 'destructive',
          onPress: async () => {
            // TODO: 실제 캐시 삭제 구현
            Alert.alert('완료', '캐시가 삭제되었습니다.');
          },
        },
      ]
    );
  };

  const handleProfileImagePress = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: 'images' as any,  // New API expects string 'images' instead of MediaTypeOptions
        allowsEditing: false,
        quality: 1,
      });

      if (!result.canceled && result.assets[0]) {
        await uploadProfileImage(result.assets[0].uri);
      }
    } catch (error) {
      console.error('Failed to pick image:', error);
      Alert.alert('오류', '이미지 선택 중 오류가 발생했습니다.');
    }
  };

  const uploadProfileImage = async (imageUri: string) => {
    try {
      // Resize image to maintain aspect ratio
      const resizedUri = await resizeProfileImage(imageUri);

      // Upload using React Query mutation (automatically invalidates cache)
      await uploadProfileImageMutation.mutateAsync(resizedUri);
    } catch (error) {
      console.error('Failed to upload profile image:', error);
      Alert.alert('오류', '프로필 사진 업로드 중 오류가 발생했습니다.');
    }
  };

  const handleLogout = () => {
    Alert.alert(
      '로그아웃',
      '로그아웃 하시겠습니까?',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '로그아웃',
          style: 'destructive',
          onPress: async () => {
            try {
              // 1. AsyncStorage에서 access key 삭제
              await authService.removeAccessKey();

              // 2. 모든 캐시 삭제 (API 캐시 + React Query 캐시)
              await clearAllCache(queryClient);

              // 3. Context를 통해 isLoggedIn을 false로 설정
              logout();
            } catch (error) {
              console.error('Failed to logout:', error);
              Alert.alert('오류', '로그아웃 중 오류가 발생했습니다.');
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: Platform.OS === 'android' ? Math.max(insets.top, spacing.sm) : 0 }]}>
        <IconButton
          icon="close"
          iconColor={colors.text}
          size={24}
          onPress={() => navigation.goBack()}
          style={styles.closeButton}
        />
      </View>

      <View style={styles.content}>
        {/* Profile Section */}
        <View style={[styles.profileSection, { paddingTop: Platform.OS === 'ios' ? spacing.sm : spacing.xl }]}>
          <TouchableOpacity onPress={handleProfileImagePress} disabled={uploadProfileImageMutation.isPending}>
            <View>
              {userProfile?.profileImage ? (
                <Avatar.Image
                  size={80}
                  source={{ uri: userProfile.profileImage }}
                  style={styles.avatar}
                />
              ) : (
                <Avatar.Text
                  size={80}
                  label={userProfile?.name?.charAt(0).toUpperCase() || 'U'}
                  style={styles.avatar}
                  color={colors.text}
                />
              )}
              {uploadProfileImageMutation.isPending ? (
                <View style={[styles.editBadge, { backgroundColor: 'rgba(0,0,0,0.5)' }]}>
                  <ActivityIndicator size="small" color={colors.text} />
                </View>
              ) : (
                <View style={styles.editBadge}>
                  <IconButton
                    icon="pencil"
                    size={14}
                    iconColor={colors.text}
                    style={styles.editIcon}
                  />
                </View>
              )}
            </View>
          </TouchableOpacity>
          <Text style={styles.profileName}>{userProfile?.name || '사용자'}</Text>
          <Text style={styles.teamName}>{userProfile?.teamName}</Text>
        </View>

        {/* Team Section - Storage & Friends */}
        <View style={[styles.menuGroup, { marginHorizontal: spacing.md, marginBottom: spacing.md }]}>
            <View style={styles.storageItem}>
            <Text style={styles.menuItemText}>저장 공간</Text>
            <View style={styles.storageInfo}>
              <Text style={styles.storageText}>
                {formatStorageSize(userProfile?.storageUsed || 0)} / {formatStorageSize(userProfile?.storageLimit || 0)}
              </Text>
              <View style={styles.storageBar}>
                <View style={[styles.storageBarFill, { width: `${userProfile?.storageLimit && userProfile.storageLimit > 0 ? (userProfile.storageUsed / userProfile.storageLimit) * 100 : 0}%` }]} />
              </View>
            </View>
          </View>
          <View style={styles.menuDivider} />
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => navigation.navigate('FriendsList')}
          >
            <Text style={styles.menuItemText}>친구 목록</Text>
            <IconButton
              icon="chevron-right"
              iconColor={colors.textMuted}
              size={24}
              style={styles.chevronIcon}
            />
          </TouchableOpacity>
        </View>

        {/* Settings Menu */}
        <View style={styles.menuSection}>
          <View style={styles.menuGroup}>
            <TouchableOpacity style={styles.menuItem} onPress={() => toggleNotifications(!notificationsEnabled)}>
              <Text style={styles.menuItemText}>알림</Text>
              <Switch
                value={notificationsEnabled}
                onValueChange={toggleNotifications}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor={colors.text}
                style={styles.switch}
              />
            </TouchableOpacity>
            <View style={styles.menuDivider} />
            <TouchableOpacity style={styles.menuItem} onPress={handleClearCache}>
              <Text style={styles.menuItemText}>캐시 삭제</Text>
              <View style={styles.menuItemRight} />
            </TouchableOpacity>
          </View>

          <View style={styles.menuGroup}>
            <TouchableOpacity style={styles.menuItem} onPress={handleLogout}>
              <Text style={[styles.menuItemText, styles.logoutText]}>로그아웃</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* App Info */}
        <View style={styles.appInfo}>
          <Text style={styles.appName}>{userProfile?.teamName || ''} 추억보따리</Text>
          <Text style={styles.appVersion}>version 1.0.0</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  closeButton: {
    margin: spacing.sm,
  },
  content: {
    flex: 1,
    justifyContent: 'space-between',
    paddingBottom: spacing.xl * 2,
  },
  profileSection: {
    alignItems: 'center',
    paddingBottom: spacing.xl,
  },
  avatar: {
    backgroundColor: colors.surface,
  },
  editBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.background,
  },
  editIcon: {
    margin: 0,
    padding: 0,
    width: 28,
    height: 28,
  },
  uploadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileName: {
    ...typography.h2,
    color: colors.text,
    marginTop: spacing.lg,
    fontWeight: '600',
  },
  teamName: {
    ...typography.body,
    color: colors.primary,
    marginTop: spacing.sm,
    fontWeight: '500',
  },
  menuSection: {
    paddingHorizontal: spacing.md,
    gap: spacing.md,
  },
  menuGroup: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    height: 56,
  },
  menuItemText: {
    ...typography.body,
    color: colors.text,
    flex: 1,
  },
  menuItemRight: {
    width: 40,
    height: 40,
  },
  menuIcon: {
    margin: 0,
  },
  chevronIcon: {
    margin: 0,
    marginRight: -8,
  },
  switch: {
    marginRight: -8,
  },
  menuDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginLeft: spacing.md,
  },
  logoutText: {
    color: colors.error,
  },
  appInfo: {
    alignItems: 'center',
    paddingTop: spacing.xl * 2,
    gap: spacing.xs,
  },
  appName: {
    ...typography.body,
    color: colors.textMuted,
    fontWeight: '600',
  },
  appVersion: {
    ...typography.small,
    color: colors.textMuted,
  },
  storageItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    height: 56,
  },
  storageInfo: {
    alignItems: 'flex-end',
  },
  storageText: {
    ...typography.small,
    color: colors.textMuted,
    marginBottom: spacing.xs,
  },
  storageBar: {
    width: 100,
    height: 4,
    backgroundColor: colors.background,
    borderRadius: 2,
    overflow: 'hidden',
  },
  storageBarFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 2,
  },
  // Usage Stats Styles (deprecated)
  usageCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    marginHorizontal: spacing.md,
    marginBottom: spacing.lg,
    padding: spacing.lg,
  },
  usageTitle: {
    ...typography.h3,
    color: colors.text,
    fontWeight: '600',
    marginBottom: spacing.lg,
  },
  usageStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: spacing.lg,
  },
  usageStat: {
    flex: 1,
    alignItems: 'center',
  },
  usageStatDivider: {
    width: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.xs,
  },
  usageNumber: {
    ...typography.h2,
    color: colors.primary,
    fontWeight: '700',
    marginBottom: spacing.xs,
  },
  usageLabel: {
    ...typography.small,
    color: colors.textMuted,
  },
  usageBarContainer: {
    marginTop: spacing.sm,
  },
  usageBar: {
    height: 8,
    backgroundColor: colors.background,
    borderRadius: 4,
    marginBottom: spacing.sm,
    overflow: 'hidden',
  },
  usageBarFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 4,
  },
  usageBarText: {
    ...typography.small,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
