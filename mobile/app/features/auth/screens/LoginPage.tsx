import { View, StyleSheet, TouchableOpacity, Image } from "react-native";
import React from "react";
import { colors } from "@/constants/colors";
import FormInput from "@/components/ui/FormInput/FormInput";
import MainText from "@/components/ui/TextWrappers/MainText/MainText";

const RootPage = () => {
  const onLoginPress = (data) => {};

  return (
    <View style={s.wrapper}>
      <View style={s.container}>
        <Image style={s.logo} source={require("@/assets/images/logo.jpg")} />

        <MainText mB={10}>Добро пожаловать!</MainText>

        <FormInput inputLabel="Введите номер телефона или почту" inputPlaceholder="Почта или номер телефона"></FormInput>

        <FormInput inputLabel="Введите пароль" inputPlaceholder="Пароль" secureInput></FormInput>

        <TouchableOpacity style={s.loginButton} onPress={onLoginPress}>
          <MainText variant="secondary" style={{ color: colors.primary }}>
            Войти
          </MainText>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const s = StyleSheet.create({
  wrapper: {
    flex: 1,
    backgroundColor: colors.primary,
    justifyContent: "center",
    alignItems: "center",
  },

  container: {
    gap: 28,
    width: "85%",
  },

  loginButton: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: "center",
    marginTop: 15,
  },

  logo: {
    alignSelf: "center",
    width: 85,
    height: 85,
    borderRadius: 16,
  },
});

export default RootPage;
