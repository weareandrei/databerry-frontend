/** Databerry's web tokens (app/globals.css), for React Native. Light only for now. */
export const color = {
  background: '#FFFFFF',
  surface: '#F7F6F9',
  stroke: '#ECECF0',
  foreground: '#1B1B1B',
  muted: '#838385',
  subtle: '#A8A2AF',
  primary: '#FF5D78',
  primarySoft: '#FFE7EB',
  success: '#10B981',
  warning: '#D97706',
  danger: '#EF4444',
} as const

export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const

export const type = {
  largeNumber: { fontSize: 34, fontWeight: '700', letterSpacing: -0.6, fontVariant: ['tabular-nums'] },
  title: { fontSize: 17, fontWeight: '600', letterSpacing: -0.2 },
  body: { fontSize: 15, fontWeight: '400' },
  bodyStrong: { fontSize: 15, fontWeight: '600' },
  caption: { fontSize: 13, fontWeight: '400' },
  micro: { fontSize: 11, fontWeight: '500', letterSpacing: 0.2 },
} as const
