import { useEffect, useState } from 'react'
import { Alert, Button, Chip, Dialog, EmptyState, Field, PageHeader, Section, SelectField, Toggle, Typography } from '../design-system'
import type { useStored } from '../domain/preferences'
import { dailyDigestMode, isQuietAt, isTime, scheduledReminders, timedTasks, timings, type DigestMode, type ReminderPreferences } from '../domain/reminders'
import { useTasks } from '../domain/store'
import { notificationPermission, sendSystemNotification } from '../domain/system-notifications'

const digestOptions = [
  { value: 'overview', label: '完整概览', detail: '显示首节课、今日到期和已逾期事项。' },
  { value: 'deadlines', label: '仅截止事项', detail: '只显示今日到期和已逾期事项。' },
  { value: 'off', label: '不显示' },
] satisfies { value: DigestMode; label: string; detail?: string }[]

export default function RemindersPage({ preferences }: { preferences: ReturnType<typeof useStored<ReminderPreferences>> }) {
  const store = useTasks()
  const settings = preferences.value
  const digestMode = dailyDigestMode(settings)
  const [preview, setPreview] = useState<{ at: Date; text: string } | null>(null)
  const update = <Key extends keyof ReminderPreferences>(key: Key, value: ReminderPreferences[Key]) => preferences.setValue(current => ({ ...current, [key]: value }))
  const upcoming = timedTasks(store)
  const enabledTimings = timings.filter(item => settings.timings[item.value])
  const nextReminders = scheduledReminders(upcoming, settings).filter(item => item.date.getTime() >= Date.now()).slice(0, 5)

  function previewReminder() {
    const at = new Date()
    const task = upcoming.find(item => item.date >= at)?.task
    const text = !settings.enabled ? '事项提醒已关闭。' : !enabledTimings.length ? '请至少启用一个提醒时机。' : isQuietAt(at, settings) ? '免打扰时段 · 静音预览' : task ? `提醒预览：${task.title} · ${task.date} ${task.time}` : '提醒样例 · 暂无未来事项'
    setPreview({ at, text })
  }

  return <div className="ds-page-stack">
    <PageHeader title="提醒设置"><Chip label="本机规则" /></PageHeader>
    {preferences.error && <Alert severity="error">{preferences.error}</Alert>}
    <Section title="事项提醒" icon="clock" defaultExpanded>
      <div className="ds-page-stack">
        <div className="ds-settings-row"><Toggle label="开启事项提醒" checked={settings.enabled} onChange={value => update('enabled', value)} /></div>
        <div className="ds-field-grid">{timings.map(timing => <Toggle key={timing.value} label={timing.label} checked={settings.timings[timing.value]} disabled={!settings.enabled} onChange={enabled => preferences.setValue(current => ({ ...current, timings: { ...current.timings, [timing.value]: enabled } }))} />)}</div>
        {settings.enabled && !enabledTimings.length && <Alert severity="warning">请至少启用一个提醒时机。</Alert>}
        <SystemNotificationChannel enabled={Boolean(settings.system)} onChange={value => update('system', value)} />
      </div>
    </Section>
    <Section title="每日摘要" icon="calendar" defaultExpanded>
      <div className="ds-page-stack">
        <SelectField label="摘要方案" value={digestMode} options={digestOptions} onChange={value => {
          if (value === 'off') update('digest', false)
          else if (value === 'overview' || value === 'deadlines') preferences.setValue(current => ({ ...current, digest: true, digestMode: value }))
        }} />
        {digestMode !== 'off' && <Typography variant="body2" className="ds-muted">{digestOptions.find(option => option.value === digestMode)?.detail}仅在「今天」页显示，不发送通知。</Typography>}
      </div>
    </Section>
    <Section title="免打扰" icon="moon" defaultExpanded>
      <div className="ds-page-stack">
        <Toggle label="开启免打扰" checked={settings.quiet} onChange={value => update('quiet', value)} />
        <div className="ds-field-grid"><Field label="免打扰开始时间" type="time" value={settings.quietStart} disabled={!settings.quiet} onChange={event => { if (isTime(event.target.value)) update('quietStart', event.target.value) }} /><Field label="免打扰结束时间" type="time" value={settings.quietEnd} disabled={!settings.quiet} onChange={event => { if (isTime(event.target.value)) update('quietEnd', event.target.value) }} /></div>
        {settings.quiet && settings.quietStart <= settings.quietEnd && <Typography variant="body2" className="ds-muted">{settings.quietStart === settings.quietEnd ? '全天免打扰' : '仅在所选时间段内免打扰。'}</Typography>}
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

function SystemNotificationChannel({ enabled, onChange }: { enabled: boolean; onChange: (enabled: boolean) => void }) {
  const [permission, setPermission] = useState(notificationPermission)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ text: string; severity: 'warning' | 'info' | 'error' } | null>(null)

  useEffect(() => {
    const refresh = () => setPermission(notificationPermission())
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    let subscription: PermissionStatus | undefined
    let disposed = false
    if (notificationPermission() !== 'unsupported') navigator.permissions?.query({ name: 'notifications' }).then(result => {
      if (disposed) return
      subscription = result
      refresh()
      subscription.addEventListener('change', refresh)
    }).catch(() => {})
    return () => {
      disposed = true
      subscription?.removeEventListener('change', refresh)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  async function runNotification(action: 'enable' | 'test') {
    setBusy(true)
    setFeedback(null)
    try {
      const current = notificationPermission()
      const result = current === 'default' ? await Notification.requestPermission() : current
      setPermission(result)
      if (result !== 'granted') {
        setFeedback({ text: result === 'denied' ? '通知权限已拒绝。请在浏览器的站点设置中允许通知。' : result === 'unsupported' ? '当前环境不支持系统通知。请换用支持通知的浏览器。' : '尚未授权，操作未完成。', severity: 'warning' })
        return
      }
      if (action === 'enable') {
        onChange(true)
        return
      }
      const options = { body: '这是一条手动发送的测试通知。', tag: 'qw-reminder-test', renotify: true }
      await sendSystemNotification('群务台 · 测试通知', options)
      setFeedback({ text: '浏览器已受理测试通知。若未看到横幅，请检查通知中心、浏览器的系统通知权限和系统勿扰。', severity: 'info' })
    } catch {
      setFeedback({ text: action === 'test' ? '测试通知未发送。请检查站点通知权限，或在外部浏览器打开本页后重试。' : '无法申请通知权限，请检查浏览器设置。', severity: 'error' })
    }
    finally { setBusy(false) }
  }

  const status = permission === 'unsupported' ? '当前环境不支持' : permission === 'denied' ? '权限已拒绝' : permission === 'default' ? '未授权' : enabled ? '已启用' : '已关闭'
  return <div className="ds-page-stack">
    <div className="ds-row-between"><Typography component="h3" variant="h3">系统通知通道</Typography><Chip label={status} /></div>
    {permission === 'denied' && !feedback && <Typography variant="body2">请在浏览器的站点设置中允许通知，再返回本页。</Typography>}
    {permission === 'unsupported' && !feedback && <Typography variant="body2">请使用支持系统通知的浏览器，并通过 HTTPS 或本机地址访问。</Typography>}
    {permission !== 'unsupported' && <div className="ds-row-between">
      {permission === 'default' && <Button variant="outlined" onClick={() => void runNotification('enable')} disabled={busy}>授权并启用</Button>}
      {permission === 'granted' && <Toggle label="发送系统通知" checked={enabled} onChange={onChange} />}
      <Button variant="outlined" onClick={() => void runNotification('test')} disabled={busy}>发送测试通知</Button>
    </div>}
    {(busy || feedback) && <Alert severity={feedback?.severity ?? 'info'}>{busy ? '正在处理通知请求…' : feedback?.text}</Alert>}
  </div>
}
