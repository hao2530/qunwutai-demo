import { useState, type CSSProperties } from 'react'

const storageKey = 'pw-transparency'
const defaultTransparency = 100

function readTransparency() {
  try {
    const stored = localStorage.getItem(storageKey)
    if (stored === null || stored.trim() === '') return defaultTransparency
    const value = Number(stored)
    return Number.isFinite(value) && value >= 0 && value <= 100 ? Math.round(value) : defaultTransparency
  } catch { return defaultTransparency }
}

export function useTransparency() {
  const [value, setValue] = useState(readTransparency)
  const [storageNotice, setStorageNotice] = useState('')
  function change(value: number) {
    if (!Number.isFinite(value)) return
    const next = Math.max(0, Math.min(100, Math.round(value)))
    setValue(next)
    try { localStorage.setItem(storageKey, String(next)); setStorageNotice('') } catch {
      setStorageNotice('透明度已应用，但无法保存。请允许浏览器存储后重试。')
    }
  }
  return { value, change, storageNotice }
}

export function TransparencySettings({ settings, disabled }: { settings: ReturnType<typeof useTransparency>; disabled: boolean }) {
  const value = disabled ? 0 : settings.value
  return <div className="pw-transparency-settings">
    <div className="pw-transparency-label"><label htmlFor="pw-transparency">透明度</label><output htmlFor="pw-transparency">{value}%</output></div>
    <input id="pw-transparency" type="range" min={0} max={100} step={1} value={value} disabled={disabled} style={{ '--pw-range-progress': `${value}%` } as CSSProperties} onChange={event => settings.change(event.currentTarget.valueAsNumber)} aria-valuetext={`${value}%`} />
    {settings.storageNotice && <p className="pw-error" role="status">{settings.storageNotice}</p>}
  </div>
}
