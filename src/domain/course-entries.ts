import { coursePeriods, MAX_WEEK, MIN_WEEK, weekdays } from './calendar'

export type CourseEntry = {
  id: string
  week: number
  day: number
  start: number
  end: number
  name: string
  room: string
  teacher: string
}

export const courseEntryKey = 'qw-md3-course-entries'
export const emptyCourseEntries: CourseEntry[] = []

export function courseEntryLabel(course: Pick<CourseEntry, 'start' | 'end'>) {
  return `第 ${course.start === course.end ? course.start : `${course.start}–${course.end}`} 节`
}

export function coursesOverlap(first: CourseEntry, second: CourseEntry) {
  return first.week === second.week && first.day === second.day && first.start <= second.end && second.start <= first.end
}

export function isCourseEntries(value: unknown): value is CourseEntry[] {
  if (!Array.isArray(value)) return false
  const entries: CourseEntry[] = []
  for (const entry of value) {
    if (!entry || typeof entry !== 'object' || typeof entry.id !== 'string' || !entry.id ||
      typeof entry.name !== 'string' || !entry.name.trim() || typeof entry.room !== 'string' || typeof entry.teacher !== 'string' ||
      !Number.isInteger(entry.week) || entry.week < MIN_WEEK || entry.week > MAX_WEEK ||
      !Number.isInteger(entry.day) || entry.day < 0 || entry.day >= weekdays.length ||
      !coursePeriods.includes(entry.start) || !coursePeriods.includes(entry.end) || entry.end < entry.start ||
      entries.some(other => other.id === entry.id || coursesOverlap(other, entry))) return false
    entries.push(entry)
  }
  return true
}
