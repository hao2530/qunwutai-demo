import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  calendarModeEvent, calendarModeKey, courseDate, coursePeriodLabel, coursePeriods,
  courses, courseWeekDays, dateKey, dateLabel, dateObject, dateStamp, DEMO_DATE,
  DEMO_WEEK, isDateValue, MAX_WEEK, MIN_WEEK, monthDates, readCalendarMode,
  resolveTimeZone, shiftDate, shiftMonth, weekday, weekdays, weekStart, writeCalendarMode,
} from './calendar'
import { tasks } from './data'

describe('plain calendar dates', () => {
  it.each([
    ['2024-02-29', true],
    ['2000-02-29', true],
    ['2026-11-27', true],
    ['2026-02-29', false],
    ['1900-02-29', false],
    ['2026-04-31', false],
    ['2026-13-01', false],
    ['2026-00-01', false],
    ['2026-11-00', false],
    ['2026-1-2', false],
    ['', false],
  ])('validates %j as %s', (value, valid) => {
    expect(isDateValue(value)).toBe(valid)
  })

  it('uses UTC noon and rejects invalid dates instead of normalizing them', () => {
    const date = dateObject(DEMO_DATE)
    expect(date.toISOString()).toBe('2026-11-27T12:00:00.000Z')
    expect(dateKey(date)).toBe(DEMO_DATE)
    expect(() => dateObject('2026-02-29')).toThrow(RangeError)
    expect(() => shiftDate('invalid', 1)).toThrow(RangeError)
  })

  it('retains the demo date and shared detail labels', () => {
    expect(DEMO_DATE).toBe('2026-11-27')
    expect(dateStamp(DEMO_DATE)).toBe('11/27')
    expect(dateLabel(DEMO_DATE)).toBe('11 月 27 日')
    expect(weekday(DEMO_DATE)).toBe(4)
    expect(weekdays[weekday(DEMO_DATE)]).toBe('五')
  })

  it.each([
    ['2026-11-27', 1, '2026-11-28'],
    ['2026-11-27', -1, '2026-11-26'],
    ['2026-12-31', 1, '2027-01-01'],
    ['2027-01-01', -1, '2026-12-31'],
    ['2024-03-01', -1, '2024-02-29'],
    ['2026-02-28', 1, '2026-03-01'],
    ['2026-03-08', 1, '2026-03-09'],
    ['2026-11-01', 1, '2026-11-02'],
    ['2026-11-27', 0, '2026-11-27'],
  ])('shifts %s by %i days to %s across month, year and DST boundaries', (value, days, expected) => {
    expect(shiftDate(value, days)).toBe(expected)
    expect(shiftDate(expected, -days)).toBe(value)
  })

  it.each([
    ['2026-12', 1, '2027-01'],
    ['2027-01', -1, '2026-12'],
    ['2026-11', 0, '2026-11'],
  ])('shifts month %s by %i to %s', (month, amount, expected) => {
    expect(shiftMonth(month, amount)).toBe(expected)
  })

  it.each([
    ['2026-11', 42, '2026-10-26', '2026-12-06'],
    ['2021-02', 28, '2021-02-01', '2021-02-28'],
    ['2024-02', 35, '2024-01-29', '2024-03-03'],
  ])('builds a complete Monday-first grid for %s', (month, length, first, last) => {
    const dates = monthDates(month)
    expect(dates).toHaveLength(length)
    expect(dates[0]).toBe(first)
    expect(dates.at(-1)).toBe(last)
    expect(weekday(dates[0])).toBe(0)
    expect(weekday(dates[dates.length - 1])).toBe(6)
    expect(new Set(dates).size).toBe(length)
    dates.forEach((value, index) => expect(value).toBe(shiftDate(first, index)))
  })
})

describe('course migration baseline', () => {
  it('retains weeks 1–20 and demo week 13', () => {
    expect([MIN_WEEK, DEMO_WEEK, MAX_WEEK]).toEqual([1, 13, 20])
  })

  it.each([
    [1, '2026-08-30'],
    [13, '2026-11-22'],
    [20, '2027-01-10'],
  ])('anchors week %i on Sunday %s', (week, expected) => {
    expect(weekStart(week)).toBe(expected)
    expect(courseWeekDays).toEqual([6, 0, 1, 2, 3, 4, 5])
    courseWeekDays.forEach((day, offset) => {
      expect(courseDate(week, day)).toBe(shiftDate(expected, offset))
      expect(weekday(courseDate(week, day))).toBe(day)
    })
  })

  it('preserves all eight original courses, teachers, rooms and times', () => {
    expect(courses).toEqual([
      { id: 'c1', name: '高等数学', day: 0, slot: 0, room: '教三 · 302', teacher: '李老师', time: '08:00–09:35', kind: 'math' },
      { id: 'c2', name: '大学英语', day: 1, slot: 1, room: '教一 · 205', teacher: '陈老师', time: '10:00–11:35', kind: 'english' },
      { id: 'c3', name: '数据结构', day: 2, slot: 0, room: '教四 · A203', teacher: '张老师', time: '08:00–09:35', kind: 'code' },
      { id: 'c4', name: '离散数学', day: 3, slot: 2, room: '教三 · 401', teacher: '王老师', time: '14:00–15:35', kind: 'math' },
      { id: 'c5', name: '大学英语', day: 4, slot: 0, room: '教一 · 205', teacher: '陈老师', time: '08:00–09:35', kind: 'english' },
      { id: 'c6', name: '数据结构', day: 4, slot: 2, room: '教四 · A203', teacher: '张老师', time: '14:00–15:35', kind: 'code' },
      { id: 'c7', name: '程序设计实验', day: 1, slot: 3, room: '实验楼 · 502', teacher: '刘老师', time: '16:00–17:35', kind: 'code' },
      { id: 'c8', name: '体育', day: 2, slot: 2, room: '桂园操场', teacher: '赵老师', time: '14:00–15:35', kind: 'sport' },
    ])
    expect(new Set(courses.map(course => course.id)).size).toBe(8)
    expect(new Set(courses.map(course => `${course.day}-${course.slot}`)).size).toBe(8)
  })

  it('keeps 13 periods, two-period course blocks and empty weekends', () => {
    expect(coursePeriods).toEqual(Array.from({ length: 13 }, (_, index) => index + 1))
    courses.forEach(course => {
      const start = course.slot * 2 + 1
      expect(coursePeriods).toContain(start)
      expect(coursePeriods).toContain(start + 1)
      expect(coursePeriodLabel(course)).toBe(`第 ${start}–${start + 1} 节`)
    })
    expect(coursePeriodLabel(courses[6])).toBe('第 7–8 节')
    expect(courses.filter(course => course.day === 5 || course.day === 6)).toEqual([])
  })

  it('retains the five-item Friday timeline and equal-time course/task entries', () => {
    expect(courseDate(DEMO_WEEK, weekday(DEMO_DATE))).toBe(DEMO_DATE)
    const timeline = [
      ...courses.filter(course => course.day === weekday(DEMO_DATE)).map(course => ({ id: course.id, time: course.time.split('–')[0] })),
      ...tasks.filter(task => task.date === DEMO_DATE).map(task => ({ id: task.id, time: task.time ?? '' })),
    ].sort((first, second) => first.time.localeCompare(second.time))
    expect(timeline).toEqual([
      { id: 'c5', time: '08:00' },
      { id: 'c6', time: '14:00' },
      { id: 'meeting', time: '14:00' },
      { id: 'library', time: '20:00' },
      { id: 'report', time: '23:59' },
    ])
  })
})

describe('clock time zones', () => {
  it.each(['America/New_York', 'Asia/Shanghai', 'UTC'])('accepts %s', value => {
    expect(resolveTimeZone(value)).toBe(value)
  })

  it.each(['system', '', 'invalid-zone'])('falls back to the system time zone for %j', value => {
    expect(resolveTimeZone(value)).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC')
  })
})

describe('calendar display preferences', () => {
  afterEach(() => vi.unstubAllGlobals())

  it.each([null, '', 'invalid', 'inline', 'dropdown'])('reads the legacy raw value %j', value => {
    const getItem = vi.fn(() => value)
    vi.stubGlobal('localStorage', { getItem })
    expect(readCalendarMode()).toBe(value === 'dropdown' ? 'dropdown' : 'inline')
    expect(getItem).toHaveBeenCalledWith('pw-calendar-mode')
    expect(calendarModeKey).toBe('pw-calendar-mode')
  })

  it('defaults to inline when storage access is denied', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('denied') } })
    expect(readCalendarMode()).toBe('inline')
  })

  it.each([true, false])('broadcasts same-tab changes even when storage success is %s', saved => {
    const setItem = vi.fn(() => { if (!saved) throw new Error('denied') })
    const target = new EventTarget()
    const listener = vi.fn()
    target.addEventListener(calendarModeEvent, listener)
    vi.stubGlobal('localStorage', { setItem })
    vi.stubGlobal('window', target)
    expect(writeCalendarMode('dropdown')).toBe(saved)
    expect(setItem).toHaveBeenCalledWith(calendarModeKey, 'dropdown')
    expect(listener).toHaveBeenCalledOnce()
    expect((listener.mock.calls[0][0] as CustomEvent).detail).toBe('dropdown')
  })
})
