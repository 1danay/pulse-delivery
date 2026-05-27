import { Text, TextProps } from "react-native";
import React, { ReactNode } from "react";
import { textVariants } from "./variants";

interface MainTextProps extends TextProps {
  variant?: keyof typeof textVariants;
  children: ReactNode;
  mB?: number;
  mT?: number;
  mL?: number;
  mR?: number;
}

const MainText = ({ style, variant = "primary", mB = 0, mT = 0, mL = 0, mR = 0, ...props }: MainTextProps) => {
  // console.log(mB, mT, mL, mR);

  return <Text style={[textVariants[variant], { marginBottom: mB, marginTop: mT, marginLeft: mL, marginRight: mR }, style]} {...props} />;
};

export default MainText;
