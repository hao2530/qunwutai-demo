export type Task = {
  id: string
  title: string
  source: string
  initials: string
  category: '课程' | '活动' | '班级' | '生活'
  received: string
  due: string
  date: string
  time?: string
  timeKind?: 'start' | 'deadline'
  review?: boolean
  changed?: boolean
  sources: number
  sender: string
  description: string
  original: string
  attachment?: string
}

export const tasks: Task[] = []

export type Collection = 'all' | 'today' | 'review' | 'completed' | 'archived'
export const collectionNames: Record<Collection, string> = { all: '通知收件箱', today: '今天', review: '待确认', completed: '已完成', archived: '已归档' }
export const categories = ['全部来源', '课程', '活动', '班级', '生活'] as const
