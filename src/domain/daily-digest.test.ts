import { describe, expect, it } from 'vitest'
import type { Course } from './calendar'
import type { CourseEntry } from './course-entries'
import { dailyDigestCourses, dailyDigestTasks } from './daily-digest'
import type { Task } from './data'

const today = '2026-11-27'

const task = (id: string, overrides: Partial<Task> = {}): Task => ({
  id, title: id, source: '手动', initials: '手动', category: '课程', received: '', due: '', date: today,
  time: '15:00', timeKind: 'deadline', sources: 1, sender: '', description: '', original: '', ...overrides,
})

describe('每日摘要', () => {
  it('将过期截止项与今日到期分开，排除非待办截止项', () => {
    const tasks = [task('仅日期', { time: undefined }), task('今日未到期'), task('今日已过时', { time: '08:00' }),
      task('昨日到期', { date: '2026-11-26', time: undefined }), task('次日到期', { date: '2026-11-28' }),
      task('待确认', { review: true }), task('仅开始', { timeKind: 'start' }), task('未定日期', { date: '' }), task('已完成'), task('已归档')]
    const state = { tasks, done: ['已完成'], archived: ['已归档'] }
    const summary = dailyDigestTasks(state, today, '12:00')
    expect(summary.dueToday.map(item => item.id)).toEqual(['今日未到期', '仅日期'])
    expect(summary.overdue.map(item => item.id)).toEqual(['昨日到期', '今日已过时'])
    expect(dailyDigestTasks(state, today).overdue.map(item => item.id)).toEqual(['昨日到期'])
  })

  it('按日期选取手动课表的首节课，并独立排序同步课程', () => {
    const course: CourseEntry = { id: '手动首节', name: '课程', week: 13, day: 4, start: 3, end: 4, room: '', teacher: '' }
    const timed: Course = { id: '同步首节', name: '课程', day: 4, slot: 0, room: '', teacher: '', kind: 'backend', time: '09:00–10:00' }
    expect(dailyDigestCourses([
      { ...course, id: '当天较晚', start: 5, end: 6 },
      { ...course, id: '其他周', week: 12, start: 1, end: 2 },
      { ...course, id: '其他天', day: 3, start: 1, end: 2 }, course,
    ], [{ ...timed, id: '同步较晚', time: '10:00–11:00' }, timed], today)).toEqual({ local: course, timed })
  })
})
