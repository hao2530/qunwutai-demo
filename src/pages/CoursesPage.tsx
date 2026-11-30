import { useEffect, useState } from 'react'
import { Button, Chip, Dialog, EmptyState, IconButton, Surface, Tabs, Typography } from '../design-system'
import { courseDate, coursePeriodLabel, coursePeriods, courses, courseWeekDays, dateLabel, dateObject, DEMO_DATE, DEMO_WEEK, MAX_WEEK, MIN_WEEK, weekday, weekdays, type Course } from '../domain/calendar'

function useCompactCourses() {
  const [compact, setCompact] = useState(() => typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 699px)').matches)
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const media = window.matchMedia('(max-width: 699px)')
    const update = () => setCompact(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  return compact
}

export function CoursesPage() {
  const compact = useCompactCourses()
  const [requestedView, setRequestedView] = useState<'day' | 'week' | null>(null)
  const view = requestedView ?? (compact ? 'day' : 'week')
  const [week, setWeek] = useState(DEMO_WEEK)
  const [day, setDay] = useState(() => weekday(DEMO_DATE))
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null)
  const dailyCourses = courses.filter(course => course.day === day).sort((first, second) => first.slot - second.slot)

  function changeView(value: string) {
    if (value === 'day' || value === 'week') setRequestedView(value)
  }

  function changeWeek(value: number) {
    setWeek(Math.max(MIN_WEEK, Math.min(MAX_WEEK, value)))
    setSelectedCourse(null)
  }

  return <div className="ds-page-stack ds-courses-page">
    <header className="ds-row-between">
      <Typography component="h1" variant="h1">课表</Typography>
      <Tabs label="课表视图" value={view} onChange={changeView} options={[{ value: 'day', label: '日课单' }, { value: 'week', label: '周视图' }]} />
    </header>
    <Surface className="ds-page-stack ds-course-surface">
      <div className="ds-row-between ds-course-weekbar">
        <IconButton label="上一周" icon="back" disabled={week <= MIN_WEEK} onClick={() => changeWeek(week - 1)} />
        <div className="ds-course-week-copy"><Typography variant="body2">2026—2027 学年 · 秋季学期</Typography><Typography component="h2" variant="h2" aria-live="polite">第 {week} 周</Typography></div>
        <div className="ds-actions">
          <IconButton label="课表导入（未接入）" icon="upload" disabled />
          <Button aria-description="返回本周（示例第13周）" disabled={week === DEMO_WEEK} onClick={() => changeWeek(DEMO_WEEK)}>本周</Button>
          <IconButton label="下一周" icon="forward" disabled={week >= MAX_WEEK} onClick={() => changeWeek(week + 1)} />
        </div>
      </div>
      {view === 'day' ? <>
        <div className="ds-course-days" role="group" aria-label="选择上课日期">{courseWeekDays.map(dayIndex => {
          const value = courseDate(week, dayIndex)
          const hasCourses = courses.some(course => course.day === dayIndex)
          return <Button key={dayIndex} variant="text" className="ds-course-day" aria-pressed={day === dayIndex} aria-current={value === DEMO_DATE ? 'date' : undefined} aria-description={`${value}，${dateLabel(value)}，周${weekdays[dayIndex]}，${hasCourses ? '有课程' : '无课程'}`} onClick={() => { setDay(dayIndex); setSelectedCourse(null) }}>
            <Typography component="span" variant="caption">周{weekdays[dayIndex]}</Typography><Typography component="span">{dateObject(value).getUTCDate()}</Typography><span className={`ds-course-day-dot${hasCourses ? ' has-courses' : ''}`} aria-hidden="true" />
          </Button>
        })}</div>
        <div className="ds-row-between"><Typography component="h2" variant="h2">{dateLabel(courseDate(week, day))} · 周{weekdays[day]}</Typography><Typography variant="body2">{dailyCourses.length} 门课程</Typography></div>
        {dailyCourses.length ? <div className="ds-page-stack ds-daily-courses">{dailyCourses.map(course => <Button key={course.id} variant="text" className="ds-course-card ds-daily-course" data-course-kind={course.kind} aria-description={`查看${courseDate(week, course.day)}，周${weekdays[course.day]}课程详情`} aria-haspopup="dialog" aria-pressed={selectedCourse?.id === course.id} onClick={() => setSelectedCourse(course)}>
          <span className="ds-course-time"><Typography component="span" variant="h3">{course.time.split('–')[0]}</Typography><Typography component="span" variant="body2">{course.time.split('–')[1]}</Typography></span>
          <span className="ds-course-copy"><Typography component="span" variant="h3">{course.name}</Typography><Typography component="span" variant="body2">{course.room}</Typography><Typography component="span" variant="caption">{coursePeriodLabel(course)}</Typography></span>
        </Button>)}</div> : <EmptyState title="当天没有课程" />}
      </> : <div className="ds-course-table-wrap" tabIndex={0} role="region" aria-label="周课表，可左右滚动">
        <table className="ds-course-table" aria-label={`第${week}周课表，周日至周六，共13节`}>
          <thead><tr><th scope="col">节次</th>{courseWeekDays.map(dayIndex => {
            const value = courseDate(week, dayIndex)
            const parsed = dateObject(value)
            return <th scope="col" key={dayIndex} aria-current={value === DEMO_DATE ? 'date' : undefined}><Typography component="span" variant="caption">周{weekdays[dayIndex]}</Typography><Typography component="span" variant="body2">{parsed.getUTCMonth() + 1}/{parsed.getUTCDate()}</Typography></th>
          })}</tr></thead>
          <tbody>{coursePeriods.map(period => <tr key={period}>
            <th scope="row" aria-description={`第${period}节`}>{period}</th>
            {courseWeekDays.map(dayIndex => {
              const slotCourses = courses.filter(course => course.day === dayIndex && course.slot * 2 + 1 === period)
              if (courses.some(course => course.day === dayIndex && course.slot * 2 + 2 === period)) return null
              return <td key={dayIndex} rowSpan={slotCourses.length ? 2 : 1} className={`ds-course-cell${slotCourses.length ? ' is-filled' : ''}`}>
                {slotCourses.map(course => <Button key={course.id} variant="text" className="ds-course-card" data-course-kind={course.kind} aria-description={`查看${courseDate(week, dayIndex)}，周${weekdays[dayIndex]}，${coursePeriodLabel(course)}课程详情`} aria-haspopup="dialog" aria-pressed={selectedCourse?.id === course.id} onClick={() => setSelectedCourse(course)}>
                  <Typography component="span" variant="h3">{course.name}</Typography><Typography component="span" variant="caption">{course.time}</Typography><Typography component="span" variant="caption">{course.room}</Typography>
                </Button>)}
              </td>
            })}
          </tr>)}</tbody>
        </table>
      </div>}
    </Surface>
    <Dialog open={Boolean(selectedCourse)} title={selectedCourse?.name ?? '课程详情'} onClose={() => setSelectedCourse(null)} actions={<Button onClick={() => setSelectedCourse(null)}>关闭</Button>}>
      {selectedCourse && <><div className="ds-row"><Chip label="课程 · 示例" size="small" /><Typography>每周{weekdays[selectedCourse.day]}</Typography></div><dl className="ds-details"><div><dt>上课时间</dt><dd>{selectedCourse.time}</dd></div><div><dt>上课地点</dt><dd>{selectedCourse.room}</dd></div><div><dt>任课教师</dt><dd>{selectedCourse.teacher}</dd></div><div><dt>课程节次</dt><dd>{coursePeriodLabel(selectedCourse)}</dd></div></dl></>}
    </Dialog>
  </div>
}
