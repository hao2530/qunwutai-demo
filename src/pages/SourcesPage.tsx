import { useEffect, useState } from 'react'
import { Alert, Button, Chip, EmptyState, Field, Icon, PageHeader, Section, Surface, Typography, useDesign } from '../design-system'
import { useBackend } from '../domain/BackendProvider'
import { addQqGroup, fetchQqGroups, startQq, syncQqHistory, type QceGroup } from '../domain/backend'

type QqDirectory = { id: string; name: string }

function qceLabel(group: QceGroup) {
  if (group.state === 'syncing') return '正在同步'
  if (group.state === 'error') return '需检查'
  return '已订阅'
}

export default function SourcesPage() {
  const { state, refresh } = useBackend()
  const { glassRegions } = useDesign()
  const [group, setGroup] = useState('')
  const [qqBusy, setQqBusy] = useState(false)
  const [qqMessage, setQqMessage] = useState('')
  const [qqError, setQqError] = useState(false)
  const [directory, setDirectory] = useState<QqDirectory[]>([])
  const [directoryBusy, setDirectoryBusy] = useState(false)
  const [addBusy, setAddBusy] = useState<string | null>(null)
  const [syncBusy, setSyncBusy] = useState<string | null>(null)
  const [syncAllBusy, setSyncAllBusy] = useState(false)

  const qq = state?.qq
  const qceConfigured = state?.qce_configured === true
  const qceGroups = state?.qce_groups ?? []

  useEffect(() => { if (qq?.group) setGroup(qq.group) }, [qq?.group])

  async function beginListening() {
    const name = group.trim()
    if (!name) { setQqMessage('请输入 QQ 中显示的完整群名。'); setQqError(true); return }
    setQqBusy(true); setQqMessage(''); setQqError(false)
    try {
      await startQq(name)
      setQqMessage('已请求开始监听，等待后端读取 Windows 通知。')
    } catch (cause) {
      setQqMessage(cause instanceof Error ? cause.message : '请求失败。')
      setQqError(true)
    } finally {
      setQqBusy(false)
      await refresh()
    }
  }

  async function loadDirectory() {
    setDirectoryBusy(true); setQqMessage(''); setQqError(false)
    try {
      setDirectory(await fetchQqGroups())
    } catch (cause) {
      setQqMessage(cause instanceof Error ? cause.message : '无法读取群列表。')
      setQqError(true)
    } finally {
      setDirectoryBusy(false)
    }
  }

  async function enroll(groupId: string) {
    setAddBusy(groupId); setQqMessage(''); setQqError(false)
    try {
      await addQqGroup(groupId)
      setQqMessage('已添加群聊，开始首次同步。')
      setDirectory([])
    } catch (cause) {
      setQqMessage(cause instanceof Error ? cause.message : '添加失败。')
      setQqError(true)
    } finally {
      setAddBusy(null)
      await refresh()
    }
  }

  async function sync(groupId?: string) {
    if (groupId) setSyncBusy(groupId); else setSyncAllBusy(true)
    setQqMessage(''); setQqError(false)
    try {
      await syncQqHistory(groupId)
      setQqMessage('已请求同步。')
    } catch (cause) {
      setQqMessage(cause instanceof Error ? cause.message : '同步请求失败。')
      setQqError(true)
    } finally {
      setSyncBusy(null); setSyncAllBusy(false)
      await refresh()
    }
  }

  return <div className="ds-page-stack">
    <PageHeader title="消息接入"><Chip label="本机 QQ" /></PageHeader>
    <Surface className="ds-page-stack" glass={glassRegions.cards}>
      <Typography component="h2" variant="h6">QQ Windows 通知监听</Typography>
      <div className="ds-row">
        <Field label="群聊完整名称" value={group} onChange={event => setGroup(event.target.value)} placeholder="和 QQ 中显示的名称一致" disabled={qqBusy} />
        <Button startIcon={<Icon name="link" />} onClick={beginListening} disabled={qqBusy || qq?.state === 'listening'}>{qqBusy ? '请求中…' : '开始监听'}</Button>
      </div>
      {qq?.state === 'listening' && <Alert severity="info">监听中 · 已收录 {qq.received ?? 0} 条，本次看到 {qq.qq_toasts ?? 0} 条系统通知。</Alert>}
      {qq?.state === 'starting' && <Alert severity="info">正在检查 Windows 通知权限。</Alert>}
      {qq?.state === 'blocked' || qq?.state === 'error' ? <Alert severity="warning">{qq.detail || '接入需检查，请确认 QQ 通知已开启。'}</Alert> : null}
      {qqMessage && <Alert severity={qqError ? 'error' : 'info'}>{qqMessage}</Alert>}
    </Surface>

    {qceConfigured ? <Section title="QCE 群历史同步" icon="restore" defaultExpanded>
      <div className="ds-page-stack">
        <Typography className="ds-muted">已添加的群每 5 分钟自动导出近 7 天记录；也可以立即同步单群或全部群。</Typography>
        <div className="ds-actions"><Button onClick={() => sync()} disabled={syncAllBusy || !qceGroups.length}>{syncAllBusy ? '同步中…' : '同步全部'}</Button><Button variant="outlined" onClick={loadDirectory} disabled={directoryBusy}>{directoryBusy ? '读取中…' : '添加 QQ 群'}</Button></div>
        {directory.length > 0 && <div className="ds-list">{directory.map(entry => <div className="ds-item ds-row-between" key={entry.id}><div><Typography>{entry.name}</Typography><Typography className="ds-muted">群号 {entry.id}</Typography></div><Button variant="outlined" disabled={addBusy === entry.id} onClick={() => enroll(entry.id)}>{addBusy === entry.id ? '添加中…' : '添加'}</Button></div>)}</div>}
        <div className="ds-list">{qceGroups.map(entry => <div className="ds-item ds-row-between" key={entry.group_id}><div><div className="ds-row"><Typography>{entry.group_name || entry.group_id}</Typography><Chip size="small" label={qceLabel(entry)} /></div><Typography className="ds-muted">已导入 {entry.imported ?? 0} 条</Typography></div><Button variant="outlined" disabled={syncBusy === entry.group_id} onClick={() => sync(entry.group_id)}>{syncBusy === entry.group_id ? '同步中…' : '同步'}</Button></div>)}</div>
        {!qceGroups.length && !directory.length && <EmptyState title="还没有添加要同步的群聊" />}
        {qqMessage && <Alert severity={qqError ? 'error' : 'info'}>{qqMessage}</Alert>}
      </div>
    </Section> : <Alert severity="info">QCE 群历史同步未启用。启动后端时传入 --qce-token-file 后，可在这里添加并同步 QQ 群。</Alert>}
  </div>
}
