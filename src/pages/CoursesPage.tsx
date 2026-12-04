import { useId, useState, type FormEvent } from 'react'
import { Alert, Button, Dialog, EmptyState, IconButton, PageHeader, SelectField, StackedField, Surface, Tabs, Typography, useDesign } from '../design-system'
import { courseDate, coursePeriods, courseWeekDays, dateLabel, dateObject, DEMO_DATE, DEMO_WEEK, MAX_WEEK, MIN_WEEK, weekday, weekdays } from '../domain/calendar'
import { courseEntryKey, courseEntryLabel, coursesOverlap, emptyCourseEntries, isCourseEntries, type CourseEntry } from '../domain/course-entries'
import { useStored } from '../domain/preferences'

export function CoursesPage() {
  const { glassRegions } = useDesign()
  const [view, setView] = useState<'day' | 'week'>('week')
  const [week, setWeek] = useState(DEMO_WEEK)
  const [day, setDay] = useState(() => weekday(DEMO_DATE))
  const entries = useStored(courseEntryKey, emptyCourseEntries, isCourseEntries)
  const [selectedCourse, setSelectedCourse] = useState<CourseEntry | null>(null)
  const courses = entries.value.filter(course => course.week === week)
  const dailyCourses = courses.filter(course => course.day === day).sort((first, second) => first.start - second.start)

  function addAt(dayIndex: number, period: number) {
    setSelectedCourse({ id: '', week, day: dayIndex, start: period, end: period, name: '', room: '', teacher: '' })
  }

  function changeView(value: string) {
    if (value === 'day' || value === 'week') setView(value)
  }

  function changeWeek(value: number) {
    setWeek(Math.max(MIN_WEEK, Math.min(MAX_WEEK, value)))
    setSelectedCourse(null)
  }

  return <div className="ds-page-stack ds-courses-page">
    <PageHeader title="课表">
      <Tabs label="课表视图" value={view} onChange={changeView} options={[{ value: 'day', label: '日课单' }, { value: 'week', label: '周视图' }]} />
    </PageHeader>
    {entries.error && <Alert severity="error">{entries.error}</Alert>}
    <Surface className="ds-page-stack ds-course-surface" glass={glassRegions.courses}>
      <div className="ds-course-weekbar">
        <IconButton label="上一周" icon="back" disabled={week <= MIN_WEEK} onClick={() => changeWeek(week - 1)} />
        <div className="ds-course-week-copy">
          <Typography variant="body2">2026—2027 学年 · 秋季学期</Typography>
          <div className="ds-course-week-actions">
            <Typography component="h2" variant="h2" aria-live="polite">第 {week} 周</Typography>
            <IconButton label="课表导入（未接入）" icon="upload" disabled />
            <Button aria-description="返回本周（示例第13周）" disabled={week === DEMO_WEEK} onClick={() => changeWeek(DEMO_WEEK)}>本周</Button>
          </div>
        </div>
        <IconButton label="下一周" icon="forward" disabled={week >= MAX_WEEK} onClick={() => changeWeek(week + 1)} />
      </div>
      {view === 'day' ? <>
        <div className="ds-course-days" role="group" aria-label="选择上课日期">{courseWeekDays.map(dayIndex => {
          const value = courseDate(week, dayIndex)
          const hasCourses = courses.some(course => course.day === dayIndex)
          return <Button key={dayIndex} variant="text" className="ds-course-day" aria-pressed={day === dayIndex} aria-current={value === DEMO_DATE ? 'date' : undefined} aria-description={`${value}，${dateLabel(value)}，周${weekdays[dayIndex]}，${hasCourses ? '有课程' : '无课程'}`} onClick={() => { setDay(dayIndex); setSelectedCourse(null) }}>
            <Typography component="span" variant="caption">周{weekdays[dayIndex]}</Typography><Typography component="span">{dateObject(value).getUTCDate()}</Typography><span className={`ds-course-day-dot${hasCourses ? ' has-courses' : ''}`} aria-hidden="true" />
          </Button>
        })}</div>
        <div className="ds-row-between"><Typography component="h2" variant="h2">{dateLabel(courseDate(week, day))} · 周{weekdays[day]}</Typography>{dailyCourses.length > 0 && <Typography variant="body2">{dailyCourses.length} 门课程</Typography>}</div>
        {dailyCourses.length ? <div className="ds-page-stack ds-daily-courses">{dailyCourses.map(course => <Button key={course.id} variant="text" className="ds-course-card ds-daily-course" aria-label={`编辑课程：${course.name}`} aria-haspopup="dialog" onClick={() => setSelectedCourse(course)}>
          <span className="ds-course-time"><Typography component="span" variant="body2">{courseEntryLabel(course)}</Typography></span>
          <span className="ds-course-copy"><Typography component="span" variant="h3">{course.name}</Typography>{course.room && <Typography component="span" variant="body2">{course.room}</Typography>}{course.teacher && <Typography component="span" variant="caption">{course.teacher}</Typography>}</span>
        </Button>)}</div> : <EmptyState title="当天没有课程" />}
      </> : <>
      <div className="ds-course-table-wrap" tabIndex={0} role="region" aria-label="周课表，可左右滚动">
        <table className="ds-course-table" aria-label={`第${week}周课表，周日至周六，共13节`}>
          <thead><tr><th scope="col">节次</th>{courseWeekDays.map(dayIndex => {
            const value = courseDate(week, dayIndex)
            const parsed = dateObject(value)
            return <th scope="col" key={dayIndex} aria-current={value === DEMO_DATE ? 'date' : undefined}><Typography component="span" variant="caption">周{weekdays[dayIndex]}</Typography><Typography component="span" variant="body2">{parsed.getUTCMonth() + 1}/{parsed.getUTCDate()}</Typography></th>
          })}</tr></thead>
          <tbody>{coursePeriods.map(period => <tr key={period}>
            <th scope="row" aria-description={`第${period}节`}>{period}</th>
            {courseWeekDays.map(dayIndex => {
              const course = courses.find(entry => entry.day === dayIndex && entry.start <= period && entry.end >= period)
              if (course && course.start < period) return null
              return <td key={dayIndex} rowSpan={course ? course.end - course.start + 1 : 1} className={`ds-course-cell${course ? ' is-filled' : ''}`}>
                {course ? <Button variant="text" className="ds-course-card" aria-label={`编辑课程：${course.name}，周${weekdays[dayIndex]}，${courseEntryLabel(course)}`} aria-haspopup="dialog" onClick={() => setSelectedCourse(course)}>
                  <Typography component="span" variant="h3">{course.name}</Typography>{course.room && <Typography component="span" variant="caption">{course.room}</Typography>}
                </Button> : <Button variant="text" className="ds-course-slot" aria-label={`周${weekdays[dayIndex]}第 ${period} 节，添加课程`} aria-haspopup="dialog" onClick={() => addAt(dayIndex, period)}><span aria-hidden="true">+</span></Button>}
              </td>
            })}
          </tr>)}</tbody>
        </table>
      </div></>}
    </Surface>
    {selectedCourse && <CourseEditor course={selectedCourse} courses={courses} onClose={() => setSelectedCourse(null)} onSave={course => {
      entries.setValue(current => [...current.filter(entry => entry.id !== course.id), course])
      setSelectedCourse(null)
    }} onDelete={id => {
      entries.setValue(current => current.filter(entry => entry.id !== id))
      setSelectedCourse(null)
    }} />}
  </div>
}

function CourseEditor({ course, courses, onClose, onSave, onDelete }: { course: CourseEntry; courses: CourseEntry[]; onClose: () => void; onSave: (course: CourseEntry) => void; onDelete: (id: string) => void }) {
  const formId = useId()
  const [draft, setDraft] = useState(course)
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const editing = Boolean(course.id)
  const change = (patch: Partial<CourseEntry>) => { setDraft(current => ({ ...current, ...patch })); setError('') }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = draft.name.trim()
    if (!name) { setError('请输入课程名称。'); return }
    if (courses.some(other => other.id !== draft.id && coursesOverlap(other, draft))) { setError('所选节次已有课程，请缩短节次范围。'); return }
    onSave({ ...draft, id: draft.id || crypto.randomUUID(), name, room: draft.room.trim(), teacher: draft.teacher.trim() })
  }

  return <Dialog open title={confirmDelete ? '删除课程' : editing ? '编辑课程' : '添加课程'} onClose={onClose} actions={confirmDelete ? <>
    <Button onClick={() => setConfirmDelete(false)}>返回</Button><Button color="error" variant="contained" onClick={() => onDelete(course.id)}>确认删除</Button>
  </> : <>
    {editing && <Button color="error" onClick={() => setConfirmDelete(true)}>删除课程</Button>}
    <Button onClick={onClose}>取消</Button><Button type="submit" form={formId} variant="contained">保存课程</Button>
  </>}>
    {confirmDelete ? <Typography>删除「{course.name}」？只影响第 {course.week} 周。</Typography> : <form id={formId} className="ds-page-stack" onSubmit={save}>
      <Typography variant="body2">第 {course.week} 周 · 周{weekdays[course.day]} · {dateLabel(courseDate(course.week, course.day))} · {courseEntryLabel(draft)}</Typography>
      <StackedField label="课程名称" autoFocus required value={draft.name} onChange={event => change({ name: event.target.value })} />
      <StackedField label="上课地点" value={draft.room} onChange={event => change({ room: event.target.value })} />
      <StackedField label="老师姓名" value={draft.teacher} onChange={event => change({ teacher: event.target.value })} />
      <SelectField stacked label="结束节次" value={String(draft.end)} onChange={value => change({ end: Number(value) })} options={coursePeriods.filter(period => period >= course.start).map(period => ({ value: String(period), label: `第 ${period} 节` }))} />
      {error && <Alert severity="error">{error}</Alert>}
    </form>}
  </Dialog>
}
