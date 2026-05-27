import { View, Text, TextInput, StyleSheet, TouchableOpacity } from "react-native";
import React, { useState } from "react";
import { colors } from "@/constants/colors";
import Feather from "@expo/vector-icons/Feather";
import MainText from "../TextWrappers/MainText/MainText";

type FormInputProps = {
  inputLabel: string;
  inputPlaceholder?: string;
  secureInput?: boolean;
  bgColor?: string;
  sTextColor?: string;
};

const FormInput = ({ inputLabel, inputPlaceholder, bgColor = "#3c3c3c", sTextColor = "white", secureInput = false }: FormInputProps) => {
  const [isPasswordHidden, setIsPasswordHidden] = useState(secureInput);

  const [inputText, setInputText] = useState("");

  return (
    <View style={s.inputContainer}>
      <MainText variant="secondary">{inputLabel}</MainText>
      <View style={[s.inputWrapper, { backgroundColor: bgColor }]}>
        <TextInput
          style={s.input}
          placeholder={inputPlaceholder}
          placeholderTextColor={colors.placeholder}
          secureTextEntry={isPasswordHidden}
          value={inputText}
          onChangeText={setInputText}
        />

        {secureInput && inputText.length > 0 && (
          <TouchableOpacity onPress={() => setIsPasswordHidden(!isPasswordHidden)} style={s.iconStyle}>
            <Feather name={isPasswordHidden ? "eye-off" : "eye"} size={20} color="#aaa" />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const s = StyleSheet.create({
  inputContainer: {
    gap: 7,
    width: "100%",
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 20,
    paddingHorizontal: 15,
  },
  input: {
    flex: 1,
    color: "white",
    paddingVertical: 18,
    fontSize: 15,
  },
  iconStyle: {
    paddingLeft: 10,
  },
});

export default FormInput;
