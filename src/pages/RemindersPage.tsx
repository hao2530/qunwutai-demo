import { useState } from 'react'
import { Alert, Button, Chip, Dialog, EmptyState, Field, Section, Toggle, Typography } from '../design-system'
import { useStored } from '../domain/preferences'
import { useTasks } from '../domain/store'

const timings = [{ value: '15', label: '提前 15 分钟' }, { value: '30', label: '提前 30 分钟' }, { value: '60', label: '提前 1 小时' }, { value: '1440', label: '提前 1 天' }, { value: '0', label: '到时提醒' }] as const
type ReminderPreferences = { enabled: boolean; timings: Record<string, boolean>; digest: boolean; digestTime: string; quiet: boolean; quietStart: string; quietEnd: string }
const initial: ReminderPreferences = { enabled: true, timings: { '0': false, '15': false, '30': true, '60': false, '1440': false }, digest: true, digestTime: '08:00', quiet: true, quietStart: '23:00', quietEnd: '07:00' }
const isTime = (value: unknown): value is string => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
function isPreferences(value: unknown): boolean {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const record = value as Record<string, unknown>
  const choices = record.timings
  return typeof record.enabled === 'boolean' && typeof record.digest === 'boolean' && typeof record.quiet === 'boolean' && isTime(record.digestTime) && isTime(record.quietStart) && isTime(record.quietEnd) && typeof choices === 'object' && choices !== null && !Array.isArray(choices) && Object.keys(choices).length === timings.length && timings.every(item => Object.hasOwn(choices, item.value) && typeof (choices as Record<string, unknown>)[item.value] === 'boolean')
}
function isQuietAt(date: Date, settings: ReminderPreferences) {
  if (!settings.quiet) return false
  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
  return settings.quietStart === settings.quietEnd || (settings.quietStart < settings.quietEnd ? time >= settings.quietStart && time < settings.quietEnd : time >= settings.quietStart || time < settings.quietEnd)
}

export default function RemindersPage() {
  const store = useTasks()
  const preferences = useStored('qw-md3-reminders', initial, isPreferences)
  const settings = preferences.value
  const [preview, setPreview] = useState<{ at: Date; text: string } | null>(null)
  const update = <Key extends keyof ReminderPreferences>(key: Key, value: ReminderPreferences[Key]) => preferences.setValue(current => ({ ...current, [key]: value }))
  const upcoming = store.tasks.filter(task => !store.done.includes(task.id) && !store.archived.includes(task.id) && !task.review && task.date && task.time).map(task => ({ task, date: new Date(`${task.date}T${task.time}:00`) })).filter(item => Number.isFinite(item.date.getTime())).sort((first, second) => first.date.getTime() - second.date.getTime())
  const enabledTimings = timings.filter(item => settings.timings[item.value])
  const nextReminders = settings.enabled ? upcoming.flatMap(({ task, date }) => enabledTimings.map(timing => ({ task, timing, date: new Date(date.getTime() - Number(timing.value) * 60000) }))).filter(item => item.date.getTime() >= Date.now()).sort((first, second) => first.date.getTime() - second.date.getTime()).slice(0, 5) : []

  function previewReminder() {
    const at = new Date()
    const task = upcoming.find(item => item.date >= at)?.task
    const text = !settings.enabled ? '事项提醒已关闭。' : !enabledTimings.length ? '请至少启用一个提醒时机。' : isQuietAt(at, settings) ? '免打扰时段 · 静音预览' : task ? `提醒预览：${task.title} · ${task.date} ${task.time}` : '提醒样例 · 暂无未来事项'
    setPreview({ at, text })
  }

  return <div className="ds-page-stack">
    <div className="ds-row-between"><Typography component="h1" variant="h5">提醒设置</Typography><Chip label="本机规则" /></div>
    {preferences.error && <Alert severity="error">{preferences.error}</Alert>}
    <Alert severity="info">本机设置 · 系统推送与后台提醒未启用</Alert>
    <Section title="事项提醒" icon="clock" defaultExpanded>
      <div className="ds-page-stack">
        <div className="ds-settings-row"><Toggle label="开启事项提醒" checked={settings.enabled} onChange={value => update('enabled', value)} /></div>
        <div className="ds-field-grid">{timings.map(timing => <Toggle key={timing.value} label={timing.label} checked={settings.timings[timing.value]} disabled={!settings.enabled} onChange={enabled => preferences.setValue(current => ({ ...current, timings: { ...current.timings, [timing.value]: enabled } }))} />)}</div>
        {settings.enabled && !enabledTimings.length && <Alert severity="warning">请至少启用一个提醒时机。</Alert>}
        <div className="ds-row-between"><Typography>系统通知通道</Typography><Chip label="未启用" /></div>
      </div>
    </Section>
    <Section title="每日摘要" icon="calendar" defaultExpanded>
      <div className="ds-page-stack"><Toggle label="开启每日摘要规则" checked={settings.digest} onChange={value => update('digest', value)} /><Field label="摘要时间（本机时区）" type="time" value={settings.digestTime} disabled={!settings.digest} onChange={event => { if (isTime(event.target.value)) update('digestTime', event.target.value) }} /></div>
    </Section>
    <Section title="免打扰" icon="moon" defaultExpanded>
      <div className="ds-page-stack">
        <Toggle label="开启免打扰" checked={settings.quiet} onChange={value => update('quiet', value)} />
        <div className="ds-field-grid"><Field label="免打扰开始时间" type="time" value={settings.quietStart} disabled={!settings.quiet} onChange={event => { if (isTime(event.target.value)) update('quietStart', event.target.value) }} /><Field label="免打扰结束时间" type="time" value={settings.quietEnd} disabled={!settings.quiet} onChange={event => { if (isTime(event.target.value)) update('quietEnd', event.target.value) }} /></div>
        {settings.quiet && <Typography className="ds-note">{settings.quietStart === settings.quietEnd ? '全天免打扰' : settings.quietStart > settings.quietEnd ? '免打扰时段跨越午夜，次日结束。' : '仅在所选时间段内免打扰。'}</Typography>}
      </div>
    </Section>
    <Section title="本机提醒预览" icon="bell" defaultExpanded>
      <div className="ds-page-stack">
        <Button variant="outlined" onClick={previewReminder}>预览本页提醒</Button>
        <Typography className="ds-muted">本机时区 · 仅规则预览</Typography>
        <div className="ds-list">{nextReminders.map(item => <div className="ds-item ds-row-between" key={`${item.task.id}:${item.timing.value}`}><div><Typography>{item.task.title}</Typography><Typography className="ds-muted">{item.date.toLocaleString('zh-CN')} · {item.timing.label}</Typography></div><Chip size="small" label={isQuietAt(item.date, settings) ? '免打扰 · 静音' : '规则预览'} /></div>)}</div>
        {!nextReminders.length && <EmptyState title={settings.enabled ? '暂无可计算的未来提醒' : '事项提醒已关闭'} />}
      </div>
    </Section>
    <Dialog open={preview !== null} title="本页提醒预览" onClose={() => setPreview(null)} actions={<Button onClick={() => setPreview(null)}>关闭</Button>}>
      <div className="ds-page-stack"><Typography>{preview?.text}</Typography><Typography className="ds-muted">{preview?.at.toLocaleTimeString('zh-CN')} · 未发送系统通知</Typography></div>
    </Dialog>
  </div>
}
