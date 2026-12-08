const lightColors = {
  bg: '#F6F8F9',
  surface: '#FFFFFF',
  surfaceSubtle: '#EEF3F4',
  ink: '#0E0E0E',
  muted: '#4A5559',
  border: '#D5DDE0',

  primary: '#005F5B',
  primarySoft: '#E2F5F4',
  turquoise: '#14C9C0',
  onTurquoise: '#0E0E0E',
  sky: '#7DD8F0',
  skySoft: '#E3F6FC',
  onSky: '#0E0E0E',
  mustard: '#FFC83D',
  mustardSoft: '#FFF3D1',
  onMustard: '#251A00',

  success: '#0D7A5F',
  successSoft: '#E0F5EF',
  danger: '#BA1A1A',
  dangerSoft: '#FFDAD6',
  white: '#FFFFFF',
  inverse: '#0E0E0E',
  onInverse: '#FFFFFF',
  brand: '#0E0E0E',
  onBrand: '#FFFFFF',
  overlay: 'rgba(14, 14, 14, 0.45)',
} as const;

const darkColors: { [K in keyof typeof lightColors]: string } = {
  bg: '#101616',
  surface: '#1A2222',
  surfaceSubtle: '#243030',
  ink: '#F3F7F6',
  muted: '#A8B6B4',
  border: '#31403E',

  primary: '#7EE0D8',
  primarySoft: '#143633',
  turquoise: '#14C9C0',
  onTurquoise: '#0E0E0E',
  sky: '#7DD8F0',
  skySoft: '#16343C',
  onSky: '#E8F7FB',
  mustard: '#FFC83D',
  mustardSoft: '#3A3014',
  onMustard: '#FFE7A3',

  success: '#3DDC97',
  successSoft: '#12352A',
  danger: '#FFB4AB',
  dangerSoft: '#3F1512',
  white: '#FFFFFF',
  inverse: '#F3F7F6',
  onInverse: '#101616',
  brand: '#0E0E0E',
  onBrand: '#FFFFFF',
  overlay: 'rgba(0, 0, 0, 0.62)',
};

export type AppColors = { [K in keyof typeof lightColors]: string };
export const colors: AppColors = lightColors;
export const palettes = { light: lightColors, dark: darkColors } as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 8,
  card: 14,
  banner: 18,
  pill: 9999,
} as const;

export const shadow = {
  card: {
    shadowColor: '#0E0E0E',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 18,
    elevation: 2,
  },
} as const;

export const typography = {
  hero: { fontSize: 40, lineHeight: 46, fontWeight: '600' as const, letterSpacing: -1 },
  h1: { fontSize: 28, lineHeight: 34, fontWeight: '600' as const, letterSpacing: -0.6 },
  h2: { fontSize: 22, lineHeight: 28, fontWeight: '600' as const, letterSpacing: -0.3 },
  h3: { fontSize: 17, lineHeight: 23, fontWeight: '600' as const, letterSpacing: -0.15 },
  body: { fontSize: 15, lineHeight: 23, fontWeight: '400' as const },
  bodySm: { fontSize: 13, lineHeight: 19, fontWeight: '400' as const },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '600' as const },
  eyebrow: { fontSize: 11, lineHeight: 16, fontWeight: '700' as const, letterSpacing: 1.1 },
  price: { fontSize: 20, lineHeight: 24, fontWeight: '700' as const, letterSpacing: -0.3 },
} as const;

export const layout = {
  maxWidth: 1200,
  narrowWidth: 560,
} as const;
