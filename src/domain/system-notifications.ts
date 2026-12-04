import { useEffect, useRef } from 'react'
import { isQuietAt, scheduledReminders, timedTasks, type ReminderPreferences } from './reminders'

export function notificationPermission(): NotificationPermission | 'unsupported' {
  if (!window.isSecureContext || !('Notification' in window) || !('serviceWorker' in navigator)) return 'unsupported'
  return Notification.permission
}

const workerUrl = new URL(`${import.meta.env.BASE_URL}reminder-notifications/worker.js`, document.baseURI)
let workerRegistration: Promise<ServiceWorkerRegistration> | undefined

async function registerWorker() {
  const registration = await navigator.serviceWorker.register(workerUrl)
  if (registration.active?.state === 'activated') return registration
  const worker = registration.installing ?? registration.waiting ?? registration.active
  if (!worker) throw new Error('通知服务未启动')
  await new Promise<void>((resolve, reject) => {
    function finish(error?: Error) {
      window.clearTimeout(timeout)
      worker?.removeEventListener('statechange', check)
      if (error) reject(error)
      else resolve()
    }
    function check() {
      if (worker?.state === 'activated') finish()
      if (worker?.state === 'redundant') finish(new Error('通知服务无法启动'))
    }
    const timeout = window.setTimeout(() => finish(new Error('通知服务启动超时')), 5000)
    worker.addEventListener('statechange', check)
    check()
  })
  return registration
}

export async function sendSystemNotification(title: string, options: NotificationOptions) {
  if (notificationPermission() !== 'granted') throw new Error('未授权系统通知')
  workerRegistration ??= registerWorker().catch(error => { workerRegistration = undefined; throw error })
  const registration = await workerRegistration
  await registration.showNotification(title, options)
}

const deliveryKey = 'qw-md3-reminder-deliveries'
const deliveryWindow = 60_000

function claimDelivery(tag: string, now: number) {
  try {
    const records = Object.entries(JSON.parse(localStorage.getItem(deliveryKey) ?? '{}') as Record<string, number>)
    if (records.some(([key]) => key === tag)) return false
    localStorage.setItem(deliveryKey, JSON.stringify(Object.fromEntries([...records.filter(([, at]) => at > now - 86_400_000), [tag, now]])))
  } catch {}
  return true
}

export function useSystemReminders(store: Parameters<typeof timedTasks>[0], settings: ReminderPreferences) {
  const candidates = useRef<ReturnType<typeof scheduledReminders>>([])
  const seen = useRef(new Map<string, number>())
  candidates.current = settings.system ? scheduledReminders(timedTasks(store), settings) : []
  useEffect(() => {
    if (!settings.system || !settings.enabled) return
    function check() {
      const now = Date.now()
      if (notificationPermission() !== 'granted' || isQuietAt(new Date(now), settings)) return
      for (const [tag, at] of seen.current) if (at <= now - deliveryWindow) seen.current.delete(tag)
      for (const { task, timing, date, tag } of candidates.current) {
        const at = date.getTime()
        if (at > now) break
        if (at <= now - deliveryWindow || isQuietAt(date, settings) || seen.current.has(tag)) continue
        seen.current.set(tag, at)
        if (claimDelivery(tag, now)) void sendSystemNotification(task.title, { body: `${timing.label} · ${task.date} ${task.time}`, tag }).catch(() => {})
      }
    }
    check()
    const interval = window.setInterval(check, 5000)
    window.addEventListener('focus', check)
    document.addEventListener('visibilitychange', check)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', check)
      document.removeEventListener('visibilitychange', check)
    }
  }, [settings])
}
