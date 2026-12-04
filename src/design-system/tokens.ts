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
  supporting: { fontSize: '0.8125rem', lineHeight: 1.4, fontWeight: 400 },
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
    '--ds-glass-alpha': String(1 - amount * (dark ? 0.0068 : 0.0092)),
    '--ds-glass-surface-alpha': String(1 - amount * (dark ? 0.0068 : 0.0092)),
    '--ds-glass-clear-mix': dark ? '0%' : '64%',
    '--ds-glass-refraction-opacity': dark ? '0.42' : '0.28',
    '--ds-glass-sheen': dark
      ? 'radial-gradient(ellipse at 12% 0%, rgb(255 255 255 / 5%), transparent 32%), radial-gradient(ellipse at 100% 100%, rgb(255 255 255 / 2%), transparent 24%)'
      : 'radial-gradient(ellipse at 12% 0%, rgb(255 255 255 / 6%), transparent 24%), radial-gradient(ellipse at 100% 100%, rgb(255 255 255 / 2%), transparent 18%)',
    '--ds-glass-rim': dark
      ? 'linear-gradient(155deg, rgb(255 255 255 / 52%), rgb(255 255 255 / 8%) 36%, rgb(0 0 0 / 32%) 54%, rgb(255 255 255 / 16%) 72%, rgb(255 255 255 / 64%) 100%)'
      : 'linear-gradient(155deg, rgb(255 255 255 / 92%), rgb(255 255 255 / 14%) 36%, rgb(65 90 105 / 6%) 54%, rgb(255 255 255 / 32%) 72%, rgb(255 255 255 / 100%) 100%)',
    '--ds-glass-rim-glint': `rgb(255 255 255 / ${dark ? '88%' : '100%'})`,
    '--ds-glass-caustic': `radial-gradient(ellipse at 8% 0%, rgb(255 255 255 / ${dark ? '24%' : '48%'}), transparent 46%), radial-gradient(ellipse at 96% 100%, rgb(255 255 255 / ${dark ? '18%' : '40%'}), transparent 42%)`,
    '--ds-glass-pointer-light': `rgb(255 255 255 / ${dark ? '46%' : '76%'})`,
    '--ds-glass-rim-mask': 'linear-gradient(#fff 0 0)',
    '--ds-glass-inner-shadow': dark
      ? 'inset 0 1px 1px rgb(255 255 255 / 32%), inset 1px 0 2px rgb(255 255 255 / 14%), inset 0 -2px 2px rgb(0 0 0 / 26%), inset -1px 0 2px rgb(0 0 0 / 18%)'
      : 'inset 0 1px 1px rgb(255 255 255 / 90%), inset 1px 0 2px rgb(255 255 255 / 45%), inset 0 -1px 1px rgb(65 90 105 / 4%)',
    '--ds-glass-surface-shadow': dark
      ? '0 2px 4px rgb(0 0 0 / 24%), 0 14px 32px -8px rgb(0 0 0 / 36%)'
      : '0 1px 2px rgb(35 55 70 / 2%), 0 4px 12px -6px rgb(35 55 70 / 6%)',
    '--ds-glass-navigation-shadow': dark
      ? '0 3px 6px rgb(0 0 0 / 32%), 0 20px 48px -12px rgb(0 0 0 / 48%)'
      : '0 1px 3px rgb(35 55 70 / 3%), 0 6px 16px -8px rgb(35 55 70 / 7%)',
    '--ds-material-preview-background': 'repeating-linear-gradient(135deg, var(--ds-primary-container) 0 48px, var(--ds-tertiary-container) 48px 96px, var(--ds-secondary-container) 96px 144px)',
  }
}

export type DesignTheme = 'material' | 'campus'

const campusPalette = {
  dark: {
    primary: '#f5f5f5', onPrimary: '#101010', primaryContainer: '#262626', onPrimaryContainer: '#f5f5f5',
    secondary: '#d4d4d4', onSecondary: '#101010', secondaryContainer: '#262626', onSecondaryContainer: '#f5f5f5',
    tertiary: '#d4d4d4', onTertiary: '#101010', tertiaryContainer: '#262626', onTertiaryContainer: '#f5f5f5',
    background: '#090909', surface: '#101010', surfaceLow: '#151515', surfaceContainer: '#191919', surfaceHigh: '#202020', surfaceHighest: '#303030',
    onSurface: '#f5f5f5', onSurfaceVariant: '#a3a3a3', outline: '#737373', outlineVariant: '#363636',
  },
  light: {
    primary: '#171717', onPrimary: '#ffffff', primaryContainer: '#e5e5e5', onPrimaryContainer: '#171717',
    secondary: '#404040', onSecondary: '#ffffff', secondaryContainer: '#e5e5e5', onSecondaryContainer: '#171717',
    tertiary: '#404040', onTertiary: '#ffffff', tertiaryContainer: '#e5e5e5', onTertiaryContainer: '#171717',
    background: '#f5f5f5', surface: '#ffffff', surfaceLow: '#fafafa', surfaceContainer: '#f0f0f0', surfaceHigh: '#ebebeb', surfaceHighest: '#e5e5e5',
    onSurface: '#171717', onSurfaceVariant: '#595959', outline: '#737373', outlineVariant: '#d4d4d4',
  },
} as const

export function makeTokens(seed: string, dark: boolean, shape: keyof typeof shapes, font: keyof typeof fonts, reducedMotion: boolean, theme: DesignTheme = 'material') {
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
  if (theme === 'campus') Object.assign(color, campusPalette[dark ? 'dark' : 'light'])
  const radius = shapes[shape]
  const fontFamily = fonts[font]
  const variables: Record<string, string> = {
    '--ds-font': fontFamily, '--ds-space-1': '4px', '--ds-space-2': '8px', '--ds-space-3': '12px',
    '--ds-space-4': '16px', '--ds-space-5': '20px', '--ds-space-6': '24px', '--ds-space-8': '32px',
    '--ds-space-10': '40px', '--ds-space-12': '48px', '--ds-space-16': '64px',
    '--ds-target': '48px', '--ds-border': '1px', '--ds-page-max': '1200px', '--ds-nav-max': '680px',
    '--ds-duration-short': reducedMotion ? '0ms' : '160ms', '--ds-duration-medium': reducedMotion ? '0ms' : '280ms',
    '--ds-easing': 'cubic-bezier(0.2, 0, 0, 1)', '--ds-shadow': dark ? '0 12px 36px #00000040' : '0 12px 36px #252e201a',
  }
  Object.entries(color).forEach(([key, value]) => { variables[`--ds-${key.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)}`] = value })
  Object.entries(radius).forEach(([key, value]) => { variables[`--ds-shape-${key.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)}`] = `${value}px` })
  Object.entries(typeScale).forEach(([key, value]) => {
    variables[`--ds-type-${key}`] = value.fontSize
    variables[`--ds-leading-${key}`] = String(value.lineHeight)
    variables[`--ds-weight-${key}`] = String(value.fontWeight)
  })
  return { color, radius, variables, font: fontFamily, typeScale }
}

export type DesignTokens = ReturnType<typeof makeTokens>
