import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { View, ActivityIndicator } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider as PaperProvider } from 'react-native-paper';
import { QueryClientProvider } from '@tanstack/react-query';
import AppNavigator from './src/navigation/AppNavigator';
import OfflineBanner from './src/components/OfflineBanner';
import { queryClient } from './src/lib/queryClient';
import { setupNetworkListener } from './src/lib/networkManager';
import { restoreCache, persistCache } from './src/lib/persistCache';

export default function App() {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    async function initialize() {
      // Restore cached data from AsyncStorage
      await restoreCache(queryClient);

      // Setup network listener for React Query
      setupNetworkListener();

      // Setup auto-save cache on app state change
      const interval = setInterval(() => {
        persistCache(queryClient);
      }, 30000); // Save every 30 seconds

      setIsReady(true);

      // Cleanup function
      return () => {
        clearInterval(interval);
        // Save cache one last time before unmount
        persistCache(queryClient);
      };
    }

    const cleanup = initialize();
    return () => {
      cleanup.then(fn => fn && fn());
    };
  }, []);

  if (!isReady) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000' }}>
        <ActivityIndicator size="large" color="#BB86FC" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <PaperProvider>
          <StatusBar style="light" />
          <AppNavigator />
          <OfflineBanner />
        </PaperProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
