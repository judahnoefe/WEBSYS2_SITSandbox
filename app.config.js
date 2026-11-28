export default {
  expo: {
    name: "SIT Sandbox",
    slug: "SIT-Sandbox",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/icon.png",
    userInterfaceStyle: "light",
    newArchEnabled: true,
    scheme: "sitbulletin",
    splash: {
      image: "./assets/splash-icon.png",
      resizeMode: "contain",
      backgroundColor: "#ffffff"
    },
    ios: {
      supportsTablet: true,
      bundleIdentifier: "com.sitbulletin.app"
    },
    android: {
      adaptiveIcon: {
        foregroundImage: "./assets/adaptive-icon.png",
        backgroundColor: "#ffffff"
      },
      edgeToEdgeEnabled: true,
      package: "com.sitbulletin.app",
      intentFilters: [
        {
          action: "VIEW",
          autoVerify: true,
          data: [
            {
              scheme: "sitbulletin"
            }
          ],
          category: ["BROWSABLE", "DEFAULT"]
        }
      ]
    },
    web: {
      favicon: "./assets/favicon.png"
    },
    extra: {
      // Add your environment variables here
      // They will be accessible via Constants.expoConfig.extra
      // firebaseApiKey: process.env.FIREBASE_API_KEY,
      // firebaseAuthDomain: process.env.FIREBASE_AUTH_DOMAIN,
      // firebaseProjectId: process.env.FIREBASE_PROJECT_ID,
      // firebaseStorageBucket: process.env.FIREBASE_STORAGE_BUCKET,
      // firebaseMessagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID,
      // firebaseAppId: process.env.FIREBASE_APP_ID,

      firebaseApiKey: "AIzaSyBj9_uQcbnSR39OUkZHdwEtLSpDahfBhMk",
      firebaseAuthDomain: "sit-sandbox-55266.firebaseapp.com",
      firebaseProjectId: "sit-sandbox-55266",
      firebaseStorageBucket: "sit-sandbox-55266.firebasestorage.app",
      firebaseMessagingSenderId: "433884872311",
      firebaseAppId: "1:433884872311:web:398c9374554600a01a1072",


      eas: {
        projectId: "0f77f0da-b61d-466e-bfd4-f0a3e543da6b"
      }
    }
  }
};
