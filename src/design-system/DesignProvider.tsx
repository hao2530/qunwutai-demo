import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createTheme, ThemeProvider, CssBaseline, GlobalStyles, useMediaQuery } from '@mui/material'
import { IconProvider } from './icons'
import { fonts, glassTokens, makeTokens, shapes, type DesignTokens, typeScale } from './tokens'
import './motion.css'
import './layout.css'

export type GlassRegion = 'navigation' | 'weather' | 'date' | 'priority' | 'timeline' | 'tasks' | 'calendar' | 'courses' | 'cards'
export const glassRegionList: GlassRegion[] = ['navigation', 'weather', 'date', 'priority', 'timeline', 'tasks', 'calendar', 'courses', 'cards']
export const glassRegionLabels: Record<GlassRegion, string> = { navigation: '导航栏', weather: '天气', date: '日期与时钟', priority: '优先处理', timeline: '日程时间线', tasks: '事项卡片', calendar: '日历', courses: '课表', cards: '资料与统计' }
export const glassRegionDescriptions: Record<GlassRegion, string> = {
  navigation: '底部或左侧的主导航', weather: '今天页的天气与小时预报', date: '今天页的日期、星期和当前时间',
  priority: '今天页的优先处理卡片', timeline: '今天页的课程与事项时间线', tasks: '事项页的待办、已完成与归档卡片',
  calendar: '今天页的常驻月历', courses: '课表页的课程容器', cards: '来源页的来源卡片与数据页的统计卡片',
}
export const defaultGlassRegions: Record<GlassRegion, boolean> = { navigation: true, weather: false, date: false, priority: false, timeline: false, tasks: false, cards: false, calendar: false, courses: false }

export type DesignSettings = {
  theme: 'material' | 'campus'
  navigationPosition: 'bottom' | 'left'
  motion: boolean
  mode: 'system' | 'light' | 'dark'
  seed: string
  shape: keyof typeof shapes
  font: keyof typeof fonts
  timeZone: string
  transparency: number
  glass: boolean
  glassRegions: Record<GlassRegion, boolean>
}
const defaultSettings: DesignSettings = { theme: 'material', navigationPosition: 'bottom', motion: true, mode: 'system', seed: '#486747', shape: 'expressive', font: 'system', timeZone: 'system', transparency: 75, glass: true, glassRegions: defaultGlassRegions }
export function validTimeZone(value: unknown): value is string {
  if (typeof value !== 'string') return false
  if (value === 'system') return true
  try { new Intl.DateTimeFormat('zh-CN', { timeZone: value }); return true } catch { return false }
}
export function normalizeSettings(value: unknown): DesignSettings {
  const input = value && typeof value === 'object' ? value as Record<string, unknown> : {}
  return {
    theme: input.theme === 'campus' ? 'campus' : 'material',
    navigationPosition: input.navigationPosition === 'left' ? 'left' : 'bottom',
    motion: typeof input.motion === 'boolean' ? input.motion : true,
    mode: ['light', 'dark', 'system'].includes(String(input.mode)) ? input.mode as DesignSettings['mode'] : defaultSettings.mode,
    seed: typeof input.seed === 'string' && /^#[\da-f]{6}$/i.test(input.seed) ? input.seed : defaultSettings.seed,
    shape: input.shape === 'standard' ? 'standard' : 'expressive',
    font: input.font === 'rounded' || input.font === 'serif' ? input.font : 'system',
    timeZone: validTimeZone(input.timeZone) ? input.timeZone : 'system',
    transparency: typeof input.transparency === 'number' && Number.isFinite(input.transparency) ? Math.max(0, Math.min(100, Math.round(input.transparency))) : defaultSettings.transparency,
    glass: typeof input.glass === 'boolean' ? input.glass : true,
    glassRegions: normalizeGlassRegions(input.glassRegions),
  }
}
export function normalizeGlassRegions(value: unknown): Record<GlassRegion, boolean> {
  const input = value && typeof value === 'object' ? value as Record<string, unknown> : {}
  const legacyCards = ['weather', 'date', 'priority', 'timeline', 'tasks'].filter(region => !Object.hasOwn(input, region)).length === 5 && input.cards === true
  return Object.fromEntries(glassRegionList.map(region => [region, typeof input[region] === 'boolean' ? input[region] : legacyCards && ['weather', 'date', 'priority', 'timeline', 'tasks'].includes(region) ? true : defaultGlassRegions[region]])) as Record<GlassRegion, boolean>
}
/** 总开关关闭时所有区域一并退回不透明背景。 */
export function resolveGlassRegions(glassEnabled: boolean, regions: Record<GlassRegion, boolean>): Record<GlassRegion, boolean> {
  return Object.fromEntries(glassRegionList.map(region => [region, glassEnabled && regions[region]])) as Record<GlassRegion, boolean>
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
  return normalizeSettings({ ...settings, ...(query.has('theme') ? { theme: query.get('theme') } : {}), ...(query.has('mode') ? { mode: query.get('mode') } : {}), ...(query.get('glass') === 'off' ? { glass: false } : {}) })
}
type DesignContextValue = {
  settings: DesignSettings
  update: (value: Partial<DesignSettings>) => void
  tokens: DesignTokens
  dark: boolean
  reducedMotion: boolean
  reducedTransparency: boolean
  glassEnabled: boolean
  /** 每个区域最终是否使用玻璃：已合并总开关、透明度和系统偏好。 */
  glassRegions: Record<GlassRegion, boolean>
  resolvedTimeZone: string
  storageError: string
}
const DesignContext = createContext<DesignContextValue | null>(null)

export function DesignProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState(readSettings)
  const [storageError, setStorageError] = useState('')
  const [edited, setEdited] = useState(false)
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)')
  const systemReducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const reducedMotion = systemReducedMotion || !settings.motion
  const systemReducedTransparency = useMediaQuery('(prefers-reduced-transparency: reduce)')
  const forcedColors = useMediaQuery('(forced-colors: active)')
  const dark = settings.mode === 'dark' || (settings.mode === 'system' && systemDark)
  const reducedTransparency = systemReducedTransparency || forcedColors
  const glassEnabled = settings.glass && settings.transparency > 0 && !reducedTransparency
  const materialVariables = glassTokens(settings.transparency, dark, glassEnabled)
  const tokens = useMemo(() => makeTokens(settings.seed, dark, settings.shape, settings.font, reducedMotion, settings.theme), [settings.seed, dark, settings.shape, settings.font, reducedMotion, settings.theme])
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
      body1: typeScale.body, body2: typeScale.supporting, button: { ...typeScale.label, textTransform: 'none' },
      caption: typeScale.supporting, subtitle1: typeScale.body, subtitle2: typeScale.label, overline: typeScale.overline,
    },
    transitions: reducedMotion ? { duration: { shortest: 0, shorter: 0, short: 0, standard: 0, complex: 0, enteringScreen: 0, leavingScreen: 0 } } : undefined,
    components: {
      MuiButtonBase: { defaultProps: { disableRipple: reducedMotion } },
      MuiButton: { defaultProps: { disableElevation: true, variant: 'contained' }, styleOverrides: { root: { minHeight: 48, borderRadius: tokens.radius.full, paddingInline: 24, gap: 8 }, outlined: { borderColor: tokens.color.outline } } },
      MuiIconButton: { styleOverrides: { root: { minWidth: 48, minHeight: 48, borderRadius: tokens.radius.full } } },
      MuiPaper: { defaultProps: { elevation: 0 }, styleOverrides: { root: { backgroundImage: 'none' } } },
      MuiAlert: { styleOverrides: {
        message: typeScale.body,
        standard: {
          '&.MuiAlert-colorInfo': { background: tokens.color.secondaryContainer, color: tokens.color.onSecondaryContainer },
          '&.MuiAlert-colorSuccess': { background: tokens.color.primaryContainer, color: tokens.color.onPrimaryContainer },
          '&.MuiAlert-colorWarning': { background: tokens.color.tertiaryContainer, color: tokens.color.onTertiaryContainer },
          '&.MuiAlert-colorError': { background: tokens.color.errorContainer, color: tokens.color.onErrorContainer },
        },
        icon: { color: 'inherit' },
      } },
      MuiSnackbarContent: { styleOverrides: { message: typeScale.body } },
      MuiOutlinedInput: { styleOverrides: {
        root: { borderRadius: tokens.radius.small, minHeight: 56, background: tokens.color.surface },
        notchedOutline: { borderColor: tokens.color.outline, '& legend': typeScale.label },
      } },
      MuiInputLabel: { styleOverrides: { root: {
        ...typeScale.label,
        color: tokens.color.onSurfaceVariant,
        '&.MuiInputLabel-outlined': { transform: 'translate(14px, 19px)' },
        '&.MuiInputLabel-outlined.MuiInputLabel-shrink': { transform: 'translate(14px, -9px)', maxWidth: 'calc(100% - 24px)' },
      } } },
      MuiChip: { styleOverrides: { root: { ...typeScale.label, borderRadius: tokens.radius.small, maxWidth: '100%' } } },
      MuiDialog: { styleOverrides: { paper: { borderRadius: tokens.radius.extraLarge, background: tokens.color.surfaceHigh, maxHeight: 'calc(100dvh - 32px)' } } },
      MuiAccordion: { defaultProps: { disableGutters: true }, styleOverrides: { root: { borderRadius: `${tokens.radius.large}px !important`, background: tokens.color.surfaceLow, '&:before': { display: 'none' } } } },
      MuiAccordionSummary: { styleOverrides: { root: { minHeight: 72, paddingInline: 24 }, content: { gap: 12, alignItems: 'center', marginBlock: 16 } } },
      MuiAccordionDetails: { styleOverrides: { root: { padding: 24, paddingTop: 8 } } },
      MuiSwitch: { styleOverrides: {
        root: { padding: '9px 8px', width: 68, height: 48, flexShrink: 0 },
        switchBase: { padding: 12, '&.Mui-checked': { transform: 'translateX(20px)' } },
        thumb: { width: 24, height: 24 },
        input: { left: 0, width: '100%' },
        track: { borderRadius: tokens.radius.full },
      } },
      MuiToggleButton: { styleOverrides: { root: { minHeight: 48, textTransform: 'none', color: tokens.color.onSurfaceVariant, borderColor: tokens.color.outline, paddingInline: 18, gap: 8, '&.Mui-selected': { color: tokens.color.onSecondaryContainer, background: tokens.color.secondaryContainer } } } },
      MuiToggleButtonGroup: { styleOverrides: { root: { borderRadius: tokens.radius.full, flexWrap: 'wrap' } } },
      MuiTab: { styleOverrides: { root: { minHeight: 48, textTransform: 'none' } } },
      MuiCheckbox: { styleOverrides: { root: { minHeight: 48, minWidth: 48 } } },
      MuiListItemButton: { styleOverrides: { root: { minHeight: 56, borderRadius: tokens.radius.medium } } },
      MuiSlider: { styleOverrides: { root: { height: 12 }, thumb: { width: 8, height: 32, borderRadius: tokens.radius.small }, track: { border: 'none' } } },
      MuiFormHelperText: { styleOverrides: { root: typeScale.supporting } },
    },
  }), [tokens, dark, reducedMotion])
  function update(value: Partial<DesignSettings>) {
    const url = new URL(location.href)
    if (value.theme !== undefined) url.searchParams.delete('theme')
    if (value.mode !== undefined) url.searchParams.delete('mode')
    if (value.glass !== undefined) url.searchParams.delete('glass')
    history.replaceState(null, '', url)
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
    document.documentElement.dataset.designTheme = settings.theme
    document.documentElement.dataset.motion = reducedMotion ? 'reduced' : 'full'
    const meta = document.querySelector('meta[name="theme-color"]')
    meta?.setAttribute('content', tokens.color.background)
  }, [dark, tokens, settings.theme, reducedMotion])
  const resolvedTimeZone = settings.timeZone === 'system' ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' : settings.timeZone
  const glassRegions = useMemo(() => resolveGlassRegions(glassEnabled, settings.glassRegions), [glassEnabled, settings.glassRegions])
  return <DesignContext.Provider value={{ settings, update, tokens, dark, reducedMotion, reducedTransparency, glassEnabled, glassRegions, resolvedTimeZone, storageError }}>
    <ThemeProvider theme={theme}><IconProvider family={settings.theme === 'campus' ? 'outline' : 'rounded'}><CssBaseline /><GlobalStyles styles={{ ':root': { ...tokens.variables, ...materialVariables, colorScheme: dark ? 'dark' : 'light' }, '*:focus-visible': { outline: `3px solid ${tokens.color.primary}`, outlineOffset: '3px' }, '::selection': { background: tokens.color.primaryContainer, color: tokens.color.onPrimaryContainer } }} />{children}</IconProvider></ThemeProvider>
  </DesignContext.Provider>
}
export function useDesign() {
  const context = useContext(DesignContext)
  if (!context) throw new Error('DesignProvider is required')
  return context
}
