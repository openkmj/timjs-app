import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  Alert,
} from 'react-native';
import { TextInput, Button } from 'react-native-paper';
import { StackNavigationProp } from '@react-navigation/stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RootStackParamList } from '../types';
import { authService } from '../services/auth';
import { api, updateAuthCache, clearAuthCache } from '../services/api';
import { ApiError, ApiErrorType } from '../utils/apiError';
import { colors, spacing, typography } from '../constants/theme';

type LoginScreenNavigationProp = StackNavigationProp<RootStackParamList, 'Login'>;

interface Props {
  navigation: LoginScreenNavigationProp;
  onLogin: () => void;
}

export default function LoginScreen({ navigation, onLogin }: Props) {
  const [accessKey, setAccessKey] = useState('');
  const [loading, setLoading] = useState(false);
  const insets = useSafeAreaInsets();

  const handleLogin = async () => {
    const trimmedKey = accessKey.trim();

    if (!trimmedKey) {
      Alert.alert('입력 필요', 'Access Key를 입력해주세요.');
      return;
    }

    setLoading(true);
    try {
      // 1. 기존 캐시 삭제 (이전 로그인 정보 제거)
      clearAuthCache();

      // 2. 새 Access key를 AsyncStorage와 메모리 캐시에 저장
      await authService.saveAccessKey(trimmedKey);
      updateAuthCache(trimmedKey);

      // 3. API 호출로 access key 유효성 검증 (GET /api/users/me)
      // 이제 새로 저장한 access key로 API 호출
      await api.getMe();

      // 4. 로그인 성공
      onLogin();
    } catch (error) {
      console.error('Login failed:', error);

      // Access key 삭제 (AsyncStorage + 메모리 캐시)
      await authService.removeAccessKey();
      clearAuthCache();

      // 에러 메시지 표시
      let errorMessage = 'Access Key가 유효하지 않습니다.';

      if (error instanceof ApiError) {
        if (error.type === ApiErrorType.AUTH_ERROR) {
          errorMessage = '인증에 실패했습니다. Access Key를 확인해주세요.';
        } else if (error.type === ApiErrorType.NETWORK_ERROR) {
          errorMessage = '네트워크 연결을 확인해주세요.';
        } else if (error.type === ApiErrorType.TIMEOUT_ERROR) {
          errorMessage = '요청 시간이 초과되었습니다. 다시 시도해주세요.';
        } else {
          errorMessage = error.userMessage || errorMessage;
        }
      }

      Alert.alert('로그인 실패', errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <StatusBar barStyle="light-content" backgroundColor={colors.background} />

      <View style={[styles.content, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Text style={styles.logo}>📸</Text>
          <Text style={styles.title}>Timjs</Text>
          <Text style={styles.subtitle}>이벤트 사진 공유 앱</Text>
        </View>

        <View style={styles.form}>
          <Text style={styles.label}>Access Key</Text>
          <TextInput
            mode="outlined"
            placeholder="Access Key를 입력하세요"
            value={accessKey}
            onChangeText={setAccessKey}
            onSubmitEditing={handleLogin}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
            outlineColor={colors.border}
            activeOutlineColor={colors.primary}
            textColor={colors.text}
            placeholderTextColor={colors.textMuted}
            theme={{ colors: { background: colors.surface } }}
          />

          <Button
            mode="contained"
            onPress={handleLogin}
            loading={loading}
            disabled={loading}
            buttonColor={colors.primary}
            style={styles.button}
          >
            로그인
          </Button>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>
            Access Key가 없으신가요?{'\n'}
            관리자에게 문의하세요.
          </Text>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.xl,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },
  logo: {
    fontSize: 64,
    marginBottom: spacing.md,
  },
  title: {
    ...typography.h1,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
  form: {
    marginBottom: spacing.xxl,
  },
  label: {
    ...typography.body,
    color: colors.textMuted,
    marginBottom: spacing.sm,
    fontWeight: '600',
  },
  input: {
    marginBottom: spacing.md,
    backgroundColor: colors.surface,
  },
  button: {
    paddingVertical: spacing.xs,
  },
  footer: {
    alignItems: 'center',
  },
  footerText: {
    ...typography.small,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
});
