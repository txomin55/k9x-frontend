import obdxDarkLogo from "@/assets/disciplines/obdx-dark.svg";
import obdxLightLogo from "@/assets/disciplines/obdx.svg";
import { isDark } from "@/stores/theme/theme";

export const obdxLogoSrc = () => (isDark() ? obdxDarkLogo : obdxLightLogo);
