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

export const tasks: Task[] = [
  {
    id: 'report', title: '实验三报告提交时间调整', source: '数据结构课程群', initials: '数', category: '课程', received: '10:24', due: '今天 23:59', date: '2026-11-27', time: '23:59', timeKind: 'deadline', changed: true, sources: 3, sender: '张老师',
    description: '截止时间由今天 18:00 延后至 23:59。提交 PDF 报告及源代码，文件以学号命名。',
    original: '同学们，考虑到今天下午有学院活动，实验三的提交截止时间由原定的 18:00 调整为今晚 23:59。\n\n请将实验报告（PDF）和源代码打包，压缩包以“学号_姓名_实验三”命名，在课程平台提交。已经提交的同学无需重复提交。\n\n报告需包含：实验目的、算法设计、运行结果和复杂度分析。', attachment: '实验三_二叉树遍历.pdf',
  },
  {
    id: 'math', title: '第八章课后习题收取安排', source: '高等数学课程群', initials: '高', category: '课程', received: '09:51', due: '明天上午 · 时间待确认', date: '2026-11-28', review: true, sources: 1, sender: '李老师',
    description: '明天上午交给课代表，原消息没有注明具体时刻。', original: '第八章课后习题明天上午交给课代表，记得写上姓名和学号。课代表收齐后送到办公室。',
  },
  {
    id: 'lecture', title: '「AI 与未来学习」讲座报名', source: '计算机学院年级群', initials: '计', category: '活动', received: '09:32', due: '明天 18:00', date: '2026-11-28', time: '18:00', sources: 3, sender: '年级辅导员',
    description: '周日 14:00 在图书馆报告厅举行，请使用本班报名入口。', original: '本周日 14:00 在图书馆报告厅举办“AI 与未来学习”讲座，请各班同学在周六 18:00 前报名。各班使用独立表单，报名时注意核对班级。',
  },
  {
    id: 'meeting', title: '下午碰一下 Demo 的进度', source: '软创项目小组', initials: '软', category: '班级', received: '09:08', due: '今天 14:00', date: '2026-11-27', time: '14:00', timeKind: 'start', sources: 1, sender: '项目组长',
    description: '信息学部咖啡厅，带电脑。主要确认演示流程和下周分工。', original: '大家下午两点在信息学部咖啡厅碰一下，带上电脑。先把 Demo 过一遍，再确认下周分工，预计半小时。',
  },
  {
    id: 'library', title: '图书到期归还提醒', source: '图书馆读者服务', initials: '图', category: '生活', received: '08:30', due: '今天 20:00', date: '2026-11-27', time: '20:00', timeKind: 'deadline', sources: 1, sender: '图书馆',
    description: '《设计心理学》将于今日到期，可到一楼自助还书处归还。', original: '您借阅的《设计心理学》将于 11 月 27 日到期，请在 20:00 前办理归还。若需续借，请先确认该书是否支持续借。',
  },
  {
    id: 'competition', title: '软创大赛选题说明提交', source: '软件创新大赛交流群', initials: '赛', category: '活动', received: '昨天', due: '11 月 30 日 18:00', date: '2026-11-30', time: '18:00', sources: 2, sender: '赛事工作组',
    description: '提交问题背景、方案和团队分工，选题要求见附件。', original: '请参赛团队于 11 月 30 日 18:00 前提交选题说明。材料应包含问题背景、拟解决问题、初步方案和团队分工。', attachment: '选题说明模板.docx',
  },
  {
    id: 'english', title: '英语展示顺序确认', source: '大学英语课程群', initials: '英', category: '课程', received: '昨天', due: '12 月 1 日 08:00', date: '2026-12-01', time: '08:00', sources: 1, sender: '英语课代表',
    description: '下周课堂展示顺序已公布，请各组核对成员信息。', original: '下周二课堂展示按群内表格的顺序进行，请各组核对成员信息。如有问题，在上课前告诉我。',
  },
  {
    id: 'class', title: '班级合照时间征集', source: '计科 2401 班群', initials: '班', category: '班级', received: '昨天', due: '尚未确定', date: '', review: true, sources: 1, sender: '班长',
    description: '拟于下周拍摄班级合照，具体日期和地点还未确认。', original: '想趁天气好在下周拍一下班级合照，大家有空的时间可以在群里说一下，地点待定。',
  },
]

export type Collection = 'all' | 'today' | 'review' | 'completed' | 'archived'
export const collectionNames: Record<Collection, string> = { all: '通知收件箱', today: '今天', review: '待确认', completed: '已完成', archived: '已归档' }
export const categories = ['全部来源', '课程', '活动', '班级', '生活'] as const
