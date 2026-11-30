import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { Archive, Bell, BookOpen, CalendarDays, Check, CheckCheck, ChevronDown, ChevronLeft, ChevronRight, Clock3, CloudSun, Database, Download, Eye, FileText, Inbox, List, MapPin, MessageSquare, Monitor, Palette, Paperclip, Plus, Search, ShieldCheck, Unplug, Upload, Users, X } from 'lucide-react'
import LiquidGlass from 'liquid-glass-react'
import { Popover } from 'radix-ui'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './components/ui/dialog'
import { useTasks } from './store'
import { type Task, type Collection } from './data'
import { usePersonalization, WallpaperSettings, PaletteSettings, FontSettings } from './personalization'
import { useTimeZone, TimeZoneSettings } from './time-zone'
import { useTransparency, TransparencySettings } from './transparency'
import './paper-workspace.css'
import './liquid-glass.css'
import './personalization.css'
import './course-workspace.css'
import './agenda-workspace.css'
import './theme-variants.css'
import './schedule-refinements.css'
import './visual-system.css'
import './interaction-motion.css'
import './transparency.css'

type Course = { id: string; name: string; day: number; slot: number; room: string; teacher: string; time: string; kind: string }
type Page = 'schedule' | 'courses' | 'tasks' | 'sources' | 'reminders' | 'display' | 'data'
type Selection = { kind: 'course'; course: Course } | { kind: 'task'; task: Task }
type SettingsLayout = 'aligned' | 'split' | 'compact'
type GlassMode = 'lite' | 'high' | null
type CalendarMode = 'inline' | 'dropdown'
type Props = { courses: Course[]; theme: string; variants: { id: string; name: string; library?: string }[]; onDesignChange: (value: string) => void }
function useMediaPreference(query: string) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const media = window.matchMedia(query)
    const update = () => setMatches(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [query])
  return matches
}
const today = '2026-11-27'
const controlRefractionMap = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="horizontal"><stop stop-color="#000000"/><stop offset=".16" stop-color="#800000"/><stop offset=".84" stop-color="#800000"/><stop offset="1" stop-color="#ff0000"/></linearGradient><linearGradient id="vertical" x2="0" y2="1"><stop stop-color="#000000"/><stop offset=".16" stop-color="#008000"/><stop offset=".84" stop-color="#008000"/><stop offset="1" stop-color="#00ff00"/></linearGradient></defs><rect width="100" height="100" fill="url(#horizontal)"/><rect width="100" height="100" fill="url(#vertical)" style="mix-blend-mode:screen"/></svg>')}`
const weekdays = ['一', '二', '三', '四', '五', '六', '日']
const courseWeekDays = [6, 0, 1, 2, 3, 4, 5]
const coursePeriods = Array.from({ length: 13 }, (_, index) => index + 1)
const navigation = [
  { id: 'schedule', label: '今天', icon: CalendarDays },
  { id: 'courses', label: '课表', icon: BookOpen },
  { id: 'tasks', label: '事项', icon: Inbox },
  { id: 'sources', label: '消息接入', icon: Unplug },
  { id: 'reminders', label: '提醒', icon: Bell },
  { id: 'display', label: '显示', icon: Monitor },
  { id: 'data', label: '数据', icon: Database },
] as const
const collections: { id: Collection; name: string }[] = [
  { id: 'all', name: '待处理' }, { id: 'review', name: '待确认' }, { id: 'completed', name: '已完成' },
]
const platforms = [
  { id: 'qq', name: 'QQ 群', initial: 'Q', taskIds: ['report', 'math', 'lecture', 'english', 'class'] },
  { id: 'wechat', name: '微信群', initial: '微', taskIds: ['meeting', 'competition'] },
  { id: 'dingtalk', name: '钉钉', initial: '钉', taskIds: [] },
  { id: 'learning', name: '学习通', initial: '学', taskIds: [] },
  { id: 'manual', name: '手动录入', initial: '录', taskIds: ['library'] },
]

function dateObject(value: string) { return new Date(`${value}T12:00:00`) }
function dateKey(value: Date) { return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}` }
function shiftDate(value: string, days: number) { const date = dateObject(value); date.setDate(date.getDate() + days); return dateKey(date) }
function dateLabel(value: string) { const date = dateObject(value); return `${date.getMonth() + 1} 月 ${date.getDate()} 日` }
function weekday(value: string) { return (dateObject(value).getDay() + 6) % 7 }
function mixHex(hex: string, target: string, amount: number) {
  const parse = (value: string) => [1, 3, 5].map(index => Number.parseInt(value.slice(index, index + 2), 16))
  const source = parse(hex); const destination = parse(target)
  return `#${source.map((value, index) => Math.round(value + (destination[index] - value) * amount).toString(16).padStart(2, '0')).join('')}`
}
function readStoredThemeColor() {
  try { return window.localStorage.getItem('pw-custom-primary') } catch { return null }
}
function storeThemeColor(value: string | null) {
  try { value ? window.localStorage.setItem('pw-custom-primary', value) : window.localStorage.removeItem('pw-custom-primary') } catch { /* Storage can be unavailable in embedded previews. */ }
}
function Toggle({ label, checked, onChange, disabled = false }: { label: string; checked: boolean; onChange: (value: boolean) => void; disabled?: boolean }) {
  return <button type="button" className="pw-toggle" role="switch" aria-label={label} aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)}><span /></button>
}
function Chip({ children, tone = 'green' }: { children: ReactNode; tone?: string }) { return <span className={`pw-chip pw-${tone}`}>{children}</span> }
function Empty({ title }: { title: string }) { return <div className="pw-empty"><CheckCheck size={26} /><h3>{title}</h3></div> }
function Disclosure({ id, title, icon, open, onToggle, children }: { id: string; title: string; icon: ReactNode; open: boolean; onToggle: () => void; children: ReactNode }) {
  return <section className={`pw-disclosure ${open ? 'is-open' : ''}`}>
    <button type="button" className="pw-disclosure-trigger" aria-expanded={open} aria-controls={`${id}-content`} onClick={onToggle}>
      <span className="pw-disclosure-icon">{icon}</span>
      <span className="pw-disclosure-copy"><strong>{title}</strong></span>
      <ChevronDown className="pw-disclosure-chevron" size={18} aria-hidden="true" />
    </button>
    {open && <div className="pw-disclosure-content" id={`${id}-content`}>{children}</div>}
  </section>
}

function MiniCalendar({ date, onChange, tasks, courses }: { date: string; onChange: (value: string) => void; tasks: Task[]; courses: Course[] }) {
  const [month, setMonth] = useState(date.slice(0, 7))
  useEffect(() => setMonth(date.slice(0, 7)), [date])
  const first = dateObject(`${month}-01`)
  const offset = (first.getDay() + 6) % 7
  const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  const cells = Array.from({ length: Math.ceil((offset + length) / 7) * 7 }, (_, index) => shiftDate(`${month}-01`, index - offset))
  function move(amount: number) { const next = new Date(first); next.setMonth(next.getMonth() + amount); setMonth(dateKey(next).slice(0, 7)) }
  return <section className="pw-calendar" aria-label="选择日程日期">
    <div className="pw-calendar-heading"><strong>{first.getFullYear()} 年 {first.getMonth() + 1} 月</strong><button className="pw-icon" aria-label="上个月" onClick={() => move(-1)}><ChevronLeft size={16} /></button><button className="pw-icon" aria-label="下个月" onClick={() => move(1)}><ChevronRight size={16} /></button></div>
    <div className="pw-calendar-grid">{weekdays.map(day => <span key={day}>{day}</span>)}{cells.map(value => <button key={value} aria-label={`${value} 日程`} aria-pressed={date === value} className={`${value.slice(0, 7) !== month ? 'pw-outside' : ''} ${value === today ? 'pw-today' : ''}`} onClick={() => onChange(value)}>{dateObject(value).getDate()}{(tasks.some(task => task.date === value) || courses.some(course => course.day === weekday(value))) && <i />}</button>)}</div>
    <button className="pw-text-button" onClick={() => onChange(today)}>回到今天（示例日期）</button>
  </section>
}

export function PaperWorkspace({ courses, theme, variants, onDesignChange }: Props) {
  const store = useTasks()
  const personalization = usePersonalization()
  const clockSettings = useTimeZone()
  const transparency = useTransparency()
  const [appRoot, setAppRoot] = useState<HTMLDivElement | null>(null)
  const smallScreen = useMediaPreference('(max-width: 699px)')
  const [page, setPage] = useState<Page>(() => {
    const requestedPage = new URLSearchParams(window.location.search).get('page')
    return requestedPage === 'courses' || requestedPage === 'tasks' || requestedPage === 'sources' || requestedPage === 'reminders' || requestedPage === 'display' || requestedPage === 'data' ? requestedPage : 'schedule'
  })
  const requestedSettingsLayout = new URLSearchParams(window.location.search).get('settingsLayout')
  const settingsLayout: SettingsLayout = requestedSettingsLayout === 'split' || requestedSettingsLayout === 'compact' ? requestedSettingsLayout : 'aligned'
  const [glassMode, setGlassMode] = useState<GlassMode>(() => {
    const requestedGlass = new URLSearchParams(window.location.search).get('glass')
    return requestedGlass === 'off' ? null : requestedGlass === 'lite' ? 'lite' : 'high'
  })
  const systemReducedTransparency = useMediaPreference('(prefers-reduced-transparency: reduce)')
  const reduceMotion = useMediaPreference('(prefers-reduced-motion: reduce)')
  const reduceTransparency = systemReducedTransparency || transparency.value === 0
  const settingsPage = page === 'reminders' || page === 'display' || page === 'data'
  const [date, setDate] = useState(today)
  const [selection, setSelection] = useState<Selection | null>(null)
  const [mobileDetail, setMobileDetail] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const detailTrigger = useRef<HTMLElement | null>(null)
  const inboxStatus = useRef<HTMLButtonElement | null>(null)
  const [narrowScreen, setNarrowScreen] = useState(() => window.matchMedia('(max-width: 1099px)').matches)
  const [modal, setModal] = useState<'import' | null>(null)
  const modalTrigger = useRef<HTMLElement | null>(null)
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [calendarMode, setCalendarMode] = useState<CalendarMode>(() => {
    try { return localStorage.getItem('pw-calendar-mode') === 'dropdown' ? 'dropdown' : 'inline' } catch { return 'inline' }
  })
  const [week, setWeek] = useState(13)
  const compactCourses = useMediaPreference('(max-width: 699px)')
  const [requestedCourseView, setCourseView] = useState<'day' | 'week' | null>(null)
  const courseView = requestedCourseView ?? (compactCourses ? 'day' : 'week')
  const [courseDay, setCourseDay] = useState(() => weekday(today))
  const dailyCourses = courses.filter(course => course.day === courseDay).sort((first, second) => first.slot - second.slot)
  const [platformId, setPlatformId] = useState('qq')
  const [sourceQuery, setSourceQuery] = useState('')
  const [subscriptions, setSubscriptions] = useState<Record<string, boolean>>({})
  const [showSources, setShowSources] = useState(true)
  const [dataView, setDataView] = useState<'cards' | 'list' | 'bars' | 'donut' | 'apple'>('cards')
  const [napcatUrl, setNapcatUrl] = useState(() => { try { return localStorage.getItem('pw-napcat-url') || 'http://127.0.0.1:3001' } catch { return 'http://127.0.0.1:3001' } })
  const [napcatToken, setNapcatToken] = useState(() => { try { return localStorage.getItem('pw-napcat-token') || '' } catch { return '' } })
  const [napcatState, setNapcatState] = useState<'idle' | 'connecting' | 'online' | 'error'>('idle')
  const [napcatMessage, setNapcatMessage] = useState('')
  const [napcatGroups, setNapcatGroups] = useState<{ id: string; name: string }[]>([])
  const [napcatSubs, setNapcatSubs] = useState<Record<string, boolean>>({})
  const [remind, setRemind] = useState(true)
  const [advance, setAdvance] = useState('30')
  const [digest, setDigest] = useState(true)
  const [digestTime, setDigestTime] = useState('08:00')
  const [quiet, setQuiet] = useState(true)
  const [quietStart, setQuietStart] = useState('23:00')
  const [quietEnd, setQuietEnd] = useState('07:00')
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({})
  const [customThemeColor, setCustomThemeColor] = useState(() => readStoredThemeColor() || '#356b73')
  const [notice, setNotice] = useState('')
  const [importTitle, setImportTitle] = useState('')
  const [importText, setImportText] = useState('')
  const [importKind, setImportKind] = useState<'start' | 'deadline'>('deadline')
  const [error, setError] = useState('')
  const [now, setNow] = useState(() => new Date())
  const nowText = clockSettings.formatter.format(now)
  const hourly = Array.from({ length: 5 }, (_, index) => {
    const hour = new Date(now)
    hour.setHours(hour.getHours() + index)
    return { time: index === 0 ? '现在' : `${String(hour.getHours()).padStart(2, '0')}:00`, temp: Math.max(12, 18 - index), cond: index === 0 ? '多云' : index % 2 ? '晴' : '多云' }
  })
  const activeTasks = store.tasks.filter(task => !store.archived.includes(task.id))
  const pending = activeTasks.filter(task => !store.done.includes(task.id))
  const dataStats = [
    { label: '全部事项', value: store.tasks.length },
    { label: '待处理', value: pending.length },
    { label: '已完成（未归档）', value: store.count('completed') },
    { label: '已归档', value: store.archived.length },
  ]
  const dataChart = [
    { label: '待处理', value: store.count('all') },
    { label: '待确认', value: store.count('review') },
    { label: '已完成', value: store.count('completed') },
    { label: '已归档', value: store.count('archived') },
  ]
  const chartTotal = dataChart.reduce((sum, item) => sum + item.value, 0) || 1
  const scheduledReminders = pending.filter(task => task.date && task.time && !task.review).sort((first, second) => `${first.date} ${first.time}`.localeCompare(`${second.date} ${second.time}`))
  const urgentTask = scheduledReminders.find(task => task.date <= today)
  const selectedDayCourses = courses.filter(course => course.day === weekday(date))
  const selectedDayTasks = activeTasks.filter(task => task.date === date)
  const schedule = [
    ...selectedDayCourses.map(course => ({ kind: 'course' as const, course, time: course.time.split('–')[0] })),
    ...selectedDayTasks.map(task => ({ kind: 'task' as const, task, time: task.review ? '' : task.time ?? '' })),
  ].sort((first, second) => (first.time || '99:99').localeCompare(second.time || '99:99'))
  const platform = platforms.find(item => item.id === platformId)!
  const sourceTasks = store.tasks.filter(task => platform.taskIds.includes(task.id) || (platform.id === 'manual' && task.source === '手动录入'))
  const groups = [...new Set(sourceTasks.map(task => task.source))]
  const filteredSourceGroups = groups.filter(group => group.includes(sourceQuery.trim()))
  const inboxTasks = store.visibleTasks.filter(task => store.collection !== 'all' || !task.review)
    .sort((first, second) => `${first.date || '9999'} ${first.time || '99:99'}`.localeCompare(`${second.date || '9999'} ${second.time || '99:99'}`))
  const inboxCount = (collection: Collection) => collection === 'all' ? pending.filter(task => !task.review).length : store.count(collection)
  const inspected = selection
  const weekStart = shiftDate('2026-11-22', (week - 13) * 7)
  const courseDate = (day: number) => shiftDate(weekStart, (day + 1) % 7)
  const titles = { schedule: date === today ? '今天' : '日程', courses: '课表', tasks: '事项', sources: '消息接入', reminders: '提醒设置', display: '显示与外观', data: '数据与存储' }
  const themeStyle = { ...personalization.style, '--pw-material-amount': !glassMode || reduceTransparency ? 0 : transparency.value / 100, ...(theme === 'paper' ? {
    '--pw-primary': customThemeColor,
    '--pw-primary-strong': mixHex(customThemeColor, '#000000', .22),
    '--pw-primary-soft': mixHex(customThemeColor, '#ffffff', .84),
    '--pw-primary-pale': mixHex(customThemeColor, '#ffffff', .94),
  } : {}) } as CSSProperties
  const navigationContent = <nav className="pw-bottom-nav" aria-label="主导航">{navigation.map(item => <button key={item.id} aria-current={page === item.id ? 'page' : undefined} aria-label={item.id === 'tasks' ? `事项，${pending.length} 件待处理` : item.label} onClick={() => navigate(item.id)}><span className="pw-nav-icon"><item.icon size={21} strokeWidth={page === item.id ? 2.2 : 1.7} />{item.id === 'tasks' && pending.length > 0 && <span className="pw-badge" aria-hidden="true">{pending.length > 99 ? '99+' : pending.length}</span>}</span><span>{item.label}</span></button>)}</nav>

  useEffect(() => { if (!notice) return; const timer = window.setTimeout(() => setNotice(''), 4000); return () => window.clearTimeout(timer) }, [notice])
  useEffect(() => { const timer = window.setInterval(() => setNow(new Date()), 30000); return () => window.clearInterval(timer) }, [])
  useEffect(() => { window.scrollTo(0, 0) }, [page])
  useEffect(() => {
    const selector = '.pw-rail,.pw-content,.pw-inspector,.pw-inbox,.pw-source-page,.pw-single-panel,.pw-variant-window,.pw-platform-window,.pw-source-window,.pw-timetable-scroll,.pw-floating-calendar,.pw-dialog'
    const update = (element: HTMLElement) => {
      const canX = element.scrollWidth > element.clientWidth + 1
      const canY = element.scrollHeight > element.clientHeight + 1
      const stickyToolbar = element.querySelector<HTMLElement>(':scope > .pw-content-toolbar')
      const hasStickyToolbar = stickyToolbar && window.getComputedStyle(stickyToolbar).position === 'sticky'
      const hasFixedChrome = element.classList.contains('pw-dialog')
      element.dataset.scrollFade = canY ? 'y' : canX ? 'x' : 'none'
      element.dataset.fadeTop = String(canY && !hasStickyToolbar && !hasFixedChrome && element.scrollTop > 1)
      element.dataset.fadeBottom = String(canY && element.scrollTop + element.clientHeight < element.scrollHeight - 1)
      element.dataset.fadeLeft = String(canX && element.scrollLeft > 1)
      element.dataset.fadeRight = String(canX && element.scrollLeft + element.clientWidth < element.scrollWidth - 1)
    }
    let ticking = false
    const refresh = () => {
      if (ticking) return
      ticking = true
      requestAnimationFrame(() => { ticking = false; document.querySelectorAll<HTMLElement>(selector).forEach(update) })
    }
    const onScroll = (event: Event) => { const target = event.target; if (target instanceof HTMLElement && target.closest(selector)) update(target) }
    const observer = new MutationObserver(refresh)
    document.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', refresh)
    observer.observe(document.body, { childList: true, subtree: true })
    refresh()
    return () => { document.removeEventListener('scroll', onScroll, true); window.removeEventListener('resize', refresh); observer.disconnect() }
  }, [page, modal, mobileDetail, selection, filtersOpen, openSections, calendarMode, courseView, smallScreen, glassMode, reduceTransparency, store.collection, store.query, store.category, store.tasks, store.done, store.archived])
  useEffect(() => {
    const media = window.matchMedia('(max-width: 1099px)')
    const update = () => { setNarrowScreen(media.matches); setMobileDetail(false) }
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  function navigate(next: Page) {
    setCalendarOpen(false)
    if (next === 'schedule') { setDate(today); setSelection(null) }
    if (next === page) return
    if (next === 'tasks') { store.setCollection('all'); store.setQuery(''); store.setCategory('全部来源'); setFiltersOpen(false) }
    setOpenSections({})
    setSelection(null); setMobileDetail(false); setPage(next)
  }
  function toggleSection(id: string) { setOpenSections(current => ({ ...current, [id]: !current[id] })) }
  function choose(item: Selection) { detailTrigger.current = document.activeElement as HTMLElement; setSelection(item); setMobileDetail(true) }
  function changeDate(value: string) { setDate(value); setSelection(null) }
  function changeCalendarMode(value: CalendarMode) {
    setCalendarMode(value)
    setCalendarOpen(false)
    try { localStorage.setItem('pw-calendar-mode', value) } catch { setNotice('当前浏览器无法保存偏好，本次切换仍然有效。') }
  }
  function changeGlassMode(value: GlassMode) {
    setGlassMode(value)
    const url = new URL(window.location.href)
    url.searchParams.set('glass', value ?? 'off')
    window.history.replaceState({}, '', url)
  }
  function trackGlassLight(event: ReactPointerEvent<HTMLElement>) {
    if (!glassMode || reduceTransparency || reduceMotion || event.pointerType === 'touch') return
    const target = (event.target as HTMLElement).closest<HTMLElement>('button,.pw-bottom-nav,.pw-content-toolbar,.pw-dialog,.pw-floating-calendar,.pw-single-panel>.pw-disclosure,.pw-rail,.pw-inspector')
    if (!target) return
    const rect = target.getBoundingClientRect()
    target.style.setProperty('--pw-glass-x', `${((event.clientX - rect.left) / rect.width) * 100}%`)
    target.style.setProperty('--pw-glass-y', `${((event.clientY - rect.top) / rect.height) * 100}%`)
  }
  function changeCollection(value: Collection) { store.setCollection(value); setSelection(null); setFiltersOpen(false) }
  function changeCategory(value: string) { store.setCategory(value); setSelection(null); setFiltersOpen(false) }
  function openModal(kind: 'import') {
    modalTrigger.current = document.activeElement as HTMLElement
    setModal(kind)
  }
  function openImport() { setError(''); openModal('import') }
  async function connectNapCat() {
    const base = napcatUrl.trim().replace(/\/+$/, '')
    if (!base) { setNapcatState('error'); setNapcatMessage('请填写 NapCat API 地址。'); return }
    setNapcatState('connecting'); setNapcatMessage('正在连接 NapCat…')
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (napcatToken) headers.Authorization = `Bearer ${napcatToken}`
    try {
      const statusRes = await fetch(`${base}/get_status`, { method: 'POST', headers, body: '{}' })
      if (!statusRes.ok) throw new Error(`状态接口 ${statusRes.status}`)
      const groupRes = await fetch(`${base}/get_group_list`, { method: 'POST', headers, body: '{}' })
      if (!groupRes.ok) throw new Error(`群列表接口 ${groupRes.status}`)
      const payload = await groupRes.json() as { data?: Array<{ group_id?: string | number; group_name?: string }> }
      const list = (payload.data || []).map((group, index) => ({ id: String(group.group_id ?? `group-${index}`), name: group.group_name || String(group.group_id ?? `群 ${index + 1}`) }))
      setNapcatGroups(list)
      setNapcatState('online')
      setNapcatMessage(`已连接，发现 ${list.length} 个群。`)
      try { localStorage.setItem('pw-napcat-url', base); localStorage.setItem('pw-napcat-token', napcatToken) } catch { /* storage unavailable */ }
    } catch (error) {
      setNapcatState('error')
      setNapcatMessage(error instanceof Error ? `连接失败：${error.message}。请确认 NapCat 已启动、地址/Token 正确，并允许跨域访问。` : '连接失败，请检查 NapCat 配置。')
    }
  }
  function disconnectNapCat() { setNapcatState('idle'); setNapcatGroups([]); setNapcatMessage(''); setNapcatSubs({}) }
  function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!importTitle.trim() || !importText.trim()) { setError('请填写事项标题和通知原文。'); return }
    const fields = new FormData(event.currentTarget)
    const importDate = String(fields.get('date') ?? '')
    const importTime = String(fields.get('time') ?? '')
    const task: Task = { id: `manual-${crypto.randomUUID()}`, title: importTitle.trim(), source: '手动录入', initials: '录', category: '生活', received: '刚刚', due: importDate ? `${importDate}${importTime ? ` ${importTime}` : ' · 时间待确认'}` : '日期待确认', date: importDate, time: importTime || undefined, timeKind: importKind, review: !importDate || !importTime, sources: 1, sender: '我', description: importText.trim(), original: importText.trim() }
    store.addTask(task); store.setCollection(task.review ? 'review' : 'all'); store.setQuery(''); store.setCategory('全部来源'); setSelection(null); setModal(null); setImportTitle(''); setImportText(''); setNotice(`已加入${task.review ? '待确认' : '待处理'}；刷新后不保留。`)
  }
  function exportData() {
    const blob = new Blob([JSON.stringify({ tasks: store.tasks, done: store.done, archived: store.archived, subscriptions, preferences: { font: personalization.font, coursePalette: personalization.palette, wallpaperMode: personalization.wallpaper.mode, showSources, compact: store.compact, remind, advance, digest, digestTime, quiet, quietStart, quietEnd } }, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = '群务台-示例数据.json'; anchor.click(); URL.revokeObjectURL(url)
  }
  function saveCustomTheme() {
    storeThemeColor(customThemeColor)
    setNotice('已保存为用户自定义主题。')
  }
  function resetCustomTheme() {
    storeThemeColor(null)
    const defaultColor = '#356b73'
    setCustomThemeColor(defaultColor)
    setNotice('已恢复深松青主题。')
  }
  function taskDetails(task: Task) { return <>
    <div className="pw-detail-type"><Chip tone={task.review ? 'sky' : 'green'}>{store.archived.includes(task.id) ? '已归档' : store.done.includes(task.id) ? '已完成' : task.review ? '待确认' : '待处理'}</Chip><span>{task.category}</span></div>
    <h2>{task.title}</h2>
    <dl className="pw-metadata"><div><dt><Clock3 size={14} />{task.timeKind === 'start' ? '开始时间' : '截止时间'}</dt><dd>{task.date ? `${dateLabel(task.date)} ${task.review ? '时刻待确认' : task.time || '时刻待确认'}` : '日期待确认'}</dd></div><div><dt><Users size={14} />消息来源</dt><dd>{task.source}</dd></div><div><dt><MessageSquare size={14} />发布人</dt><dd>{task.sender}</dd></div></dl>
    {task.changed && <div className="pw-inline-note pw-sky">时间有更新，请以最新原文为准。</div>}
    <section className="pw-detail-section"><h3>事项说明</h3><p>{task.description}</p></section>
    <section className="pw-detail-section"><h3>通知原文 <span>{task.received}</span></h3><blockquote>{task.original}</blockquote></section>
    {task.attachment && <div className="pw-attachment"><Paperclip size={16} /><span>{task.attachment}</span></div>}
    <div className="pw-detail-actions"><button className="pw-button pw-primary" onClick={() => store.toggleDone(task.id)}><Check size={16} />{store.done.includes(task.id) ? '撤销完成' : '标记完成'}</button><button className="pw-button" onClick={() => { store.toggleArchive(task.id); setNotice(store.archived.includes(task.id) ? '已恢复到事项。' : '已归档，可在事项的已归档中恢复。') }}><Archive size={15} />{store.archived.includes(task.id) ? '恢复' : '归档'}</button></div>
  </> }
  function courseDetails(course: Course) { return <><div className="pw-detail-type"><Chip tone={course.kind === 'math' ? 'purple' : 'blue'}>课程 · 示例</Chip><span>每周{weekdays[course.day]}</span></div><h2>{course.name}</h2><dl className="pw-metadata"><div><dt><Clock3 size={14} />上课时间</dt><dd>{course.time}</dd></div><div><dt><MapPin size={14} />上课地点</dt><dd>{course.room}</dd></div><div><dt><Users size={14} />任课教师</dt><dd>{course.teacher}</dd></div><div><dt><BookOpen size={14} />课程节次</dt><dd>第 {course.slot * 2 + 1}–{course.slot * 2 + 2} 节</dd></div></dl></> }
  return <div ref={setAppRoot} className={`pw-app pw-personalized pw-theme-${theme} ${personalization.wallpaper.mode !== 'default' ? 'pw-has-wallpaper' : ''} ${store.compact ? 'pw-compact' : ''} ${glassMode ? `pw-glass-${glassMode}` : ''} ${reduceTransparency ? 'pw-reduce-transparency' : ''}`} style={themeStyle} onPointerMove={trackGlassLight}>
    {personalization.wallpaper.mode !== 'default' && <div className="pw-wallpaper-layer" aria-hidden="true" />}
    {glassMode && !reduceTransparency && <svg className="pw-glass-definitions" aria-hidden="true" focusable="false"><defs><filter id="pw-control-refraction" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB"><feImage href={controlRefractionMap} result="edge-map" preserveAspectRatio="none" /><feDisplacementMap in="SourceGraphic" in2="edge-map" scale={glassMode === 'high' ? 7 : 3} xChannelSelector="R" yChannelSelector="G" /></filter></defs></svg>}
    <a className="pw-skip" href="#paper-main">跳到主要内容</a>
    <main id="paper-main" className={`pw-main ${settingsPage ? 'pw-settings-main' : ''} ${page === 'courses' ? 'pw-course-main' : ''} ${page === 'schedule' ? 'pw-agenda-main' : ''}`} data-settings-layout={settingsPage ? settingsLayout : undefined}>
      <header key={page} className="pw-page-heading"><h1>{titles[page]}</h1></header>

      {page === 'schedule' && <div className={`pw-workspace pw-schedule-workspace ${calendarMode === 'dropdown' ? 'pw-calendar-dropdown-layout' : ''} ${calendarMode === 'inline' && !smallScreen ? 'pw-schedule-with-calendar' : ''}`}>
        {calendarMode === 'inline' && !smallScreen && <aside className="pw-rail pw-calendar-rail"><MiniCalendar date={date} onChange={changeDate} tasks={activeTasks} courses={courses} /></aside>}
        <section className="pw-content" aria-label="当日日程">
          <div className="pw-content-toolbar"><div className="pw-toolbar-actions pw-date-nav"><button className="pw-icon" aria-label="前一天" onClick={() => changeDate(shiftDate(date, -1))}><ChevronLeft size={17} /></button><button className="pw-icon" aria-label="后一天" onClick={() => changeDate(shiftDate(date, 1))}><ChevronRight size={17} /></button>{calendarMode === 'dropdown' && <Popover.Root open={calendarOpen} onOpenChange={setCalendarOpen}><Popover.Trigger asChild><button className="pw-icon pw-calendar-trigger" aria-label="展开或收起日历"><CalendarDays size={17} /></button></Popover.Trigger><Popover.Portal container={appRoot}><Popover.Content className="pw-floating-calendar" align="end" side="bottom" sideOffset={12} collisionPadding={16} aria-label="下拉日历" onOpenAutoFocus={event => { event.preventDefault(); requestAnimationFrame(() => appRoot?.querySelector<HTMLButtonElement>('.pw-floating-calendar [aria-pressed=true]')?.focus()) }}><MiniCalendar date={date} onChange={value => { changeDate(value); setCalendarOpen(false) }} tasks={activeTasks} courses={courses} /></Popover.Content></Popover.Portal></Popover.Root>}</div></div>
          <div className="pw-schedule-meta" aria-label="天气与日期">
            <Popover.Root><Popover.Trigger asChild><button className="pw-weather-box" aria-label="查看天气样式预览（示例数据）"><span className="pw-weather-top"><span className="pw-weather-icon"><CloudSun size={22} aria-hidden="true" /></span><span className="pw-weather-copy"><strong>18<span>°</span></strong><small>多云</small></span><span className="pw-weather-place">武汉</span></span><span className="pw-weather-hourly" aria-hidden="true">{hourly.map((item, index) => <span className="pw-hour" key={index}><small>{item.time}</small><strong>{item.temp}°</strong><em>{item.cond}</em></span>)}</span></button></Popover.Trigger><Popover.Portal container={appRoot}><Popover.Content className="pw-floating-calendar pw-weather-popover" align="start" sideOffset={12} collisionPadding={16} aria-label="天气样式预览"><div className="pw-weather-heading"><h2>武汉天气 · 示例</h2><Popover.Close asChild><button className="pw-icon" aria-label="关闭天气预览"><X size={16} /></button></Popover.Close></div><div className="pw-weather-summary"><CloudSun size={40} aria-hidden="true" /><strong>18<span>°C</span></strong><span>多云</span></div><dl className="pw-weather-facts"><div><dt>最高 / 最低</dt><dd>21° / 13°</dd></div><div><dt>体感温度</dt><dd>17°</dd></div></dl><div className="pw-weather-hourly-list" aria-label="未来几小时天气">{hourly.map((item, index) => <div className="pw-weather-hour-row" key={index}><span>{item.time}</span><strong>{item.temp}°</strong><small>{item.cond}</small></div>)}</div></Popover.Content></Popover.Portal></Popover.Root>
            <div className="pw-date-box">
              <div className="pw-date-content">
                <time className="pw-date-stamp" dateTime={date} aria-label={`${dateObject(date).getFullYear()}年${dateLabel(date)}`}>
                  <span className="pw-date-month">{dateObject(date).getMonth() + 1}/</span>
                  <strong className="pw-date-day">{dateObject(date).getDate()}</strong>
                </time>
                <div className="pw-date-context">
                  <span className="pw-date-week">星期{weekdays[weekday(date)]}</span>
                  <span className="pw-date-year">{dateObject(date).getFullYear()} 年</span>
                  <span className="pw-date-clock" title={`当前时间 · ${clockSettings.resolvedTimeZone}`}><Clock3 size={14} aria-hidden="true" /><time dateTime={now.toISOString()} aria-label={`当前时间 ${nowText}，时区 ${clockSettings.resolvedTimeZone}`}>{nowText}</time></span>
                </div>
              </div>
            </div>
          </div>
          {calendarMode === 'inline' && smallScreen && <div className="pw-inline-calendar"><MiniCalendar date={date} onChange={changeDate} tasks={activeTasks} courses={courses} /></div>}
          {date === today && <section className={`pw-urgent ${urgentTask ? '' : 'pw-urgent-clear'}`} aria-label="优先处理">
            {urgentTask ? <><div className="pw-urgent-heading"><span><Clock3 size={15} />优先处理</span></div><h2 className="pw-urgent-title">{urgentTask.title}</h2><div className="pw-urgent-time"><Clock3 size={14} />{urgentTask.date < today ? `${dateLabel(urgentTask.date)} · 已逾期` : '今天'} {urgentTask.time} {urgentTask.timeKind === 'start' ? '开始' : '截止'}</div></> : <><CheckCheck size={20} /><div><strong>今天的明确安排已处理完</strong></div></>}
          </section>}
          <div className="pw-timeline-heading"><h2>{date === today ? '今天的时间线' : '当日时间线'}</h2><span>{schedule.length} 项安排</span></div>
          <ol className="pw-schedule-list pw-timeline" aria-label="日程时间线">{schedule.map(entry => {
            const item = entry.kind === 'course' ? entry.course : entry.task
            const completed = entry.kind === 'task' && store.done.includes(entry.task.id)
            const selected = inspected?.kind === entry.kind && (inspected.kind === 'course' ? inspected.course.id : inspected.task.id) === item.id
            return <li key={`${entry.kind}-${item.id}`} className={`${selected ? 'pw-selected' : ''} ${completed ? 'pw-done' : ''}`}>
              {entry.kind === 'task' ? <button className="pw-timeline-check" role="checkbox" aria-label={`${completed ? '撤销完成' : '完成'} ${entry.task.title}`} aria-checked={completed} onClick={() => store.toggleDone(entry.task.id)}><span>{completed && <Check size={15} strokeWidth={2.5} />}</span></button> : <span className="pw-timeline-node" aria-hidden="true"><span /></span>}
              <button className="pw-entry" aria-pressed={selected} onClick={() => choose(entry)}><span className="pw-time"><strong>{entry.time || '待定'}</strong><small>{entry.kind === 'course' ? `至 ${entry.course.time.split('–')[1]}` : entry.task.timeKind === 'start' ? '开始' : '截止'}</small></span><span className="pw-entry-copy"><span className="pw-entry-title">{entry.kind === 'course' ? entry.course.name : entry.task.title}</span><span className="pw-entry-meta"><Chip tone={entry.kind === 'course' ? 'blue' : 'green'}>{entry.kind === 'course' ? '课程' : completed ? '已完成' : '事项'}</Chip>{entry.kind === 'course' ? entry.course.room : showSources ? entry.task.source : entry.task.category}</span></span></button>
            </li>
          })}</ol>
          {!schedule.length && <Empty title="这一天没有安排" />}
        </section>
      </div>}

      {page === 'tasks' && <section className="pw-inbox" aria-label="事项收件箱">
        <div className="pw-inbox-toolbar">
          <label className="pw-search"><Search size={17} /><input aria-label="搜索事项" placeholder="搜索事项或原文" value={store.query} onChange={event => store.setQuery(event.target.value)} />{store.query && <button aria-label="清空搜索" onClick={() => store.setQuery('')}>清空</button>}</label>
        </div>
        <div className="pw-inbox-statusbar"><div className="pw-inbox-status" role="group" aria-label="事项状态">{collections.map(item => <button className="pw-status-tab" ref={store.collection === item.id ? inboxStatus : undefined} key={item.id} aria-pressed={store.collection === item.id} onClick={() => changeCollection(item.id)}>{item.name}<span>{inboxCount(item.id)}</span></button>)}</div></div>
        {store.collection === 'archived' && <div className="pw-inbox-archive"><Archive size={15} /><strong>已归档 · {store.count('archived')}</strong><button ref={inboxStatus} onClick={() => changeCollection('all')}>返回待处理</button></div>}
        {(store.query || store.category !== '全部来源') && <div className="pw-inbox-result"><span>{store.category !== '全部来源' ? store.category + ' · ' : ''}找到 {inboxTasks.length} 件事项</span><button onClick={() => { store.setQuery(''); store.setCategory('全部来源') }}>清除条件</button></div>}
        <ul className="pw-inbox-list" aria-label="事项列表">{inboxTasks.map(task => {
          const completed = store.done.includes(task.id)
          const dateText = !task.date ? '日期待确认' : task.date === today ? '今天' : task.date === shiftDate(today, 1) ? '明天' : dateLabel(task.date)
          return <li key={task.id} className={completed ? 'pw-inbox-done' : ''}>
            <button className="pw-timeline-check" role="checkbox" aria-label={(completed ? '撤销完成 ' : '完成 ') + task.title} aria-checked={completed} onClick={() => store.toggleDone(task.id)}><span>{completed && <Check size={15} strokeWidth={2.5} />}</span></button>
            <button className="pw-inbox-item" onClick={() => choose({ kind: 'task', task })} aria-label={`查看 ${task.title} 详情`} aria-haspopup="dialog">
              <span className="pw-inbox-title">{task.title}</span>
              <span className="pw-inbox-meta">{showSources && <span className="pw-inbox-source">{task.source}</span>}<span className="pw-inbox-category">{task.category}</span>{task.changed && <Chip tone="sky">时间更新</Chip>}</span>
              <span className={'pw-inbox-deadline ' + (task.review ? 'pw-needs-review' : '')}><strong>{dateText}{!task.review && task.time && <time> {task.time}</time>}</strong><small>{task.review ? (task.date ? '时刻待确认' : '待确认') : task.timeKind === 'start' ? '开始' : '截止'}</small></span>
            </button>
          </li>
        })}</ul>
        {!inboxTasks.length && <Empty title={store.query || store.category !== '全部来源' ? '没有匹配的事项' : store.collection === 'all' ? '待处理事项已清空' : store.collection === 'review' ? '没有待确认的事项' : store.collection === 'completed' ? '还没有已完成事项' : '没有已归档事项'} />}
      </section>}

      {page === 'courses' && <div className="pw-workspace pw-course-workspace">
        <section className="pw-content" aria-label="课程安排">
          <div className="pw-course-weekbar">
            <button className="pw-icon" aria-label="上一周" disabled={week <= 1} onClick={() => setWeek(week - 1)}><ChevronLeft size={20} /></button>
            <div className="pw-course-week-copy"><span>2026—2027 学年 · 秋季学期</span><strong aria-live="polite">第 {week} 周</strong></div>
            <div className="pw-course-week-actions">
              <button className="pw-icon" aria-label="课表导入（未接入）" title="课表导入（未接入）" disabled><Upload size={16} /></button>
              <button className="pw-button" aria-label="返回本周（示例第13周）" disabled={week === 13} onClick={() => setWeek(13)}>本周</button>
              <button className="pw-icon" aria-label="下一周" disabled={week >= 20} onClick={() => setWeek(week + 1)}><ChevronRight size={20} /></button>
            </div>
          </div>
          {courseView === 'day' && <>
            <div className="pw-course-days" role="group" aria-label="选择上课日期">
              {courseWeekDays.map(index => {
                const day = weekdays[index]
                const dayDate = courseDate(index)
                const hasCourses = courses.some(course => course.day === index)
                return <button key={day} aria-pressed={courseDay === index} aria-current={dayDate === today ? 'date' : undefined} aria-label={dateLabel(dayDate) + '，周' + day + '，' + (hasCourses ? '有课程' : '无课程')} onClick={() => { setCourseDay(index); setSelection(null) }}>
                  <span>周{day}</span><strong>{dateObject(dayDate).getDate()}</strong><i className={hasCourses ? 'has-courses' : ''} aria-hidden="true" />
                </button>
              })}
            </div>
            <div className="pw-day-summary" aria-live="polite"><h2>{dateLabel(courseDate(courseDay))}<span>周{weekdays[courseDay]}</span></h2><span>{dailyCourses.length} 门课程</span></div>
            {dailyCourses.length ? <div className="pw-daily-courses">
              {dailyCourses.map(course => <button key={course.id} className="pw-course-tile pw-daily-course" style={personalization.courseStyle(course.kind)} aria-label={'查看' + course.name + '，' + course.time} aria-pressed={inspected?.kind === 'course' && inspected.course.id === course.id} onClick={() => choose({ kind: 'course', course })}>
                <span className="pw-course-time"><strong>{course.time.split('–')[0]}</strong><span>{course.time.split('–')[1]}</span></span>
                <span className="pw-course-copy"><strong>{course.name}</strong><span>{course.room}</span><small>第 {course.slot * 2 + 1}–{course.slot * 2 + 2} 节</small></span>
                <ChevronRight size={16} aria-hidden="true" />
              </button>)}
            </div> : <div className="pw-course-empty"><CalendarDays size={28} aria-hidden="true" /><h3>当天没有课程</h3></div>}
          </>}
          {courseView === 'week' && <>
            <div className="pw-timetable-scroll" tabIndex={0} aria-label="周课表，可左右滚动">
              <table className="pw-timetable" aria-label={'第' + week + '周课表，周日至周六，共13节'}>
                <colgroup><col className="pw-period-column" />{courseWeekDays.map(day => <col key={day} />)}</colgroup>
                <thead><tr><th scope="col" className="pw-timetable-corner">节次</th>
                  {courseWeekDays.map(day => {
                    const dayDate = courseDate(day)
                    const date = dateObject(dayDate)
                    return <th scope="col" key={day} aria-current={dayDate === today ? 'date' : undefined} className={'pw-day-head ' + (dayDate === today ? 'pw-current-day' : '')}><span>周{weekdays[day]}</span><strong>{date.getMonth() + 1}/{date.getDate()}</strong></th>
                  })}
                </tr></thead>
                <tbody>{coursePeriods.map(period => <tr key={period}>
                  <th scope="row" className="pw-slot" aria-label={'第' + period + '节'}>{period}</th>
                  {courseWeekDays.map(day => {
                    const slotCourses = courses.filter(course => course.day === day && course.slot * 2 + 1 === period)
                    const continued = courses.some(course => course.day === day && course.slot * 2 + 2 === period)
                    if (continued) return null
                    return <td key={day} rowSpan={slotCourses.length ? 2 : 1} className={'pw-course-cell' + (slotCourses.length ? ' pw-course-cell-filled' : '')}>
                      {slotCourses.map(course => <button key={course.id} style={personalization.courseStyle(course.kind)} className="pw-course-block pw-course-tile" aria-pressed={inspected?.kind === 'course' && inspected.course.id === course.id} aria-label={'查看' + course.name + '，周' + weekdays[day] + '，第' + period + '至' + (period + 1) + '节，' + course.time} onClick={() => choose({ kind: 'course', course })}>
                        <strong>{course.name}</strong><span className="pw-course-block-time">{course.time}</span><span>{course.room}</span>
                      </button>)}
                    </td>
                  })}
                </tr>)}</tbody>
              </table>
            </div>
          </>}

        </section>
      </div>}

      {page === 'sources' && <section className="pw-content pw-settings-content pw-source-page" aria-label="消息接入">
        <div className="pw-platform-window" tabIndex={0} aria-label="接入平台，可左右滚动">
          <div className="pw-platforms">{platforms.map(item => <button key={item.id} aria-pressed={platformId === item.id} onClick={() => { setPlatformId(item.id); setSourceQuery('') }}><span className="pw-platform-logo">{item.initial}</span><span>{item.name}<small>{item.id === 'manual' ? '本页可用' : item.id === 'qq' && napcatState === 'online' ? '已连接' : '未连接'}</small></span></button>)}</div>
        </div>
        <div className="pw-source-header"><span className="pw-platform-logo pw-large">{platform.initial}</span><div><h2>{platform.name}</h2></div><Chip tone={platform.id === 'manual' ? 'green' : platform.id === 'qq' && napcatState === 'online' ? 'green' : 'sky'}>{platform.id === 'manual' ? '本页可用' : platform.id === 'qq' && napcatState === 'online' ? '已连接' : '未连接'}</Chip></div>
        {platform.id === 'qq' ? <div className="pw-napcat-panel">
          <div className="pw-napcat-head"><strong>NapCat 接入</strong><Chip tone={napcatState === 'online' ? 'green' : 'sky'}>{napcatState === 'online' ? '已连接' : napcatState === 'connecting' ? '连接中' : '未连接'}</Chip></div>
          <div className="pw-napcat-form"><label>API 地址<input value={napcatUrl} onChange={event => setNapcatUrl(event.target.value)} placeholder="http://127.0.0.1:3001" inputMode="url" /></label><label>Token<input value={napcatToken} onChange={event => setNapcatToken(event.target.value)} placeholder="可选，与 NapCat 配置一致" /></label></div>
          <div className="pw-napcat-actions"><button className="pw-button pw-primary" onClick={connectNapCat} disabled={napcatState === 'connecting'}>{napcatState === 'connecting' ? '连接中…' : '连接并获取群列表'}</button>{napcatState === 'online' && <button className="pw-button" onClick={disconnectNapCat}>断开</button>}</div>
          {napcatMessage && <p className="pw-napcat-message">{napcatMessage}</p>}
          {napcatGroups.length > 0 && <div className="pw-napcat-groups"><h3>QQ 群列表</h3>{napcatGroups.map(group => <label className="pw-napcat-group" key={group.id}><input type="checkbox" checked={napcatSubs[group.id] !== false} onChange={event => setNapcatSubs({ ...napcatSubs, [group.id]: event.target.checked })} /><span>{group.name}</span><small>{group.id}</small></label>)}</div>}

        </div> : platform.id === 'manual' ? <div className="pw-connection"><button className="pw-button pw-primary" onClick={openImport}><Plus size={16} />录入事项</button></div> : null}
        <Disclosure id="source-groups" title="来源管理" icon={<Users size={19} />} open={Boolean(openSections['source-groups'])} onToggle={() => toggleSection('source-groups')}>
          <div className="pw-section-toolbar"><h3>选择来源</h3><label className="pw-search"><Search size={15} /><input aria-label="搜索来源" placeholder="搜索来源" value={sourceQuery} onChange={event => setSourceQuery(event.target.value)} /></label></div>
          <div className="pw-source-window" tabIndex={0} aria-label="来源列表，可左右滚动">
            <div className="pw-source-carousel">{filteredSourceGroups.map(group => <article className="pw-source-card" key={group}><span className="pw-source-card-icon"><Users size={17} /></span><div><strong>{group}</strong><small>{sourceTasks.filter(task => task.source === group).length} 件事项</small></div><Toggle label={`订阅预览 ${group}`} checked={subscriptions[group] !== false} onChange={value => { setSubscriptions({ ...subscriptions, [group]: value }); setNotice('已更新订阅预览，未改变真实平台订阅。') }} /></article>)}{!filteredSourceGroups.length && <Empty title={sourceQuery ? '没有匹配的来源' : '暂未添加来源'} />}</div>
          </div>
          <div className="pw-list-foot"><span>{filteredSourceGroups.length} 个示例来源</span></div>
        </Disclosure>
      </section>}

      {page === 'reminders' && <section className="pw-content pw-single-panel pw-disclosure-list" aria-label="提醒规则">
        <Disclosure id="reminder-task" title="事项提醒" icon={<Clock3 size={19} />} open={Boolean(openSections['reminder-task'])} onToggle={() => toggleSection('reminder-task')}>
          <div className="pw-disclosure-body"><div className="pw-control-row"><span>开启事项提醒</span><Toggle label="事项提醒" checked={remind} onChange={setRemind} /></div><label className="pw-field-row">提前多久提醒<select aria-label="提前多久提醒" disabled={!remind} value={advance} onChange={event => setAdvance(event.target.value)}><option value="15">15 分钟</option><option value="30">30 分钟</option><option value="60">1 小时</option><option value="1440">1 天</option></select></label><div className="pw-control-row"><span>推送通道</span><Chip tone="sky">未启用</Chip></div></div>
        </Disclosure>
        <Disclosure id="reminder-digest" title="每日摘要" icon={<CalendarDays size={19} />} open={Boolean(openSections['reminder-digest'])} onToggle={() => toggleSection('reminder-digest')}>
          <div className="pw-disclosure-body"><div className="pw-control-row"><span>发送每日摘要</span><Toggle label="每日摘要" checked={digest} onChange={setDigest} /></div><label className="pw-field-row">摘要时间<input aria-label="摘要时间" type="time" disabled={!digest} required value={digestTime} onChange={event => { if (event.target.value) setDigestTime(event.target.value) }} /></label></div>
        </Disclosure>
        <Disclosure id="reminder-quiet" title="免打扰" icon={<Bell size={19} />} open={Boolean(openSections['reminder-quiet'])} onToggle={() => toggleSection('reminder-quiet')}>
          <div className="pw-disclosure-body"><div className="pw-control-row"><span>开启免打扰</span><Toggle label="免打扰" checked={quiet} onChange={setQuiet} /></div><div className="pw-field-row"><span>安静时段</span><div className="pw-time-range"><input type="time" aria-label="免打扰开始时间" disabled={!quiet} value={quietStart} onChange={event => { if (event.target.value) setQuietStart(event.target.value) }} /><span>至</span><input type="time" aria-label="免打扰结束时间" disabled={!quiet} value={quietEnd} onChange={event => { if (event.target.value) setQuietEnd(event.target.value) }} /></div></div>{quiet && quietStart === quietEnd && <Chip tone="sky">全天免打扰</Chip>}</div>
        </Disclosure>
      </section>}
      {page === 'display' && <section className="pw-content pw-single-panel pw-disclosure-list pw-display-page" aria-label="显示设置">
        <Disclosure id="display-theme" title="主题与配色" icon={<Palette size={19} />} open={Boolean(openSections['display-theme'])} onToggle={() => toggleSection('display-theme')}>
          <div className="pw-material-panel">
            <div className="pw-material-heading"><strong>界面材质</strong></div>
            <div className="pw-material-options" role="group" aria-label="界面材质">
              {[{ id: null, label: '实色' }, { id: 'lite', label: '轻玻璃' }, { id: 'high', label: '液态玻璃' }].map(item => <button key={item.label} aria-pressed={glassMode === item.id} onClick={() => changeGlassMode(item.id as GlassMode)}>{item.label}</button>)}
            </div>
            <TransparencySettings settings={transparency} disabled={!glassMode || systemReducedTransparency} />
          </div>
          <div className="pw-subsection"><h3 className="pw-subsection-title">界面外观</h3>
            <div className="pw-variant-window" tabIndex={0} aria-label="界面外观列表，可上下滚动">
              <div className="pw-variant-list">{variants.map(item => <button key={item.id} className="pw-variant-option" aria-pressed={item.id === theme} onClick={() => onDesignChange(item.id)}><span><strong>{item.name}</strong></span>{item.id === theme && <Check size={16} />}</button>)}</div>
            </div>
          </div>
          <div className="pw-subsection"><h3 className="pw-subsection-title">自定义主色</h3>
            <div className="pw-theme-color-row"><input type="color" aria-label="选择主题主色" value={customThemeColor} onChange={event => setCustomThemeColor(event.target.value)} /><div><strong>主题主色</strong><small>{customThemeColor.toUpperCase()}</small></div><span className="pw-theme-swatch" style={{ background: customThemeColor }} aria-hidden="true" /></div>
            <div className="pw-theme-presets" aria-label="快捷主题色">{['#356b73', '#4e648f', '#6f5685', '#9b5d43', '#3d7656'].map(color => <button key={color} type="button" aria-label={`使用主题色 ${color}`} aria-pressed={customThemeColor === color} style={{ background: color }} onClick={() => setCustomThemeColor(color)} />)}</div>
            <div className="pw-theme-actions"><button className="pw-button pw-primary" onClick={saveCustomTheme}><Check size={15} />保存为用户主题</button><button className="pw-button" onClick={resetCustomTheme}>恢复默认</button></div>

          </div>
          <div className="pw-subsection"><h3 className="pw-subsection-title">课表配色</h3><PaletteSettings settings={personalization} /></div>
        </Disclosure>
        <Disclosure id="display-wallpaper" title="壁纸与字体" icon={<Monitor size={19} />} open={Boolean(openSections['display-wallpaper'])} onToggle={() => toggleSection('display-wallpaper')}>
          <div className="pw-subsection"><h3 className="pw-subsection-title">壁纸与背景</h3><WallpaperSettings settings={personalization} /></div>
          <div className="pw-subsection"><h3 className="pw-subsection-title">界面字体</h3><FontSettings settings={personalization} /></div>
        </Disclosure>
        <Disclosure id="display-layout" title="布局与内容" icon={<List size={19} />} open={Boolean(openSections['display-layout'])} onToggle={() => toggleSection('display-layout')}>
          <div className="pw-disclosure-body">
            <TimeZoneSettings settings={clockSettings} />
            <div className="pw-calendar-options"><span>日历显示方式</span><div className="pw-segment" role="group" aria-label="日历显示方式"><button aria-pressed={calendarMode === 'inline'} onClick={() => changeCalendarMode('inline')}>常驻</button><button aria-pressed={calendarMode === 'dropdown'} onClick={() => changeCalendarMode('dropdown')}>下拉</button></div></div>
            <div className="pw-calendar-options"><span>课表视图</span><div className="pw-segment" role="group" aria-label="课表视图"><button aria-pressed={courseView === 'day'} onClick={() => setCourseView('day')}>日课单</button><button aria-pressed={courseView === 'week'} onClick={() => setCourseView('week')}>周视图</button></div></div>
            <div className="pw-control-row"><span>紧凑列表</span><Toggle label="紧凑列表" checked={store.compact} onChange={store.setCompact} /></div>
            <div className="pw-control-row"><span>显示消息来源</span><Toggle label="显示消息来源" checked={showSources} onChange={setShowSources} /></div>

          </div>
        </Disclosure>
        <Disclosure id="display-preview" title="显示效果" icon={<Eye size={19} />} open={Boolean(openSections['display-preview'])} onToggle={() => toggleSection('display-preview')}>
          <div className="pw-display-preview">{activeTasks.slice(0, 2).map(task => <div className="pw-task-row" key={task.id}><span className="pw-preview-circle" /><div className="pw-task-copy"><strong>{task.title}</strong><span>{showSources && <span>{task.source}</span>}<small>{task.due}</small></span></div></div>)}</div><div className="pw-disclosure-body"><h3 className="pw-subsection-title">界面配色</h3><div className="pw-color-key"><span><i className="pw-swatch-primary" />主色</span><span><i className="pw-swatch-surface" />表面</span><span><i className="pw-swatch-ink" />正文</span><span><i className="pw-swatch-line" />分隔</span></div></div>
        </Disclosure>
      </section>}
      {page === 'data' && <section className="pw-content pw-single-panel pw-disclosure-list" aria-label="数据">
        <Disclosure id="data-summary" title="本页数据概况" icon={<Database size={19} />} open={Boolean(openSections['data-summary'])} onToggle={() => toggleSection('data-summary')}>
          <div className="pw-data-controls"><div className="pw-segment" role="group" aria-label="数据显示方式"><button aria-pressed={dataView === 'cards'} onClick={() => setDataView('cards')}>卡片</button><button aria-pressed={dataView === 'list'} onClick={() => setDataView('list')}>列表</button><button aria-pressed={dataView === 'bars'} onClick={() => setDataView('bars')}>比例</button><button aria-pressed={dataView === 'donut'} onClick={() => setDataView('donut')}>环形</button><button aria-pressed={dataView === 'apple'} onClick={() => setDataView('apple')}>苹果卡</button></div></div>
          {dataView === 'cards' && <dl className="pw-data-summary">{dataStats.map(item => <div key={item.label}><dt>{item.label}</dt><dd>{item.value}<small>件</small></dd></div>)}</dl>}
          {dataView === 'list' && <div className="pw-data-list">{dataStats.map(item => <div className="pw-data-row" key={item.label}><span>{item.label}</span><strong>{item.value}</strong><small>件</small></div>)}</div>}
          {dataView === 'bars' && <div className="pw-data-bars">{dataStats.map(item => <div className="pw-data-bar" key={item.label}><div className="pw-data-bar-head"><span>{item.label}</span><strong>{item.value} 件 · {store.tasks.length ? Math.round(item.value / store.tasks.length * 100) : 0}%</strong></div><div className="pw-data-bar-track"><i style={{ width: `${store.tasks.length ? Math.min(100, item.value / store.tasks.length * 100) : 0}%` }} /></div></div>)}</div>}
          {dataView === 'donut' && <div className="pw-data-chart"><svg className="pw-donut" viewBox="0 0 120 120" aria-label="事项分布环形图"><circle cx="60" cy="60" r="44" fill="none" stroke="var(--pw-surface-muted)" strokeWidth="16" />{dataChart.map((item, index) => { const circumference = 2 * Math.PI * 44; const offset = dataChart.slice(0, index).reduce((sum, prev) => sum + prev.value / chartTotal * circumference, 0); const length = item.value / chartTotal * circumference; return <circle key={item.label} cx="60" cy="60" r="44" fill="none" stroke={['var(--pw-primary)', 'var(--pw-sky-text)', '#3b8f8a', 'var(--pw-muted)'][index % 4]} strokeWidth="16" strokeLinecap="butt" strokeDasharray={`${length} ${circumference}`} strokeDashoffset={-offset} transform="rotate(-90 60 60)" /> })}</svg><div className="pw-data-chart-center"><strong>{store.tasks.length}</strong><small>全部事项</small></div><div className="pw-data-legend">{dataChart.map((item, index) => <span key={item.label}><i style={{ background: ['var(--pw-primary)', 'var(--pw-sky-text)', '#3b8f8a', 'var(--pw-muted)'][index % 4] }} /><em>{item.label}</em><b>{item.value}</b></span>)}</div></div>}
          {dataView === 'apple' && <div className="pw-apple-cards">{dataStats.map((item, index) => { const meta = [{ icon: Inbox, tint: '#0a84ff' }, { icon: Clock3, tint: '#ff9f0a' }, { icon: CheckCheck, tint: '#34c759' }, { icon: Archive, tint: '#8e8e93' }][index]; const Icon = meta.icon; return <div className="pw-apple-card" key={item.label}><div className="pw-apple-card-top"><span className="pw-apple-card-icon" style={{ background: meta.tint }}><Icon size={16} /></span><span>{item.label}</span></div><strong className="pw-apple-card-value">{item.value}<small>件</small></strong></div> })}</div>}
        </Disclosure>
        <Disclosure id="data-export" title="导出副本" icon={<Download size={19} />} open={Boolean(openSections['data-export'])} onToggle={() => toggleSection('data-export')}>
          <div className="pw-export-panel"><span className="pw-export-icon"><FileText size={26} /></span><button className="pw-button pw-primary" onClick={exportData}><Download size={16} />导出示例数据</button></div>

        </Disclosure>
      </section>}
    </main>
    {(page === 'schedule' || page === 'tasks') && <button className="pw-fab" aria-label="录入事项" title="录入事项" onClick={openImport}><Plus size={24} /></button>}
    <div className="pw-dock-anchor">{glassMode && !reduceTransparency ? <LiquidGlass className="pw-liquid-nav" displacementScale={glassMode === 'high' ? 56 : 24} blurAmount={0.06} saturation={145} aberrationIntensity={glassMode === 'high' ? 1.4 : 0.5} elasticity={0} cornerRadius={32} padding="6px 8px" style={{ position: 'absolute', top: '50%', left: '50%' }} mode="standard">{navigationContent}</LiquidGlass> : navigationContent}</div>
    <div className="pw-sr" role="status">{store.feedback}</div><div className={notice || personalization.message ? 'pw-toast' : 'pw-sr'} role="status">{notice || personalization.message}</div>
    <Dialog open={mobileDetail && Boolean(inspected)} onOpenChange={value => { if (!value) { setMobileDetail(false); if (page === 'tasks') setSelection(null) } }}><DialogContent aria-describedby={undefined} className={`pw-dialog pw-theme-${theme} pw-detail-dialog ${page === 'schedule' ? 'pw-agenda-detail-dialog' : ''} ${glassMode ? `pw-dialog-glass-${glassMode}` : ''} ${reduceTransparency ? 'pw-reduce-transparency' : ''}`} style={themeStyle} onPointerMove={trackGlassLight} onCloseAutoFocus={event => { event.preventDefault(); if (detailTrigger.current?.isConnected) detailTrigger.current.focus(); else inboxStatus.current?.focus() }}><DialogHeader><DialogTitle>内容详情</DialogTitle></DialogHeader>{inspected && (inspected.kind === 'task' ? taskDetails(inspected.task) : courseDetails(inspected.course))}</DialogContent></Dialog>
    <Dialog open={Boolean(modal)} onOpenChange={value => { if (!value) setModal(null) }}><DialogContent aria-describedby={undefined} className={`pw-dialog pw-theme-${theme} ${glassMode ? `pw-dialog-glass-${glassMode}` : ''} ${reduceTransparency ? 'pw-reduce-transparency' : ''}`} style={themeStyle} onPointerMove={trackGlassLight} onCloseAutoFocus={event => { event.preventDefault(); if (modalTrigger.current?.isConnected) modalTrigger.current.focus() }}><DialogHeader><DialogTitle>录入事项</DialogTitle></DialogHeader>
      <form className="pw-form" onSubmit={addTask}><label>事项标题<input autoFocus value={importTitle} onChange={event => setImportTitle(event.target.value)} placeholder="例如：提交实验报告" maxLength={120} /></label><label>事项说明 / 通知原文<textarea rows={4} value={importText} onChange={event => setImportText(event.target.value)} placeholder="输入事项说明，或粘贴通知内容" /></label><div className="pw-form-grid"><label>日期（可留空）<input type="date" name="date" defaultValue={page === 'schedule' ? date : today} /></label><label>时间（可留空）<input type="time" name="time" /></label></div><label>时间含义<select value={importKind} onChange={event => setImportKind(event.target.value as 'start' | 'deadline')}><option value="deadline">截止时间</option><option value="start">开始时间</option></select></label>{error && <p className="pw-error" role="alert">{error}</p>}<button type="submit" className="pw-button pw-primary"><Plus size={16} />加入示例事项</button></form>
    </DialogContent></Dialog>
  </div>
}
