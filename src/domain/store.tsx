import { createContext, useContext, useState, type ReactNode } from 'react'
import { tasks as initialTasks, type Collection, type Task } from './data'

function useTaskState() {
  const [tasks, setTasks] = useState(initialTasks)
  const [done, setDone] = useState<string[]>([])
  const [archived, setArchived] = useState<string[]>([])
  const [collection, setCollection] = useState<Collection>('all')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('全部来源')
  const [selectedId, setSelectedId] = useState('report')
  const [feedback, setFeedback] = useState('')
  const [feedbackId, setFeedbackId] = useState(0)
  function notify(message: string) { setFeedback(message); setFeedbackId(current => current + 1) }
  const [compact, setCompact] = useState(false)
  const selected = tasks.find(task => task.id === selectedId) ?? tasks[0]
  const matchesCollection = (task: Task, target: Collection) => {
    if (target === 'archived') return archived.includes(task.id)
    if (archived.includes(task.id)) return false
    if (target === 'completed') return done.includes(task.id)
    if (done.includes(task.id)) return false
    if (target === 'today') return task.date === '2026-11-27'
    if (target === 'review') return Boolean(task.review)
    return true
  }
  const visibleTasks = tasks.filter(task => matchesCollection(task, collection) && (category === '全部来源' || task.category === category) && `${task.title} ${task.source} ${task.description} ${task.original}`.toLowerCase().includes(query.trim().toLowerCase()))
  const count = (target: Collection) => tasks.filter(task => matchesCollection(task, target)).length
  const toggleDone = (id: string) => {
    const wasDone = done.includes(id)
    setDone(current => wasDone ? current.filter(item => item !== id) : [...current, id])
    notify(wasDone ? '已恢复待办' : '已标记完成')
  }
  const toggleArchive = (id: string) => {
    const wasArchived = archived.includes(id)
    setArchived(current => wasArchived ? current.filter(item => item !== id) : [...current, id])
    notify(wasArchived ? '已恢复事项' : '已归档')
  }
  const completeMany = (ids: string[]) => {
    setDone(current => [...new Set([...current, ...ids])])
    notify(`已完成 ${ids.length} 项`)
  }
  const addTask = (task: Task) => {
    setTasks(current => [...current, task])
    notify('已添加事项')
  }
  return { tasks, addTask, done, archived, collection, setCollection, query, setQuery, category, setCategory, selected, setSelectedId, visibleTasks, count, toggleDone, toggleArchive, completeMany, feedback, feedbackId, compact, setCompact }
}

const TaskContext = createContext<ReturnType<typeof useTaskState> | null>(null)

export function TaskProvider({ children }: { children: ReactNode }) {
  const state = useTaskState()
  return <TaskContext.Provider value={state}>{children}</TaskContext.Provider>
}

export function useTasks() {
  const state = useContext(TaskContext)
  if (!state) throw new Error('TaskProvider is required')
  return state
}
