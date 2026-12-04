import { useEffect, useState, type FormEvent } from 'react'
import { Alert, Badge, Button, Dialog, GlassNavigation, Icon, SelectField, Snackbar, StackedField, Tabs, Typography, WallpaperBackdrop, useDesign, type IconName } from './design-system'
import { useBackend } from './domain/BackendProvider'
import { useTasks } from './domain/store'
import { useStored } from './domain/preferences'
import { dailyDigestMode, initialReminders, isReminderPreferences, reminderKey } from './domain/reminders'
import { useSystemReminders } from './domain/system-notifications'
import type { Task } from './domain/data'
import { SchedulePage } from './pages/SchedulePage'
import { CoursesPage } from './pages/CoursesPage'
import { TasksPage } from './pages/TasksPage'
import SourcesPage from './pages/SourcesPage'
import RemindersPage from './pages/RemindersPage'
import { DisplayPage } from './pages/DisplayPage'
import DataPage from './pages/DataPage'

const pages = [
  { id: 'schedule', label: '今天', icon: 'today' },
  { id: 'courses', label: '课表', icon: 'calendar' },
  { id: 'tasks', label: '事项', icon: 'tasks' },
  { id: 'sources', label: '消息接入', icon: 'sources' },
  { id: 'reminders', label: '提醒', icon: 'bell' },
  { id: 'display', label: '显示', icon: 'display' },
  { id: 'data', label: '数据', icon: 'data' },
] as const satisfies readonly { id: string; label: string; icon: IconName }[]
type Page = typeof pages[number]['id']
function pageFromUrl(): Page {
  const candidate = new URLSearchParams(location.search).get('page')
  return pages.find(page => page.id === candidate)?.id ?? 'schedule'
}

export function App() {
  const [page, setPage] = useState<Page>(pageFromUrl)
  const [moreOpen, setMoreOpen] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [selected, setSelected] = useState<Task | null>(null)
  const [noticeOpen, setNoticeOpen] = useState(false)
  const [scheduleVersion, setScheduleVersion] = useState(0)
  const store = useTasks()
  const reminders = useStored(reminderKey, initialReminders, isReminderPreferences)
  useSystemReminders(store, reminders.value)
  const { resolvedTimeZone, settings } = useDesign()
  useEffect(() => { const listener = () => setPage(pageFromUrl()); window.addEventListener('popstate', listener); return () => window.removeEventListener('popstate', listener) }, [])
  useEffect(() => { if (store.feedback) setNoticeOpen(true) }, [store.feedback, store.feedbackId])
  function navigate(next: Page) {
    if (next === 'schedule') setScheduleVersion(version => version + 1)
    if (next !== page) {
      const url = new URL(location.href)
      url.searchParams.set('page', next)
      history.pushState({}, '', url)
      setPage(next)
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
    setMoreOpen(false)
  }
  const active = pages.find(item => item.id === page)!
  const pendingCount = store.count('all')
  const renderNavItem = (item: typeof pages[number]) => (
    <Button key={item.id} variant="text" className={`ds-nav-item ${['sources', 'display', 'data'].includes(item.id) ? 'ds-desktop-nav' : ''} ${page === item.id ? 'is-active' : ''}`} aria-label={item.id === 'tasks' && pendingCount ? `${Math.min(pendingCount, 99)}${pendingCount > 99 ? '+' : ''} ${item.label}` : item.label} aria-description={item.id === 'tasks' ? `${pendingCount} 件待处理事项` : undefined} aria-current={page === item.id ? 'page' : undefined} onClick={() => navigate(item.id)}>
      <span className="ds-nav-icon" aria-hidden="true">{item.id === 'tasks' && pendingCount > 0 ? <Badge badgeContent={pendingCount} color="error" max={99}><Icon name={item.icon} /></Badge> : <Icon name={item.icon} />}</span><span>{item.label}</span>
    </Button>
  )
  return <div className="ds-app" data-ui-version={settings.theme === 'campus' ? 'campus' : 'md3'} data-navigation={settings.navigationPosition}>
    <WallpaperBackdrop />
    <a className="ds-skip-link" href="#main-content">跳到主要内容</a>
    <main id="main-content" className="ds-main" tabIndex={-1} aria-label={active.label}>
      <div key={page} className="ds-page-transition">
        {page === 'schedule' && <SchedulePage key={scheduleVersion} timeZone={resolvedTimeZone} digestMode={dailyDigestMode(reminders.value)} onSelectTask={setSelected} />}
        {page === 'courses' && <CoursesPage />}
        {page === 'tasks' && <TasksPage onSelectTask={setSelected} onAddTask={() => setAddOpen(true)} />}
        {page === 'sources' && <SourcesPage />}
        {page === 'reminders' && <RemindersPage preferences={reminders} />}
        {page === 'display' && <DisplayPage />}
        {page === 'data' && <DataPage />}
      </div>
    </main>
    <GlassNavigation>
      {pages.slice(0, 1).map(renderNavItem)}
      <Button variant="text" className="ds-nav-item ds-nav-create ds-desktop-nav" aria-label="新建" onClick={() => { setAddOpen(true); setMoreOpen(false) }}><span className="ds-nav-icon" aria-hidden="true"><Icon name="add" /></span><span>新建</span></Button>
      {pages.slice(1).map(renderNavItem)}
      <Button variant="text" className={`ds-nav-item ds-mobile-nav ${['sources', 'display', 'data'].includes(page) ? 'is-active' : ''}`} aria-label="更多" aria-haspopup="dialog" onClick={() => setMoreOpen(true)}><span className="ds-nav-icon"><Icon name="more" /></span><span>更多</span></Button>
    </GlassNavigation>
    <Dialog open={moreOpen} title="更多" onClose={() => setMoreOpen(false)}><div className="ds-more-grid">{pages.filter(item => ['sources', 'display', 'data'].includes(item.id)).map(item => <Button key={item.id} variant="outlined" startIcon={<Icon name={item.icon} />} onClick={() => navigate(item.id)}>{item.label}</Button>)}</div></Dialog>
    <AddTaskDialog open={addOpen} onClose={() => setAddOpen(false)} />
    <Dialog open={selected !== null} title={selected?.title ?? '事项详情'} onClose={() => setSelected(null)} actions={selected && <><Button variant="outlined" startIcon={<Icon name="archive" />} onClick={() => { store.toggleArchive(selected.id); setSelected(null) }}>{store.archived.includes(selected.id) ? '恢复事项' : '归档'}</Button><Button startIcon={<Icon name="check" />} onClick={() => { store.toggleDone(selected.id); setSelected(null) }}>{store.done.includes(selected.id) ? '恢复待办' : '标记完成'}</Button></>}>
      {selected && <><div className="ds-row-between"><Typography className="ds-muted">{selected.source} · {selected.sender}</Typography><Typography>{selected.due}</Typography></div><Typography>{selected.description}</Typography>{selected.attachment && <Typography className="ds-muted">附件：{selected.attachment}</Typography>}<Typography component="h3" variant="h2">消息原文</Typography><div className="ds-pre">{selected.original}</div></>}
    </Dialog>
    <Snackbar open={noticeOpen} autoHideDuration={4500} onClose={() => setNoticeOpen(false)} anchorOrigin={{ vertical: 'top', horizontal: 'center' }}><Alert severity="success" onClose={() => setNoticeOpen(false)}>{store.feedback}</Alert></Snackbar>
  </div>
}

function AddTaskDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { addTask } = useTasks()
  const { today } = useBackend()
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [date, setDate] = useState(today)
  const [time, setTime] = useState('')
  const [category, setCategory] = useState<Task['category']>('班级')
  const [timeChoice, setTimeChoice] = useState<'pending' | 'deadline' | 'start'>('pending')
  const [error, setError] = useState('')
  const [textError, setTextError] = useState('')
  const timed = timeChoice !== 'pending'
  // 对话框常驻挂载，后端就绪后再把默认日期校正为真实的今天。
  useEffect(() => {
    if (open) return
    setDate(today)
  }, [open, today])
  function submit(event: FormEvent) {
    event.preventDefault()
    if (!title.trim()) { setError('请输入事项名称'); return }
    if (!text.trim()) { setTextError('请输入消息原文'); return }
    const task: Task = { id: crypto.randomUUID(), title: title.trim(), description: text.trim(), original: text.trim(), source: '手动录入', initials: '手', category, sender: '我', received: '刚刚', date, time: timed ? time : undefined, timeKind: timeChoice === 'pending' ? undefined : timeChoice, due: date ? `${date}${timed ? ` ${time}` : ' · 时间待确认'}` : '尚未确定', review: !timed, sources: 1 }
    addTask(task)
    setTitle(''); setText(''); setTime(''); setTimeChoice('pending'); setError(''); setTextError(''); onClose()
  }
  return <Dialog open={open} title="手动添加事项" onClose={onClose} actions={<><Button variant="text" onClick={onClose}>取消</Button><Button type="submit" form="add-task-form">添加事项</Button></>}><form id="add-task-form" className="ds-page-stack" onSubmit={submit}>
    <StackedField label="事项名称" required autoFocus value={title} error={Boolean(error)} helperText={error} onChange={event => { setTitle(event.target.value); setError('') }} slotProps={{ htmlInput: { maxLength: 120 } }} />
    <StackedField label="消息原文" required multiline minRows={3} value={text} error={Boolean(textError)} helperText={textError} onChange={event => { setText(event.target.value); setTextError('') }} />
    <div className="ds-task-timing" role="group" aria-labelledby="add-task-timing">
      <Typography id="add-task-timing" variant="subtitle2" component="p">时间安排</Typography>
      <Tabs label="时间类型" value={timeChoice} onChange={value => { if (value === 'pending' || value === 'deadline' || value === 'start') setTimeChoice(value) }} options={[{ value: 'pending', label: '待确认' }, { value: 'deadline', label: '截止' }, { value: 'start', label: '开始' }]} />
      <div className="ds-task-date-fields" data-timed={timed}>
        <StackedField label="日期" type="date" value={date} required={timed} onChange={event => setDate(event.target.value)} />
        {timed && <StackedField label={timeChoice === 'start' ? '开始时间' : '截止时间'} type="time" value={time} required onChange={event => setTime(event.target.value)} />}
      </div>
      {!timed && <Typography variant="caption" className="ds-muted">可先记下日期，事项会归入「待确认」。</Typography>}
    </div>
    <SelectField stacked label="分类" value={category} onChange={value => setCategory(value as Task['category'])} options={['课程', '活动', '班级', '生活'].map(value => ({ value, label: value }))} />
  </form></Dialog>
}
