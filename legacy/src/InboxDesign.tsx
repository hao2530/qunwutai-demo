import { useState } from 'react'
import { Archive, ArrowDownUp, ArrowLeft, Bell, CalendarDays, Check, CheckCheck, ChevronDown, ChevronRight, CircleHelp, FileText, Inbox, ListFilter, MoreHorizontal, Search, Settings2, SlidersHorizontal, Undo2, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { collectionNames, type Collection } from './data'
import { useTasks } from './store'

const links = [
  { id: 'all', label: '收件箱', icon: Inbox },
  { id: 'today', label: '今天', icon: CalendarDays },
  { id: 'review', label: '待确认', icon: CircleHelp },
  { id: 'completed', label: '已完成', icon: CheckCheck },
  { id: 'archived', label: '已归档', icon: Archive },
] as const

export function InboxDesign() {
  const store = useTasks()
  const [mobileDetail, setMobileDetail] = useState(false)
  const [onlyChanges, setOnlyChanges] = useState(false)
  const [reverse, setReverse] = useState(false)
  const [attachment, setAttachment] = useState(false)
  const selected = store.selected
  const visible = store.visibleTasks.filter(task => !onlyChanges || task.changed)
  const ordered = reverse ? [...visible].reverse() : visible
  function chooseCollection(collection: Collection) {
    store.setCollection(collection)
    store.setCategory('全部来源')
    setOnlyChanges(false)
  }
  return <TooltipProvider><div className={`inbox-app ${store.compact ? 'is-compact' : ''} ${mobileDetail ? 'show-detail' : ''}`}>
    <aside className="inbox-sidebar">
      <div className="workspace-brand"><div className="brand-monogram"><Inbox size={17} /></div><span>群务台</span><span className="workspace-personal">个人</span></div>
      <div className="sidebar-section">工作空间</div>
      <nav className="inbox-navigation" aria-label="工作空间">{links.map(item => <Button key={item.id} variant={store.collection === item.id && store.category === '全部来源' ? 'secondary' : 'ghost'} className="inbox-nav-button" onClick={() => chooseCollection(item.id)}><item.icon size={16} /><span>{item.label}</span><small>{store.count(item.id)}</small></Button>)}</nav>
      <div className="sidebar-section source-section">消息来源 <span>4</span></div>
      <nav className="inbox-navigation" aria-label="按来源筛选">{['课程', '活动', '班级', '生活'].map((category, index) => <Button key={category} variant={store.category === category ? 'secondary' : 'ghost'} className="inbox-nav-button" onClick={() => { store.setCategory(category); store.setCollection('all') }}><span className={`source-dot source-${index}`} /><span>{category === '课程' ? '课程通知' : category === '活动' ? '校园活动' : category === '班级' ? '班级与小组' : '校园生活'}</span></Button>)}</nav>
      <div className="sidebar-bottom"><Dialog><DialogTrigger asChild><Button variant="ghost" className="inbox-nav-button"><Settings2 size={16} />偏好设置</Button></DialogTrigger><DialogContent><DialogHeader><DialogTitle>显示设置</DialogTitle><DialogDescription>调整当前预览的列表密度，不修改现有应用。</DialogDescription></DialogHeader><label className="settings-row"><Checkbox checked={store.compact} onCheckedChange={value => store.setCompact(Boolean(value))} />紧凑列表</label></DialogContent></Dialog><div className="workspace-user"><div className="user-avatar">H</div><div><strong>我的工作空间</strong><span>本地数据 · 演示模式</span></div></div></div>
    </aside>
    <section className="inbox-list-pane">
      <header className="pane-heading"><h1>{store.category === '全部来源' ? collectionNames[store.collection] : `${store.category}通知`}</h1><Badge variant="secondary">{ordered.length}</Badge><DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="push-right" aria-label="列表选项"><MoreHorizontal /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onSelect={() => store.setCompact(!store.compact)}>{store.compact ? '使用标准密度' : '使用紧凑密度'}</DropdownMenuItem><DropdownMenuItem onSelect={() => { store.setQuery(''); setOnlyChanges(false); store.setCategory('全部来源') }}>清除筛选条件</DropdownMenuItem></DropdownMenuContent></DropdownMenu></header>
      <div className="inbox-search"><Search size={15} /><Input value={store.query} onChange={event => store.setQuery(event.target.value)} placeholder="搜索通知…" aria-label="搜索通知" /></div>
      <div className="list-toolbar"><Button variant={onlyChanges ? 'secondary' : 'ghost'} size="sm" onClick={() => setOnlyChanges(!onlyChanges)}><ListFilter size={13} />{onlyChanges ? '仅看变更' : '所有通知'}</Button><Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon" aria-label="切换排序" onClick={() => setReverse(!reverse)}><ArrowDownUp size={14} /></Button></TooltipTrigger><TooltipContent>切换收到时间排序</TooltipContent></Tooltip></div>
      <div className="inbox-items">{ordered.length ? ordered.map(task => <button key={task.id} className={`message-row ${selected.id === task.id ? 'is-selected' : ''}`} onClick={() => { store.setSelectedId(task.id); setMobileDetail(true) }}><div className="message-top"><span className={`message-source-avatar category-${task.category}`}>{task.initials}</span><span className="message-source">{task.source}</span><time>{task.received}</time></div><h2>{task.title}</h2><p>{task.description}</p><div className="message-tags"><span><CalendarDays size={11} />{task.due}</span>{task.changed && <Badge variant="outline" className="change-badge">有变更</Badge>}{task.review && <Badge variant="outline">待确认</Badge>}{task.sources > 1 && <small>{task.sources} 个群</small>}</div></button>) : <div className="list-empty"><Inbox size={26} /><p>没有符合条件的通知</p><Button variant="outline" size="sm" onClick={() => { store.setQuery(''); setOnlyChanges(false); chooseCollection('all') }}>查看全部</Button></div>}</div>
      <div className="list-bottom">{ordered.length} 条通知 <span>11 月 27 日，星期五</span></div>
    </section>
    <main className="inbox-detail-pane">
      <header className="detail-toolbar"><Button variant="ghost" size="icon" className="mobile-back" aria-label="返回列表" onClick={() => setMobileDetail(false)}><ArrowLeft /></Button><Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon" aria-label={store.archived.includes(selected.id) ? '恢复通知' : '归档通知'} onClick={() => store.toggleArchive(selected.id)}>{store.archived.includes(selected.id) ? <Undo2 /> : <Archive />}</Button></TooltipTrigger><TooltipContent>归档 / 恢复</TooltipContent></Tooltip><span className="toolbar-divider" /><span className="detail-breadcrumb">{selected.category}通知 <ChevronRight size={12} />详情</span><Button size="sm" variant={store.done.includes(selected.id) ? 'outline' : 'default'} className="push-right" onClick={() => store.toggleDone(selected.id)}>{store.done.includes(selected.id) ? <Undo2 size={14} /> : <Check size={14} />}{store.done.includes(selected.id) ? '撤销完成' : '标记完成'}</Button></header>
      <div className="detail-scroll"><div className="detail-body"><div className="sender-row"><span className={`sender-avatar category-${selected.category}`}>{selected.initials}</span><div><strong>{selected.sender}</strong><p>{selected.source}</p></div><time>{selected.received === '昨天' ? '11 月 26 日' : `今天 ${selected.received}`}</time></div><h1>{selected.title}</h1><div className="detail-meta"><div><span>截止时间</span><strong>{selected.due}</strong></div><div><span>通知来源</span><strong>{selected.sources} 个群聊</strong></div><div><span>状态</span><strong>{store.done.includes(selected.id) ? '已完成' : selected.review ? '待确认' : '待处理'}</strong></div></div>
      <Tabs defaultValue="content" key={selected.id}><TabsList className="detail-tabs"><TabsTrigger value="content">通知详情</TabsTrigger><TabsTrigger value="sources">来源记录 {selected.sources}</TabsTrigger></TabsList><TabsContent value="content"><div className="original-message">{selected.original.split('\n\n').map(paragraph => <p key={paragraph}>{paragraph}</p>)}</div>{selected.changed && <div className="change-log"><span className="change-log-dot" /><div><strong>截止时间有更新</strong><p><s>11 月 27 日 18:00</s><span>→</span>11 月 27 日 23:59</p><small>以 {selected.sender}今天 {selected.received} 的通知为准</small></div></div>}{selected.review && <div className="review-note"><CircleHelp size={16} /><span>原通知未给出明确时刻，需要人工确认，不会自动补全时间。</span></div>}{selected.attachment && <button className="attachment-item" onClick={() => setAttachment(true)}><div className="attachment-icon"><FileText size={20} /></div><div><strong>{selected.attachment}</strong><span>附件信息 · 演示</span></div><ChevronRight size={15} /></button>}</TabsContent><TabsContent value="sources"><div className="source-records">{Array.from({ length: selected.sources }, (_, index) => <div key={index}><Users size={16} /><div><strong>{index === 0 ? selected.source : `计科 ${index === 1 ? '2401' : '2402'} 班群`}</strong><span>{index === 0 ? '原始通知' : '相关转发'} · 示例记录</span></div><Badge variant="outline">已归并</Badge></div>)}</div></TabsContent></Tabs>
      <div className="detail-note"><Bell size={13} /><span>此处仅演示界面；不会发送消息或连接群聊。</span></div><p className="action-feedback" role="status">{store.feedback}</p></div></div>
    </main>
    <Dialog open={attachment} onOpenChange={setAttachment}><DialogContent><DialogHeader><DialogTitle>{selected.attachment}</DialogTitle><DialogDescription>这是设计预览中的附件占位信息，没有真实文件可下载。</DialogDescription></DialogHeader><div className="attachment-preview"><FileText size={38} /><p>正式接入后，在这里查看文件与提交要求。</p></div></DialogContent></Dialog>
  </div></TooltipProvider>
}
