/**
 * Manual cache persistence for React Native
 * Uses AsyncStorage to persist React Query cache for offline support
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient } from '@tanstack/react-query';

const CACHE_KEY = 'REACT_QUERY_CACHE';

/**
 * Save React Query cache to AsyncStorage
 */
export async function persistCache(queryClient: QueryClient) {
  try {
    const cache = queryClient.getQueryCache().getAll();
    const serializedCache = cache.map(query => ({
      queryKey: query.queryKey,
      state: query.state,
    }));

    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(serializedCache));
    console.log('✅ Cache persisted successfully');
  } catch (error) {
    console.error('❌ Failed to persist cache:', error);
  }
}

/**
 * Restore React Query cache from AsyncStorage
 */
export async function restoreCache(queryClient: QueryClient) {
  try {
    const cachedData = await AsyncStorage.getItem(CACHE_KEY);
    if (!cachedData) {
      console.log('ℹ️ No cached data found');
      return;
    }

    const parsedCache = JSON.parse(cachedData);
    parsedCache.forEach((item: any) => {
      queryClient.setQueryData(item.queryKey, item.state.data);
    });

    console.log(`✅ Cache restored: ${parsedCache.length} queries`);
  } catch (error) {
    console.error('❌ Failed to restore cache:', error);
  }
}

/**
 * Clear persisted cache
 */
export async function clearPersistedCache() {
  try {
    await AsyncStorage.removeItem(CACHE_KEY);
    console.log('✅ Persisted cache cleared');
  } catch (error) {
    console.error('❌ Failed to clear cache:', error);
  }
}

/**
 * Clear all AsyncStorage data (로그아웃 시 사용)
 */
export async function clearAllStorage() {
  try {
    // Get all keys first
    const keys = await AsyncStorage.getAllKeys();

    if (keys.length > 0) {
      // Remove all keys
      await AsyncStorage.multiRemove(keys);
      console.log(`✅ All AsyncStorage data cleared (${keys.length} keys)`);
    } else {
      console.log('ℹ️ No AsyncStorage data to clear');
    }
  } catch (error) {
    console.error('❌ Failed to clear AsyncStorage:', error);
    // Fallback: try to clear anyway
    try {
      await AsyncStorage.clear();
    } catch (clearError) {
      console.error('❌ Fallback clear also failed:', clearError);
    }
  }
}
