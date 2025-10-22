/**
 * API Error Types and Utilities
 */

export enum ApiErrorType {
  NETWORK_ERROR = 'NETWORK_ERROR',
  TIMEOUT_ERROR = 'TIMEOUT_ERROR',
  AUTH_ERROR = 'AUTH_ERROR',
  SERVER_ERROR = 'SERVER_ERROR',
  CLIENT_ERROR = 'CLIENT_ERROR',
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
  STORAGE_QUOTA_EXCEEDED = 'STORAGE_QUOTA_EXCEEDED',
}

export interface ApiErrorDetails {
  type: ApiErrorType;
  message: string;
  status?: number;
  originalError?: Error;
  userMessage?: string; // User-friendly message for display
}

export class ApiError extends Error {
  type: ApiErrorType;
  status?: number;
  originalError?: Error;
  userMessage: string;

  constructor(details: ApiErrorDetails) {
    super(details.message);
    this.name = 'ApiError';
    this.type = details.type;
    this.status = details.status;
    this.originalError = details.originalError;
    this.userMessage = details.userMessage || this.getDefaultUserMessage(details.type);
  }

  private getDefaultUserMessage(type: ApiErrorType): string {
    switch (type) {
      case ApiErrorType.NETWORK_ERROR:
        return '네트워크 연결을 확인해주세요.';
      case ApiErrorType.TIMEOUT_ERROR:
        return '요청 시간이 초과되었습니다. 다시 시도해주세요.';
      case ApiErrorType.AUTH_ERROR:
        return '인증에 실패했습니다. 다시 로그인해주세요.';
      case ApiErrorType.SERVER_ERROR:
        return '서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.';
      case ApiErrorType.CLIENT_ERROR:
        return '요청 처리 중 오류가 발생했습니다.';
      case ApiErrorType.STORAGE_QUOTA_EXCEEDED:
        return '저장 공간이 부족합니다.';
      default:
        return '알 수 없는 오류가 발생했습니다.';
    }
  }
}

/**
 * Fetch with timeout
 */
export async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeout: number = 30000 // 30 seconds default
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    return response;
  } catch (error: any) {
    clearTimeout(timeoutId);

    // Handle abort (timeout)
    if (error.name === 'AbortError') {
      throw new ApiError({
        type: ApiErrorType.TIMEOUT_ERROR,
        message: `Request timeout after ${timeout}ms`,
        originalError: error,
      });
    }

    // Handle network errors (no internet, DNS failure, etc.)
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new ApiError({
        type: ApiErrorType.NETWORK_ERROR,
        message: 'Network request failed',
        originalError: error,
      });
    }

    // Re-throw if it's already an ApiError
    if (error instanceof ApiError) {
      throw error;
    }

    // Unknown error
    throw new ApiError({
      type: ApiErrorType.UNKNOWN_ERROR,
      message: error.message || 'Unknown error occurred',
      originalError: error,
    });
  }
}

/**
 * Handle HTTP response errors
 */
export async function handleHttpError(response: Response, context: string): Promise<never> {
  let errorMessage = `${context} failed`;
  let errorType: ApiErrorType;

  // Determine error type based on status code
  if (response.status === 401 || response.status === 403) {
    errorType = ApiErrorType.AUTH_ERROR;
    errorMessage = 'Authentication failed';
  } else if (response.status >= 500) {
    errorType = ApiErrorType.SERVER_ERROR;
    errorMessage = 'Server error occurred';
  } else if (response.status >= 400) {
    errorType = ApiErrorType.CLIENT_ERROR;
    errorMessage = 'Request error occurred';
  } else {
    errorType = ApiErrorType.UNKNOWN_ERROR;
  }

  // Try to parse error response body
  try {
    const errorData = await response.json();
    if (errorData.message) {
      errorMessage = errorData.message;
    }
  } catch {
    // If JSON parsing fails, use default message
  }

  throw new ApiError({
    type: errorType,
    message: errorMessage,
    status: response.status,
  });
}

/**
 * Check if error is retriable (temporary network issues)
 */
export function isRetriableError(error: unknown): boolean {
  if (error instanceof ApiError) {
    return (
      error.type === ApiErrorType.NETWORK_ERROR ||
      error.type === ApiErrorType.TIMEOUT_ERROR ||
      (error.type === ApiErrorType.SERVER_ERROR && error.status && error.status >= 500)
    );
  }
  return false;
}
