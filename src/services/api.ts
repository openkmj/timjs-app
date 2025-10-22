import Constants from 'expo-constants';
import { Event, Media, User, EventWithMedia } from '../types';
import { authService } from './auth';
import { generateThumbnail } from '../utils/thumbnail';
import { fetchWithTimeout, handleHttpError, ApiError, ApiErrorType } from '../utils/apiError';
import { clearAllStorage } from '../lib/persistCache';

const API_BASE_URL = Constants.expoConfig?.extra?.apiBaseUrl;
console.log('API Base URL:', API_BASE_URL);
const DEFAULT_TIMEOUT = 30000; // 30 seconds

// 메모리에 캐시된 access key
let cachedAccessKey: string | null = null;

// Bearer token - 메모리에서 가져오거나 AsyncStorage에서 로드
const getAuthToken = async (): Promise<string> => {
  if (cachedAccessKey) {
    return cachedAccessKey;
  }

  const token = await authService.getAccessKey();
  if (!token) {
    throw new ApiError({
      type: ApiErrorType.AUTH_ERROR,
      message: 'No access key found. Please login again.',
    });
  }

  cachedAccessKey = token;
  return token;
};

// Access key 캐시 초기화 (로그아웃 시 호출)
export const clearAuthCache = () => {
  cachedAccessKey = null;
};

// Access key 캐시 업데이트 (로그인 시 호출)
export const updateAuthCache = (newAccessKey: string) => {
  cachedAccessKey = newAccessKey;
};

// 모든 캐시 초기화 함수 (로그아웃 시 React Query 캐시 + AsyncStorage 모두 삭제)
export const clearAllCache = async (queryClient?: any) => {
  // 1. API 캐시 삭제
  clearAuthCache();

  // 2. React Query 캐시 삭제
  if (queryClient) {
    queryClient.clear();
  }

  // 3. AsyncStorage 모든 데이터 삭제
  await clearAllStorage();
};

const headers = async () => {
  const token = await getAuthToken();
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  };
};

// API Response Types (백엔드 스펙 기준)
interface UserSummary {
  id: number;
  name: string;
}

interface EventResponse {
  id: number;
  title: string;
  description: string | null;
  date: string;
  location: string | null;
  tags: string[] | null;
  thumbnails: string[];
}

interface MediaResponse {
  id: number;
  event_id: number;
  user: UserSummary;
  url: string;
  thumb_url: string;
  file_type: string;
  file_size: number | null;
  file_metadata: Record<string, any> | null;
  created_at: string;
}

interface MediaListItem {
  id: number;
  event_id: number;
  user: UserSummary;
  url: string;
  thumb_url: string;
  file_type: string;
  file_size: number | null;
  file_metadata: Record<string, any> | null;
  created_at: string;
}

interface MediaUploadItem {
  s3_key: string;
  thumb_s3_key: string;
  event_id: number;
  file_metadata: Record<string, any> | null;
}

interface MediaFeedResponse {
  items: MediaListItem[];
  cursor: string | null;
  has_more: boolean;
}

interface PresignedUrlData {
  url: string;
  fields: Record<string, any>;
  key: string;
}

interface PresignedUploadResponse {
  original: PresignedUrlData;
  thumbnail: PresignedUrlData;
}

interface FriendSummary {
  id: number;
  name: string;
  profile_img: string | null;
}

interface UserMeResponse {
  id: number;
  name: string;
  profile_img: string | null;
  team_name: string;
  friends: FriendSummary[];
  storage_used: number;
  storage_limit: number;
}

// Response to App Type converters
const convertEventResponse = (resp: EventResponse): Event => ({
  id: resp.id.toString(),
  name: resp.title,
  description: resp.description || undefined,
  date: resp.date,
  location: resp.location || undefined,
  tags: resp.tags || [],
  thumbnails: resp.thumbnails || [],
});

const convertMediaResponse = (resp: MediaResponse): Media => ({
  id: resp.id.toString(),
  eventId: resp.event_id.toString(),
  type: resp.file_type.startsWith('video') ? 'video' : 'photo',
  url: resp.url,
  thumbnailUrl: resp.thumb_url,
  uploadedBy: resp.user.id.toString(),
  uploadedByName: resp.user.name,
  uploadedAt: resp.created_at,
  fileSize: resp.file_size || undefined,
  metadata: resp.file_metadata || undefined,
});

const convertMediaListItem = (item: MediaListItem): Media => ({
  id: item.id.toString(),
  eventId: item.event_id.toString(),
  type: item.file_type.startsWith('video') ? 'video' : 'photo',
  url: item.url,
  thumbnailUrl: item.thumb_url,
  uploadedBy: item.user.id.toString(),
  uploadedByName: item.user.name,
  uploadedAt: item.created_at,
  fileSize: item.file_size || undefined,
  metadata: item.file_metadata || undefined,
});

// API functions
export const api = {

  // Get media feed with pagination
  getMediaFeed: async (cursor?: number): Promise<MediaFeedResponse> => {
    try {
      const params = new URLSearchParams();
      if (cursor !== undefined) {
        params.append('cursor', cursor.toString());
      }

      const resp = await fetchWithTimeout(
        `${API_BASE_URL}/api/media?${params.toString()}`,
        {
          headers: await headers(),
        },
        DEFAULT_TIMEOUT
      );

      if (!resp.ok) {
        await handleHttpError(resp, 'Fetch media feed');
      }

      return await resp.json();
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError({
        type: ApiErrorType.UNKNOWN_ERROR,
        message: 'Failed to fetch media feed',
        originalError: error as Error,
      });
    }
  },

  // Get all events with media (for feed)
  getEventsFeed: async (searchQuery?: string): Promise<EventWithMedia[]> => {
    try {
      // 1. 모든 이벤트 가져오기
      const eventsResp = await fetchWithTimeout(
        `${API_BASE_URL}/api/events`,
        {
          headers: await headers(),
        },
        DEFAULT_TIMEOUT
      );

      if (!eventsResp.ok) {
        await handleHttpError(eventsResp, 'Fetch events');
      }

      const eventsData: EventResponse[] = await eventsResp.json();
      let events = eventsData.map(convertEventResponse);

      // 검색 필터링
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        events = events.filter(
          event =>
            event.name.toLowerCase().includes(query) ||
            event.tags.some(tag => tag.toLowerCase().includes(query))
        );
      }

      // 2. 미디어 피드 가져오기 (페이지네이션 없이 전체)
      let allMedia: Media[] = [];
      let cursor: number | undefined = undefined;
      let hasMore = true;

      while (hasMore) {
        const mediaData = await api.getMediaFeed(cursor);
        allMedia = [...allMedia, ...mediaData.items.map(convertMediaListItem)];
        hasMore = mediaData.has_more;
        cursor = mediaData.cursor ? parseInt(mediaData.cursor) : undefined;
      }

      // 3. 이벤트별로 미디어 그룹화
      const result: EventWithMedia[] = events.map(event => {
        const eventMedia = allMedia
          .filter(m => m.eventId === event.id)
          .sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime());

        return { event, media: eventMedia };
      });

      // 이벤트 날짜 기준 내림차순 정렬
      return result.sort(
        (a, b) => new Date(b.event.date).getTime() - new Date(a.event.date).getTime()
      );
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError({
        type: ApiErrorType.UNKNOWN_ERROR,
        message: 'Failed to fetch events feed',
        originalError: error as Error,
      });
    }
  },

  // Get all events (for upload screen dropdown)
  getEvents: async (): Promise<Event[]> => {
    try {
      const resp = await fetchWithTimeout(
        `${API_BASE_URL}/api/events`,
        {
          headers: await headers(),
        },
        DEFAULT_TIMEOUT
      );

      if (!resp.ok) {
        await handleHttpError(resp, 'Fetch events');
      }

      const data: EventResponse[] = await resp.json();
      return data.map(convertEventResponse).sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      );
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError({
        type: ApiErrorType.UNKNOWN_ERROR,
        message: 'Failed to fetch events',
        originalError: error as Error,
      });
    }
  },

  // Create event
  createEvent: async (eventData: {
    title: string;
    description?: string;
    date: string;
    location?: string;
    tags?: string[];
  }): Promise<void> => {
    const resp = await fetch(`${API_BASE_URL}/api/events`, {
      method: 'POST',
      headers: await headers(),
      body: JSON.stringify({
        title: eventData.title,
        description: eventData.description || null,
        date: eventData.date,
        location: eventData.location || null,
        tags: eventData.tags || null,
      }),
    });

    if (!resp.ok) {
      throw new Error('Failed to create event');
    }

    // Backend returns 204 No Content
  },

  // Update event
  updateEvent: async (eventId: string, eventData: {
    title?: string;
    description?: string | null;
    date?: string;
    location?: string | null;
    tags?: string[] | null;
  }): Promise<void> => {
    const resp = await fetch(`${API_BASE_URL}/api/events/${eventId}`, {
      method: 'PUT',
      headers: await headers(),
      body: JSON.stringify(eventData),
    });

    if (!resp.ok) {
      throw new Error('Failed to update event');
    }

    // Backend returns 204 No Content
  },

  // Delete event
  deleteEvent: async (eventId: string): Promise<void> => {
    const resp = await fetch(`${API_BASE_URL}/api/events/${eventId}`, {
      method: 'DELETE',
      headers: await headers(),
    });

    if (!resp.ok) {
      const error: any = new Error('Failed to delete event');
      error.status = resp.status;
      error.response = { status: resp.status };
      throw error;
    }
  },

  // Upload media (presigned URL 방식)
  uploadMedia: async (
    eventId: string,
    files: { uri: string; type: 'photo' | 'video'; fileSize?: number; metadata?: Record<string, any> }[],
    onProgress?: (current: number, total: number) => void
  ): Promise<Media[]> => {
    const mediaList: MediaUploadItem[] = [];
    const total = files.length;

    try {
      // First, upload all files to S3
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const fileName = `upload_${Date.now()}_${i}.${file.type === 'video' ? 'mp4' : 'jpg'}`;
        const contentType = file.type === 'video' ? 'video/mp4' : 'image/jpeg';

        // 진행률 업데이트 - 파일 시작 (0.5 증분으로 표시)
        onProgress?.(i + 0.3, total);

        // 썸네일 생성
        const thumbnailUri = await generateThumbnail(file.uri, file.type);

        // 1. Presigned URL 요청 (원본 + 썸네일 동시 획득)
        const presignedResp = await fetchWithTimeout(
          `${API_BASE_URL}/api/media/presigned-url`,
          {
            method: 'POST',
            headers: await headers(),
            body: JSON.stringify({
              file_name: fileName,
              content_type: contentType,
              event_id: parseInt(eventId),
            }),
          },
          DEFAULT_TIMEOUT
        );

        if (!presignedResp.ok) {
          // Check if it's a storage quota error (403)
          if (presignedResp.status === 403) {
            let errorData;
            try {
              errorData = await presignedResp.json();
            } catch {
              errorData = {};
            }

            // Check if error message indicates storage quota
            if (errorData.detail?.includes('storage') || errorData.message?.includes('storage')) {
              throw new ApiError({
                type: ApiErrorType.STORAGE_QUOTA_EXCEEDED,
                message: 'Storage quota exceeded',
                status: 403,
                userMessage: '저장 공간이 부족합니다. 설정에서 저장 공간을 확인하거나 불필요한 파일을 삭제해주세요.',
              });
            }
          }

          await handleHttpError(presignedResp, 'Get presigned URL');
        }

        const presignedData: PresignedUploadResponse = await presignedResp.json();

        // 진행률 업데이트 - presigned URL 받음 (0.5 증분)
        onProgress?.(i + 0.5, total);

        // 2. 원본 파일 FormData 준비
        const formData = new FormData();
        Object.entries(presignedData.original.fields).forEach(([key, value]) => {
          formData.append(key, value as string);
        });
        formData.append('file', {
          uri: file.uri,
          type: contentType,
          name: fileName,
        } as any);

        // 3. 썸네일 FormData 준비
        const thumbFormData = new FormData();
        Object.entries(presignedData.thumbnail.fields).forEach(([key, value]) => {
          thumbFormData.append(key, value as string);
        });
        thumbFormData.append('file', {
          uri: thumbnailUri,
          type: 'image/jpeg',
          name: `thumb_${fileName}`,
        } as any);

        // 4. S3에 병렬 업로드
        const [s3UploadResp, thumbUploadResp] = await Promise.all([
          fetch(presignedData.original.url, {
            method: 'POST',
            body: formData,
          }),
          fetch(presignedData.thumbnail.url, {
            method: 'POST',
            body: thumbFormData,
          }),
        ]);

        if (!s3UploadResp.ok) {
          const error: any = new Error('Failed to upload original file to S3');
          error.status = s3UploadResp.status;
          throw error;
        }

        if (!thumbUploadResp.ok) {
          const error: any = new Error('Failed to upload thumbnail to S3');
          error.status = thumbUploadResp.status;
          throw error;
        }

        // 진행률 업데이트 - S3 업로드 완료 (0.8 증분)
        onProgress?.(i + 0.8, total);

        // 5. Add to media list for batch confirmation
        mediaList.push({
          s3_key: presignedData.original.key,
          thumb_s3_key: presignedData.thumbnail.key,
          event_id: parseInt(eventId),
          file_metadata: file.metadata || null,
        });

        // 진행률 업데이트
        onProgress?.(i + 1, total);
      }

      // 6. Batch confirm all uploads at once
      if (mediaList.length > 0) {
        const confirmResp = await fetchWithTimeout(
          `${API_BASE_URL}/api/media`,
          {
            method: 'POST',
            headers: await headers(),
            body: JSON.stringify({
              media_list: mediaList,
            }),
          },
          DEFAULT_TIMEOUT
        );

        if (!confirmResp.ok) {
          if (confirmResp.status === 403) {
            throw new ApiError({
              type: ApiErrorType.STORAGE_QUOTA_EXCEEDED,
              message: 'Storage quota exceeded',
              status: 403,
              userMessage: '저장 공간이 부족합니다. 설정에서 저장 공간을 확인하거나 불필요한 파일을 삭제해주세요.',
            });
          }
          await handleHttpError(confirmResp, 'Confirm media uploads');
        }

        // Backend returns 204 No Content
      }

      // Return empty array since backend handles media creation
      return [];
    } catch (error: any) {
      // Re-throw ApiError as-is
      if (error instanceof ApiError) {
        throw error;
      }
      // Wrap other errors
      throw new ApiError({
        type: ApiErrorType.UNKNOWN_ERROR,
        message: error.message || 'Upload failed',
        originalError: error,
      });
    }
  },

  // Delete media
  deleteMedia: async (mediaId: string): Promise<void> => {
    const resp = await fetch(`${API_BASE_URL}/api/media/${mediaId}`, {
      method: 'DELETE',
      headers: await headers(),
    });

    if (!resp.ok) {
      throw new Error('Failed to delete media');
    }
  },

  // Get user by ID
  getUserById: async (userId: string): Promise<User | undefined> => {
    // TODO: 사용자 정보 API 구현 필요
    return {
      id: userId,
      name: `User ${userId}`,
      accessKey: 'temp_key',
    };
  },

  // Get current user's profile
  getMe: async (): Promise<{
    id: string;
    name: string;
    profileImage: string | null;
    teamName: string;
    friends: { id: string; name: string; profileImage: string | null }[];
    storageUsed: number;
    storageLimit: number;
  }> => {
    try {
      const resp = await fetchWithTimeout(
        `${API_BASE_URL}/api/users/me`,
        {
          headers: await headers(),
        },
        DEFAULT_TIMEOUT
      );

      if (!resp.ok) {
        await handleHttpError(resp, 'Fetch user profile');
      }

      const data: UserMeResponse = await resp.json();
      return {
        id: data.id.toString(),
        name: data.name,
        profileImage: data.profile_img,
        teamName: data.team_name,
        friends: data.friends?.map(friend => ({
          id: friend.id.toString(),
          name: friend.name,
          profileImage: friend.profile_img,
        })) || [],
        storageUsed: data.storage_used,
        storageLimit: data.storage_limit,
      };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError({
        type: ApiErrorType.UNKNOWN_ERROR,
        message: 'Failed to fetch user profile',
        originalError: error as Error,
      });
    }
  },

  // Update push token
  updatePushToken: async (expoPushToken: string): Promise<void> => {
    const resp = await fetch(`${API_BASE_URL}/api/users/push-token`, {
      method: 'PUT',
      headers: await headers(),
      body: JSON.stringify({
        expo_push_token: expoPushToken,
      }),
    });

    if (!resp.ok) {
      throw new Error('Failed to update push token');
    }
  },

  // Upload profile image
  uploadProfileImage: async (imageUri: string): Promise<string> => {
    // Generate unique filename
    const fileName = `profile_${Date.now()}.jpg`;
    const contentType = 'image/jpeg';

    // 1. Get presigned URL
    const presignedResp = await fetch(`${API_BASE_URL}/api/users/profile-image/presigned-url`, {
      method: 'POST',
      headers: await headers(),
      body: JSON.stringify({
        file_name: fileName,
        content_type: contentType,
      }),
    });

    if (!presignedResp.ok) {
      throw new Error('Failed to get presigned URL for profile image');
    }

    const presignedData: PresignedUrlData = await presignedResp.json();

    // 2. Prepare FormData for S3 upload
    const formData = new FormData();
    Object.entries(presignedData.fields).forEach(([key, value]) => {
      formData.append(key, value as string);
    });
    formData.append('file', {
      uri: imageUri,
      type: contentType,
      name: fileName,
    } as any);

    // 3. Upload to S3
    const s3UploadResp = await fetch(presignedData.url, {
      method: 'POST',
      body: formData,
    });

    if (!s3UploadResp.ok) {
      throw new Error('Failed to upload profile image to S3');
    }

    // 4. Generate the uploaded file URL
    const uploadedUrl = `${presignedData.url}${presignedData.key}`;

    // 5. Update profile image URL in database
    const updateResp = await fetch(`${API_BASE_URL}/api/users/profile-image`, {
      method: 'PUT',
      headers: await headers(),
      body: JSON.stringify({
        url: uploadedUrl,
      }),
    });

    if (!updateResp.ok) {
      throw new Error('Failed to update profile image in database');
    }

    return uploadedUrl;
  },
};
