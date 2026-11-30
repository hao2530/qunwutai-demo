import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createTheme, ThemeProvider, CssBaseline, GlobalStyles, useMediaQuery } from '@mui/material'
import { IconProvider } from './icons'
import { fonts, glassTokens, makeTokens, shapes, type DesignTokens, typeScale } from './tokens'

export type DesignSettings = {
  mode: 'system' | 'light' | 'dark'
  seed: string
  shape: keyof typeof shapes
  font: keyof typeof fonts
  timeZone: string
  transparency: number
  glass: boolean
}
const defaultSettings: DesignSettings = { mode: 'system', seed: '#486747', shape: 'expressive', font: 'system', timeZone: 'system', transparency: 75, glass: true }
export function validTimeZone(value: unknown): value is string {
  if (typeof value !== 'string') return false
  if (value === 'system') return true
  try { new Intl.DateTimeFormat('zh-CN', { timeZone: value }); return true } catch { return false }
}
export function normalizeSettings(value: unknown): DesignSettings {
  const input = value && typeof value === 'object' ? value as Record<string, unknown> : {}
  return {
    mode: ['light', 'dark', 'system'].includes(String(input.mode)) ? input.mode as DesignSettings['mode'] : defaultSettings.mode,
    seed: typeof input.seed === 'string' && /^#[\da-f]{6}$/i.test(input.seed) ? input.seed : defaultSettings.seed,
    shape: input.shape === 'standard' ? 'standard' : 'expressive',
    font: input.font === 'rounded' || input.font === 'serif' ? input.font : 'system',
    timeZone: validTimeZone(input.timeZone) ? input.timeZone : 'system',
    transparency: typeof input.transparency === 'number' && Number.isFinite(input.transparency) ? Math.max(0, Math.min(100, Math.round(input.transparency))) : defaultSettings.transparency,
    glass: typeof input.glass === 'boolean' ? input.glass : true,
  }
}
function readSettings() {
  let settings = defaultSettings
  try {
    const stored = localStorage.getItem('qw-md3-design')
    settings = stored ? normalizeSettings(JSON.parse(stored)) : normalizeSettings({
      seed: localStorage.getItem('pw-custom-primary'), timeZone: localStorage.getItem('pw-time-zone'),
      transparency: localStorage.getItem('pw-transparency') === null ? 75 : Number(localStorage.getItem('pw-transparency')),
      font: localStorage.getItem('pw-font'),
    })
  } catch { settings = defaultSettings }
  const query = new URLSearchParams(location.search)
  return normalizeSettings({ ...settings, ...(query.has('mode') ? { mode: query.get('mode') } : {}), ...(query.get('glass') === 'off' ? { glass: false } : {}) })
}
type DesignContextValue = {
  settings: DesignSettings
  update: (value: Partial<DesignSettings>) => void
  tokens: DesignTokens
  dark: boolean
  reducedMotion: boolean
  reducedTransparency: boolean
  glassEnabled: boolean
  resolvedTimeZone: string
  storageError: string
}
const DesignContext = createContext<DesignContextValue | null>(null)

export function DesignProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState(readSettings)
  const [storageError, setStorageError] = useState('')
  const [edited, setEdited] = useState(false)
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)')
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const systemReducedTransparency = useMediaQuery('(prefers-reduced-transparency: reduce)')
  const forcedColors = useMediaQuery('(forced-colors: active)')
  const dark = settings.mode === 'dark' || (settings.mode === 'system' && systemDark)
  const reducedTransparency = systemReducedTransparency || forcedColors
  const glassEnabled = settings.glass && settings.transparency > 0 && !reducedTransparency
  const materialVariables = glassTokens(settings.transparency, dark, glassEnabled)
  const tokens = useMemo(() => makeTokens(settings.seed, dark, settings.shape, settings.font, reducedMotion), [settings.seed, dark, settings.shape, settings.font, reducedMotion])
  const theme = useMemo(() => createTheme({
    palette: {
      mode: dark ? 'dark' : 'light', primary: { main: tokens.color.primary, contrastText: tokens.color.onPrimary },
      secondary: { main: tokens.color.secondary, contrastText: tokens.color.onSecondary },
      info: { main: tokens.color.secondary, contrastText: tokens.color.onSecondary },
      success: { main: tokens.color.primary, contrastText: tokens.color.onPrimary },
      warning: { main: tokens.color.tertiary, contrastText: tokens.color.onTertiary },
      error: { main: tokens.color.error, contrastText: tokens.color.onError },
      background: { default: tokens.color.background, paper: tokens.color.surface },
      text: { primary: tokens.color.onSurface, secondary: tokens.color.onSurfaceVariant },
      divider: tokens.color.outlineVariant,
    },
    shape: { borderRadius: tokens.radius.medium },
    typography: {
      fontFamily: tokens.font, h1: typeScale.headline, h2: typeScale.title, h3: typeScale.title,
      h4: typeScale.headline, h5: typeScale.headline, h6: typeScale.title,
      body1: typeScale.body, body2: typeScale.label, button: { ...typeScale.label, textTransform: 'none' },
      overline: typeScale.overline,
    },
    transitions: reducedMotion ? { duration: { shortest: 0, shorter: 0, short: 0, standard: 0, complex: 0, enteringScreen: 0, leavingScreen: 0 } } : undefined,
    components: {
      MuiButtonBase: { defaultProps: { disableRipple: reducedMotion } },
      MuiButton: { defaultProps: { disableElevation: true, variant: 'contained' }, styleOverrides: { root: { minHeight: 48, borderRadius: tokens.radius.full, paddingInline: 24, gap: 8 }, outlined: { borderColor: tokens.color.outline } } },
      MuiIconButton: { styleOverrides: { root: { minWidth: 48, minHeight: 48, borderRadius: tokens.radius.full } } },
      MuiPaper: { defaultProps: { elevation: 0 }, styleOverrides: { root: { backgroundImage: 'none' } } },
      MuiAlert: { styleOverrides: {
        standard: {
          '&.MuiAlert-colorInfo': { background: tokens.color.secondaryContainer, color: tokens.color.onSecondaryContainer },
          '&.MuiAlert-colorSuccess': { background: tokens.color.primaryContainer, color: tokens.color.onPrimaryContainer },
          '&.MuiAlert-colorWarning': { background: tokens.color.tertiaryContainer, color: tokens.color.onTertiaryContainer },
          '&.MuiAlert-colorError': { background: tokens.color.errorContainer, color: tokens.color.onErrorContainer },
        },
        icon: { color: 'inherit' },
      } },
      MuiOutlinedInput: { styleOverrides: { root: { borderRadius: tokens.radius.small, minHeight: 56, background: tokens.color.surface }, notchedOutline: { borderColor: tokens.color.outline } } },
      MuiInputLabel: { styleOverrides: { root: { color: tokens.color.onSurfaceVariant } } },
      MuiChip: { styleOverrides: { root: { borderRadius: tokens.radius.small, fontWeight: typeScale.label.fontWeight, maxWidth: '100%' } } },
      MuiDialog: { styleOverrides: { paper: { borderRadius: tokens.radius.extraLarge, background: tokens.color.surfaceHigh, maxHeight: 'calc(100dvh - 32px)' } } },
      MuiAccordion: { defaultProps: { disableGutters: true }, styleOverrides: { root: { borderRadius: `${tokens.radius.large}px !important`, background: tokens.color.surfaceLow, '&:before': { display: 'none' } } } },
      MuiAccordionSummary: { styleOverrides: { root: { minHeight: 72, paddingInline: 24 }, content: { gap: 12, alignItems: 'center', marginBlock: 16 } } },
      MuiAccordionDetails: { styleOverrides: { root: { padding: 24, paddingTop: 8 } } },
      MuiSwitch: { styleOverrides: { root: { padding: 9, width: 62, height: 48 }, input: { left: 0, width: '100%' }, track: { borderRadius: tokens.radius.full } } },
      MuiToggleButton: { styleOverrides: { root: { minHeight: 48, textTransform: 'none', color: tokens.color.onSurfaceVariant, borderColor: tokens.color.outline, paddingInline: 18, gap: 8, '&.Mui-selected': { color: tokens.color.onSecondaryContainer, background: tokens.color.secondaryContainer } } } },
      MuiToggleButtonGroup: { styleOverrides: { root: { borderRadius: tokens.radius.full, flexWrap: 'wrap' } } },
      MuiTab: { styleOverrides: { root: { minHeight: 48, textTransform: 'none' } } },
      MuiCheckbox: { styleOverrides: { root: { minHeight: 48, minWidth: 48 } } },
      MuiListItemButton: { styleOverrides: { root: { minHeight: 56, borderRadius: tokens.radius.medium } } },
      MuiSlider: { styleOverrides: { root: { height: 12 }, thumb: { width: 8, height: 32, borderRadius: tokens.radius.small }, track: { border: 'none' } } },
      MuiFormHelperText: { styleOverrides: { root: { fontSize: typeScale.label.fontSize } } },
    },
  }), [tokens, dark, reducedMotion])
  function update(value: Partial<DesignSettings>) {
    setEdited(true)
    setSettings(current => normalizeSettings({ ...current, ...value }))
  }
  useEffect(() => {
    if (!edited) return
    try { localStorage.setItem('qw-md3-design', JSON.stringify(settings)); setStorageError('') }
    catch { setStorageError('设置已应用，但浏览器无法保存；刷新后将恢复。') }
  }, [settings, edited])
  useEffect(() => {
    document.documentElement.dataset.colorScheme = dark ? 'dark' : 'light'
    const meta = document.querySelector('meta[name="theme-color"]')
    meta?.setAttribute('content', tokens.color.background)
  }, [dark, tokens])
  const resolvedTimeZone = settings.timeZone === 'system' ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' : settings.timeZone
  return <DesignContext.Provider value={{ settings, update, tokens, dark, reducedMotion, reducedTransparency, glassEnabled, resolvedTimeZone, storageError }}>
    <ThemeProvider theme={theme}><IconProvider><CssBaseline /><GlobalStyles styles={{ ':root': { ...tokens.variables, ...materialVariables, colorScheme: dark ? 'dark' : 'light' }, '*:focus-visible': { outline: `3px solid ${tokens.color.primary}`, outlineOffset: '3px' }, '::selection': { background: tokens.color.primaryContainer, color: tokens.color.onPrimaryContainer } }} />{children}</IconProvider></ThemeProvider>
  </DesignContext.Provider>
}
export function useDesign() {
  const context = useContext(DesignContext)
  if (!context) throw new Error('DesignProvider is required')
  return context
}
