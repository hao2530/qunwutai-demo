import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useBackend } from './BackendProvider'
import { createBackendTask, updateBackendTask } from './backend'
import type { Collection, Task } from './data'
import { doneForStatus, reorderTasks, taskForStatus, type TaskStatus } from './task-order'

function useTaskState(initialTasks: Task[], initialDone: string[], today: string) {
  const backend = useBackend()
  const [tasks, setTasks] = useState(initialTasks)
  const sourceRef = useRef({ tasks: initialTasks, done: initialDone })
  const [done, setDone] = useState<string[]>(initialDone)
  const [archived, setArchived] = useState<string[]>([])
  const [collection, setCollection] = useState<Collection>('all')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('全部来源')
  const [selectedId, setSelectedId] = useState(initialTasks[0]?.id ?? '')
  const [feedback, setFeedback] = useState('')
  const [feedbackId, setFeedbackId] = useState(0)
  function notify(message: string) { setFeedback(message); setFeedbackId(current => current + 1) }
  const [compact, setCompact] = useState(false)
  useEffect(() => {
    if (sourceRef.current.tasks === initialTasks && sourceRef.current.done === initialDone) return
    sourceRef.current = { tasks: initialTasks, done: initialDone }
    setTasks(initialTasks)
    setDone(initialDone)
    setArchived([])
    setSelectedId(initialTasks[0]?.id ?? '')
  }, [initialTasks, initialDone])
  // 写操作先更新界面，再尽力写回后端；后端不可用时保留本地状态，开发预览和离线演示不受影响。
  function persist(action: () => Promise<unknown>, failure: string) {
    if (backend.source !== 'backend') return
    action().then(() => backend.refresh()).catch(() => notify(failure))
  }
  const selected = tasks.find(task => task.id === selectedId) ?? tasks[0]
  const matchesCollection = (task: Task, target: Collection) => {
    if (target === 'archived') return archived.includes(task.id)
    if (archived.includes(task.id)) return false
    if (target === 'completed') return done.includes(task.id)
    if (done.includes(task.id)) return false
    if (target === 'today') return task.date === today
    if (target === 'review') return Boolean(task.review)
    return true
  }
  const visibleTasks = tasks.filter(task => matchesCollection(task, collection) && (category === '全部来源' || task.category === category) && `${task.title} ${task.source} ${task.description} ${task.original}`.toLowerCase().includes(query.trim().toLowerCase()))
  const count = (target: Collection) => tasks.filter(task => matchesCollection(task, target)).length
  const toggleDone = (id: string) => {
    const wasDone = done.includes(id)
    setDone(current => wasDone ? current.filter(item => item !== id) : [...current, id])
    notify(wasDone ? '已恢复待办' : '已标记完成')
    persist(() => updateBackendTask(id, { completed: !wasDone }), '后端未保存这次完成状态')
  }
  const toggleArchive = (id: string) => {
    const wasArchived = archived.includes(id)
    setArchived(current => wasArchived ? current.filter(item => item !== id) : [...current, id])
    notify(wasArchived ? '已恢复事项' : '已归档')
  }
  const completeMany = (ids: string[]) => {
    setDone(current => [...new Set([...current, ...ids])])
    notify(`已完成 ${ids.length} 项`)
    persist(() => Promise.all(ids.map(id => updateBackendTask(id, { completed: true }))), '后端未保存这次批量完成')
  }
  const addTask = (task: Task) => {
    setTasks(current => [...current, task])
    notify('已添加事项')
    persist(() => createBackendTask({
      title: task.title,
      dueAt: task.date && task.time ? `${task.date}T${task.time}:00+08:00` : undefined,
      dueDate: task.date && !task.time ? task.date : undefined,
    }), '后端未保存这条新事项')
  }
  const moveTask = (id: string, overId: string, visibleIds: readonly string[]) => {
    setTasks(current => reorderTasks(current, id, overId, visibleIds))
    notify('已调整事项顺序')
  }
  const setTaskStatus = (id: string, status: TaskStatus) => {
    if (archived.includes(id) || !tasks.some(task => task.id === id)) return
    setTasks(current => current.map(task => task.id === id ? taskForStatus(task, status) : task))
    setDone(current => doneForStatus(current, id, status))
    notify(status === 'completed' ? '已标记完成' : status === 'review' ? '已移至待确认' : '已恢复待办')
    if (status !== 'review') persist(() => updateBackendTask(id, { completed: status === 'completed' }), '后端未保存这次状态调整')
  }
  return { tasks, addTask, moveTask, setTaskStatus, done, archived, collection, setCollection, query, setQuery, category, setCategory, selected, setSelectedId, visibleTasks, count, toggleDone, toggleArchive, completeMany, feedback, feedbackId, compact, setCompact }
}

const TaskContext = createContext<ReturnType<typeof useTaskState> | null>(null)

export function TaskProvider({ children }: { children: ReactNode }) {
  const backend = useBackend()
  const state = useTaskState(backend.tasks, backend.completed, backend.today)
  return <TaskContext.Provider value={state}>{children}</TaskContext.Provider>
}

export function useTasks() {
  const state = useContext(TaskContext)
  if (!state) throw new Error('TaskProvider is required')
  return state
}
