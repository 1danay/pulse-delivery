import { View, Text } from "react-native";
import React from "react";
import { useRouter } from "expo-router";

const RootPage = () => {
  const token = false;
  const router = useRouter();

  if (!token) {
    router.push("/features/auth/screens/LoginPage");
  }
};

export default RootPage;
