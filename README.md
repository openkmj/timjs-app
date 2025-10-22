# TimJS Frontend

React Native (Expo) 기반의 이벤트 미디어 공유 앱

## 기술 스택

- React Native + Expo
- TypeScript
- React Query (데이터 캐싱 및 오프라인 지원)
- React Navigation
- React Native Paper

## 개발 환경 설정

### 1. 환경변수 설정

```bash
cp .env.example .env
```

`.env` 파일에 API URL 설정:

```
EXPO_PUBLIC_API_BASE_URL=https://your-api-url.com
```

### 2. 패키지 설치

```bash
npm install
```

### 3. 개발 서버 실행

```bash
npm start
```

## 주요 기능

- 이벤트 생성 및 미디어 공유
- 오프라인 지원 (캐싱)
- 푸시 알림
- 이미지/비디오 업로드 및 썸네일 생성

## 프로젝트 구조

```
src/
├── components/    # 재사용 가능한 컴포넌트
├── screens/       # 화면 컴포넌트
├── navigation/    # 네비게이션 설정
├── services/      # API 통신
├── hooks/         # 커스텀 훅
├── contexts/      # React Context
├── lib/          # 라이브러리 설정 (queryClient, cache 등)
├── utils/        # 유틸리티 함수
└── types/        # TypeScript 타입 정의
```

## 참고 문서

- [ERROR_HANDLING_GUIDE.md](./ERROR_HANDLING_GUIDE.md) - 에러 처리 가이드
- [CACHING_GUIDE.md](./CACHING_GUIDE.md) - 캐싱 및 오프라인 전략
