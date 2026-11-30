import { useEffect, useMemo, useState } from 'react'

const storageKey = 'pw-time-zone'
const commonTimeZones = [
  { value: 'Asia/Shanghai', label: '中国标准时间 · 上海' },
  { value: 'Asia/Hong_Kong', label: '香港' },
  { value: 'Asia/Tokyo', label: '日本 · 东京' },
  { value: 'Asia/Singapore', label: '新加坡' },
  { value: 'Asia/Kolkata', label: '印度 · 加尔各答' },
  { value: 'Europe/London', label: '英国 · 伦敦' },
  { value: 'Europe/Paris', label: '法国 · 巴黎' },
  { value: 'America/New_York', label: '美国东部 · 纽约' },
  { value: 'America/Los_Angeles', label: '美国西部 · 洛杉矶' },
  { value: 'Australia/Sydney', label: '澳大利亚 · 悉尼' },
  { value: 'UTC', label: '协调世界时 · UTC' },
]

function validTimeZone(value: string) {
  try { new Intl.DateTimeFormat('zh-CN', { timeZone: value }); return true } catch { return false }
}

function readTimeZone() {
  try {
    const stored = localStorage.getItem(storageKey)
    return stored && validTimeZone(stored) ? stored : 'system'
  } catch { return 'system' }
}

function supportedTimeZones() {
  try { return Intl.supportedValuesOf('timeZone') } catch { return commonTimeZones.map(zone => zone.value) }
}

const allTimeZones = supportedTimeZones()

export function useTimeZone() {
  const [timeZone, setTimeZone] = useState(readTimeZone)
  const [storageNotice, setStorageNotice] = useState('')
  const systemTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  const resolvedTimeZone = timeZone === 'system' ? systemTimeZone : timeZone
  const formatter = useMemo(() => new Intl.DateTimeFormat('zh-CN', {
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: resolvedTimeZone,
  }), [resolvedTimeZone])

  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === storageKey || event.key === null) setTimeZone(readTimeZone())
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  function changeTimeZone(value: string) {
    if (value !== 'system' && !validTimeZone(value)) return
    setTimeZone(value)
    try { localStorage.setItem(storageKey, value); setStorageNotice('') } catch {
      setStorageNotice('当前浏览器无法保存，设置仅在本次使用期间生效。')
    }
  }

  return { timeZone, resolvedTimeZone, systemTimeZone, formatter, changeTimeZone, storageNotice }
}

export function TimeZoneSettings({ settings }: { settings: ReturnType<typeof useTimeZone> }) {
  const common = commonTimeZones.filter(zone => validTimeZone(zone.value))
  const other = allTimeZones.filter(zone => !common.some(item => item.value === zone))
  const extra = settings.timeZone !== 'system' && !common.some(zone => zone.value === settings.timeZone) && !other.includes(settings.timeZone)
  return <div className="pw-time-zone-settings">
    <div className="pw-time-zone-row">
      <label htmlFor="pw-time-zone">时区</label>
      <select id="pw-time-zone" value={settings.timeZone} onChange={event => settings.changeTimeZone(event.target.value)}>
        <option value="system">跟随系统（{settings.systemTimeZone}）</option>
        <optgroup label="常用时区">{common.map(zone => <option key={zone.value} value={zone.value}>{zone.label}（{zone.value}）</option>)}</optgroup>
        {other.length > 0 && <optgroup label="其他时区">{other.map(zone => <option key={zone} value={zone}>{zone.replaceAll('_', ' ')}</option>)}</optgroup>}
        {extra && <option value={settings.timeZone}>{settings.timeZone}</option>}
      </select>
    </div>
    {settings.storageNotice && <p className="pw-setting-hint" role="status">{settings.storageNotice}</p>}
  </div>
}
