// File: app/splashscreen/_layout.tsx
import { Stack } from "expo-router";

export default function SplashScreenLayout() {
  console.log('MASUK LAYOUT TSX SPLASH SCREEN');
  return (
    <Stack
      screenOptions={{
        headerShown: false, // sembunyikan header
        animation: "fade", // animasi transisi halus
      }}
    />
  );
}
