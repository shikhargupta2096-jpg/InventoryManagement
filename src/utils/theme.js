const sharedTokens = {
  spacing: {
    xs: 4,
    s: 8,
    sm: 12,
    m: 16,
    l: 20,
    xl: 24,
    xxl: 32,
  },
  borderRadius: {
    xs: 4,
    s: 8,
    m: 10,
    l: 14,
    xl: 18,
    pill: 999,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  fonts: {
    regular: 'PlusJakartaSans_400Regular',
    medium: 'PlusJakartaSans_500Medium',
    semibold: 'PlusJakartaSans_600SemiBold',
    bold: 'PlusJakartaSans_700Bold',
  },
};

export const darkTheme = {
  mode: 'dark',
  isDark: true,
  colors: {
    // Pure matte dark surfaces (Apple / Linear minimal)
    background: '#0A0A0A',
    surface: '#121214',
    surfaceElevated: '#18181B',
    surfacePressed: '#1F1F23',
    inputBackground: '#141417',
    navCard: '#0E0E10',

    // Floating dock & overlay surfaces
    dockBackground: 'rgba(20, 20, 23, 0.96)',
    dockBorder: 'rgba(255, 255, 255, 0.12)',
    backdrop: 'rgba(0, 0, 0, 0.56)',
    menuSurface: '#18181B',
    menuBorder: 'rgba(255, 255, 255, 0.14)',
    badgeBorder: '#141417',
    fabBorder: 'rgba(255, 255, 255, 0.22)',
    tempDotBorder: 'rgba(255, 255, 255, 0.18)',

    // Hairline borders
    border: 'rgba(255, 255, 255, 0.08)',
    borderStrong: 'rgba(255, 255, 255, 0.14)',

    // Monochrome primary ink (amber reserved strictly for low-stock & Kelvin glow)
    primary: '#FAFAFA',
    primaryLight: '#E4E4E7',
    primaryMuted: 'rgba(255, 255, 255, 0.11)',
    primaryBorder: 'rgba(255, 255, 255, 0.18)',
    link: '#A1A1AA',
    bar: '#E4E4E7',

    // Text hierarchy
    text: '#FAFAFA',
    textSecondary: '#A1A1AA',
    textTertiary: '#71717A',
    textInverse: '#0A0A0A',

    // Semantic status colors
    success: '#22C55E',
    successMuted: 'rgba(34, 197, 94, 0.12)',
    successBorder: 'rgba(34, 197, 94, 0.28)',
    warning: '#F5B014',
    warningMuted: 'rgba(245, 176, 20, 0.12)',
    warningBorder: 'rgba(245, 176, 20, 0.28)',
    danger: '#EF4444',
    dangerMuted: 'rgba(239, 68, 68, 0.12)',
    dangerBorder: 'rgba(239, 68, 68, 0.28)',

    // Shadow tint
    shadow: '#000000',
    shadowOpacity: 0.52,
  },
  ...sharedTokens,
};

export const lightTheme = {
  mode: 'light',
  isDark: false,
  colors: {
    // Warm Showroom Light (ivory/stone + pure white cards + brushed brass)
    background: '#F7F5F0',
    surface: '#FFFFFF',
    surfaceElevated: '#F1EDE6',
    surfacePressed: '#EAE4DA',
    inputBackground: '#FFFFFF',
    navCard: '#F7F5F0',

    // Floating dock & overlay surfaces
    dockBackground: 'rgba(255, 253, 250, 0.96)',
    dockBorder: 'rgba(28, 25, 23, 0.1)',
    backdrop: 'rgba(28, 25, 23, 0.34)',
    menuSurface: '#FFFFFF',
    menuBorder: 'rgba(28, 25, 23, 0.12)',
    badgeBorder: '#FFFDF9',
    fabBorder: 'rgba(28, 25, 23, 0.16)',
    tempDotBorder: 'rgba(28, 25, 23, 0.22)',

    // Soft warm borders
    border: 'rgba(28, 25, 23, 0.08)',
    borderStrong: 'rgba(28, 25, 23, 0.16)',

    // Monochrome primary ink (amber reserved strictly for low-stock & Kelvin glow)
    primary: '#1C1917',
    primaryLight: '#292524',
    primaryMuted: 'rgba(28, 25, 23, 0.08)',
    primaryBorder: 'rgba(28, 25, 23, 0.14)',
    link: '#57534E',
    bar: '#1C1917',

    // Warm charcoal text hierarchy
    text: '#1C1917',
    textSecondary: '#57534E',
    textTertiary: '#78716C',
    textInverse: '#FFFFFF',

    // Semantic status colors (tuned for light backgrounds)
    success: '#15803D',
    successMuted: 'rgba(21, 128, 61, 0.1)',
    successBorder: 'rgba(21, 128, 61, 0.24)',
    warning: '#B45309',
    warningMuted: 'rgba(180, 83, 9, 0.1)',
    warningBorder: 'rgba(180, 83, 9, 0.26)',
    danger: '#DC2626',
    dangerMuted: 'rgba(220, 38, 38, 0.09)',
    dangerBorder: 'rgba(220, 38, 38, 0.24)',

    // Soft showroom shadow
    shadow: '#1C1917',
    shadowOpacity: 0.14,
  },
  ...sharedTokens,
};

// Backwards-compatible default export
export const theme = darkTheme;
