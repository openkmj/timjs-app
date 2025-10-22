// User types
export interface User {
  id: string;
  name: string;
  accessKey: string;
}

// Event types
export interface Event {
  id: string;
  name: string;
  description?: string;
  date: string;
  location?: string;
  tags: string[];
  thumbnails: string[];
}

// Media types
export type MediaType = 'photo' | 'video';

export interface MediaMetadata {
  capturedAt?: string;
  location?: {
    latitude: number;
    longitude: number;
  };
  width?: number;
  height?: number;
}

export interface Media {
  id: string;
  eventId: string; // 백엔드는 nullable이지만 앱에서는 항상 이벤트에 속함
  type: MediaType;
  url: string;
  thumbnailUrl: string;
  uploadedBy: string;
  uploadedByName: string;
  uploadedAt: string;
  fileSize?: number;
  metadata?: MediaMetadata;
}

// Feed types
export interface EventWithMedia {
  event: Event;
  media: Media[];
}

// Navigation types
export type RootStackParamList = {
  Login: undefined;
  Home: undefined;
  Upload: { selectedEventId?: string } | undefined;
  EventSelect: undefined;
  Detail: { mediaList: Media[]; initialIndex: number };
  CreateEvent: undefined;
  EditEvent: { event: Event };
  Settings: undefined;
  FriendsList: undefined;
};
