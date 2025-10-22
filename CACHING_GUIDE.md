# React Query 캐싱 가이드

## 📋 개요

이 프로젝트는 **TanStack Query (React Query)**를 사용하여 API 캐싱과 오프라인 지원을 구현했습니다.

## 🎯 주요 기능

### 1. **자동 캐싱**
- API 응답을 자동으로 메모리에 캐싱
- AsyncStorage에 영속화하여 앱 재시작 후에도 사용 가능
- 중복 요청 자동 제거

### 2. **오프라인 지원**
- 네트워크 연결이 없어도 이전에 불러온 데이터 표시
- 오프라인 배너로 사용자에게 상태 알림
- 온라인 복귀 시 자동으로 최신 데이터 동기화

### 3. **자동 리페치**
- 화면 포커스 시 stale 데이터 자동 갱신
- 네트워크 재연결 시 자동 갱신
- Pull-to-refresh 지원

### 4. **캐시 무효화**
- 업로드/삭제/수정 시 관련 캐시 자동 무효화
- 최신 데이터 자동 반영

## 📁 파일 구조

```
frontend/src/
├── lib/
│   ├── queryClient.ts          # React Query 클라이언트 설정
│   └── networkManager.ts        # 네트워크 상태 감지
├── hooks/
│   └── useApi.ts               # API 커스텀 훅 (쿼리 + 뮤테이션)
├── components/
│   └── OfflineBanner.tsx       # 오프라인 배너 컴포넌트
└── screens/
    ├── HomeScreen.tsx          # 쿼리 사용 예시
    ├── UploadScreen.tsx        # 뮤테이션 사용 예시
    └── DetailScreen.tsx        # 뮤테이션 사용 예시
```

## 🔧 캐싱 전략

### Query별 설정

| Query | staleTime | gcTime | 설명 |
|-------|-----------|---------|------|
| `eventsFeed` | 3분 | 30분 | 홈 피드 - 자주 보지만 실시간성 덜 중요 |
| `events` | 5분 | 20분 | 이벤트 목록 - 드롭다운용 |
| `userProfile` | 10분 | 1시간 | 사용자 프로필 - 변경 빈도 낮음 |
| `mediaFeed` | 2분 | 15분 | 미디어 피드 - 변경 가능성 높음 |

- **staleTime**: 데이터가 "신선한" 상태로 유지되는 시간 (이 시간 내에는 재요청 안 함)
- **gcTime**: 사용하지 않는 캐시가 메모리에 유지되는 시간

## 💡 사용 방법

### 1. Query 사용 (데이터 읽기)

```typescript
import { useEventsFeed } from '../hooks/useApi';

function MyComponent() {
  const { data, isLoading, refetch, isFetching } = useEventsFeed();

  if (isLoading) return <Loading />;

  return (
    <View>
      {data.map(item => <Item key={item.id} {...item} />)}
    </View>
  );
}
```

### 2. Mutation 사용 (데이터 변경)

```typescript
import { useUploadMedia } from '../hooks/useApi';

function MyComponent() {
  const uploadMutation = useUploadMedia();

  const handleUpload = () => {
    uploadMutation.mutate(
      { eventId, files },
      {
        onSuccess: () => {
          // 성공 시 자동으로 관련 캐시 무효화됨
          console.log('Upload success!');
        },
        onError: (error) => {
          console.error('Upload failed:', error);
        },
      }
    );
  };

  return (
    <Button
      onPress={handleUpload}
      disabled={uploadMutation.isPending}
    >
      {uploadMutation.isPending ? 'Uploading...' : 'Upload'}
    </Button>
  );
}
```

## 🌐 네트워크 상태

### 자동 감지
- `@react-native-community/netinfo`로 네트워크 상태 감지
- React Query의 `onlineManager`와 연동
- 오프라인 시 쿼리 자동 일시정지

### 오프라인 배너
- 네트워크 연결 끊김 시 자동으로 배너 표시
- "📵 오프라인 모드 - 저장된 데이터를 표시 중"
- 온라인 복귀 시 자동으로 숨김

## 🔑 Query Keys

쿼리 키는 `src/hooks/useApi.ts`에 중앙 관리:

```typescript
export const queryKeys = {
  eventsFeed: (searchQuery?: string) => ['eventsFeed', searchQuery],
  events: ['events'],
  userProfile: ['userProfile'],
  mediaFeed: (cursor?: number) => ['mediaFeed', cursor],
};
```

## 📊 예상 효과

### 성능 개선
- ✅ 네트워크 요청 **50-70% 감소**
- ✅ 화면 전환 시 **즉시 로딩** (캐시 사용)
- ✅ 중복 요청 자동 제거

### UX 개선
- ✅ 로딩 시간 단축
- ✅ 오프라인에서도 데이터 열람 가능
- ✅ Pull-to-refresh로 수동 갱신 가능
- ✅ Stale 데이터 즉시 표시 후 백그라운드 갱신

## 🐛 디버깅

### DevTools (선택사항)
React Query DevTools는 웹에서만 작동하므로, React Native에서는 다음 옵션 사용:

1. **Flipper 플러그인**
2. **Reactotron 플러그인**
3. **콘솔 로그**: `networkManager.ts`에서 네트워크 상태 로그 출력 중

## 📝 주의사항

1. **캐시 무효화**: mutation 후 자동으로 관련 쿼리 무효화됨
2. **에러 핸들링**: 오프라인 상태에서는 mutation이 실패하므로 에러 처리 필요
3. **AsyncStorage 용량**: 너무 많은 데이터는 저장하지 않도록 gcTime 조정

## 🔄 캐시 초기화

필요 시 캐시를 수동으로 초기화:

```typescript
import { queryClient } from '../lib/queryClient';

// 전체 캐시 초기화
queryClient.clear();

// 특정 쿼리만 무효화
queryClient.invalidateQueries({ queryKey: ['eventsFeed'] });
```

## 📚 참고 자료

- [TanStack Query 공식 문서](https://tanstack.com/query/latest)
- [React Native 가이드](https://tanstack.com/query/latest/docs/framework/react/react-native)
