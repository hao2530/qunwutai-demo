import { Alert, Button, Field, Range, Section, SelectField, Tabs, Toggle, Typography, WallpaperControls, useDesign } from '../design-system'
import { useState } from 'react'
import { readCalendarMode, writeCalendarMode, type CalendarMode } from '../domain/calendar'

const seeds = [{ value: '#486747', label: '苔绿' }, { value: '#455d92', label: '靛蓝' }, { value: '#80515d', label: '莓红' }, { value: '#765b36', label: '琥珀' }]
function timeZoneOptions() {
  const zones = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : ['Asia/Shanghai', 'Asia/Tokyo', 'Europe/London', 'America/New_York', 'America/Los_Angeles', 'UTC']
  return [{ value: 'system', label: '跟随系统' }, ...[...new Set(['UTC', ...zones])].map(value => ({ value, label: value.replaceAll('_', ' ') }))]
}
const zones = timeZoneOptions()
export function DisplayPage() {
  const { settings, update, storageError, reducedTransparency, resolvedTimeZone } = useDesign()
  const [customSeed, setCustomSeed] = useState(settings.seed)
  const [invalidSeed, setInvalidSeed] = useState(false)
  const [calendarMode, setCalendarMode] = useState<CalendarMode>(readCalendarMode)
  const [calendarError, setCalendarError] = useState(false)
  return <div className="ds-page-stack"><Typography component="h1" variant="h1">显示</Typography>
    {storageError && <Alert severity="warning">{storageError}</Alert>}
    <Section title="主题与配色" icon="palette" defaultExpanded>
      <Tabs label="外观" value={settings.mode} onChange={value => update({ mode: value as typeof settings.mode })} options={[{ value: 'system', label: '跟随系统' }, { value: 'light', label: '浅色' }, { value: 'dark', label: '深色' }]} />
      <SelectField label="主色" value={seeds.some(seed => seed.value === settings.seed) ? settings.seed : 'custom'} onChange={value => { if (value !== 'custom') { update({ seed: value }); setCustomSeed(value) } }} options={[...seeds, { value: 'custom', label: '自定义' }]} />
      <div className="ds-row"><Field label="自定义主色" value={customSeed} error={invalidSeed} helperText={invalidSeed ? '请输入 #RRGGBB 格式的颜色' : undefined} onChange={event => { setCustomSeed(event.target.value); setInvalidSeed(false) }} /><Button variant="outlined" onClick={() => { const valid = /^#[\da-f]{6}$/i.test(customSeed); setInvalidSeed(!valid); if (valid) update({ seed: customSeed }) }}>应用</Button></div>
    </Section>
    <Section title="字体与形状" icon="display" defaultExpanded><SelectField label="字体" value={settings.font} onChange={value => update({ font: value as typeof settings.font })} options={[{ value: 'system', label: '系统无衬线' }, { value: 'rounded', label: '圆体' }, { value: 'serif', label: '衬线' }]} /><Tabs label="形状" value={settings.shape} onChange={value => update({ shape: value as typeof settings.shape })} options={[{ value: 'standard', label: '标准' }, { value: 'expressive', label: 'Expressive' }]} /></Section>
    <WallpaperControls />
    <Section title="日历" icon="calendar"><Tabs label="日历显示" value={calendarMode} onChange={value => { const next = value as CalendarMode; setCalendarMode(next); setCalendarError(!writeCalendarMode(next)) }} options={[{ value: 'inline', label: '常驻' }, { value: 'dropdown', label: '弹出' }]} />{calendarError && <Alert severity="warning">日历设置仅在本次会话生效。</Alert>}</Section>
    <Section title="底部导航" icon="more" defaultExpanded><Toggle label="Liquid Glass" checked={settings.glass} onChange={glass => update({ glass })} /><Range label="透明度" value={settings.transparency} onChange={transparency => update({ transparency })} disabled={!settings.glass || reducedTransparency} />{reducedTransparency && <Alert severity="info">系统已启用减少透明度，导航使用不透明背景。</Alert>}</Section>
    <Section title="时区" icon="language" defaultExpanded><SelectField label="时区" value={settings.timeZone} onChange={timeZone => update({ timeZone })} options={zones.some(zone => zone.value === settings.timeZone) ? zones : [...zones, { value: settings.timeZone, label: settings.timeZone }]} /><Typography className="ds-muted">{settings.timeZone === 'system' ? '系统时区' : '当前时区'} · {resolvedTimeZone}</Typography></Section>
  </div>
}
