import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
} from 'react-native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RouteProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TextInput, Button, IconButton, Chip, Text } from 'react-native-paper';
import DateTimePicker from '@react-native-community/datetimepicker';
import { RootStackParamList } from '../types';
import { api } from '../services/api';
import { colors, spacing, typography } from '../constants/theme';

type EventFormScreenNavigationProp = StackNavigationProp<RootStackParamList, 'EditEvent' | 'CreateEvent'>;
type EventFormScreenRouteProp = RouteProp<RootStackParamList, 'EditEvent'> | RouteProp<RootStackParamList, 'CreateEvent'>;

interface Props {
  navigation: EventFormScreenNavigationProp;
  route: EventFormScreenRouteProp;
}

export default function EventFormScreen({ navigation, route }: Props) {
  const event = route.params?.event;
  const isEditMode = !!event;

  const [eventName, setEventName] = useState(event?.name || '');
  const [description, setDescription] = useState(event?.description || '');
  const [eventDate, setEventDate] = useState(event ? new Date(event.date) : new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [location, setLocation] = useState(event?.location || '');
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>(event?.tags || []);
  const [loading, setLoading] = useState(false);
  const insets = useSafeAreaInsets();

  const addTag = () => {
    const trimmedTag = tagInput.trim();
    if (trimmedTag && !tags.includes(trimmedTag)) {
      setTags([...tags, trimmedTag]);
      setTagInput('');
    }
  };

  const removeTag = (tagToRemove: string) => {
    setTags(tags.filter(tag => tag !== tagToRemove));
  };

  const onDateChange = (event: any, selectedDate?: Date) => {
    // Android에서는 확인/취소 시 자동으로 닫힘
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
      if (event.type === 'set' && selectedDate) {
        setEventDate(selectedDate);
      }
    } else {
      // iOS에서는 실시간 업데이트
      if (selectedDate) {
        setEventDate(selectedDate);
      }
    }
  };

  const closeDatePicker = () => {
    setShowDatePicker(false);
  };

  const handleSubmit = async () => {
    if (!eventName.trim()) {
      Alert.alert('이벤트명 입력', '이벤트명을 입력해주세요.');
      return;
    }

    setLoading(true);
    try {
      if (isEditMode) {
        await api.updateEvent(event.id, {
          title: eventName.trim(),
          description: description.trim() || null,
          date: eventDate.toISOString(),
          location: location.trim() || null,
          tags: tags.length > 0 ? tags : null,
        });
        Alert.alert('수정 완료', '이벤트가 수정되었습니다.', [
          {
            text: '확인',
            onPress: () => navigation.goBack(),
          },
        ]);
      } else {
        await api.createEvent({
          title: eventName.trim(),
          description: description.trim() || undefined,
          date: eventDate.toISOString(),
          location: location.trim() || undefined,
          tags: tags.length > 0 ? tags : undefined,
        });
        Alert.alert('생성 완료', '이벤트가 생성되었습니다.', [
          {
            text: '확인',
            onPress: () => navigation.goBack(),
          },
        ]);
      }
    } catch (error) {
      console.error(`Failed to ${isEditMode ? 'update' : 'create'} event:`, error);
      Alert.alert(
        `${isEditMode ? '수정' : '생성'} 실패`,
        `이벤트 ${isEditMode ? '수정' : '생성'} 중 오류가 발생했습니다.`
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <IconButton icon="arrow-left" iconColor={colors.text} size={24} onPress={() => navigation.goBack()} />
        <Text style={styles.headerTitle}>{isEditMode ? '이벤트 수정' : '이벤트 생성'}</Text>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView style={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.section}>
          <Text style={styles.label}>이벤트명 * ({eventName.length}/100)</Text>
          <TextInput
            mode="outlined"
            placeholder="예: 2025 북악산 등반"
            value={eventName}
            onChangeText={setEventName}
            maxLength={100}
            style={styles.input}
            outlineColor={colors.border}
            activeOutlineColor={colors.primary}
            textColor={colors.text}
            placeholderTextColor={colors.textMuted}
            theme={{ colors: { background: colors.surface } }}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>설명 ({description.length}/200)</Text>
          <TextInput
            mode="outlined"
            placeholder="이벤트 설명을 입력하세요"
            value={description}
            onChangeText={setDescription}
            maxLength={200}
            multiline
            numberOfLines={4}
            style={[styles.input, styles.multilineInput]}
            outlineColor={colors.border}
            activeOutlineColor={colors.primary}
            textColor={colors.text}
            placeholderTextColor={colors.textMuted}
            theme={{ colors: { background: colors.surface, placeholder: colors.textMuted } }}
            contentStyle={{ paddingTop: 12 }}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>날짜 *</Text>
          <TouchableOpacity onPress={() => setShowDatePicker(true)} activeOpacity={1}>
            <View pointerEvents="none">
              <TextInput
                mode="outlined"
                value={eventDate.toLocaleDateString('ko-KR', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
                editable={false}
                style={styles.input}
                outlineColor={colors.border}
                activeOutlineColor={colors.primary}
                textColor={colors.text}
                theme={{ colors: { background: colors.surface } }}
                right={<TextInput.Icon icon="calendar" color={colors.textMuted} />}
              />
            </View>
          </TouchableOpacity>
          {showDatePicker && (
            Platform.OS === 'ios' ? (
              <View style={styles.datePickerContainer}>
                <View style={styles.datePickerHeader}>
                  <Button onPress={closeDatePicker} textColor={colors.primary}>
                    완료
                  </Button>
                </View>
                <DateTimePicker
                  value={eventDate}
                  mode="date"
                  display="inline"
                  onChange={onDateChange}
                  themeVariant="dark"
                  accentColor={colors.primary}
                  textColor={colors.text}
                  style={styles.datePicker}
                />
              </View>
            ) : (
              <DateTimePicker
                value={eventDate}
                mode="date"
                display="default"
                onChange={onDateChange}
                themeVariant="dark"
                accentColor={colors.primary}
                textColor={colors.text}
              />
            )
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>위치 ({location.length}/100)</Text>
          <TextInput
            mode="outlined"
            placeholder="예: 서울 북악산"
            value={location}
            onChangeText={setLocation}
            maxLength={100}
            style={styles.input}
            outlineColor={colors.border}
            activeOutlineColor={colors.primary}
            textColor={colors.text}
            placeholderTextColor={colors.textMuted}
            theme={{ colors: { background: colors.surface } }}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>태그 ({tagInput.length}/10)</Text>
          <View style={styles.tagInputRow}>
            <TextInput
              mode="outlined"
              placeholder="태그 입력"
              value={tagInput}
              onChangeText={setTagInput}
              onSubmitEditing={addTag}
              maxLength={10}
              style={styles.tagInput}
              outlineColor={colors.border}
              activeOutlineColor={colors.primary}
              textColor={colors.text}
              placeholderTextColor={colors.textMuted}
              theme={{ colors: { background: colors.surface } }}
            />
            <IconButton
              icon="plus"
              mode="contained"
              iconColor={colors.text}
              containerColor={colors.primary}
              size={24}
              onPress={addTag}
              style={styles.addButton}
            />
          </View>
          {tags.length > 0 && (
            <View style={styles.tagsContainer}>
              {tags.map(tag => (
                <View key={tag} style={styles.chipContainer}>
                  <Chip style={styles.chip} textStyle={{ color: colors.text }} compact>
                    {tag}
                  </Chip>
                  <IconButton
                    icon="close-circle"
                    size={18}
                    iconColor={colors.text}
                    onPress={() => removeTag(tag)}
                    style={styles.chipCloseButton}
                  />
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

        <View style={[styles.bottomButton, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
          <Button
            mode="contained"
            onPress={handleSubmit}
            loading={loading}
            disabled={loading}
            buttonColor={colors.primary}
            contentStyle={{ paddingVertical: 8 }}
          >
            {isEditMode ? '수정 완료' : '이벤트 생성'}
          </Button>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background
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
  content: {
    flex: 1,
    padding: spacing.md
  },
  section: {
    marginBottom: spacing.lg
  },
  label: {
    ...typography.small,
    color: colors.textMuted,
    marginBottom: spacing.sm,
    fontWeight: '600'
  },
  input: {
    backgroundColor: colors.surface
  },
  multilineInput: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  tagInputRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
  },
  tagInput: {
    flex: 1,
    backgroundColor: colors.surface
  },
  addButton: {
    margin: 0,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.sm
  },
  chipContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 16,
    paddingRight: spacing.xs,
  },
  chip: {
    backgroundColor: 'transparent',
    margin: 0,
  },
  chipCloseButton: {
    margin: 0,
    width: 24,
    height: 24,
  },
  datePickerContainer: {
    marginTop: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: 12,
    overflow: 'hidden',
  },
  datePickerHeader: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    padding: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  datePicker: {
    backgroundColor: colors.surface,
  },
  bottomButton: {
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
});
