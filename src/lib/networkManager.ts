import NetInfo from '@react-native-community/netinfo';
import { onlineManager } from '@tanstack/react-query';

/**
 * Initialize network status listener for React Query
 * This allows React Query to automatically pause/resume queries based on network status
 */
export function setupNetworkListener() {
  // Subscribe to network state updates
  const unsubscribe = NetInfo.addEventListener((state) => {
    const isConnected = state.isConnected ?? false;

    // Update React Query's online manager
    onlineManager.setOnline(isConnected);

    if (isConnected) {
      console.log('📶 Network connected - queries will resume');
    } else {
      console.log('📵 Network disconnected - using cached data');
    }
  });

  return unsubscribe;
}

/**
 * Get current network status
 */
export async function getNetworkStatus() {
  const state = await NetInfo.fetch();
  return {
    isConnected: state.isConnected ?? false,
    type: state.type,
    details: state.details,
  };
}
