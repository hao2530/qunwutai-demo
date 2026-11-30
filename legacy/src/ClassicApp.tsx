import { useState } from 'react'
import { ArrowUpRight, Check, Layers3 } from 'lucide-react'
import { TaskProvider } from './store'
import { InboxDesign } from './InboxDesign'
import { AgendaDesign } from './AgendaDesign'
import { ManagementDesign } from './ManagementDesign'
import './studio.css'

const designs = [
  { id: 'inbox', name: '收件箱', library: 'shadcn/ui', components: 'Button · Tabs · Checkbox · DropdownMenu · Dialog', href: 'https://github.com/shadcn-ui/ui' },
  { id: 'agenda', name: '个人日程', library: 'Mantine', components: 'NavLink · Calendar · SegmentedControl · Timeline · Modal', href: 'https://github.com/mantinedev/mantine' },
  { id: 'manage', name: '群务管理', library: 'Ant Design', components: 'Menu · Table · Select · Tag · Drawer · DatePicker', href: 'https://github.com/ant-design/ant-design' },
]

export default function ClassicApp() {
  const initial = new URLSearchParams(window.location.search).get('design')
  const [design, setDesign] = useState(designs.some(item => item.id === initial) ? initial! : 'inbox')
  const [chosen, setChosen] = useState<string | null>(null)
  const current = designs.find(item => item.id === design)!

  function changeDesign(id: string) {
    setDesign(id)
    const url = new URL(window.location.href)
    url.searchParams.set('design', id)
    window.history.replaceState({}, '', url)
  }

  return <div className="studio">
    <header className="studio-toolbar">
      <div className="studio-label"><Layers3 size={17} /><span>界面选型</span><span className="studio-version">02</span></div>
      <nav className="studio-options" aria-label="切换设计方案">{designs.map(item => <button key={item.id} onClick={() => changeDesign(item.id)} aria-pressed={design === item.id}><span>{item.library}</span><small>{item.name}</small></button>)}</nav>
      <button className={`studio-choose ${chosen === design ? 'chosen' : ''}`} onClick={() => setChosen(design)}>{chosen === design ? <><Check size={14} />已选中</> : '选这一版'}</button>
    </header>
    <TaskProvider key={design}>
      <div className="product-stage">{design === 'inbox' ? <InboxDesign /> : design === 'agenda' ? <AgendaDesign /> : <ManagementDesign />}</div>
    </TaskProvider>
    <footer className="studio-footer"><span><i />实际组件 · {current.components}</span><a href={current.href} target="_blank" rel="noreferrer">GitHub 源码 <ArrowUpRight size={13} /></a><span className="studio-demo">示例数据 / 不发送消息</span></footer>
    {chosen && <div className="studio-selection" role="status">已暂选 {designs.find(item => item.id === chosen)?.library}，在聊天中告诉我即可继续细化。</div>}
  </div>
}
