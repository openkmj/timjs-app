module.exports = {
  expo: {
    name: "timjs",
    slug: "frontend",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/icon.png",
    userInterfaceStyle: "light",
    newArchEnabled: true,
    splash: {
      image: "./assets/splash-icon.png",
      resizeMode: "contain",
      backgroundColor: "#0f0f0f"
    },
    ios: {
      supportsTablet: true,
      infoPlist: {
        NSPhotoLibraryUsageDescription: "사진과 동영상을 업로드하기 위해 갤러리 접근이 필요합니다.",
        NSPhotoLibraryAddUsageDescription: "사진을 저장하기 위해 갤러리 접근이 필요합니다.",
        ITSAppUsesNonExemptEncryption: false
      },
      bundleIdentifier: "com.openkmj.timjs"
    },
    android: {
      adaptiveIcon: {
        foregroundImage: "./assets/adaptive-icon.png",
        backgroundColor: "#ffffff"
      },
      edgeToEdgeEnabled: true,
      predictiveBackGestureEnabled: false,
      permissions: ["android.permission.POST_NOTIFICATIONS"],
      backgroundColor: "#0f0f0f",
      package: "com.openkmj.timjs"
    },
    web: {
      favicon: "./assets/favicon.png"
    },
    plugins: [
      "expo-video",
      [
        "expo-notifications",
        {
          icon: "./assets/icon.png",
          color: "#ffffff",
          sounds: [],
          mode: "production"
        }
      ]
    ],
    extra: {
      eas: {
        projectId: "a55ef28d-d727-44db-9dc5-695ae6e8e9c0"
      },
      apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL
    },
    owner: "openkmj"
  }
};
