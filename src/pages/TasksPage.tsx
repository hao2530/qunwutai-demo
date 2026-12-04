import { useState } from 'react'
import { Button, Chip, EmptyState, Field, Icon, IconButton, PageHeader, SelectField, SortableCards, Surface, Typography, useDesign } from '../design-system'
import { useTasks } from '../domain/store'
import type { Task } from '../domain/data'
import { taskStatus, type TaskStatus } from '../domain/task-order'

export function TasksPage({ onSelectTask, onAddTask }: { onSelectTask: (task: Task) => void; onAddTask: () => void }) {
  const { tasks, done, archived, toggleDone, toggleArchive, moveTask, setTaskStatus } = useTasks()
  const { glassRegions } = useDesign()
  const [status, setStatus] = useState('pending')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('全部')
  const available = tasks.filter(task => !archived.includes(task.id))
  const matchesStatus = (task: Task, value: string) => taskStatus(task, done) === value
  const visible = available.filter(task => matchesStatus(task, status) && (category === '全部' || task.category === category) && `${task.title} ${task.source} ${task.description} ${task.original}`.toLowerCase().includes(query.trim().toLowerCase()))
  return <div className="ds-page-stack ds-tasks-page">
    <PageHeader title="事项"><Button variant="outlined" startIcon={<Icon name="add" />} onClick={onAddTask}>添加事项</Button></PageHeader>
    <SortableCards cards={visible.map(task => ({ id: task.id, label: task.title }))} status={status} onStatusChange={setStatus}
      statuses={[{ value: 'pending', label: '待办' }, { value: 'review', label: '待确认' }, { value: 'completed', label: '已完成' }].map(item => ({ ...item, count: available.filter(task => matchesStatus(task, item.value)).length }))}
      onMove={(id, overId) => moveTask(id, overId, visible.map(task => task.id))} onDropStatus={(id, next) => setTaskStatus(id, next as TaskStatus)}
      filters={<div className="ds-task-filters"><Field label="搜索事项" type="search" value={query} onChange={event => setQuery(event.target.value)} /><SelectField label="分类" value={category} onChange={setCategory} options={['全部', '课程', '活动', '班级', '生活'].map(value => ({ value, label: value }))} /></div>}
      empty={<EmptyState title={query || category !== '全部' ? '没有匹配的事项' : status === 'completed' ? '还没有已完成的事项' : '当前没有事项'} />}
      renderCard={(id, { dragHandle, moveMenu }) => {
        const task = visible.find(item => item.id === id)!
        return <Surface className="ds-task-card" glass={glassRegions.tasks}><div className="ds-row-between"><Chip label={task.category} size="small" /><div className="ds-actions">{dragHandle}{moveMenu}</div></div><Typography className="ds-muted">{task.due}</Typography><Button variant="text" className="ds-task-title" onClick={() => onSelectTask(task)}>{task.title}</Button><Typography className="ds-muted">{task.source}</Typography><div className="ds-row-between"><div className="ds-row">{task.changed && <Chip size="small" label="时间已调整" />}{task.review && <Chip size="small" label="时间待确认" />}</div><div className="ds-actions"><IconButton label={`归档：${task.title}`} icon="archive" onClick={() => toggleArchive(task.id)} /><IconButton label={`${done.includes(task.id) ? '恢复待办' : '完成'}：${task.title}`} icon={done.includes(task.id) ? 'restore' : 'check'} onClick={() => toggleDone(task.id)} /></div></div></Surface>
      }} />
  </div>
}
