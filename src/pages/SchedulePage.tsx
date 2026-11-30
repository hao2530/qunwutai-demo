import { useEffect, useMemo, useState } from 'react'
import { Button, Chip, Dialog, EmptyState, Field, Icon, IconButton, Surface, Typography } from '../design-system'
import { calendarModeEvent, calendarModeKey, coursePeriodLabel, courses, dateLabel, dateObject, dateStamp, DEMO_DATE, isDateValue, monthDates, readCalendarMode, resolveTimeZone, shiftDate, shiftMonth, weekday, weekdays, type CalendarMode, type Course } from '../domain/calendar'
import type { Task } from '../domain/data'
import { useTasks } from '../domain/store'

type Props = { timeZone: string; onSelectTask: (task: Task) => void }
type TimelineEntry = { kind: 'course'; course: Course; time: string } | { kind: 'task'; task: Task; time: string }

function MonthCalendar({ date, tasks, onChange, autoFocus = false }: { date: string; tasks: Task[]; onChange: (value: string) => void; autoFocus?: boolean }) {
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
      {monthDates(month).map(value => <Button key={value} variant="text" className={`ds-calendar-day${value.slice(0, 7) !== month ? ' is-outside' : ''}`} aria-description={`${value}，${dateLabel(value)}，星期${weekdays[weekday(value)]}日程`} aria-pressed={date === value} aria-current={value === DEMO_DATE ? 'date' : undefined} autoFocus={autoFocus && value === date} onClick={() => onChange(value)}>
        {dateObject(value).getUTCDate()}
        {(tasks.some(task => task.date === value) || courses.some(course => course.day === weekday(value))) && <span className="ds-calendar-dot" aria-hidden="true" />}
      </Button>)}
    </div>
    <Button onClick={() => onChange(DEMO_DATE)}>回到今天</Button>
  </div>
}

export function SchedulePage({ timeZone, onSelectTask }: Props) {
  const store = useTasks()
  const [date, setDate] = useState(DEMO_DATE)
  const [calendarMode, setCalendarMode] = useState<CalendarMode>(readCalendarMode)
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [weatherOpen, setWeatherOpen] = useState(false)
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null)
  const [now, setNow] = useState(() => new Date())
  const resolvedTimeZone = resolveTimeZone(timeZone)
  const formatter = useMemo(() => new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: resolvedTimeZone }), [resolvedTimeZone])
  const activeTasks = store.tasks.filter(task => !store.archived.includes(task.id))
  const urgentTask = activeTasks.filter(task => !store.done.includes(task.id) && task.date && task.time && !task.review)
    .sort((first, second) => `${first.date} ${first.time}`.localeCompare(`${second.date} ${second.time}`)).find(task => task.date <= DEMO_DATE)
  const timeline: TimelineEntry[] = [
    ...courses.filter(course => course.day === weekday(date)).map(course => ({ kind: 'course' as const, course, time: course.time.split('–')[0] })),
    ...activeTasks.filter(task => task.date === date).map(task => ({ kind: 'task' as const, task, time: task.review ? '' : task.time ?? '' })),
  ].sort((first, second) => (first.time || '99:99').localeCompare(second.time || '99:99'))
  const hourly = Array.from({ length: 5 }, (_, index) => ({
    time: index === 0 ? '现在' : `${formatter.format(new Date(now.getTime() + index * 60 * 60 * 1000)).split(':')[0]}:00`,
    temperature: Math.max(12, 18 - index), condition: index === 0 || index % 2 === 0 ? '多云' : '晴',
  }))

  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 30000)
    return () => window.clearInterval(interval)
  }, [])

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
    <header className="ds-row-between">
      <Typography component="h1" variant="h1">{date === DEMO_DATE ? '今天' : '日程'}</Typography>
      <div className="ds-actions" role="group" aria-label="日程日期">
        <IconButton label="前一天" icon="back" onClick={() => changeDate(shiftDate(date, -1))} />
        <IconButton label="后一天" icon="forward" onClick={() => changeDate(shiftDate(date, 1))} />
        <IconButton label="展开日历" icon="calendar" aria-haspopup="dialog" aria-expanded={calendarOpen} onClick={() => setCalendarOpen(true)} />
        {date !== DEMO_DATE && <Button onClick={() => changeDate(DEMO_DATE)}>今天</Button>}
      </div>
    </header>
    <div className={`ds-calendar ds-calendar-${calendarMode}`}>
      {calendarMode === 'inline' && <aside aria-label="日历"><Surface className="ds-calendar-panel"><MonthCalendar date={date} tasks={activeTasks} onChange={changeDate} /></Surface></aside>}
      <div className="ds-page-stack ds-schedule-content">
        <div className="ds-grid-two ds-schedule-meta">
          <Surface className="ds-weather-card">
            <Button variant="text" className="ds-weather-trigger" aria-description="查看武汉天气（示例）" aria-haspopup="dialog" onClick={() => setWeatherOpen(true)}>
              <Icon name="sun" />
              <span className="ds-weather-summary"><Typography component="span" variant="h2">18°C</Typography><Typography component="span" variant="body2">武汉 · 多云</Typography></span>
              <Chip label="示例" size="small" />
            </Button>
            <div className="ds-weather-hours" aria-hidden="true">{hourly.map((hour, index) => <div key={index}><Typography component="span" variant="caption">{hour.time}</Typography><Typography>{hour.temperature}°</Typography></div>)}</div>
          </Surface>
          <Surface className="ds-date-card">
            <Typography component="time" className="ds-date" data-testid="date-display" dateTime={date} aria-description={`${date}，${dateObject(date).getUTCFullYear()}年${dateLabel(date)}`}>{dateStamp(date)}</Typography>
            <div className="ds-date-context">
              <Typography>星期{weekdays[weekday(date)]}</Typography>
              <Typography variant="caption">{dateObject(date).getUTCFullYear()} 年</Typography>
              <Typography component="time" className="ds-clock" dateTime={now.toISOString()} aria-description={`当前时间，时区 ${resolvedTimeZone}`} title={resolvedTimeZone}><Icon name="clock" />{formatter.format(now)}</Typography>
            </div>
          </Surface>
        </div>
        {date === DEMO_DATE && <Surface className="ds-priority">
          {urgentTask ? <>
            <Typography component="h2" variant="h2">优先处理</Typography>
            <Typography component="h3" variant="h3">{urgentTask.title}</Typography>
            <Typography>{urgentTask.date < DEMO_DATE ? `${dateLabel(urgentTask.date)} · 已逾期` : '今天'} {urgentTask.time} {urgentTask.timeKind === 'start' ? '开始' : '截止'}</Typography>
          </> : <EmptyState title="今天的明确安排已处理完" />}
        </Surface>}
        <section className="ds-page-stack" aria-label="日程时间线">
          <div className="ds-row-between"><Typography component="h2" variant="h2">{date === DEMO_DATE ? '今天的时间线' : '当日时间线'}</Typography><Typography variant="body2">{timeline.length} 项安排</Typography></div>
          {timeline.length ? <ol className="ds-timeline">{timeline.map(entry => {
            const completed = entry.kind === 'task' && store.done.includes(entry.task.id)
            const title = entry.kind === 'course' ? entry.course.name : entry.task.title
            const id = entry.kind === 'course' ? entry.course.id : entry.task.id
            return <Surface component="li" key={`${entry.kind}-${id}`} className={`ds-timeline-item${completed ? ' is-completed' : ''}`}>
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
    <Dialog open={calendarOpen} title="选择日程日期" onClose={() => setCalendarOpen(false)}><Field label="选择日期" type="date" value={date} onChange={event => changeDate(event.target.value)} slotProps={{ inputLabel: { shrink: true } }} /><MonthCalendar date={date} tasks={activeTasks} onChange={changeDate} autoFocus={calendarOpen} /></Dialog>
    <Dialog open={weatherOpen} title="武汉天气 · 示例" onClose={() => setWeatherOpen(false)} actions={<Button onClick={() => setWeatherOpen(false)}>关闭</Button>}>
      <div className="ds-row"><Icon name="sun" /><Typography variant="h2">18°C · 多云</Typography><Chip label="示例" size="small" /></div>
      <dl className="ds-details"><div><dt>最高 / 最低</dt><dd>21° / 13°</dd></div><div><dt>体感温度</dt><dd>17°</dd></div></dl>
      <div className="ds-page-stack" aria-label="未来几小时天气">{hourly.map((hour, index) => <div className="ds-row-between" key={index}><Typography>{hour.time}</Typography><Typography>{hour.temperature}°</Typography><Typography>{hour.condition}</Typography></div>)}</div>
    </Dialog>
    <Dialog open={Boolean(selectedCourse)} title={selectedCourse?.name ?? '课程详情'} onClose={() => setSelectedCourse(null)} actions={<Button onClick={() => setSelectedCourse(null)}>关闭</Button>}>
      {selectedCourse && <><div className="ds-row"><Chip label="课程 · 示例" size="small" /><Typography>每周{weekdays[selectedCourse.day]}</Typography></div><dl className="ds-details"><div><dt>上课时间</dt><dd>{selectedCourse.time}</dd></div><div><dt>上课地点</dt><dd>{selectedCourse.room}</dd></div><div><dt>任课教师</dt><dd>{selectedCourse.teacher}</dd></div><div><dt>课程节次</dt><dd>{coursePeriodLabel(selectedCourse)}</dd></div></dl></>}
    </Dialog>
  </div>
}
