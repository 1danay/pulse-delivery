import { colors } from "@/constants/colors";

export const textVariants = {
  primary: {
    fontSize: 42,
    color: colors.mainText,
    fontFamily: "bold",
  },

  secondary: {
    fontSize: 14,
    color: colors.secondaryText,
    fontFamily: "regular",
  },
} as const;
