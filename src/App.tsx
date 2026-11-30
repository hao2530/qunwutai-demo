import { useEffect, useState, type FormEvent } from 'react'
import { Alert, Badge, Button, Dialog, Field, GlassNavigation, Icon, IconButton, SelectField, Snackbar, Typography, WallpaperBackdrop, useDesign, type IconName } from './design-system'
import { useTasks } from './domain/store'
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
  const { resolvedTimeZone } = useDesign()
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
  return <div className="ds-app" data-ui-version="md3">
    <WallpaperBackdrop />
    <a className="ds-skip-link" href="#main-content">跳到主要内容</a>
    <header className="ds-app-header"><a className="ds-brand" href="?page=schedule" onClick={event => { event.preventDefault(); navigate('schedule') }}><span className="ds-brand-symbol"><Icon name="tasks" /></span><Typography component="span" variant="h2">群务台</Typography></a><div className="ds-header-actions"><Button variant="text" component="a" href="legacy.html?design=paper">旧版预览</Button><IconButton label="添加事项" icon="add" onClick={() => setAddOpen(true)} /></div></header>
    <main id="main-content" className="ds-main" tabIndex={-1} aria-label={active.label}>
      {page === 'schedule' && <SchedulePage key={scheduleVersion} timeZone={resolvedTimeZone} onSelectTask={setSelected} />}
      {page === 'courses' && <CoursesPage />}
      {page === 'tasks' && <TasksPage onSelectTask={setSelected} onAdd={() => setAddOpen(true)} />}
      {page === 'sources' && <SourcesPage onAdd={() => setAddOpen(true)} />}
      {page === 'reminders' && <RemindersPage />}
      {page === 'display' && <DisplayPage />}
      {page === 'data' && <DataPage />}
    </main>
    <GlassNavigation>
      {pages.map(item => <Button key={item.id} variant="text" className={`ds-nav-item ${['sources', 'display', 'data'].includes(item.id) ? 'ds-desktop-nav' : ''} ${page === item.id ? 'is-active' : ''}`} aria-label={item.id === 'tasks' && pendingCount ? `${Math.min(pendingCount, 99)}${pendingCount > 99 ? '+' : ''} ${item.label}` : item.label} aria-description={item.id === 'tasks' ? `${pendingCount} 件待处理事项` : undefined} aria-current={page === item.id ? 'page' : undefined} onClick={() => navigate(item.id)}>
        <span className="ds-nav-icon" aria-hidden="true">{item.id === 'tasks' ? <Badge badgeContent={pendingCount} color="error" max={99}><Icon name={item.icon} /></Badge> : <Icon name={item.icon} />}</span><span>{item.label}</span>
      </Button>)}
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
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [date, setDate] = useState('2026-11-27')
  const [time, setTime] = useState('')
  const [category, setCategory] = useState<Task['category']>('班级')
  const [timeKind, setTimeKind] = useState<'start' | 'deadline'>('deadline')
  const [error, setError] = useState('')
  const [textError, setTextError] = useState('')
  function submit(event: FormEvent) {
    event.preventDefault()
    if (!title.trim()) { setError('请输入事项名称'); return }
    if (!text.trim()) { setTextError('请输入消息原文'); return }
    const task: Task = { id: crypto.randomUUID(), title: title.trim(), description: text.trim(), original: text.trim(), source: '手动录入', initials: '手', category, sender: '我', received: '刚刚', date, time: time || undefined, timeKind, due: date ? `${date}${time ? ` ${time}` : ' · 时间待确认'}` : '尚未确定', review: !date || !time, sources: 1 }
    addTask(task)
    setTitle(''); setText(''); setTime(''); setError(''); setTextError(''); onClose()
  }
  return <Dialog open={open} title="手动添加事项" onClose={onClose} actions={<><Button variant="text" onClick={onClose}>取消</Button><Button type="submit" form="add-task-form">添加事项</Button></>}><form id="add-task-form" className="ds-page-stack" onSubmit={submit}>
    <Field label="事项名称" required autoFocus value={title} error={Boolean(error)} helperText={error} onChange={event => { setTitle(event.target.value); setError('') }} slotProps={{ htmlInput: { maxLength: 120 } }} />
    <Field label="消息原文" required multiline minRows={3} value={text} error={Boolean(textError)} helperText={textError} onChange={event => { setText(event.target.value); setTextError('') }} />
    <div className="ds-field-grid"><Field label="日期" type="date" value={date} onChange={event => setDate(event.target.value)} slotProps={{ inputLabel: { shrink: true } }} /><Field label="时间" type="time" value={time} onChange={event => setTime(event.target.value)} slotProps={{ inputLabel: { shrink: true } }} /></div>
    <SelectField label="时间含义" value={timeKind} onChange={value => setTimeKind(value as 'start' | 'deadline')} options={[{ value: 'deadline', label: '截止时间' }, { value: 'start', label: '开始时间' }]} />
    <SelectField label="分类" value={category} onChange={value => setCategory(value as Task['category'])} options={['课程', '活动', '班级', '生活'].map(value => ({ value, label: value }))} />
  </form></Dialog>
}
