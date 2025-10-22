// Modern color palette - Minimalist & Clean
export const colors = {
  // Primary colors
  primary: '#6366f1',      // Indigo - modern vibrant
  primaryDark: '#4f46e5',
  primaryLight: '#818cf8',

  // Accent
  accent: '#ec4899',       // Pink accent

  // Background
  background: '#0f0f0f',   // Dark background
  surface: '#1a1a1a',      // Card background

  // Text
  text: '#ffffff',
  textSecondary: '#a1a1aa',
  textMuted: '#71717a',

  // UI
  border: '#27272a',
  divider: '#27272a',

  // States
  error: '#ef4444',
  success: '#10b981',
  warning: '#f59e0b',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const borderRadius = {
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  full: 9999,
};

export const typography = {
  h1: {
    fontSize: 32,
    fontWeight: '700' as const,
  },
  h2: {
    fontSize: 24,
    fontWeight: '600' as const,
  },
  h3: {
    fontSize: 20,
    fontWeight: '600' as const,
  },
  body: {
    fontSize: 16,
    fontWeight: '400' as const,
  },
  small: {
    fontSize: 14,
    fontWeight: '400' as const,
  },
  tiny: {
    fontSize: 12,
    fontWeight: '400' as const,
  },
};
