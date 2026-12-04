import { courseDate, isDateValue, type Course } from './calendar'
import type { CourseEntry } from './course-entries'
import type { Task } from './data'
import { isTime } from './reminders'

export function dailyDigestTasks({ tasks, done, archived }: { tasks: readonly Task[]; done: readonly string[]; archived: readonly string[] }, today: string, time?: string) {
  const dueToday: Task[] = []
  const overdue: Task[] = []
  const excluded = new Set([...done, ...archived])
  const deadlines = tasks.filter(task => !excluded.has(task.id) && !task.review && task.timeKind !== 'start' && isDateValue(task.date) && task.date <= today)
    .sort((first, second) => first.date.localeCompare(second.date) || (first.time || '24:00').localeCompare(second.time || '24:00'))
  for (const task of deadlines) {
    if (task.date < today || (time && isTime(task.time) && task.time < time)) overdue.push(task)
    else dueToday.push(task)
  }
  return { dueToday, overdue }
}

export function dailyDigestCourses(entries: readonly CourseEntry[], timedCourses: readonly Course[], today: string) {
  const local = entries.filter(entry => courseDate(entry.week, entry.day) === today).sort((first, second) => first.start - second.start)[0]
  const timed = [...timedCourses].sort((first, second) => first.time.localeCompare(second.time))[0]
  return { local, timed }
}
