import { dateLabel, DEMO_DATE, shiftDate } from './calendar'
import { tasks as fallbackTasks, type Task } from './data'

export type BackendPart = { type: 'text' | 'image'; text?: string; status?: string; attachment_id?: string }
export type BackendMessage = {
  id: string
  platform: string
  source?: string
  group_name: string
  group_id?: string
  sender_name?: string
  sent_at: string | null
  received_at: string
  parts: BackendPart[]
}
export type BackendTask = {
  id: string
  title: string
  due_at?: string | null
  due_date?: string | null
  evidence?: string
  source_message_ids?: string[]
  needs_review?: boolean
  completed?: boolean
  estimated_minutes?: number
  source?: string
  title_edited?: boolean
}
export type BackendClass = { title: string; location?: string; start: string; end: string }
export type QqSnapshot = { state?: string; group?: string; detail?: string; received?: number; recovered?: number; qq_toasts?: number }
export type QceGroup = { group_id?: string; group_name?: string; state?: string; last_trigger?: string; imported?: number; detail?: string }
export type BackendState = {
  messages: BackendMessage[]
  tasks: BackendTask[]
  classes: BackendClass[]
  timetable: { source: string; week?: number | null }
  plan: { scheduled: { task_id: string; start: string; end: string }[]; unscheduled: string[] }
  profile: Record<string, unknown>
  day: string
  today: string
  groups: string[]
  group_options: { id: string; name: string }[]
  live_count: number
  received_range: [string, string] | null
  qq?: QqSnapshot
  qq_history?: { state?: string; group_name?: string; group_id?: string; added?: number; matched_file?: string; detail?: string }
  qce?: { state?: string; detail?: string }
  qce_groups?: QceGroup[]
  qce_configured?: boolean
  group?: string
}

const categoryPatterns: [Task['category'], RegExp][] = [
  ['课程', /课程|作业|实验|课|高数|英语|计组|数据结构|离散/],
  ['班级', /班|合照|班会/],
  ['活动', /活动|讲座|报名|比赛|大赛|提纲/],
]

function guessCategory(source: string, title: string): Task['category'] {
  const text = `${source} ${title}`
  return categoryPatterns.find(([, pattern]) => pattern.test(text))?.[0] ?? '生活'
}

function displayDue(date: string, time: string | undefined, today: string) {
  if (!date) return '尚未确定'
  const clock = time ? ` ${time}` : ''
  if (date === today) return `今天${clock}`
  if (date === shiftDate(today, 1)) return `明天${clock}`
  return `${dateLabel(date)}${clock}`
}

function messageFor(task: BackendTask, messages: BackendMessage[]) {
  return messages.find(message => message.id === task.source_message_ids?.[0])
}

export function mapBackendTask(task: BackendTask, messages: BackendMessage[], today: string): Task {
  const sourceMessage = messageFor(task, messages)
  const source = sourceMessage?.group_name ?? '手动录入'
  const date = task.due_date ?? (task.due_at ? task.due_at.slice(0, 10) : '')
  const time = task.due_at ? task.due_at.slice(11, 16) : undefined
  const evidence = task.evidence ?? ''
  const attachment = sourceMessage?.parts.some(part => part.type === 'image') ? '图片附件' : undefined
  return {
    id: task.id,
    title: task.title,
    source,
    initials: (source || task.title).slice(0, 1),
    category: guessCategory(source, task.title),
    received: sourceMessage?.received_at?.slice(11, 16) ?? '',
    due: displayDue(date, time, today),
    date,
    time,
    timeKind: 'deadline',
    review: Boolean(task.needs_review),
    changed: false,
    sources: task.source_message_ids?.length ?? 0,
    sender: sourceMessage?.sender_name ?? '',
    description: evidence,
    original: evidence,
    attachment,
  }
}

export function mapBackendTasks(state: BackendState): Task[] {
  return state.tasks.map(task => mapBackendTask(task, state.messages, state.today))
}

export function completedTaskIds(state: BackendState): string[] {
  return state.tasks.filter(task => task.completed).map(task => task.id)
}

export async function fetchLiveState(signal?: AbortSignal): Promise<BackendState> {
  const response = await fetch('/api/state?mode=live', { headers: { Accept: 'application/json' }, signal })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const payload = await response.json() as BackendState
  if (!payload || typeof payload !== 'object' || !Array.isArray(payload.tasks) || !Array.isArray(payload.messages)) {
    throw new Error('后端返回格式无效')
  }
  return payload
}

async function requestJson(path: string, init: RequestInit = {}): Promise<unknown> {
  const response = await fetch(path, {
    headers: { Accept: 'application/json', ...(init.headers ?? {}) },
    ...init,
  })
  const text = await response.text()
  let payload: unknown = {}
  try { payload = text ? JSON.parse(text) : {} } catch { payload = {} }
  if (!response.ok) {
    const message = typeof payload === 'object' && payload !== null && 'error' in payload ? String((payload as { error: unknown }).error) : `HTTP ${response.status}`
    throw new Error(message || `HTTP ${response.status}`)
  }
  return payload
}

export function startQq(group: string): Promise<unknown> {
  return requestJson('/api/qq', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ group }) })
}

export async function fetchQqGroups(signal?: AbortSignal): Promise<{ id: string; name: string }[]> {
  const payload = await requestJson('/api/qq/groups', { signal }) as { groups?: { id: string; name: string }[] }
  return payload.groups ?? []
}

export function addQqGroup(groupId: string): Promise<unknown> {
  return requestJson('/api/qq/groups', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ group_id: groupId }) })
}

export function syncQqHistory(groupId?: string): Promise<unknown> {
  return requestJson('/api/qq-history/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(groupId ? { group_id: groupId } : {}) })
}

export type NewTaskFields = { title: string; dueAt?: string; dueDate?: string; estimatedMinutes?: number }

export function createBackendTask(fields: NewTaskFields): Promise<BackendTask> {
  const body: Record<string, unknown> = { mode: 'live', title: fields.title }
  if (fields.dueAt) body.due_at = fields.dueAt
  if (!fields.dueAt && fields.dueDate) body.due_date = fields.dueDate
  if (fields.estimatedMinutes) body.estimated_minutes = fields.estimatedMinutes
  return requestJson('/api/task/create', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) as Promise<BackendTask>
}

export function updateBackendTask(id: string, patch: { completed?: boolean; due_at?: string; estimated_minutes?: number }): Promise<BackendTask> {
  return requestJson('/api/task', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'live', id, ...patch }) }) as Promise<BackendTask>
}

export const fallbackToday = DEMO_DATE
export const fallbackDemoTasks = fallbackTasks
