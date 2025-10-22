import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  FlatList,
  Alert,
  StatusBar,
  ScrollView,
  Animated,
  PanResponder,
} from 'react-native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RouteProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton, Menu } from 'react-native-paper';
import { VideoView, useVideoPlayer } from 'expo-video';
import { RootStackParamList, Media } from '../types';
import { colors, spacing, typography } from '../constants/theme';
import { useDeleteMedia } from '../hooks/useApi';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const THUMBNAIL_SIZE = 60;
const SWIPE_THRESHOLD = 100;
const TOP_CONTROLS_HEIGHT = 60; // 상단 컨트롤 영역 높이
const BOTTOM_THUMBNAILS_HEIGHT = 80; // 하단 썸네일 영역 높이

type DetailScreenNavigationProp = StackNavigationProp<RootStackParamList, 'Detail'>;
type DetailScreenRouteProp = RouteProp<RootStackParamList, 'Detail'>;

interface Props {
  navigation: DetailScreenNavigationProp;
  route: DetailScreenRouteProp;
}

// Video player component with memo to prevent re-renders
const VideoPlayer = React.memo(({ uri, isActive }: { uri: string; isActive: boolean }) => {
  const player = useVideoPlayer(uri, player => {
    player.loop = true;
  });

  // Pause video when not active (off screen)
  React.useEffect(() => {
    if (!isActive && player) {
      player.pause();
    }
  }, [isActive, player]);

  return (
    <VideoView
      player={player}
      style={styles.video}
      contentFit="contain"
      nativeControls
    />
  );
}, (prevProps, nextProps) => {
  // Only re-render if uri changes or isActive changes
  return prevProps.uri === nextProps.uri && prevProps.isActive === nextProps.isActive;
});

export default function DetailScreen({ navigation, route }: Props) {
  const { mediaList, initialIndex } = route.params;
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const currentIndexRef = useRef(initialIndex);
  const [menuVisible, setMenuVisible] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const flatListRef = useRef<FlatList>(null);
  const thumbnailListRef = useRef<FlatList>(null);
  const insets = useSafeAreaInsets();
  const translateY = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;

  // Use React Query mutation for delete with automatic cache invalidation
  const deleteMutation = useDeleteMedia();

  const currentMedia = mediaList[currentIndex];

  // Pan responder for vertical swipe to close
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gestureState) => {
        // Only capture vertical swipes (not horizontal for image swiping)
        return Math.abs(gestureState.dy) > Math.abs(gestureState.dx) && Math.abs(gestureState.dy) > 10;
      },
      onPanResponderMove: (_, gestureState) => {
        if (gestureState.dy > 0) {
          translateY.setValue(gestureState.dy);
          const newOpacity = 1 - gestureState.dy / SCREEN_HEIGHT;
          opacity.setValue(newOpacity);
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dy > SWIPE_THRESHOLD) {
          // Swipe down to close
          Animated.parallel([
            Animated.timing(translateY, {
              toValue: SCREEN_HEIGHT,
              duration: 200,
              useNativeDriver: true,
            }),
            Animated.timing(opacity, {
              toValue: 0,
              duration: 200,
              useNativeDriver: true,
            }),
          ]).start(() => navigation.goBack());
        } else {
          // Reset position
          Animated.parallel([
            Animated.spring(translateY, {
              toValue: 0,
              tension: 40,
              friction: 8,
              useNativeDriver: true,
            }),
            Animated.spring(opacity, {
              toValue: 1,
              tension: 40,
              friction: 8,
              useNativeDriver: true,
            }),
          ]).start();
        }
      },
    })
  ).current;

  const handleDelete = async () => {
    setMenuVisible(false);
    Alert.alert('사진 삭제', '이 사진을 삭제하시겠습니까?', [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: async () => {
          deleteMutation.mutate(currentMedia.id, {
            onSuccess: () => {
              Alert.alert('삭제 완료', '사진이 삭제되었습니다.', [
                { text: '확인', onPress: () => navigation.goBack() },
              ]);
            },
            onError: (error: any) => {
              Alert.alert('삭제 실패', error.message || '사진 삭제 중 오류가 발생했습니다.');
            },
          });
        },
      },
    ]);
  };

  const handleDownload = () => {
    setMenuVisible(false);
    Alert.alert('저장 완료', '사진이 갤러리에 저장되었습니다.');
  };

  const handleShowDetails = () => {
    setMenuVisible(false);
    setShowDetails(true);
  };

  // Media에 이미 업로더 이름이 포함되어 있음
  const uploaderName = currentMedia.uploadedByName;

  React.useEffect(() => {
    // Scroll thumbnail list to center current index
    if (thumbnailListRef.current) {
      thumbnailListRef.current.scrollToIndex({
        index: currentIndex,
        animated: true,
        viewPosition: 0.5, // Center the item
      });
    }
  }, [currentIndex]);

  // Initial centering on mount
  React.useEffect(() => {
    if (thumbnailListRef.current) {
      setTimeout(() => {
        thumbnailListRef.current?.scrollToIndex({
          index: initialIndex,
          animated: false,
          viewPosition: 0.5,
        });
      }, 100)
    }
  }, []);

  const renderMediaItem = React.useCallback(({ item, index }: { item: Media; index: number }) => {
    const mediaHeight = SCREEN_HEIGHT - insets.top - TOP_CONTROLS_HEIGHT - BOTTOM_THUMBNAILS_HEIGHT - insets.bottom;

    // Only render the current video (to save memory and improve performance)
    const shouldRenderVideo = index === currentIndex;

    return (
      <View style={styles.mediaContainer}>
        <View style={[styles.mediaContent, { height: mediaHeight, marginTop: insets.top + TOP_CONTROLS_HEIGHT }]}>
          {item.type === 'video' ? (
            shouldRenderVideo ? (
              <VideoPlayer uri={item.url} isActive={index === currentIndex} />
            ) : (
              <View style={styles.video} />
            )
          ) : (
            <Image source={{ uri: item.url }} style={styles.image} resizeMode="contain" />
          )}
        </View>
      </View>
    );
  }, [currentIndex, insets.top]);

  const renderThumbnail = ({ item, index }: { item: Media; index: number }) => (
    <TouchableOpacity
      style={[styles.thumbnail, currentIndex === index && styles.thumbnailActive]}
      onPress={() => {
        setCurrentIndex(index);
        flatListRef.current?.scrollToIndex({ index, animated: true });
      }}
    >
      <Image source={{ uri: item.thumbnailUrl }} style={styles.thumbnailImage} />
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: '#000',
            opacity,
          }
        ]}
      />
      <Animated.View
        style={[
          styles.contentContainer,
          {
            transform: [{ translateY }],
          }
        ]}
      >
      {/* Main Media Viewer */}
      <View style={styles.viewerContainer} {...panResponder.panHandlers}>
        <FlatList
          ref={flatListRef}
          data={mediaList}
          renderItem={renderMediaItem}
          keyExtractor={item => item.id}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={initialIndex}
          getItemLayout={(_, index) => ({
            length: SCREEN_WIDTH,
            offset: SCREEN_WIDTH * index,
            index,
          })}
          onMomentumScrollEnd={event => {
            const newIndex = Math.round(event.nativeEvent.contentOffset.x / SCREEN_WIDTH);
            setCurrentIndex(newIndex);
          }}
          // Performance optimizations
          windowSize={5}  // Increased for smoother swiping
          maxToRenderPerBatch={2}
          initialNumToRender={3}
          removeClippedSubviews={false}  // Keep false to prevent flickering
          updateCellsBatchingPeriod={50}
        />
      </View>

      {/* Top Controls */}
      <View style={[styles.topControls, { paddingTop: insets.top + spacing.sm }]}>
        <IconButton
          icon="close"
          iconColor={colors.text}
          size={24}
          onPress={() => navigation.goBack()}
          style={styles.controlButton}
        />
        <Menu
          visible={menuVisible}
          onDismiss={() => setMenuVisible(false)}
          anchor={
            <IconButton
              icon="dots-vertical"
              iconColor={colors.text}
              size={24}
              onPress={() => setMenuVisible(true)}
              style={styles.controlButton}
            />
          }
          contentStyle={styles.menu}
        >
          <Menu.Item
            onPress={handleDownload}
            title="저장"
            leadingIcon="download"
            theme={{ colors: { onSurface: colors.text, onSurfaceVariant: colors.text } }}
          />
          <Menu.Item
            onPress={handleShowDetails}
            title="디테일"
            leadingIcon="information"
            theme={{ colors: { onSurface: colors.text, onSurfaceVariant: colors.text } }}
          />
          <Menu.Item
            onPress={handleDelete}
            title="삭제"
            leadingIcon="delete"
            theme={{ colors: { onSurface: colors.error, onSurfaceVariant: colors.error } }}
          />
        </Menu>
      </View>

      {/* Bottom Thumbnail Strip */}
      <View style={[styles.thumbnailStrip, { paddingBottom: Math.max(insets.bottom, spacing.sm) + spacing.sm }]}>
        <FlatList
          ref={thumbnailListRef}
          data={mediaList}
          renderItem={renderThumbnail}
          keyExtractor={item => item.id}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: (SCREEN_WIDTH - THUMBNAIL_SIZE) / 2,
            gap: spacing.sm,
          }}
          initialScrollIndex={initialIndex}
          getItemLayout={(_, index) => {
            const itemLength = THUMBNAIL_SIZE + spacing.sm;
            const paddingOffset = (SCREEN_WIDTH - THUMBNAIL_SIZE) / 2;
            return {
              length: itemLength,
              offset: index * itemLength + paddingOffset - spacing.sm,
              index,
            };
          }}
          initialNumToRender={10}
          maxToRenderPerBatch={5}
          windowSize={11}
          snapToInterval={THUMBNAIL_SIZE + spacing.sm}
          decelerationRate="fast"
        />
      </View>

      {/* Details Sheet - Swipe up to reveal */}
      {showDetails && (
        <TouchableOpacity
          style={styles.detailsBackdrop}
          activeOpacity={1}
          onPress={() => setShowDetails(false)}
        >
          <TouchableOpacity activeOpacity={1} style={styles.detailsSheet}>
            <View style={styles.detailsHandle} />
            <ScrollView style={styles.detailsContent}>
              <Text style={styles.detailsTitle}>사진 정보</Text>
              {currentMedia.metadata?.capturedAt && (
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>촬영</Text>
                  <Text style={styles.detailValue}>
                    {new Date(currentMedia.metadata.capturedAt).toLocaleString('ko-KR')}
                  </Text>
                </View>
              )}
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>업로더</Text>
                <Text style={styles.detailValue}>{uploaderName}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>업로드</Text>
                <Text style={styles.detailValue}>
                  {new Date(currentMedia.uploadedAt).toLocaleString('ko-KR')}
                </Text>
              </View>
              {currentMedia.metadata?.location && (
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>위치</Text>
                  <Text style={styles.detailValue}>
                    {currentMedia.metadata.location.latitude.toFixed(6)},{' '}
                    {currentMedia.metadata.location.longitude.toFixed(6)}
                  </Text>
                </View>
              )}
            </ScrollView>
          </TouchableOpacity>
        </TouchableOpacity>
      )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  contentContainer: {
    flex: 1,
  },
  viewerContainer: {
    flex: 1,
  },
  mediaContainer: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
    justifyContent: 'flex-start',
    alignItems: 'center',
  },
  mediaContent: {
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  video: {
    width: '100%',
    height: '100%',
  },
  topControls: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: spacing.sm,
  },
  controlButton: {
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  thumbnailStrip: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.8)',
    paddingTop: spacing.sm,
  },
  thumbnailList: {
    paddingHorizontal: spacing.sm,
    gap: spacing.sm,
  },
  thumbnail: {
    width: THUMBNAIL_SIZE,
    height: THUMBNAIL_SIZE,
    borderRadius: 4,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  thumbnailActive: {
    borderColor: colors.primary,
  },
  thumbnailImage: {
    width: '100%',
    height: '100%',
  },
  detailsBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  detailsSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: SCREEN_HEIGHT * 0.5,
  },
  detailsHandle: {
    width: 40,
    height: 4,
    backgroundColor: colors.textMuted,
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  detailsContent: {
    padding: spacing.md,
  },
  detailsTitle: {
    ...typography.h3,
    color: colors.text,
    marginBottom: spacing.md,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  detailLabel: {
    ...typography.body,
    color: colors.textSecondary,
  },
  detailValue: {
    ...typography.body,
    color: colors.text,
  },
  menu: {
    backgroundColor: colors.surface,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 5,
  },
});
