# 에러 핸들링 가이드

## 📋 개요

프로젝트에 구현된 종합적인 네트워크 에러 핸들링 시스템입니다.

## 🎯 구현된 기능

### 1. **타임아웃 처리**
- 모든 API 요청에 30초 타임아웃 설정
- 타임아웃 시 사용자에게 명확한 메시지 표시

### 2. **네트워크 에러 감지**
- 인터넷 연결 끊김 감지
- DNS 실패, fetch 에러 등 처리
- 오프라인 배너 자동 표시

### 3. **자동 재시도**
- 일시적 네트워크 오류 시 자동 재시도
- 지수 백오프(Exponential Backoff) 적용: 1초 → 2초 → 4초
- 최대 3회까지 재시도
- 재시도 불가능한 에러(4xx 클라이언트 에러)는 재시도 안 함

### 4. **사용자 친화적 메시지**
- 기술적 에러를 사용자가 이해하기 쉬운 한국어로 변환
- "다시 시도" 버튼으로 수동 재시도 가능

## 📁 파일 구조

```
frontend/src/
├── utils/
│   └── apiError.ts              # 에러 타입 정의 및 유틸리티
├── services/
│   └── api.ts                   # 개선된 fetch + 타임아웃
├── lib/
│   └── queryClient.ts           # React Query 재시도 로직
└── screens/
    └── HomeScreen.tsx           # 에러 UI 표시 예시
```

## 🔧 에러 타입

### ApiErrorType 열거형

```typescript
enum ApiErrorType {
  NETWORK_ERROR,            // 네트워크 연결 실패
  TIMEOUT_ERROR,            // 요청 타임아웃
  AUTH_ERROR,               // 인증 실패 (401, 403)
  SERVER_ERROR,             // 서버 에러 (5xx)
  CLIENT_ERROR,             // 클라이언트 에러 (4xx)
  STORAGE_QUOTA_EXCEEDED,   // 저장 공간 부족
  UNKNOWN_ERROR,            // 알 수 없는 에러
}
```

### 각 에러 타입별 사용자 메시지

| 에러 타입 | 사용자 메시지 |
|----------|-------------|
| NETWORK_ERROR | 네트워크 연결을 확인해주세요. |
| TIMEOUT_ERROR | 요청 시간이 초과되었습니다. 다시 시도해주세요. |
| AUTH_ERROR | 인증에 실패했습니다. 다시 로그인해주세요. |
| SERVER_ERROR | 서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요. |
| CLIENT_ERROR | 요청 처리 중 오류가 발생했습니다. |
| STORAGE_QUOTA_EXCEEDED | 저장 공간이 부족합니다. |

## 🔄 재시도 로직

### Query (읽기 작업)
```typescript
retry: (failureCount, error) => {
  if (failureCount >= 3) return false;
  return isRetriableError(error);  // 네트워크, 타임아웃, 5xx만 재시도
}
retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000)
```

**재시도 가능한 에러:**
- ✅ 네트워크 에러 (NETWORK_ERROR)
- ✅ 타임아웃 에러 (TIMEOUT_ERROR)
- ✅ 서버 5xx 에러 (SERVER_ERROR)

**재시도 불가능한 에러:**
- ❌ 인증 에러 (401, 403) - 재시도해도 실패
- ❌ 클라이언트 에러 (4xx) - 요청이 잘못됨
- ❌ 저장 공간 부족 - 공간을 확보해야 함

### Mutation (쓰기 작업)
```typescript
retry: (failureCount, error) => {
  if (failureCount >= 1) return false;  // 1회만 재시도
  return isRetriableError(error);
}
retryDelay: 1000  // 1초 후 재시도
```

## 💡 사용 예시

### 1. API 함수에서 에러 던지기

```typescript
// ❌ 기존 방식
const resp = await fetch(url);
if (!resp.ok) {
  throw new Error('Failed to fetch');
}

// ✅ 개선된 방식
const resp = await fetchWithTimeout(url, {}, DEFAULT_TIMEOUT);
if (!resp.ok) {
  await handleHttpError(resp, 'Fetch data');
}
```

### 2. 화면에서 에러 처리

```typescript
function MyScreen() {
  const { data, error, refetch, isLoading } = useMyQuery();

  // 초기 로딩
  if (isLoading) {
    return <Loading />;
  }

  // 에러 발생 (캐시 데이터 없음)
  if (error && !data) {
    return (
      <ErrorView>
        <Text>{error.userMessage || '에러가 발생했습니다'}</Text>
        <Button onPress={() => refetch()}>다시 시도</Button>
      </ErrorView>
    );
  }

  // 정상 데이터 표시 (에러 있어도 캐시 데이터 있으면 표시)
  return <DataView data={data} />;
}
```

### 3. Mutation 에러 처리

```typescript
function UploadScreen() {
  const uploadMutation = useUploadMedia();

  const handleUpload = () => {
    uploadMutation.mutate(
      { files },
      {
        onSuccess: () => {
          Alert.alert('성공', '업로드가 완료되었습니다.');
        },
        onError: (error: any) => {
          // ApiError의 userMessage 사용
          Alert.alert('업로드 실패', error.userMessage || '업로드 중 오류가 발생했습니다.');
        },
      }
    );
  };

  return (
    <Button
      onPress={handleUpload}
      disabled={uploadMutation.isPending}
    >
      업로드
    </Button>
  );
}
```

## 🛡️ 에러 핸들링 플로우

```
[API 요청]
    ↓
[fetchWithTimeout] ← 30초 타임아웃
    ↓
┌─ 성공 → 데이터 반환
│
├─ 타임아웃 → ApiError(TIMEOUT_ERROR) → 자동 재시도 (3회)
│
├─ 네트워크 에러 → ApiError(NETWORK_ERROR) → 자동 재시도 (3회)
│
├─ 401/403 → ApiError(AUTH_ERROR) → 재시도 안 함
│
├─ 4xx → ApiError(CLIENT_ERROR) → 재시도 안 함
│
├─ 5xx → ApiError(SERVER_ERROR) → 자동 재시도 (3회)
│
└─ 기타 → ApiError(UNKNOWN_ERROR) → 재시도 안 함
    ↓
[React Query]
    ↓
재시도 가능? → 지수 백오프로 재시도
재시도 불가? → 즉시 에러 반환
    ↓
[화면]
    ↓
캐시 데이터 있음? → 캐시 데이터 표시 + 백그라운드 재시도
캐시 데이터 없음? → 에러 UI 표시 + "다시 시도" 버튼
```

## 📊 에러 발생 시나리오별 동작

### 시나리오 1: 인터넷 연결 끊김
```
1. 사용자가 와이파이/데이터 끄기
2. API 요청 시도
3. fetchWithTimeout이 네트워크 에러 감지
4. ApiError(NETWORK_ERROR) 발생
5. React Query가 자동 재시도 (1s, 2s, 4s 간격)
6. 재시도 실패 시 에러 UI 표시
7. 오프라인 배너 표시
8. 캐시된 데이터 표시 (있는 경우)
```

### 시나리오 2: 느린 네트워크 (타임아웃)
```
1. 매우 느린 네트워크 연결
2. 30초 동안 응답 없음
3. AbortController가 요청 중단
4. ApiError(TIMEOUT_ERROR) 발생
5. React Query가 자동 재시도
6. 재시도 실패 시 "요청 시간 초과" 메시지 표시
```

### 시나리오 3: 서버 오류 (5xx)
```
1. 서버가 500 에러 반환
2. handleHttpError가 ApiError(SERVER_ERROR) 생성
3. React Query가 자동 재시도
4. 재시도 실패 시 "서버 오류" 메시지 표시
```

### 시나리오 4: 인증 만료 (401)
```
1. 토큰 만료로 401 에러
2. handleHttpError가 ApiError(AUTH_ERROR) 생성
3. 재시도 안 함 (재시도해도 실패)
4. "다시 로그인해주세요" 메시지 표시
```

### 시나리오 5: 저장 공간 부족
```
1. 업로드 시 403 에러 + STORAGE_QUOTA_EXCEEDED 코드
2. 특별 처리: ApiError(STORAGE_QUOTA_EXCEEDED)
3. 재시도 안 함
4. "저장 공간 부족" 알림 표시
```

## 🎨 UI 구성 요소

### 1. 에러 화면 (캐시 없음)
```
┌─────────────────────────┐
│                         │
│  데이터를 불러올 수     │
│  없습니다               │
│                         │
│  네트워크 연결을        │
│  확인해주세요.          │
│                         │
│  ┌─────────────┐        │
│  │  다시 시도  │        │
│  └─────────────┘        │
│                         │
└─────────────────────────┘
```

### 2. 오프라인 배너
```
┌─────────────────────────────────┐
│ 📵 오프라인 모드 - 저장된       │
│    데이터를 표시 중              │
└─────────────────────────────────┘
```

### 3. Pull-to-Refresh (캐시 있음)
- 에러가 있어도 캐시된 데이터 표시
- 아래로 당겨서 수동으로 새로고침
- 백그라운드에서 자동 재시도

## 🔍 디버깅

### 에러 로그 확인
```typescript
// ApiError는 풍부한 디버그 정보 포함
console.log(error.type);           // 에러 타입
console.log(error.status);         // HTTP 상태 코드
console.log(error.message);        // 개발자용 메시지
console.log(error.userMessage);    // 사용자용 메시지
console.log(error.originalError);  // 원본 에러 객체
```

### React Query DevTools
- 웹 환경에서 DevTools 사용 가능
- React Native에서는 Flipper/Reactotron 플러그인 사용

## ✅ 체크리스트

에러 핸들링이 잘 되어 있는지 확인:

- [x] 모든 API 호출에 타임아웃 설정
- [x] 네트워크 에러 감지 및 처리
- [x] 사용자 친화적 에러 메시지
- [x] 자동 재시도 로직 (재시도 가능한 에러만)
- [x] 수동 재시도 버튼
- [x] 캐시된 데이터 우선 표시
- [x] 오프라인 모드 배너
- [x] 에러별 적절한 처리 (인증, 저장공간 등)

## 🚀 개선 효과

### Before (기존)
- ❌ 네트워크 에러 시 앱 크래시 가능
- ❌ 무한정 대기 (타임아웃 없음)
- ❌ "Failed to fetch" 같은 기술적 메시지
- ❌ 재시도 기능 없음
- ❌ 에러 시 흰 화면

### After (개선)
- ✅ 모든 에러 안전하게 처리
- ✅ 30초 타임아웃으로 무한 대기 방지
- ✅ "네트워크 연결 확인" 같은 이해하기 쉬운 메시지
- ✅ 자동/수동 재시도 기능
- ✅ 캐시 데이터 표시로 부드러운 UX

## 📚 참고 자료

- [fetchWithTimeout 구현](src/utils/apiError.ts)
- [React Query 재시도 설정](src/lib/queryClient.ts)
- [에러 UI 예시](src/screens/HomeScreen.tsx)
