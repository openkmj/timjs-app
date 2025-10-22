import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  Image,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Dimensions,
  ScrollView,
  Animated,
} from 'react-native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RouteProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton, Button } from 'react-native-paper';
import * as ImagePicker from 'expo-image-picker';
import * as VideoThumbnails from 'expo-video-thumbnails';
import { RootStackParamList, Event } from '../types';
import { api } from '../services/api';
import { colors, spacing, typography } from '../constants/theme';
import { useUploadMedia } from '../hooks/useApi';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const PHOTO_MARGIN = 4;
const PHOTOS_PER_ROW = 3;
const PHOTO_SIZE = (SCREEN_WIDTH - spacing.md * 2 - PHOTO_MARGIN * (PHOTOS_PER_ROW - 1)) / PHOTOS_PER_ROW;

type UploadScreenNavigationProp = StackNavigationProp<RootStackParamList, 'Upload'>;
type UploadScreenRouteProp = RouteProp<RootStackParamList, 'Upload'>;

interface Props {
  navigation: UploadScreenNavigationProp;
  route: UploadScreenRouteProp;
}

interface SelectedImage {
  id: string;
  uri: string;
  type: 'photo' | 'video';
  fileSize?: number;
  width?: number;
  height?: number;
  duration?: number;
  thumbnailUri?: string;
}

export default function UploadScreen({ navigation, route }: Props) {
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [selectedImages, setSelectedImages] = useState<SelectedImage[]>([]);
  const [uploadProgress, setUploadProgress] = useState({ current: 0, total: 0 });
  const insets = useSafeAreaInsets();

  // Use React Query mutation for upload with automatic cache invalidation
  const uploadMutation = useUploadMedia();

  useEffect(() => {
    requestPermissions();
  }, []);

  // EventSelect에서 돌아올 때 선택된 이벤트 처리
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', async () => {
      const selectedEventId = route.params?.selectedEventId;
      if (selectedEventId) {
        try {
          const events = await api.getEvents();
          const event = events.find(e => e.id === selectedEventId);
          if (event) {
            setSelectedEvent(event);
          }
          // params 초기화 (같은 이벤트 재선택 가능하도록)
          navigation.setParams({ selectedEventId: undefined });
        } catch (error) {
          console.error('Failed to load selected event:', error);
        }
      }
    });

    return unsubscribe;
  }, [navigation, route.params?.selectedEventId]);

  const requestPermissions = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('권한 필요', '사진 접근 권한이 필요합니다.');
    }
  };

  const handleSelectEvent = () => {
    navigation.navigate('EventSelect');
  };

  const pickImages = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images', 'videos'],
        allowsMultipleSelection: true,
        quality: 1,
        exif: true
      });

      if (!result.canceled && result.assets) {
        const newImages: SelectedImage[] = await Promise.all(
          result.assets.map(async asset => {
            let thumbnailUri: string | undefined;

            if (asset.type === 'video') {
              try {
                const { uri } = await VideoThumbnails.getThumbnailAsync(asset.uri, {
                  time: 0,
                });
                thumbnailUri = uri;
              } catch (error) {
                console.error('Failed to generate thumbnail:', error);
              }
            }

            return {
              id: `${Date.now()}-${Math.random()}`,
              uri: asset.uri,
              type: asset.type === 'video' ? 'video' : 'photo',
              fileSize: asset.fileSize,
              width: asset.width,
              height: asset.height,
              duration: asset.duration ?? undefined,
              thumbnailUri,
            };
          })
        );
        setSelectedImages(prev => [...prev, ...newImages]);
      }
    } catch (error) {
      console.error('Error picking images:', error);
      Alert.alert('오류', '사진을 선택하는 중 오류가 발생했습니다.');
    }
  };

  const removeImage = useCallback((id: string) => {
    setSelectedImages(prev => prev.filter(img => img.id !== id));
  }, []);

  const handleUpload = async () => {
    if (!selectedEvent) {
      Alert.alert('이벤트 선택', '이벤트를 먼저 선택해주세요.');
      return;
    }

    if (selectedImages.length === 0) {
      Alert.alert('사진 선택', '업로드할 사진을 선택해주세요.');
      return;
    }

    setUploadProgress({ current: 0, total: selectedImages.length });

    // 파일 메타데이터 포함해서 업로드
    const filesWithMetadata = selectedImages.map(img => ({
      uri: img.uri,
      type: img.type,
      fileSize: img.fileSize,
      metadata: {
        width: img.width,
        height: img.height,
        duration: img.duration,
      },
    }));

    uploadMutation.mutate(
      {
        eventId: selectedEvent.id,
        files: filesWithMetadata,
        onProgress: (current, total) => {
          setUploadProgress({ current, total });
        },
      },
      {
        onSuccess: () => {
          Alert.alert('업로드 완료', `${selectedImages.length}개 파일이 업로드되었습니다.`, [
            {
              text: '확인',
              onPress: () => {
                navigation.goBack();
              },
            },
          ]);
        },
        onError: (error: any) => {
          console.error('Upload failed:', error);

          // Check for storage quota exceeded error
          if (error.code === 'STORAGE_QUOTA_EXCEEDED' || error.type === 'STORAGE_QUOTA_EXCEEDED') {
            Alert.alert(
              '저장 공간 부족',
              error.userMessage || '저장 공간이 부족합니다. 설정에서 저장 공간을 확인하거나 불필요한 파일을 삭제해주세요.',
              [{ text: '확인' }]
            );
          } else {
            // Use userMessage if available from ApiError
            const message = error.userMessage || error.message || '파일 업로드 중 오류가 발생했습니다.';
            Alert.alert('업로드 실패', message);
          }
        },
        onSettled: () => {
          setUploadProgress({ current: 0, total: 0 });
        },
      }
    );
  };

  const renderImageItem = useCallback(({ item }: { item: SelectedImage }) => {
    return (
      <View style={styles.imageItem}>
        <Image
          source={{ uri: item.type === 'video' && item.thumbnailUri ? item.thumbnailUri : item.uri }}
          style={styles.imagePreview}
        />
        {item.type === 'video' && (
          <View style={styles.videoOverlay}>
            <Text style={styles.videoIcon}>▶</Text>
          </View>
        )}
        <TouchableOpacity style={styles.removeButton} onPress={() => removeImage(item.id)}>
          <Text style={styles.removeButtonText}>✕</Text>
        </TouchableOpacity>
      </View>
    );
  }, [removeImage]);

  const renderAddButton = () => (
    <TouchableOpacity style={styles.addImageButton} onPress={pickImages}>
      <Text style={styles.addImageIcon}>+</Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <IconButton
          icon="arrow-left"
          iconColor={colors.text}
          size={24}
          onPress={() => navigation.goBack()}
        />
        <Text style={styles.headerTitle}>사진 업로드</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={styles.scrollView}>
        {/* Event Selection */}
        <View style={styles.eventSection}>
          <Text style={styles.sectionTitle}>이벤트 선택</Text>
          <TouchableOpacity
            style={styles.eventSelectButton}
            onPress={handleSelectEvent}
          >
            <View style={styles.eventSelectContent}>
              {selectedEvent ? (
                <>
                  <Text style={styles.selectedEventName}>{selectedEvent.name}</Text>
                  <Text style={styles.changeButton}>변경</Text>
                </>
              ) : (
                <>
                  <Text style={styles.selectPlaceholder}>이벤트를 선택하세요</Text>
                  <Text style={styles.selectArrow}>›</Text>
                </>
              )}
            </View>
          </TouchableOpacity>
        </View>

        {/* Selected Photos */}
        {selectedImages.length > 0 ? (
          <View style={styles.photosSection}>
            <Text style={styles.sectionTitle}>선택한 파일 ({selectedImages.length})</Text>
            <FlatList
              data={[...selectedImages, { id: 'add-button', uri: 'add-button' } as any]}
              renderItem={({ item }) => {
                if (item.id === 'add-button') {
                  return renderAddButton();
                }
                return renderImageItem({ item });
              }}
              keyExtractor={(item) => item.id}
              numColumns={PHOTOS_PER_ROW}
              scrollEnabled={false}
              columnWrapperStyle={styles.photoRow}
              removeClippedSubviews={false}
              maxToRenderPerBatch={10}
              updateCellsBatchingPeriod={50}
              windowSize={21}
            />
          </View>
        ) : (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateIcon}>📸</Text>
            <Text style={styles.emptyStateTitle}>사진을 선택해주세요</Text>
            <Text style={styles.emptyStateDescription}>
              아래 '파일 선택' 버튼을 눌러{'\n'}업로드할 사진이나 동영상을 선택하세요
            </Text>
            <Button
              mode="outlined"
              onPress={pickImages}
              style={styles.emptyStateButton}
              labelStyle={styles.emptyStateButtonText}
              textColor={colors.primary}
              icon="image-plus"
            >
              파일 선택
            </Button>
          </View>
        )}
      </ScrollView>

      {/* Bottom Buttons */}
      {(selectedImages.length > 0 && selectedEvent && !uploadMutation.isPending) && (
        <View style={[styles.bottomButtons, { paddingBottom: insets.bottom }]}>
          <Button
            mode="contained"
            onPress={handleUpload}
            style={styles.uploadButton}
            buttonColor={colors.primary}
          >
            업로드 ({selectedImages.length})
          </Button>
        </View>
      )}

      {/* Upload Overlay */}
      {uploadMutation.isPending && (
        <View style={styles.uploadOverlay}>
          <View style={styles.uploadOverlayContent}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.uploadOverlayTitle}>업로드 중...</Text>
            <Text style={styles.uploadOverlayProgress}>
              {Math.min(Math.ceil(uploadProgress.current), uploadProgress.total)} / {uploadProgress.total}
            </Text>
            <View style={styles.uploadProgressBarContainer}>
              <View
                style={[
                  styles.uploadProgressBar,
                  { width: `${Math.min((uploadProgress.current / uploadProgress.total) * 100, 100)}%` }
                ]}
              />
            </View>
            <Text style={styles.uploadOverlaySubtext}>
              잠시만 기다려주세요
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xs,
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitle: {
    ...typography.h3,
    color: colors.text,
  },
  scrollView: {
    flex: 1,
  },
  eventSection: {
    padding: spacing.md,
  },
  eventHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  eventHeaderText: {
    ...typography.tiny,
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
    fontWeight: '600',
  },
  newEventButton: {
    ...typography.body,
    color: colors.primary,
  },
  eventRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.background,
  },
  sectionTitle: {
    ...typography.small,
    color: colors.textMuted,
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  eventSelectButton: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  eventSelectContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  selectedEventName: {
    ...typography.body,
    color: colors.text,
    fontWeight: '600',
    flex: 1,
  },
  changeButton: {
    ...typography.body,
    color: colors.primary,
    fontWeight: '600',
  },
  selectPlaceholder: {
    ...typography.body,
    color: colors.textMuted,
  },
  selectArrow: {
    ...typography.h2,
    color: colors.textMuted,
  },
  photosSection: {
    paddingHorizontal: spacing.md,
  },
  photoRow: {
    gap: PHOTO_MARGIN,
    marginBottom: PHOTO_MARGIN,
  },
  imageItem: {
    width: PHOTO_SIZE,
    height: PHOTO_SIZE,
    position: 'relative',
    backgroundColor: colors.surface,
    borderRadius: 8,
    overflow: 'hidden',
  },
  addImageButton: {
    width: PHOTO_SIZE,
    height: PHOTO_SIZE,
    backgroundColor: colors.surface,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.border,
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addImageIcon: {
    fontSize: 48,
    color: colors.textMuted,
    fontWeight: '300',
  },
  imagePreview: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  removeButton: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: 'rgba(0,0,0,0.75)',
    borderRadius: 16,
    width: 28,
    height: 28,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  removeButtonText: {
    color: colors.text,
    fontSize: 16,
    fontWeight: 'bold',
  },
  videoOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoIcon: {
    fontSize: 32,
    color: colors.text,
  },
  bottomButtons: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
  },
  uploadButton: {
    borderRadius: 12,
  },
  uploadOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  uploadOverlayContent: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: spacing.xl,
    alignItems: 'center',
    minWidth: 280,
    borderWidth: 1,
    borderColor: colors.border,
  },
  uploadOverlayTitle: {
    ...typography.h3,
    color: colors.text,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  uploadOverlayProgress: {
    ...typography.body,
    color: colors.primary,
    fontWeight: '600',
    marginBottom: spacing.md,
  },
  uploadProgressBarContainer: {
    width: '100%',
    height: 8,
    backgroundColor: colors.border,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: spacing.md,
  },
  uploadProgressBar: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 4,
  },
  uploadOverlaySubtext: {
    ...typography.small,
    color: colors.textMuted,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
    minHeight: 300,
  },
  emptyStateIcon: {
    fontSize: 64,
    marginBottom: spacing.md,
  },
  emptyStateTitle: {
    ...typography.h3,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  emptyStateDescription: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: spacing.lg,
  },
  emptyStateButton: {
    borderColor: colors.primary,
    borderWidth: 2,
    borderRadius: 12,
    paddingHorizontal: spacing.lg,
  },
  emptyStateButtonText: {
    ...typography.body,
    fontWeight: '600',
  },
});
