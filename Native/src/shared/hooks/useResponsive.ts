import { useWindowDimensions } from 'react-native';

export function useResponsive() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const isTablet = width >= 720 && width < 1024;
  const isMobile = width < 720;
  const columns = isDesktop ? 3 : isTablet ? 2 : 1;
  return { width, isDesktop, isTablet, isMobile, columns };
}
