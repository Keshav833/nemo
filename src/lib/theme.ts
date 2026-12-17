// Design tokens from the Stitch redesign (stitch-screens/tailwind.config.js).
// Colors, spacing, radii, and the font-family roles used across all screens.
export const colors = {
  // Surfaces & text
  bg: '#F6F8F7', // surface
  card: '#FFFFFF', // surface-card
  subtle: '#EDF2F0', // surface-subtle
  text: '#0F1B2D', // on-surface / on-surface-card
  subtleText: '#3C4A42', // on-surface-subtle
  muted: '#6B7A90', // muted
  mutedText: '#5A697E', // muted-text
  border: '#E3E8E6', // border
  // Brand
  primary: '#12B886',
  onPrimary: '#002115',
  primaryDark: '#0B8F69',
  primaryContainer: '#BDFFDE',
  primaryTint: '#E5F4EA',
  primaryTintText: '#003826', // on-primary-tint
  primaryText: '#006C4D',
  // Feedback
  danger: '#E5484D',
  dangerContainer: '#FFEDEB',
  dangerContainerText: '#92011A', // on-danger-container
  dangerText: '#B5242F',
  warning: '#D97707',
  warningContainer: '#FFEDE3',
  warningContainerText: '#6E3900', // on-warning-container
  warningText: '#904D00',
  neutral80: '#BBC7DF',
  neutral50: '#6C778D',
} as const;

// Font-family roles (loaded in src/app/_layout.tsx)
export const fonts = {
  display: 'Nunito_800ExtraBold', // display-lg
  headline: 'Nunito_700Bold', // headline-lg / headline-md
  title: 'Nunito_700Bold', // title-md
  body: 'Commissioner_400Regular', // body-md / body-sm
  bodyMedium: 'Commissioner_500Medium',
  label: 'Commissioner_600SemiBold', // label-lg / label-sm
  mono: 'SourceCodePro_500Medium', // tabular amounts
} as const;

// Stitch spacing scale (gutter-*)
export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  section: 20,
  margin: 16, // page-margin
} as const;

export const radius = { sm: 8, md: 14, lg: 22, pill: 999 } as const;

// Signature atmospheric gradient: deep navy -> dark green -> deep teal.
// Matches Stitch `bg-gradient-to-b from-on-surface via-on-primary-tint to-primary-text`.
// Rendered as an absolutely-positioned Svg LinearGradient (see components/Gradient.tsx).
export const GRADIENT = {
  from: '#0F1B2D',
  mid: '#003826', // on-primary-tint
  to: '#006C4D', // primary-text
} as const;
