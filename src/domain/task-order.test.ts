import { describe, expect, it } from 'vitest'
import type { Task } from './data'
import { doneForStatus, reorderTasks, taskForStatus, taskStatus } from './task-order'

function task(id: string, review = false): Task {
  return { id, title: `事项 ${id}`, source: '测试群', initials: id, category: '课程', received: '10:00', due: '今天 10:00', date: '2026-11-27', time: '10:00', review, changed: false, sources: 1, sender: '测试', description: '说明', original: '原文' }
}

const tasks: Task[] = [task('a'), task('b'), task('c', true), task('d'), task('e')]

describe('事项排序与状态', () => {
  it('只重排筛选内的卡片，不移动隐藏事项', () => {
    const visible = [tasks[0].id, tasks[2].id, tasks[4].id]
    const result = reorderTasks(tasks, visible[0], visible[2], visible)
    expect(result.filter(task => visible.includes(task.id)).map(task => task.id)).toEqual([visible[1], visible[2], visible[0]])
    expect(result[1]).toBe(tasks[1])
    expect(result[3]).toBe(tasks[3])
    expect(tasks[0].id).toBe(visible[0])
    expect(new Set(result.map(task => task.id)).size).toBe(tasks.length)
  })
  it('无目标、同一位置或筛选外卡片不改变顺序', () => {
    const ids = tasks.map(task => task.id)
    expect(reorderTasks(tasks, 'missing', ids[0], ids)).toBe(tasks)
    expect(reorderTasks(tasks, ids[0], ids[0], ids)).toBe(tasks)
    expect(reorderTasks(tasks, ids[0], ids[1], [ids[0]])).toBe(tasks)
  })
  it('完成待确认事项时保留原标识，显式移至待办时清除待确认', () => {
    const task = { ...tasks[0], review: true }
    const done = doneForStatus([], task.id, 'completed')
    expect(taskStatus(taskForStatus(task, 'completed'), done)).toBe('completed')
    const pending = taskForStatus(task, 'pending')
    expect(taskStatus(pending, doneForStatus(done, task.id, 'pending'))).toBe('pending')
    expect(pending.original).toBe(task.original)
  })
  it('重复完成不会重复计数，移至待确认只影响目标事项', () => {
    const id = tasks[0].id
    expect(doneForStatus([id], id, 'completed')).toEqual([id])
    expect(doneForStatus([id, 'other'], id, 'review')).toEqual(['other'])
    expect(taskStatus(taskForStatus(tasks[0], 'review'), [])).toBe('review')
  })
})
