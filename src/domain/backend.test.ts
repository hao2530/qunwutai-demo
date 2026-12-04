import { describe, expect, it } from 'vitest'
import { completedTaskIds, mapBackendTask, mapBackendTasks, type BackendState } from './backend'

const state: BackendState = {
  messages: [
    { id: 'm1', platform: 'qq', group_name: '高等数学课程群', sender_name: '李老师', sent_at: '2026-12-02T08:02:00+08:00', received_at: '2026-12-02T08:02:00+08:00', parts: [{ type: 'text', text: '高数作业第六章请于今晚九点前提交。' }] },
    { id: 'm2', platform: 'qq', group_name: '班级通知群', sender_name: '', sent_at: null, received_at: '2026-12-02T08:03:00+08:00', parts: [{ type: 'text', text: '请提交下周活动报名表。' }] },
    { id: 'm3', platform: 'qq', group_name: '计组实验群', sender_name: '张老师', sent_at: '2026-12-02T08:00:00+08:00', received_at: '2026-12-02T08:00:00+08:00', parts: [{ type: 'image', status: 'missing' }] },
  ],
  tasks: [
    { id: 't1', title: '高数作业第六章', due_at: '2026-12-02T21:00:00+08:00', source_message_ids: ['m1'], needs_review: false, completed: false },
    { id: 't2', title: '请提交下周活动报名表', due_at: null, due_date: null, source_message_ids: ['m2'], needs_review: true, completed: false },
    { id: 't3', title: '已完成事项', due_at: '2026-12-01T10:00:00+08:00', source_message_ids: ['m3'], completed: true },
  ],
  classes: [],
  timetable: { source: 'sample' },
  plan: { scheduled: [], unscheduled: [] },
  profile: {},
  day: '2026-12-02',
  today: '2026-12-02',
  groups: [],
  group_options: [],
  live_count: 0,
  received_range: null,
}

describe('backend task mapping', () => {
  it('maps due task into the frontend Task shape', () => {
    const task = mapBackendTask(state.tasks[0], state.messages, state.today)
    expect(task.id).toBe('t1')
    expect(task.title).toBe('高数作业第六章')
    expect(task.source).toBe('高等数学课程群')
    expect(task.category).toBe('课程')
    expect(task.date).toBe('2026-12-02')
    expect(task.time).toBe('21:00')
    expect(task.due).toBe('今天 21:00')
    expect(task.review).toBe(false)
    expect(task.sender).toBe('李老师')
  })

  it('maps review task with no due date', () => {
    const task = mapBackendTask(state.tasks[1], state.messages, state.today)
    expect(task.date).toBe('')
    expect(task.due).toBe('尚未确定')
    expect(task.review).toBe(true)
    expect(task.category).toBe('班级')
  })

  it('keeps completed tasks and reports their ids', () => {
    const tasks = mapBackendTasks(state)
    expect(tasks.map(task => task.id)).toEqual(['t1', 't2', 't3'])
    expect(completedTaskIds(state)).toEqual(['t3'])
  })

  it('detects image attachments from source message', () => {
    const task = mapBackendTask({ ...state.tasks[2], completed: false }, state.messages, state.today)
    expect(task.attachment).toBe('图片附件')
  })
})
