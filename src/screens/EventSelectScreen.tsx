import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  Image,
} from 'react-native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RouteProp, CommonActions } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton, FAB, Chip, Menu } from 'react-native-paper';
import { RootStackParamList, Event } from '../types';
import { api } from '../services/api';
import { colors, spacing, typography } from '../constants/theme';

type EventSelectScreenNavigationProp = StackNavigationProp<RootStackParamList, 'EventSelect'>;

interface Props {
  navigation: EventSelectScreenNavigationProp;
}

export default function EventSelectScreen({ navigation }: Props) {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [menuVisible, setMenuVisible] = useState<string | null>(null);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    loadEvents();

    // 화면이 포커스될 때마다 이벤트 새로고침
    const unsubscribe = navigation.addListener('focus', () => {
      loadEvents();
    });

    return unsubscribe;
  }, [navigation]);

  const loadEvents = async () => {
    try {
      const data = await api.getEvents();
      setEvents(data);
    } catch (error) {
      console.error('Failed to load events:', error);
      Alert.alert('오류', '이벤트를 불러오는 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectEvent = (event: Event) => {
    // 이전 화면(Upload)으로 돌아가면서 params 업데이트
    navigation.dispatch({
      ...CommonActions.setParams({ selectedEventId: event.id }),
      source: navigation.getState().routes[navigation.getState().index - 1]?.key,
    });
    navigation.goBack();
  };

  const handleCreateEvent = () => {
    navigation.navigate('CreateEvent');
  };

  const handleEditEvent = (event: Event) => {
    setMenuVisible(null);
    navigation.navigate('EditEvent', { event });
  };

  const handleDeleteEvent = async (event: Event) => {
    setMenuVisible(null);
    Alert.alert(
      '이벤트 삭제',
      '이 이벤트를 삭제하시겠습니까?',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '삭제',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.deleteEvent(event.id);
              Alert.alert('삭제 완료', '이벤트가 삭제되었습니다.');
              loadEvents(); // 목록 새로고침
            } catch (error: any) {
              if (error.status === 400 || error.response?.status === 400) {
                Alert.alert(
                  '삭제 불가',
                  '연결된 미디어가 있는 이벤트는 삭제할 수 없습니다. 먼저 모든 사진을 삭제해주세요.'
                );
              } else {
                Alert.alert('삭제 실패', '이벤트 삭제 중 오류가 발생했습니다.');
              }
            }
          },
        },
      ]
    );
  };

  const renderEventItem = ({ item }: { item: Event }) => (
    <TouchableOpacity
      style={styles.eventItem}
      onPress={() => handleSelectEvent(item)}
      activeOpacity={0.7}
    >
      <View style={styles.eventContent}>
        <View style={styles.eventTopRow}>
          <View style={styles.eventMainInfo}>
            <Text style={styles.eventName}>{item.name}</Text>
            <View style={styles.eventMetaRow}>
              <Text style={styles.eventDate}>
                📅 {new Date(item.date).toLocaleDateString('ko-KR', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </Text>
              {item.location && (
                <>
                  <Text style={styles.metaDivider}>·</Text>
                  <Text style={styles.eventLocation}>📍 {item.location}</Text>
                </>
              )}
            </View>
          </View>
          <Menu
            visible={menuVisible === item.id}
            onDismiss={() => setMenuVisible(null)}
            anchor={
              <IconButton
                icon="dots-vertical"
                size={20}
                iconColor={colors.textMuted}
                onPress={() => setMenuVisible(item.id)}
                style={styles.menuButton}
              />
            }
            contentStyle={styles.menu}
            anchorPosition="bottom"
          >
            <Menu.Item
              onPress={() => handleEditEvent(item)}
              title="수정"
              leadingIcon="pencil"
              titleStyle={styles.menuItemTitle}
              style={styles.menuItem}
              theme={{ colors: { onSurface: colors.text, onSurfaceVariant: colors.text } }}
            />
            <Menu.Item
              onPress={() => handleDeleteEvent(item)}
              title="삭제"
              leadingIcon="delete"
              titleStyle={[styles.menuItemTitle, { color: colors.error }]}
              style={styles.menuItem}
              theme={{ colors: { onSurface: colors.error, onSurfaceVariant: colors.error } }}
            />
          </Menu>
        </View>

        {item.thumbnails.length > 0 && (
          <View style={styles.thumbnailsContainer}>
            {[0, 1, 2].map((index) => (
              <View key={index} style={styles.thumbnail}>
                {item.thumbnails[index] && (
                  <Image
                    source={{ uri: item.thumbnails[index] }}
                    style={styles.thumbnailImage}
                    resizeMode="cover"
                  />
                )}
              </View>
            ))}
          </View>
        )}

        {item.description && (
          <Text style={styles.eventDescription} numberOfLines={2}>
            {item.description}
          </Text>
        )}

        {item.tags.length > 0 && (
          <View style={styles.tagsContainer}>
            {item.tags.map(tag => (
              <Chip key={tag} style={styles.tag} textStyle={styles.tagText} compact>
                {tag}
              </Chip>
            ))}
          </View>
        )}
      </View>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.loadingText}>로딩 중...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <IconButton
          icon="close"
          iconColor={colors.text}
          size={24}
          onPress={() => navigation.goBack()}
        />
        <Text style={styles.headerTitle}>이벤트 선택</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Event List */}
      {events.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>이벤트가 없습니다</Text>
          <Text style={styles.emptySubtext}>새로운 이벤트를 만들어보세요</Text>
        </View>
      ) : (
        <FlatList
          data={events}
          renderItem={renderEventItem}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContent}
        />
      )}

      {/* Create Event FAB */}
      <FAB
        icon="plus"
        style={[styles.fab, { bottom: insets.bottom + spacing.md }]}
        onPress={handleCreateEvent}
        color={colors.text}
      />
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
  loadingText: {
    ...typography.body,
    color: colors.textSecondary,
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
  listContent: {
    padding: spacing.md,
    paddingBottom: 80,
  },
  eventItem: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    marginBottom: spacing.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  eventContent: {
    padding: spacing.lg,
  },
  eventTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  eventMainInfo: {
    flex: 1,
    paddingRight: spacing.xs,
  },
  eventName: {
    ...typography.h3,
    color: colors.text,
    marginBottom: spacing.sm,
    letterSpacing: -0.5,
  },
  eventMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  metaDivider: {
    color: colors.textMuted,
    fontSize: 12,
  },
  menuButton: {
    margin: 0,
    marginTop: -8,
  },
  eventHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.xs,
  },
  editButton: {
    margin: 0,
  },
  menu: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    minWidth: 160,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  menuItem: {
    minHeight: 48,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  menuItemTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '500',
  },
  eventDescription: {
    ...typography.body,
    color: colors.textSecondary,
    lineHeight: 22,
  },
  eventMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  eventLocation: {
    ...typography.small,
    color: colors.textMuted,
  },
  eventDate: {
    ...typography.small,
    color: colors.textMuted,
    fontWeight: '500',
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  tag: {
    backgroundColor: colors.background,
    marginVertical: 2,
    marginHorizontal: 0
  },
  tagText: {
    ...typography.tiny,
    color: colors.textSecondary,
    marginVertical: 0,
    lineHeight: 18,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  emptyText: {
    ...typography.h3,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  emptySubtext: {
    ...typography.body,
    color: colors.textMuted,
  },
  fab: {
    position: 'absolute',
    right: spacing.md,
    backgroundColor: colors.primary,
  },
  thumbnailsContainer: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  thumbnail: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: 8,
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
  thumbnailImage: {
    width: '100%',
    height: '100%',
  },
});
