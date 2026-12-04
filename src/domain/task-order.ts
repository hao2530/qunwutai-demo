import type { Task } from './data'

export type TaskStatus = 'pending' | 'review' | 'completed'

export function taskStatus(task: Task, done: readonly string[]): TaskStatus {
  return done.includes(task.id) ? 'completed' : task.review ? 'review' : 'pending'
}

export function reorderTasks(tasks: Task[], activeId: string, overId: string, visibleIds: readonly string[]): Task[] {
  const visible = new Set(visibleIds)
  const ordered = tasks.filter(task => visible.has(task.id))
  const from = ordered.findIndex(task => task.id === activeId)
  const to = ordered.findIndex(task => task.id === overId)
  if (from < 0 || to < 0 || from === to) return tasks
  const [moved] = ordered.splice(from, 1)
  ordered.splice(to, 0, moved)
  let index = 0
  return tasks.map(task => visible.has(task.id) ? ordered[index++] : task)
}

export function taskForStatus(task: Task, status: TaskStatus): Task {
  return status === 'completed' ? task : { ...task, review: status === 'review' }
}

export function doneForStatus(done: string[], id: string, status: TaskStatus): string[] {
  return status === 'completed' ? [...new Set([...done, id])] : done.filter(item => item !== id)
}
