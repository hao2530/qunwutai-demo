import type { Task } from './data'

export const timings = [{ value: '15', label: '提前 15 分钟' }, { value: '30', label: '提前 30 分钟' }, { value: '60', label: '提前 1 小时' }, { value: '1440', label: '提前 1 天' }, { value: '0', label: '到时提醒' }] as const
export type DigestMode = 'overview' | 'deadlines' | 'off'
export type ReminderPreferences = { enabled: boolean; timings: Record<string, boolean>; digest: boolean; digestMode?: Exclude<DigestMode, 'off'>; digestTime: string; quiet: boolean; quietStart: string; quietEnd: string; system?: boolean }
export const reminderKey = 'qw-md3-reminders'
export const initialReminders: ReminderPreferences = { enabled: true, timings: { '0': false, '15': false, '30': true, '60': false, '1440': false }, digest: true, digestTime: '08:00', quiet: true, quietStart: '23:00', quietEnd: '07:00', system: false }
export const isTime = (value: unknown): value is string => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)

export function dailyDigestMode(settings: ReminderPreferences): DigestMode {
  return settings.digest ? settings.digestMode ?? 'overview' : 'off'
}

export function isReminderPreferences(value: unknown): boolean {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const record = value as Record<string, unknown>
  const choices = record.timings
  return typeof record.enabled === 'boolean' && typeof record.digest === 'boolean' && typeof record.quiet === 'boolean' &&
    (record.digestMode === undefined || record.digestMode === 'overview' || record.digestMode === 'deadlines') &&
    (record.system === undefined || typeof record.system === 'boolean') && isTime(record.digestTime) && isTime(record.quietStart) && isTime(record.quietEnd) &&
    typeof choices === 'object' && choices !== null && !Array.isArray(choices) && Object.keys(choices).length === timings.length &&
    timings.every(item => Object.hasOwn(choices, item.value) && typeof (choices as Record<string, unknown>)[item.value] === 'boolean')
}

export function isQuietAt(date: Date, settings: ReminderPreferences) {
  if (!settings.quiet) return false
  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
  return settings.quietStart === settings.quietEnd || (settings.quietStart < settings.quietEnd ? time >= settings.quietStart && time < settings.quietEnd : time >= settings.quietStart || time < settings.quietEnd)
}

type TaskState = { tasks: readonly Task[]; done: readonly string[]; archived: readonly string[] }

export function timedTasks({ tasks, done, archived }: TaskState) {
  return tasks.filter(task => !done.includes(task.id) && !archived.includes(task.id) && !task.review && task.date && isTime(task.time))
    .map(task => ({ task, date: new Date(`${task.date}T${task.time}:00`) }))
    .filter(item => Number.isFinite(item.date.getTime())).sort((first, second) => first.date.getTime() - second.date.getTime())
}

export function scheduledReminders(tasks: ReturnType<typeof timedTasks>, settings: ReminderPreferences) {
  if (!settings.enabled) return []
  const enabled = timings.filter(item => settings.timings[item.value])
  return tasks.flatMap(({ task, date }) => enabled.map(timing => {
    const at = date.getTime() - Number(timing.value) * 60000
    return { task, timing, date: new Date(at), tag: `qw-task:${task.id}:${at}:${timing.value}` }
  })).sort((first, second) => first.date.getTime() - second.date.getTime())
}
