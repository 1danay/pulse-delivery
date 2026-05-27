import { View, Text } from "react-native";
import React, { useEffect } from "react";
import { useFonts } from "expo-font";
import { Slot, SplashScreen } from "expo-router";
import LoadingSpinner from "@/components/ui/LoadingSpinner/LoadingSpinner";

SplashScreen.preventAutoHideAsync();

export default function Layout() {
  const [fontsLoaded, fontError] = useFonts({
    "Onest-Thin": require("../assets/fonts/Onest-Thin.ttf"),
    "Onest-ExtraLight": require("../assets/fonts/Onest-ExtraLight.ttf"),
    "Onest-Light": require("../assets/fonts/Onest-Light.ttf"),
    "Onest-Regular": require("../assets/fonts/Onest-Regular.ttf"),
    "Onest-Medium": require("../assets/fonts/Onest-Medium.ttf"),
    "Onest-SemiBold": require("../assets/fonts/Onest-SemiBold.ttf"),
    "Onest-Bold": require("../assets/fonts/Onest-Bold.ttf"),
    "Onest-ExtraBold": require("../assets/fonts/Onest-ExtraBold.ttf"),
    "Onest-Black": require("../assets/fonts/Onest-Black.ttf"),
  });

  useEffect(() => {
    if (fontError) throw fontError;
  }, [fontError]);

  if (fontsLoaded) {
    SplashScreen.hideAsync();
  }

  if (!fontsLoaded) {
    return <LoadingSpinner />;
  }

  return <Slot />;
}
