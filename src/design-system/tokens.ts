import { argbFromHex, hexFromArgb, Hct, SchemeTonalSpot } from '@material/material-color-utilities'

export const shapes = {
  standard: { small: 8, medium: 12, large: 16, extraLarge: 28, full: 999 },
  expressive: { small: 12, medium: 16, large: 24, extraLarge: 32, full: 999 },
} as const

export const typeScale = {
  display: { fontSize: '3.5rem', lineHeight: 1.12, fontWeight: 500 },
  headline: { fontSize: '1.75rem', lineHeight: 1.3, fontWeight: 600 },
  title: { fontSize: '1.125rem', lineHeight: 1.5, fontWeight: 600 },
  body: { fontSize: '0.9375rem', lineHeight: 1.65, fontWeight: 400 },
  label: { fontSize: '0.8125rem', lineHeight: 1.4, fontWeight: 500 },
  overline: { fontSize: '0.8125rem', lineHeight: 1.4, fontWeight: 500, letterSpacing: '0.08em' },
} as const

export const fonts = {
  system: '"Noto Sans SC", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif',
  rounded: '"SF Pro Rounded", "Hiragino Maru Gothic ProN", "PingFang SC", system-ui, sans-serif',
  serif: '"Noto Serif SC", "Songti SC", "SimSun", serif',
} as const

export function glassTokens(transparency: number, dark: boolean, enabled: boolean) {
  const amount = enabled ? Math.max(0, Math.min(100, transparency)) : 0
  return {
    '--ds-glass-alpha': String(1 - amount * (dark ? 0.004 : 0.007)),
  }
}

export function makeTokens(seed: string, dark: boolean, shape: keyof typeof shapes, font: keyof typeof fonts, reducedMotion: boolean) {
  const scheme = new SchemeTonalSpot(Hct.fromInt(argbFromHex(seed)), dark, 0)
  const color = {
    primary: hexFromArgb(scheme.primary), onPrimary: hexFromArgb(scheme.onPrimary),
    primaryContainer: hexFromArgb(scheme.primaryContainer), onPrimaryContainer: hexFromArgb(scheme.onPrimaryContainer),
    secondary: hexFromArgb(scheme.secondary), onSecondary: hexFromArgb(scheme.onSecondary),
    secondaryContainer: hexFromArgb(scheme.secondaryContainer), onSecondaryContainer: hexFromArgb(scheme.onSecondaryContainer),
    tertiary: hexFromArgb(scheme.tertiary), onTertiary: hexFromArgb(scheme.onTertiary), tertiaryContainer: hexFromArgb(scheme.tertiaryContainer),
    onTertiaryContainer: hexFromArgb(scheme.onTertiaryContainer),
    background: hexFromArgb(scheme.surface), surface: hexFromArgb(scheme.surfaceContainerLowest),
    surfaceLow: hexFromArgb(scheme.surfaceContainerLow), surfaceContainer: hexFromArgb(scheme.surfaceContainer),
    surfaceHigh: hexFromArgb(scheme.surfaceContainerHigh), surfaceHighest: hexFromArgb(scheme.surfaceContainerHighest),
    onSurface: hexFromArgb(scheme.onSurface), onSurfaceVariant: hexFromArgb(scheme.onSurfaceVariant),
    outline: hexFromArgb(scheme.outline), outlineVariant: hexFromArgb(scheme.outlineVariant),
    error: hexFromArgb(scheme.error), onError: hexFromArgb(scheme.onError),
    errorContainer: hexFromArgb(scheme.errorContainer), onErrorContainer: hexFromArgb(scheme.onErrorContainer),
  }
  const radius = shapes[shape]
  const variables: Record<string, string> = {
    '--ds-font': fonts[font], '--ds-space-1': '4px', '--ds-space-2': '8px', '--ds-space-3': '12px',
    '--ds-space-4': '16px', '--ds-space-5': '20px', '--ds-space-6': '24px', '--ds-space-8': '32px',
    '--ds-space-10': '40px', '--ds-space-12': '48px', '--ds-space-16': '64px',
    '--ds-target': '48px', '--ds-border': '1px', '--ds-page-max': '1200px', '--ds-nav-max': '680px',
    '--ds-duration-short': reducedMotion ? '0ms' : '160ms', '--ds-duration-medium': reducedMotion ? '0ms' : '280ms',
    '--ds-easing': 'cubic-bezier(0.2, 0, 0, 1)', '--ds-shadow': dark ? '0 12px 36px #00000040' : '0 12px 36px #252e201a',
  }
  Object.entries(color).forEach(([key, value]) => { variables[`--ds-${key.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)}`] = value })
  Object.entries(radius).forEach(([key, value]) => { variables[`--ds-shape-${key.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)}`] = `${value}px` })
  Object.entries(typeScale).forEach(([key, value]) => { variables[`--ds-type-${key}`] = value.fontSize })
  return { color, radius, variables, font: fonts[font], typeScale }
}

export type DesignTokens = ReturnType<typeof makeTokens>
