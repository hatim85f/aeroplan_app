import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { Dimensions, PixelRatio } from "react-native";

const guidelineBaseWidth = 390;
const fontSizeReduction = 1.5;
const tabletMinShortestSide = 600;
const tabletFontScale = 1.08;

export const globalWidth = (percentage) => wp(percentage);
export const globalHeight = (percentage) => hp(percentage);

export const scaleFont = (size) => {
  const adjustedSize = Math.max(size - fontSizeReduction, 8);
  const { width, height } = Dimensions.get("window");
  const shortestSide = Math.min(width, height);

  if (shortestSide >= tabletMinShortestSide) {
    return PixelRatio.roundToNearestPixel(adjustedSize * tabletFontScale);
  }

  return globalWidth(`${(adjustedSize / guidelineBaseWidth) * 100}%`);
};
