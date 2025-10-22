import { QueryClient } from '@tanstack/react-query';
import { isRetriableError, ApiError, ApiErrorType } from '../utils/apiError';

// Global auth error handler - will be set by AppNavigator
let globalAuthErrorHandler: (() => void) | null = null;

export const setAuthErrorHandler = (handler: () => void) => {
  globalAuthErrorHandler = handler;
};

// Query Client configuration
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Default cache times
      gcTime: 1000 * 60 * 60 * 24, // 24 hours - how long unused data stays in cache
      staleTime: 1000 * 60 * 5, // 5 minutes - default stale time

      // Retry logic with smart retry decision
      retry: (failureCount, error) => {
        // Don't retry auth errors
        if (error instanceof ApiError && error.type === ApiErrorType.AUTH_ERROR) {
          return false;
        }

        // Don't retry more than 3 times
        if (failureCount >= 3) return false;

        // Only retry retriable errors (network, timeout, server 5xx)
        return isRetriableError(error);
      },
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000), // Exponential backoff: 1s, 2s, 4s, max 30s

      refetchOnWindowFocus: true,
      refetchOnReconnect: true,

      // Show stale data while refetching
      refetchOnMount: true,

      // Global error handler
      onError: (error) => {
        if (error instanceof ApiError && error.type === ApiErrorType.AUTH_ERROR) {
          if (globalAuthErrorHandler) {
            globalAuthErrorHandler();
          }
        }
      },
    },
    mutations: {
      // Mutations: retry once for retriable errors
      retry: (failureCount, error) => {
        // Don't retry auth errors
        if (error instanceof ApiError && error.type === ApiErrorType.AUTH_ERROR) {
          return false;
        }

        if (failureCount >= 1) return false;
        return isRetriableError(error);
      },
      retryDelay: 1000, // Wait 1s before retry

      // Global error handler for mutations
      onError: (error) => {
        if (error instanceof ApiError && error.type === ApiErrorType.AUTH_ERROR) {
          if (globalAuthErrorHandler) {
            globalAuthErrorHandler();
          }
        }
      },
    },
  },
});
