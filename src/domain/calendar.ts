export type Course = {
  id: string
  name: string
  day: number
  slot: number
  room: string
  teacher: string
  time: string
  kind: string
}

export type CalendarMode = 'inline' | 'dropdown'

export const DEMO_DATE = '2026-11-27'
export const DEMO_WEEK = 13
export const MIN_WEEK = 1
export const MAX_WEEK = 20
export const calendarModeKey = 'pw-calendar-mode'
export const calendarModeEvent = 'qw-calendar-mode-change'
export const weekdays = ['一', '二', '三', '四', '五', '六', '日'] as const
export const courseWeekDays = [6, 0, 1, 2, 3, 4, 5] as const
export const coursePeriods = Array.from({ length: 13 }, (_, index) => index + 1)

export const courses: Course[] = [
  { id: 'c1', name: '高等数学', day: 0, slot: 0, room: '教三 · 302', teacher: '李老师', time: '08:00–09:35', kind: 'math' },
  { id: 'c2', name: '大学英语', day: 1, slot: 1, room: '教一 · 205', teacher: '陈老师', time: '10:00–11:35', kind: 'english' },
  { id: 'c3', name: '数据结构', day: 2, slot: 0, room: '教四 · A203', teacher: '张老师', time: '08:00–09:35', kind: 'code' },
  { id: 'c4', name: '离散数学', day: 3, slot: 2, room: '教三 · 401', teacher: '王老师', time: '14:00–15:35', kind: 'math' },
  { id: 'c5', name: '大学英语', day: 4, slot: 0, room: '教一 · 205', teacher: '陈老师', time: '08:00–09:35', kind: 'english' },
  { id: 'c6', name: '数据结构', day: 4, slot: 2, room: '教四 · A203', teacher: '张老师', time: '14:00–15:35', kind: 'code' },
  { id: 'c7', name: '程序设计实验', day: 1, slot: 3, room: '实验楼 · 502', teacher: '刘老师', time: '16:00–17:35', kind: 'code' },
  { id: 'c8', name: '体育', day: 2, slot: 2, room: '桂园操场', teacher: '赵老师', time: '14:00–15:35', kind: 'sport' },
]

export function dateKey(value: Date) {
  return `${String(value.getUTCFullYear()).padStart(4, '0')}-${String(value.getUTCMonth() + 1).padStart(2, '0')}-${String(value.getUTCDate()).padStart(2, '0')}`
}

export function isDateValue(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T12:00:00Z`)
  return Number.isFinite(parsed.getTime()) && dateKey(parsed) === value
}

export function dateObject(value: string) {
  if (!isDateValue(value)) throw new RangeError(`无效日期：${value}`)
  return new Date(`${value}T12:00:00Z`)
}

export function shiftDate(value: string, days: number) {
  const date = dateObject(value)
  date.setUTCDate(date.getUTCDate() + days)
  return dateKey(date)
}

export function dateLabel(value: string) {
  const date = dateObject(value)
  return `${date.getUTCMonth() + 1} 月 ${date.getUTCDate()} 日`
}

export function dateStamp(value: string) {
  const date = dateObject(value)
  return `${date.getUTCMonth() + 1}/${date.getUTCDate()}`
}

export function weekday(value: string) {
  return (dateObject(value).getUTCDay() + 6) % 7
}

export function shiftMonth(month: string, amount: number) {
  const date = dateObject(`${month}-01`)
  date.setUTCMonth(date.getUTCMonth() + amount)
  return dateKey(date).slice(0, 7)
}

export function monthDates(month: string) {
  const first = `${month}-01`
  const offset = weekday(first)
  const nextMonth = shiftMonth(month, 1)
  const length = dateObject(shiftDate(`${nextMonth}-01`, -1)).getUTCDate()
  return Array.from({ length: Math.ceil((offset + length) / 7) * 7 }, (_, index) => shiftDate(first, index - offset))
}

export function weekStart(week: number) {
  return shiftDate('2026-11-22', (week - DEMO_WEEK) * 7)
}

export function courseDate(week: number, day: number) {
  return shiftDate(weekStart(week), (day + 1) % 7)
}

export function coursePeriodLabel(course: Course) {
  return `第 ${course.slot * 2 + 1}–${course.slot * 2 + 2} 节`
}

export function resolveTimeZone(value: string) {
  if (value && value !== 'system') {
    try {
      new Intl.DateTimeFormat('zh-CN', { timeZone: value })
      return value
    } catch {}
  }
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}

export function readCalendarMode(): CalendarMode {
  try { return localStorage.getItem(calendarModeKey) === 'dropdown' ? 'dropdown' : 'inline' } catch { return 'inline' }
}

export function writeCalendarMode(mode: CalendarMode) {
  let saved = true
  try { localStorage.setItem(calendarModeKey, mode) } catch { saved = false }
  window.dispatchEvent(new CustomEvent<CalendarMode>(calendarModeEvent, { detail: mode }))
  return saved
}
