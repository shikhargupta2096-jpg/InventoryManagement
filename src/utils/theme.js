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
    navCard: '#0E0E10',

    // Floating dock & overlay surfaces
    dockBackground: 'rgba(20, 20, 24, 0.62)',
    dockBorder: 'rgba(255, 255, 255, 0.16)',
    dockTopBorder: 'rgba(255, 255, 255, 0.28)',
    backdrop: 'rgba(0, 0, 0, 0.42)',
    menuSurface: 'rgba(28, 28, 32, 0.76)',
    menuBorder: 'rgba(255, 255, 255, 0.20)',
    badgeBorder: '#141417',
    fabBorder: 'rgba(255, 255, 255, 0.28)',
    tempDotBorder: 'rgba(255, 255, 255, 0.18)',

    // Translucent specular glass & live blur tokens
    glassCard: 'rgba(24, 24, 27, 0.72)',
    glassBorder: 'rgba(255, 255, 255, 0.09)',
    glassTopBorder: 'rgba(255, 255, 255, 0.17)',
    glassInset: 'rgba(255, 255, 255, 0.06)',
    glassInsetBorder: 'rgba(255, 255, 255, 0.10)',
    sheetGlass: 'rgba(20, 20, 24, 0.82)',
    sheetBackdropTint: 'rgba(0, 0, 0, 0.50)',
    sheetTopBorder: 'rgba(255, 255, 255, 0.28)',
    footerGlass: 'rgba(12, 12, 14, 0.70)',
    headerGlass: 'rgba(12, 12, 14, 0.66)',
    blurBackdropTint: 'rgba(0, 0, 0, 0.36)',
    glowWarm: 'rgba(245, 176, 20, 0.13)',
    glowCool: 'rgba(96, 165, 250, 0.08)',

    // Hairline borders
    border: 'rgba(255, 255, 255, 0.08)',
    borderStrong: 'rgba(255, 255, 255, 0.14)',

    // Monochrome primary ink (amber reserved strictly for low-stock & Kelvin glow)
    primary: '#FAFAFA',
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
    navCard: '#F7F5F0',

    // Floating dock & overlay surfaces
    dockBackground: 'rgba(250, 248, 244, 0.64)',
    dockBorder: 'rgba(255, 255, 255, 0.92)',
    dockTopBorder: 'rgba(255, 255, 255, 1)',
    backdrop: 'rgba(28, 25, 23, 0.24)',
    menuSurface: 'rgba(255, 255, 255, 0.80)',
    menuBorder: 'rgba(255, 255, 255, 0.96)',
    badgeBorder: '#FFFDF9',
    fabBorder: 'rgba(255, 255, 255, 0.35)',
    tempDotBorder: 'rgba(28, 25, 23, 0.22)',

    // Translucent specular glass & live blur tokens
    glassCard: 'rgba(255, 255, 255, 0.80)',
    glassBorder: 'rgba(255, 255, 255, 0.88)',
    glassTopBorder: 'rgba(255, 255, 255, 1)',
    glassInset: 'rgba(28, 25, 23, 0.045)',
    glassInsetBorder: 'rgba(28, 25, 23, 0.08)',
    sheetGlass: 'rgba(255, 254, 251, 0.86)',
    sheetBackdropTint: 'rgba(28, 25, 23, 0.34)',
    sheetTopBorder: 'rgba(255, 255, 255, 1)',
    footerGlass: 'rgba(247, 245, 240, 0.72)',
    headerGlass: 'rgba(247, 245, 240, 0.68)',
    blurBackdropTint: 'rgba(28, 25, 23, 0.22)',
    glowWarm: 'rgba(245, 176, 20, 0.11)',
    glowCool: 'rgba(147, 197, 253, 0.09)',

    // Soft warm borders
    border: 'rgba(28, 25, 23, 0.08)',
    borderStrong: 'rgba(28, 25, 23, 0.16)',

    // Monochrome primary ink (amber reserved strictly for low-stock & Kelvin glow)
    primary: '#1C1917',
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
