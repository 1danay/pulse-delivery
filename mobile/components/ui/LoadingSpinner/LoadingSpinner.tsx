import { View, Text, ActivityIndicator } from "react-native";
import React from "react";
import { colors } from "@/constants/colors";

const LoadingSpinner = () => {
  return (
    <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
      <ActivityIndicator size="large" color={colors.secondaryText} />
    </View>
  );
};

export default LoadingSpinner;
