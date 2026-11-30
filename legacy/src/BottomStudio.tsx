import { useState } from 'react'
import { PaperWorkspace } from './PaperWorkspace'

type Design = 'inbox' | 'agenda' | 'manage' | 'paper' | 'pulse' | 'night' | 'arknights' | 'apple' | 'zsxj'
type Course = { id: string; name: string; day: number; slot: number; room: string; teacher: string; time: string; kind: string }

const variants = [
  { id: 'inbox' as const, name: '留白 · 专注', library: '冷紫灰' },
  { id: 'agenda' as const, name: '青禾 · 日程', library: '鼠尾草绿' },
  { id: 'manage' as const, name: '序蓝 · 管理', library: '学院蓝' },
  { id: 'paper' as const, name: '晴笺 · 手帐', library: '冷白松青' },
  { id: 'pulse' as const, name: '跃橙 · 校园', library: '低饱和橙' },
  { id: 'night' as const, name: '夜航 · 专注', library: '深色' },
  { id: 'arknights' as const, name: '黑曜 · 终端', library: '明日方舟' },
  { id: 'apple' as const, name: '素白 · 系统', library: 'Apple HIG' },
  { id: 'zsxj' as const, name: '众生 · 行记', library: '明日方舟' },
]

const courses: Course[] = [
  { id: 'c1', name: '高等数学', day: 0, slot: 0, room: '教三 · 302', teacher: '李老师', time: '08:00–09:35', kind: 'math' },
  { id: 'c2', name: '大学英语', day: 1, slot: 1, room: '教一 · 205', teacher: '陈老师', time: '10:00–11:35', kind: 'english' },
  { id: 'c3', name: '数据结构', day: 2, slot: 0, room: '教四 · A203', teacher: '张老师', time: '08:00–09:35', kind: 'code' },
  { id: 'c4', name: '离散数学', day: 3, slot: 2, room: '教三 · 401', teacher: '王老师', time: '14:00–15:35', kind: 'math' },
  { id: 'c5', name: '大学英语', day: 4, slot: 0, room: '教一 · 205', teacher: '陈老师', time: '08:00–09:35', kind: 'english' },
  { id: 'c6', name: '数据结构', day: 4, slot: 2, room: '教四 · A203', teacher: '张老师', time: '14:00–15:35', kind: 'code' },
  { id: 'c7', name: '程序设计实验', day: 1, slot: 3, room: '实验楼 · 502', teacher: '刘老师', time: '16:00–17:35', kind: 'code' },
  { id: 'c8', name: '体育', day: 2, slot: 2, room: '桂园操场', teacher: '赵老师', time: '14:00–15:35', kind: 'sport' },
]

export function BottomStudio() {
  const initial = new URLSearchParams(window.location.search).get('design')
  const [theme, setTheme] = useState<Design>(variants.some(item => item.id === initial) ? initial as Design : 'paper')

  function changeTheme(value: Design) {
    setTheme(value)
    const url = new URL(window.location.href)
    url.searchParams.set('design', value)
    window.history.replaceState({}, '', url)
  }

  return <PaperWorkspace courses={courses} theme={theme} variants={variants} onDesignChange={value => changeTheme(value as Design)} />
}
