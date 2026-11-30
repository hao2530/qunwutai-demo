import { useState } from 'react'
import { Alert, Button, Chip, Dialog, EmptyState, Icon, Section, SelectField, Surface, Typography } from '../design-system'
import { useTasks } from '../domain/store'

type ExportFormat = 'json' | 'txt' | 'csv'
function csvCell(value: unknown) {
  const text = String(value ?? '')
  const safe = /^[\s\u0000-\u001f]*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text) ? `'${text}` : text
  return `"${safe.replaceAll('"', '""')}"`
}

export default function DataPage() {
  const store = useTasks()
  const [format, setFormat] = useState<ExportFormat>('json')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [confirmArchive, setConfirmArchive] = useState(false)
  const archived = store.tasks.filter(task => store.archived.includes(task.id))
  const completed = store.tasks.filter(task => store.done.includes(task.id) && !store.archived.includes(task.id))
  const pending = store.tasks.filter(task => !store.done.includes(task.id) && !store.archived.includes(task.id))
  const statistics = [{ label: '全部事项', value: store.tasks.length }, { label: '待处理', value: pending.length }, { label: '已完成（未归档）', value: completed.length }, { label: '已归档', value: archived.length }]
  const statusOf = (id: string) => store.archived.includes(id) ? '已归档' : store.done.includes(id) ? '已完成' : store.tasks.find(task => task.id === id)?.review ? '待确认' : '待处理'

  function exportData() {
    setMessage('')
    setError('')
    let url: string | undefined
    let anchor: HTMLAnchorElement | undefined
    try {
      const exportedAt = new Date().toISOString()
      let content: string
      if (format === 'json') {
        content = JSON.stringify({ version: 1, exportedAt, tasks: store.tasks, done: store.done, archived: store.archived }, null, 2)
      } else if (format === 'txt') {
        content = `群务台 · 事项副本\n导出时间：${exportedAt}\n共 ${store.tasks.length} 件事项\n\n${store.tasks.map(task => `[${statusOf(task.id)}] ${task.title}\n来源：${task.source}\n分类：${task.category}\n时间：${task.date || '待确认'} ${task.time || ''}\n时间含义：${task.timeKind === 'start' ? '开始时间' : '截止时间'}\n发送人：${task.sender}\n说明：${task.description}\n原文：${task.original}${task.attachment ? `\n附件：${task.attachment}` : ''}`).join('\n\n--------------------\n\n')}`
      } else {
        const rows = [
          ['ID', '标题', '来源', '分类', '状态', '日期', '时间', '时间含义', '待确认', '时间变更', '来源数', '发送人', '接收时间', '到期描述', '说明', '原文', '附件'],
          ...store.tasks.map(task => [task.id, task.title, task.source, task.category, statusOf(task.id), task.date, task.time, task.timeKind === 'start' ? '开始' : '截止', task.review ? '是' : '否', task.changed ? '是' : '否', task.sources, task.sender, task.received, task.due, task.description, task.original, task.attachment]),
        ]
        content = `\uFEFF${rows.map(row => row.map(csvCell).join(',')).join('\r\n')}`
      }
      const types = { json: 'application/json;charset=utf-8', txt: 'text/plain;charset=utf-8', csv: 'text/csv;charset=utf-8' }
      url = URL.createObjectURL(new Blob([content], { type: types[format] }))
      anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `群务台-事项-${exportedAt.slice(0, 10)}.${format}`
      document.body.appendChild(anchor)
      anchor.click()
      setMessage(`已生成 ${store.tasks.length} 件事项的 ${format.toUpperCase()} 副本并发起下载，请在浏览器下载列表确认保存。`)
    } catch (cause) {
      setError(`导出失败：${cause instanceof Error ? cause.message : '浏览器不支持文件下载'}`)
    } finally {
      anchor?.remove()
      if (url) { const downloadUrl = url; window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 10000) }
    }
  }

  function archiveCompleted() {
    completed.forEach(task => store.toggleArchive(task.id))
    setConfirmArchive(false)
    setMessage(`已归档 ${completed.length} 件已完成事项，可在下方恢复。`)
    setError('')
  }

  function restore(id: string) {
    store.toggleArchive(id)
    setMessage('已取消归档，保留原有完成状态。')
    setError('')
  }

  return <div className="ds-page-stack">
    <Typography component="h1" variant="h5">数据与存储</Typography>
    {error && <Alert severity="error">{error}</Alert>}
    {message && <Alert severity="success">{message}</Alert>}
    <div className="ds-stat-grid">{statistics.map(stat => <Surface key={stat.label} className="ds-stat"><Typography className="ds-muted">{stat.label}</Typography><Typography component="p" variant="h4">{stat.value}</Typography></Surface>)}</div>
    <Alert severity="info">事项与归档状态刷新后重置，请及时导出。</Alert>
    <Section title="导出副本" icon="download" defaultExpanded>
      <div className="ds-page-stack">
        <SelectField label="导出格式" value={format} onChange={value => { if (value === 'json' || value === 'txt' || value === 'csv') setFormat(value) }} options={[{ value: 'json', label: 'JSON · 完整事项及完成、归档状态' }, { value: 'txt', label: 'TXT · 可阅读的事项副本' }, { value: 'csv', label: 'CSV · 任务表格' }]} />
        <div className="ds-actions"><Button variant="contained" startIcon={<Icon name="download" />} onClick={exportData}>导出 {format.toUpperCase()}</Button></div>
        <Typography className="ds-muted">含全部事项与原文 · 不含 Token · 暂不支持导入恢复</Typography>
      </div>
    </Section>
    <Section title="归档已完成事项" icon="archive" defaultExpanded>
      <div className="ds-page-stack"><Typography>当前有 {completed.length} 件已完成、未归档事项。</Typography><div className="ds-actions"><Button variant="outlined" startIcon={<Icon name="archive" />} disabled={!completed.length} onClick={() => setConfirmArchive(true)}>归档全部已完成事项</Button></div></div>
    </Section>
    <Section title={`已归档 · ${archived.length}`} icon="restore" defaultExpanded>
      <div className="ds-page-stack">
        {archived.length > 0 && <div className="ds-actions"><Button onClick={() => { archived.forEach(task => store.toggleArchive(task.id)); setMessage(`已恢复 ${archived.length} 件归档事项，保留原有完成状态。`); setError('') }}>恢复全部归档</Button></div>}
        <div className="ds-list">{archived.map(task => <div className="ds-item ds-row-between" key={task.id}><div><Typography>{task.title}</Typography><Typography className="ds-muted">{task.source} · {task.date || '日期待确认'}{task.time ? ` ${task.time}` : ''}</Typography><Chip size="small" label={store.done.includes(task.id) ? '已完成' : '未完成'} /></div><Button startIcon={<Icon name="restore" />} onClick={() => restore(task.id)} aria-label={`恢复 ${task.title}`}>恢复</Button></div>)}</div>
        {!archived.length && <EmptyState title="暂无归档事项" />}
      </div>
    </Section>
    <Dialog open={confirmArchive} title="归档已完成事项？" onClose={() => setConfirmArchive(false)} actions={<><Button onClick={() => setConfirmArchive(false)}>取消</Button><Button variant="contained" disabled={!completed.length} onClick={archiveCompleted}>归档 {completed.length} 件</Button></>}><Typography>归档后将从当前事项列表移出，不会删除原文，可随时在已归档列表恢复。</Typography></Dialog>
  </div>
}
