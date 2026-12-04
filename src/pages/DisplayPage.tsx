import { Alert, GlassSettings, PageHeader, PrimaryColorPicker, Section, SelectField, Tabs, TimeZoneSelect, Toggle, Typography, WallpaperControls, useDesign } from '../design-system'
import { useState } from 'react'
import { readCalendarMode, writeCalendarMode, type CalendarMode } from '../domain/calendar'
import { WeatherLocationSettings } from './WeatherLocationSettings'

export function DisplayPage() {
  const { settings, update, storageError, resolvedTimeZone } = useDesign()
  const [calendarMode, setCalendarMode] = useState<CalendarMode>(readCalendarMode)
  const [calendarError, setCalendarError] = useState(false)
  return <div className="ds-page-stack"><PageHeader title="显示" />
    {storageError && <Alert severity="warning">{storageError}</Alert>}
    <Section title="主题与配色" icon="palette" defaultExpanded>
      <Tabs label="界面主题" value={settings.theme} onChange={value => update({ theme: value as typeof settings.theme })} options={[{ value: 'material', label: 'Material' }, { value: 'campus', label: '课间 · Campus' }]} />
      <Tabs label="外观" value={settings.mode} onChange={value => update({ mode: value as typeof settings.mode })} options={[{ value: 'system', label: '跟随系统' }, { value: 'light', label: '浅色' }, { value: 'dark', label: '深色' }]} />
      <PrimaryColorPicker value={settings.seed} onChange={seed => update({ seed })} disabled={settings.theme === 'campus'} />
      <div className="ds-page-stack">
        <Typography>材质主题</Typography>
        <Tabs label="材质主题" value={settings.glass ? 'glass' : 'classic'} onChange={value => update({ glass: value === 'glass' })} options={[{ value: 'classic', label: '经典' }, { value: 'glass', label: 'Liquid Glass' }]} />
      </div>
    </Section>
    <Section title="字体与形状" icon="display" defaultExpanded><SelectField label="字体" value={settings.font} onChange={value => update({ font: value as typeof settings.font })} options={[{ value: 'system', label: '系统无衬线' }, { value: 'rounded', label: '圆体' }, { value: 'serif', label: '衬线' }]} /><Tabs label="形状" value={settings.shape} onChange={value => update({ shape: value as typeof settings.shape })} options={[{ value: 'standard', label: '标准' }, { value: 'expressive', label: 'Expressive' }]} /></Section>
    <Section title="动态效果" icon="settings" defaultExpanded><Toggle label="界面动效" checked={settings.motion} onChange={motion => update({ motion })} /></Section>
    <WallpaperControls />
    <Section title="日历" icon="calendar"><Tabs label="日历显示" value={calendarMode} onChange={value => { const next = value as CalendarMode; setCalendarMode(next); setCalendarError(!writeCalendarMode(next)) }} options={[{ value: 'inline', label: '常驻' }, { value: 'dropdown', label: '弹出' }]} />{calendarError && <Alert severity="warning">日历设置仅在本次会话生效。</Alert>}</Section>
    <Section title="导航栏" icon="more" defaultExpanded><Typography>导航栏位置</Typography><Tabs label="导航栏位置" value={settings.navigationPosition} onChange={value => update({ navigationPosition: value as typeof settings.navigationPosition })} options={[{ value: 'bottom', label: '底部' }, { value: 'left', label: '左侧' }]} /></Section>
    <GlassSettings />
    <Section title="时区" icon="language" defaultExpanded><TimeZoneSelect value={settings.timeZone} onChange={timeZone => update({ timeZone })} /><Typography className="ds-muted">{settings.timeZone === 'system' ? '系统时区' : '当前时区'} · {resolvedTimeZone}</Typography></Section>
    <Section title="天气" icon="sun" defaultExpanded><WeatherLocationSettings /></Section>
  </div>
}
