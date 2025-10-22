import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  Dimensions,
  StatusBar,
  Platform,
} from 'react-native';
import { StackNavigationProp } from '@react-navigation/stack';
import { FAB, Avatar } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import MaskedView from '@react-native-masked-view/masked-view';
import { LinearGradient } from 'expo-linear-gradient';
import { RootStackParamList, EventWithMedia, Media } from '../types';
import { colors, spacing, typography } from '../constants/theme';
import { useEventsFeed, useUserProfile } from '../hooks/useApi';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const PHOTO_MARGIN = 2;
const PHOTOS_PER_ROW = 3;
const PHOTO_SIZE = (SCREEN_WIDTH - PHOTO_MARGIN * (PHOTOS_PER_ROW + 1)) / PHOTOS_PER_ROW;
const HEADER_CONTENT_HEIGHT = 44;

type HomeScreenNavigationProp = StackNavigationProp<RootStackParamList, 'Home'>;

interface Props {
  navigation: HomeScreenNavigationProp;
}

export default function HomeScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();

  // React Query hooks - automatically handles caching, refetching, and offline support
  const { data: feed = [], isLoading, refetch: refetchFeed, isFetching, error: feedError } = useEventsFeed();
  const { data: userProfile, refetch: refetchProfile, error: profileError } = useUserProfile();

  const handleRefresh = async () => {
    // Refetch both profile and feed
    await Promise.all([refetchProfile(), refetchFeed()]);
  };

  // Collect all media from all events
  const allMedia: Media[] = [];
  feed.forEach(({ media }) => {
    allMedia.push(...media);
  });

  // Show loading only on initial load (not on refetch)
  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  // Show error state with retry option (only if no cached data)
  if (feedError && feed.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorTitle}>데이터를 불러올 수 없습니다</Text>
        <Text style={styles.errorMessage}>
          {(feedError as any)?.userMessage || '네트워크 연결을 확인해주세요.'}
        </Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => refetchFeed()}
        >
          <Text style={styles.retryButtonText}>다시 시도</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: insets.top + 60 }
        ]}
        refreshControl={
          <RefreshControl
            refreshing={isFetching}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
          />
        }
        removeClippedSubviews={true}
        maxToRenderPerBatch={10}
        updateCellsBatchingPeriod={50}
        windowSize={5}
        showsVerticalScrollIndicator={false}
      >
        {feed.map(({ event, media }) => {
          if (media.length === 0) return null;

          return (
            <View key={event.id} style={styles.eventSection}>
              {/* Section Header */}
              <View style={styles.sectionHeader}>
                <Text style={styles.eventName}>{event.name}</Text>
              </View>

              {/* Photo Grid */}
              <View style={styles.photoGrid}>
                {media.map((mediaItem) => {
                  const indexInAll = allMedia.findIndex(m => m.id === mediaItem.id);
                  return (
                    <TouchableOpacity
                      key={mediaItem.id}
                      style={styles.photoItem}
                      onPress={() =>
                        navigation.navigate('Detail', {
                          mediaList: allMedia,
                          initialIndex: indexInAll,
                        })
                      }
                      activeOpacity={0.7}
                    >
                      <Image
                        source={{ uri: mediaItem.thumbnailUrl }}
                        style={styles.photoImage}
                        resizeMode="cover"
                      />
                      {mediaItem.type === 'video' && (
                        <View style={styles.videoIndicator}>
                          <Text style={styles.videoPlayIcon}>▶</Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          );
        })}

        {feed.length === 0 && (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>사진이 없습니다</Text>
          </View>
        )}
      </ScrollView>

      {/* Floating Upload Button */}
      <FAB
        icon="plus"
        style={[styles.fab, { bottom: Math.max(spacing.xl, insets.bottom + spacing.md) }]}
        color={colors.text}
        onPress={() => navigation.navigate('Upload')}
      />

      {/* Floating Header */}
      <View style={[styles.header, { paddingTop: insets.top + (Platform.OS === 'android' ? spacing.sm : 0) }]}>
        <MaskedView
          style={StyleSheet.absoluteFill}
          maskElement={
            <LinearGradient
              colors={['black', 'black', 'transparent']}
              locations={[0, 0.9, 1]}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
          }
        >
          <BlurView intensity={10} tint="dark" style={StyleSheet.absoluteFill} />
        </MaskedView>
        <Text style={styles.headerTitle}>{userProfile?.teamName}</Text>
        <TouchableOpacity onPress={() => navigation.navigate('Settings')}>
          {userProfile?.profileImage ? (
            <View style={styles.avatarContainer}>
              <Image
                source={{ uri: userProfile.profileImage }}
                style={styles.profileImage}
                resizeMode="cover"
              />
            </View>
          ) : (
            <Avatar.Text
              size={36}
              label={userProfile?.name?.charAt(0).toUpperCase() || 'U'}
              style={styles.avatar}
              color={colors.text}
            />
          )}
        </TouchableOpacity>
      </View>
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
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    zIndex: 10,
    overflow: 'hidden',
  },
  headerTitle: {
    ...typography.h2,
    color: colors.text,
    fontWeight: '700',
  },
  avatar: {
    backgroundColor: colors.surface,
  },
  avatarContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  scrollContent: {
    paddingBottom: 100,
  },
  eventSection: {
    marginBottom: spacing.md,
  },
  sectionHeader: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  eventName: {
    ...typography.tiny,
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
    fontWeight: '600',
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: PHOTO_MARGIN,
  },
  photoItem: {
    width: PHOTO_SIZE,
    height: PHOTO_SIZE,
    backgroundColor: colors.surface,
  },
  photoImage: {
    width: '100%',
    height: '100%',
  },
  videoIndicator: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    borderRadius: 12,
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoPlayIcon: {
    color: colors.text,
    fontSize: 10,
    marginLeft: 2,
  },
  emptyContainer: {
    padding: 60,
    alignItems: 'center',
  },
  emptyText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  fab: {
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.xl,
    backgroundColor: colors.primary,
  },
  errorTitle: {
    ...typography.h3,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  errorMessage: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  retryButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: 12,
  },
  retryButtonText: {
    ...typography.body,
    color: colors.text,
    fontWeight: '600',
  },
});
