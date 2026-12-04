import { useEffect, useMemo, useState } from 'react'
import { Button, Chip, Dialog, EmptyState, Icon, IconButton, PageHeader, Surface, Typography, useDesign } from '../design-system'
import { calendarModeEvent, calendarModeKey, coursePeriodLabel, courses, dateLabel, dateObject, dateStamp, isDateValue, monthDates, readCalendarMode, resolveTimeZone, shiftDate, shiftMonth, weekday, weekdays, type CalendarMode, type Course } from '../domain/calendar'
import type { Task } from '../domain/data'
import { useBackend } from '../domain/BackendProvider'
import { courseEntryKey, courseEntryLabel, emptyCourseEntries, isCourseEntries, type CourseEntry } from '../domain/course-entries'
import { dailyDigestCourses, dailyDigestTasks } from '../domain/daily-digest'
import { useStored } from '../domain/preferences'
import type { DigestMode } from '../domain/reminders'
import { useTasks } from '../domain/store'
import { useForecast, useWeatherLocation } from '../domain/useWeather'
import { temperatureLabel } from '../domain/weather'
import { ProfileEntry } from './ProfileEntry'

type Props = { timeZone: string; digestMode: DigestMode; onSelectTask: (task: Task) => void }
type CourseDetail = Course | CourseEntry
type TimelineEntry = { kind: 'course'; course: Course; time: string } | { kind: 'task'; task: Task; time: string }

function DigestTasks({ label, tasks, overdue = false, onSelectTask }: { label: string; tasks: Task[]; overdue?: boolean; onSelectTask: Props['onSelectTask'] }) {
  return <section className="ds-digest-group" aria-label={label}>
    <Typography component="h3" variant="body2">{label} · {tasks.length} 项</Typography>
    {tasks.length > 0 ? <ul className="ds-digest-list">{tasks.map(task => <li key={task.id}>
      <Button variant="text" className="ds-digest-link" aria-haspopup="dialog" onClick={() => onSelectTask(task)}>
        <Typography component="span" variant="body2">{task.title}</Typography>
        <Typography component="span" variant="caption">{overdue ? `${dateLabel(task.date)} · ` : ''}{task.time ? `${task.time} 截止` : '未设截止时间'}</Typography>
      </Button>
    </li>)}</ul> : <Typography variant="caption">无{overdue ? '逾期事项' : '到期事项'}</Typography>}
  </section>
}

function MonthCalendar({ date, tasks, today, onChange, autoFocus = false }: { date: string; tasks: Task[]; today: string; onChange: (value: string) => void; autoFocus?: boolean }) {
  const [month, setMonth] = useState(date.slice(0, 7))
  useEffect(() => setMonth(date.slice(0, 7)), [date])
  const first = dateObject(`${month}-01`)
  return <div className="ds-page-stack ds-month-calendar">
    <div className="ds-row-between">
      <Typography component="h2" variant="h2" aria-live="polite">{first.getUTCFullYear()} 年 {first.getUTCMonth() + 1} 月</Typography>
      <div className="ds-actions">
        <IconButton label="上个月" icon="back" onClick={() => setMonth(shiftMonth(month, -1))} />
        <IconButton label="下个月" icon="forward" onClick={() => setMonth(shiftMonth(month, 1))} />
      </div>
    </div>
    <div className="ds-calendar-grid" role="group" aria-label="选择日程日期">
      {weekdays.map(day => <Typography key={day} component="span" variant="caption" aria-hidden="true">{day}</Typography>)}
      {monthDates(month).map(value => <Button key={value} variant="text" className={`ds-calendar-day${value.slice(0, 7) !== month ? ' is-outside' : ''}`} aria-description={`${value}，${dateLabel(value)}，星期${weekdays[weekday(value)]}日程`} aria-pressed={date === value} aria-current={value === today ? 'date' : undefined} autoFocus={autoFocus && value === date} onClick={() => onChange(value)}>
        {dateObject(value).getUTCDate()}
        {(tasks.some(task => task.date === value) || courses.some(course => course.day === weekday(value))) && <span className="ds-calendar-dot" aria-hidden="true" />}
      </Button>)}
    </div>
    <Button onClick={() => onChange(today)}>回到今天</Button>
  </div>
}

export function SchedulePage({ timeZone, digestMode, onSelectTask }: Props) {
  const store = useTasks()
  const backend = useBackend()
  const { value: courseEntries } = useStored(courseEntryKey, emptyCourseEntries, isCourseEntries)
  const { glassRegions } = useDesign()
  const today = backend.today
  const { value: weatherLocation } = useWeatherLocation()
  const { weather, failed: weatherFailed, retry: retryWeather } = useForecast(weatherLocation)
  const weatherStatus = weatherFailed ? '天气暂不可用' : '正在加载天气…'
  const [date, setDate] = useState(today)
  const [calendarMode, setCalendarMode] = useState<CalendarMode>(readCalendarMode)
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [weatherOpen, setWeatherOpen] = useState(false)
  const [selectedCourse, setSelectedCourse] = useState<CourseDetail | null>(null)
  const [now, setNow] = useState(() => new Date())
  const resolvedTimeZone = resolveTimeZone(timeZone)
  const formatter = useMemo(() => new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: resolvedTimeZone }), [resolvedTimeZone])
  const clockTime = formatter.format(now)
  const clockDate = now.toLocaleDateString('sv-SE', { timeZone: resolvedTimeZone })
  const activeTasks = store.tasks.filter(task => !store.archived.includes(task.id))
  const urgentTask = activeTasks.filter(task => !store.done.includes(task.id) && task.date && task.time && !task.review)
    .sort((first, second) => `${first.date} ${first.time}`.localeCompare(`${second.date} ${second.time}`)).find(task => task.date <= today)
  const backendCourses: Course[] = backend.state?.day === date ? (backend.state.classes ?? []).map(item => ({
    id: `class-${item.start}`, name: item.title, day: weekday(date), slot: 0, room: item.location ?? '', teacher: '', kind: 'backend',
    time: `${item.start.slice(11, 16)}–${item.end.slice(11, 16)}`,
  })) : []
  const digestVisible = digestMode !== 'off' && date === today
  const digestTasks = digestVisible ? dailyDigestTasks(store, today, clockDate === today ? clockTime : undefined) : null
  const digestCourses = digestVisible && digestMode === 'overview' ? dailyDigestCourses(courseEntries, [...backendCourses, ...courses.filter(course => course.day === weekday(today))], today) : null
  const firstCourses = [digestCourses?.local, digestCourses?.timed].filter((course): course is CourseDetail => Boolean(course))
  const timeline: TimelineEntry[] = [
    ...[...courses.filter(course => course.day === weekday(date)), ...backendCourses].map(course => ({ kind: 'course' as const, course, time: course.time.split('–')[0] })),
    ...activeTasks.filter(task => task.date === date).map(task => ({ kind: 'task' as const, task, time: task.review ? '' : task.time ?? '' })),
  ].sort((first, second) => (first.time || '99:99').localeCompare(second.time || '99:99'))
  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 30000)
    return () => window.clearInterval(interval)
  }, [])

  useEffect(() => { setDate(today) }, [today])

  useEffect(() => {
    const syncStorage = (event: StorageEvent) => {
      if (event.key === calendarModeKey || event.key === null) { setCalendarMode(readCalendarMode()); setCalendarOpen(false) }
    }
    const syncMode = (event: Event) => {
      const next = (event as CustomEvent<CalendarMode>).detail
      if (next === 'inline' || next === 'dropdown') { setCalendarMode(next); setCalendarOpen(false) }
    }
    window.addEventListener('storage', syncStorage)
    window.addEventListener(calendarModeEvent, syncMode)
    return () => { window.removeEventListener('storage', syncStorage); window.removeEventListener(calendarModeEvent, syncMode) }
  }, [])

  function changeDate(value: string) {
    if (!isDateValue(value)) return
    setDate(value)
    setCalendarOpen(false)
    setSelectedCourse(null)
  }

  return <div className="ds-page-stack ds-schedule-page">
    <ProfileEntry />
    <PageHeader title={date === today ? '今天' : '日程'}>
      <div className="ds-actions" role="group" aria-label="日程日期">
        <IconButton label="前一天" icon="back" onClick={() => changeDate(shiftDate(date, -1))} />
        <IconButton label="后一天" icon="forward" onClick={() => changeDate(shiftDate(date, 1))} />
        <IconButton label="展开日历" icon="calendar" aria-haspopup="dialog" aria-expanded={calendarOpen} onClick={() => setCalendarOpen(true)} />
        {date !== today && <Button onClick={() => changeDate(today)}>今天</Button>}
      </div>
    </PageHeader>
    <div className={`ds-calendar ds-calendar-${calendarMode}`}>
      {calendarMode === 'inline' && <aside aria-label="日历"><Surface className="ds-calendar-panel" glass={glassRegions.calendar}><MonthCalendar date={date} tasks={activeTasks} today={today} onChange={changeDate} /></Surface></aside>}
      <div className="ds-page-stack ds-schedule-content">
        <div className="ds-grid-two ds-schedule-meta">
          <Surface className="ds-weather-card" glass={glassRegions.weather}>
            <Button variant="text" className="ds-weather-trigger" aria-description={`查看${weatherLocation.name}天气详情`} aria-haspopup="dialog" onClick={() => setWeatherOpen(true)}>
              <Icon name="sun" />
              <span className="ds-weather-summary">{weather && <Typography component="span" variant="h2">{temperatureLabel(weather.temperature, '°C')}</Typography>}<Typography component="span" variant="body2">{weatherLocation.name} · {weather?.condition ?? weatherStatus}</Typography></span>
            </Button>
            {weather && <div className="ds-weather-hours" aria-hidden="true">{weather.hours.map((hour, index) => <div key={index}><Typography component="span" variant="caption">{hour.time}</Typography><Typography>{temperatureLabel(hour.temperature)}</Typography></div>)}</div>}
          </Surface>
          <Surface className="ds-date-card" glass={glassRegions.date}>
            <Typography component="time" className="ds-date" data-testid="date-display" dateTime={date} aria-description={`${date}，${dateObject(date).getUTCFullYear()}年${dateLabel(date)}`}>{dateStamp(date)}</Typography>
            <div className="ds-date-context">
              <Typography>星期{weekdays[weekday(date)]}</Typography>
              <Typography variant="caption">{dateObject(date).getUTCFullYear()} 年</Typography>
              <Typography component="time" className="ds-clock" dateTime={now.toISOString()} aria-description={`当前时间，时区 ${resolvedTimeZone}`} title={resolvedTimeZone}><Icon name="clock" />{clockTime}</Typography>
            </div>
          </Surface>
        </div>
        {date === today && <Surface className="ds-priority" glass={glassRegions.priority}>
          {digestTasks ? <section className="ds-digest" aria-labelledby="daily-digest-title">
            <Typography component="h2" variant="h2" id="daily-digest-title">每日摘要</Typography>
            <div className={`ds-digest-grid${digestMode === 'deadlines' ? ' is-deadlines' : ''}`}>
              {digestMode === 'overview' && <section className="ds-digest-group" aria-label="首节课">
                <Typography component="h3" variant="body2">首节课</Typography>
                {firstCourses.length > 0 ? <ul className="ds-digest-list">{firstCourses.map(course => <li key={`${'week' in course ? 'local' : 'timed'}-${course.id}`}>
                  <Button variant="text" className="ds-digest-link" aria-haspopup="dialog" onClick={() => setSelectedCourse(course)}>
                    <Typography component="span" variant="body2">{course.name}</Typography>
                    <Typography component="span" variant="caption">{firstCourses.length > 1 && ('week' in course ? '手动课表 · ' : '同步课表 · ')}{'week' in course ? courseEntryLabel(course) : course.time}{course.room && ` · ${course.room}`}</Typography>
                  </Button>
                </li>)}</ul> : <Typography variant="caption">今天没有课程</Typography>}
              </section>}
              <DigestTasks label="今日到期" tasks={digestTasks.dueToday} onSelectTask={onSelectTask} />
              <DigestTasks label="已逾期" tasks={digestTasks.overdue} overdue onSelectTask={onSelectTask} />
            </div>
          </section> : urgentTask ? <>
            <Typography component="h2" variant="h2">优先处理</Typography>
            <Typography component="h3" variant="h3">{urgentTask.title}</Typography>
            <Typography>{urgentTask.date < today ? `${dateLabel(urgentTask.date)} · 已逾期` : '今天'} {urgentTask.time} {urgentTask.timeKind === 'start' ? '开始' : '截止'}</Typography>
          </> : <EmptyState title="今天的明确安排已处理完" />}
        </Surface>}
        <section className="ds-page-stack" aria-label="日程时间线">
          <div className="ds-row-between"><Typography component="h2" variant="h2">{date === today ? '今天的时间线' : '当日时间线'}</Typography><Typography variant="body2">{timeline.length} 项安排</Typography></div>
          {timeline.length ? <ol className="ds-timeline">{timeline.map(entry => {
            const completed = entry.kind === 'task' && store.done.includes(entry.task.id)
            const title = entry.kind === 'course' ? entry.course.name : entry.task.title
            const id = entry.kind === 'course' ? entry.course.id : entry.task.id
            return <Surface component="li" key={`${entry.kind}-${id}`} className={`ds-timeline-item${completed ? ' is-completed' : ''}`} glass={glassRegions.timeline}>
              {entry.kind === 'task' ? <IconButton label={`${completed ? '撤销完成' : '完成'} ${title}`} icon={completed ? 'check' : 'tasks'} role="checkbox" aria-checked={completed} onClick={() => store.toggleDone(entry.task.id)} /> : <span className="ds-timeline-node" aria-hidden="true"><Icon name="book" /></span>}
              <Button variant="text" className="ds-timeline-entry" aria-description={`查看 ${date} ${title} 详情`} aria-haspopup="dialog" onClick={() => entry.kind === 'course' ? setSelectedCourse(entry.course) : onSelectTask(entry.task)}>
                <span className="ds-timeline-time"><Typography component="span" variant="h3">{entry.time || '待定'}</Typography><Typography component="span" variant="caption">{entry.kind === 'course' ? `至 ${entry.course.time.split('–')[1]}` : entry.task.timeKind === 'start' ? '开始' : '截止'}</Typography></span>
                <span className="ds-timeline-copy"><Typography component="span" variant="h3">{title}</Typography><span className="ds-row"><Chip component="span" size="small" label={entry.kind === 'course' ? '课程' : completed ? '已完成' : '事项'} /><Typography component="span" variant="body2">{entry.kind === 'course' ? entry.course.room : entry.task.source}</Typography></span></span>
              </Button>
            </Surface>
          })}</ol> : <EmptyState title="这一天没有安排" />}
        </section>
      </div>
    </div>
    <Dialog open={calendarOpen} title="选择日程日期" onClose={() => setCalendarOpen(false)}><MonthCalendar date={date} tasks={activeTasks} today={today} onChange={changeDate} autoFocus={calendarOpen} /></Dialog>
    <Dialog open={weatherOpen} title={`${weatherLocation.name}天气`} onClose={() => setWeatherOpen(false)}>
      {weather ? <>
        <div className="ds-row"><Icon name="sun" /><Typography variant="h2">{temperatureLabel(weather.temperature, '°C')} · {weather.condition}</Typography></div>
        <dl className="ds-details"><div><dt>最高 / 最低</dt><dd>{temperatureLabel(weather.high)} / {temperatureLabel(weather.low)}</dd></div><div><dt>体感温度</dt><dd>{temperatureLabel(weather.feels)}</dd></div></dl>
        <div className="ds-page-stack" role="group" aria-label="未来几小时天气">{weather.hours.map((hour, index) => <div className="ds-weather-detail-hour" key={index}><Typography>{hour.time}</Typography><Typography>{temperatureLabel(hour.temperature)}</Typography><Typography>{hour.condition}</Typography></div>)}</div>
        <Typography variant="caption" className="ds-muted">Open-Meteo · 数据时间 {weather.time.replace('T', ' ')}（当地时间）</Typography>
      </> : <>
        <Typography role="status">{weatherFailed ? '无法获取天气，请检查网络后重试。' : weatherStatus}</Typography>
        {weatherFailed && <Button variant="outlined" onClick={retryWeather}>重试天气</Button>}
      </>}
    </Dialog>
    <Dialog open={Boolean(selectedCourse)} title={selectedCourse?.name ?? '课程详情'} onClose={() => setSelectedCourse(null)} actions={<Button onClick={() => setSelectedCourse(null)}>关闭</Button>}>
      {selectedCourse && <><div className="ds-row"><Chip label={'week' in selectedCourse || selectedCourse.kind === 'backend' ? '课程 · 课表' : '课程 · 示例'} size="small" /><Typography>{'week' in selectedCourse ? `第 ${selectedCourse.week} 周 · 周` : '每周'}{weekdays[selectedCourse.day]}</Typography></div><dl className="ds-details">{'week' in selectedCourse ? <div><dt>课程节次</dt><dd>{courseEntryLabel(selectedCourse)}</dd></div> : <div><dt>上课时间</dt><dd>{selectedCourse.time}</dd></div>}{selectedCourse.room && <div><dt>上课地点</dt><dd>{selectedCourse.room}</dd></div>}{selectedCourse.teacher && <div><dt>任课教师</dt><dd>{selectedCourse.teacher}</dd></div>}{!('week' in selectedCourse) && selectedCourse.kind !== 'backend' && <div><dt>课程节次</dt><dd>{coursePeriodLabel(selectedCourse)}</dd></div>}</dl></>}
    </Dialog>
  </div>
}
