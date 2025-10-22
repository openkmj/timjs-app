import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';
import { EventWithMedia, Event, Media } from '../types';
import { ApiError } from '../utils/apiError';

// Query Keys
export const queryKeys = {
  eventsFeed: (searchQuery?: string) => ['eventsFeed', searchQuery] as const,
  events: ['events'] as const,
  userProfile: ['userProfile'] as const,
  mediaFeed: (cursor?: number) => ['mediaFeed', cursor] as const,
};

// ============ Queries ============

/**
 * Get events feed with media (for home screen)
 * Cached for 3 minutes, persisted for offline viewing
 */
export function useEventsFeed(searchQuery?: string) {
  return useQuery({
    queryKey: queryKeys.eventsFeed(searchQuery),
    queryFn: () => api.getEventsFeed(searchQuery),
    staleTime: 1000 * 60 * 3, // 3 minutes
    gcTime: 1000 * 60 * 30, // 30 minutes
  });
}

/**
 * Get events list (for upload screen dropdown)
 * Cached for 5 minutes
 */
export function useEvents() {
  return useQuery({
    queryKey: queryKeys.events,
    queryFn: () => api.getEvents(),
    staleTime: 1000 * 60 * 5, // 5 minutes
    gcTime: 1000 * 60 * 20, // 20 minutes
  });
}

/**
 * Get user profile
 * Cached for 10 minutes
 */
export function useUserProfile() {
  return useQuery({
    queryKey: queryKeys.userProfile,
    queryFn: () => api.getMe(),
    staleTime: 1000 * 60 * 10, // 10 minutes
    gcTime: 1000 * 60 * 60, // 1 hour
  });
}

/**
 * Get media feed with pagination
 * Cached for 2 minutes
 */
export function useMediaFeed(cursor?: number) {
  return useQuery({
    queryKey: queryKeys.mediaFeed(cursor),
    queryFn: () => api.getMediaFeed(cursor),
    staleTime: 1000 * 60 * 2, // 2 minutes
    gcTime: 1000 * 60 * 15, // 15 minutes
  });
}

// ============ Mutations ============

/**
 * Create event mutation
 * Invalidates events and eventsFeed cache on success
 */
export function useCreateEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (eventData: {
      title: string;
      description?: string;
      date: string;
      location?: string;
      tags?: string[];
    }) => api.createEvent(eventData),
    onSuccess: () => {
      // Invalidate related queries to refetch fresh data
      queryClient.invalidateQueries({ queryKey: queryKeys.events });
      queryClient.invalidateQueries({ queryKey: ['eventsFeed'] });
    },
  });
}

/**
 * Update event mutation
 * Invalidates events and eventsFeed cache on success
 */
export function useUpdateEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      eventId,
      eventData,
    }: {
      eventId: string;
      eventData: {
        title?: string;
        description?: string | null;
        date?: string;
        location?: string | null;
        tags?: string[] | null;
      };
    }) => api.updateEvent(eventId, eventData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.events });
      queryClient.invalidateQueries({ queryKey: ['eventsFeed'] });
    },
  });
}

/**
 * Delete event mutation
 * Invalidates events and eventsFeed cache on success
 */
export function useDeleteEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (eventId: string) => api.deleteEvent(eventId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.events });
      queryClient.invalidateQueries({ queryKey: ['eventsFeed'] });
    },
  });
}

/**
 * Upload media mutation
 * Invalidates eventsFeed and mediaFeed cache on success
 */
export function useUploadMedia() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      eventId,
      files,
      onProgress,
    }: {
      eventId: string;
      files: { uri: string; type: 'photo' | 'video'; fileSize?: number; metadata?: Record<string, any> }[];
      onProgress?: (current: number, total: number) => void;
    }) => api.uploadMedia(eventId, files, onProgress),
    onSuccess: () => {
      // Invalidate feed to show newly uploaded media
      queryClient.invalidateQueries({ queryKey: ['eventsFeed'] });
      queryClient.invalidateQueries({ queryKey: ['mediaFeed'] });
    },
  });
}

/**
 * Delete media mutation
 * Invalidates eventsFeed and mediaFeed cache on success
 */
export function useDeleteMedia() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (mediaId: string) => api.deleteMedia(mediaId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['eventsFeed'] });
      queryClient.invalidateQueries({ queryKey: ['mediaFeed'] });
    },
  });
}

/**
 * Upload profile image mutation
 * Invalidates user profile cache on success
 */
export function useUploadProfileImage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (imageUri: string) => api.uploadProfileImage(imageUri),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.userProfile });
    },
  });
}

/**
 * Update push token mutation
 * No cache invalidation needed
 */
export function useUpdatePushToken() {
  return useMutation({
    mutationFn: (expoPushToken: string) => api.updatePushToken(expoPushToken),
  });
}
