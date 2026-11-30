import { useEffect, useRef, useState } from 'react'
import { Alert, Button, Chip, EmptyState, Field, Icon, Section, Surface, Tabs, Toggle, Typography } from '../design-system'
import { useStored } from '../domain/preferences'
import { useTasks } from '../domain/store'

const platforms = [
  { value: 'qq', label: 'QQ 群', taskIds: ['report', 'math', 'lecture', 'english', 'class'] },
  { value: 'wechat', label: '微信群', taskIds: ['meeting', 'competition'] },
  { value: 'dingtalk', label: '钉钉', taskIds: [] },
  { value: 'learning', label: '学习通', taskIds: [] },
  { value: 'manual', label: '手动录入', taskIds: ['library'] },
]
type Group = { id: string; name: string }
type Connection = 'idle' | 'connecting' | 'online' | 'error'
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const isSubscriptions = (value: unknown) => isRecord(value) && Object.keys(value).length <= 10000 && Object.entries(value).every(([key, enabled]) => key.length <= 256 && !['__proto__', 'constructor', 'prototype'].includes(key) && typeof enabled === 'boolean')

async function callNapCat(base: string, action: string, token: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(`${base}/${action}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: '{}',
    signal,
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
  })
  if (!response.ok) throw new Error(`${action} 返回 HTTP ${response.status}${response.status === 401 || response.status === 403 ? '，请检查 Token' : ''}`)
  const payload: unknown = await response.json()
  if (!isRecord(payload) || payload.status !== 'ok' || payload.retcode !== 0 || !('data' in payload)) {
    throw new Error(`${action} 未返回成功的 OneBot 响应，请检查 API 地址、Token 和 NapCat 配置`)
  }
  return payload.data
}

export default function SourcesPage({ onAdd }: { onAdd: () => void }) {
  const store = useTasks()
  const [platformId, setPlatformId] = useState('qq')
  const [query, setQuery] = useState('')
  const [apiUrl, setApiUrl] = useState('http://127.0.0.1:3001')
  const [token, setToken] = useState('')
  const [connection, setConnection] = useState<Connection>('idle')
  const [message, setMessage] = useState('')
  const [groups, setGroups] = useState<Group[]>([])
  const [checkedAt, setCheckedAt] = useState('')
  const request = useRef<AbortController | null>(null)
  const subscriptions = useStored<Record<string, boolean>>('qw-md3-source-subscriptions', {}, isSubscriptions)
  const groupSubscriptions = useStored<Record<string, boolean>>('qw-md3-napcat-subscriptions', {}, isSubscriptions)
  const platform = platforms.find(item => item.value === platformId) ?? platforms[0]
  const sourceTasks = store.tasks.filter(task => platform.taskIds.includes(task.id) || (platformId === 'manual' && task.source === '手动录入'))
  const sourceGroups = [...new Set(sourceTasks.map(task => task.source))].filter(name => name.toLowerCase().includes(query.trim().toLowerCase()))
  const visibleGroups = groups.filter(group => `${group.name} ${group.id}`.toLowerCase().includes(query.trim().toLowerCase()))

  useEffect(() => () => { request.current?.abort(); request.current = null }, [])

  function disconnect() {
    request.current?.abort()
    request.current = null
    setConnection('idle')
    setGroups([])
    setToken('')
    setCheckedAt('')
    setMessage('已断开并清除内存中的 Token。')
  }

  async function connect() {
    request.current?.abort()
    request.current = null
    setGroups([])
    setCheckedAt('')
    let base: string
    try {
      const url = new URL(apiUrl.trim())
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) throw new Error('请填写不含账号、密码、查询参数或片段的 HTTP(S) API 地址。')
      if (window.location.protocol === 'https:' && url.protocol === 'http:') throw new Error('当前页面使用 HTTPS，不能直接连接本地 HTTP NapCat。请使用可信的 HTTPS 代理，或在本机 HTTP 页面打开应用。')
      if (url.protocol === 'http:' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) throw new Error('非本机地址必须使用 HTTPS，以免 Token 和群信息明文传输。')
      base = url.href.replace(/\/+$/, '')
    } catch (cause) {
      setConnection('error')
      setMessage(cause instanceof TypeError ? 'API 地址无效，例如 http://127.0.0.1:3001。' : cause instanceof Error ? cause.message : 'API 地址无效。')
      return
    }
    const controller = new AbortController()
    request.current = controller
    let timedOut = false
    const timer = window.setTimeout(() => { timedOut = true; controller.abort() }, 12000)
    setConnection('connecting')
    setMessage('正在校验 NapCat 状态并获取群列表…')
    try {
      const status = await callNapCat(base, 'get_status', token.trim(), controller.signal)
      if (!isRecord(status) || status.online !== true || status.good === false) throw new Error('NapCat 已响应，但 QQ 账号不在线或服务状态异常。')
      const data = await callNapCat(base, 'get_group_list', token.trim(), controller.signal)
      if (!Array.isArray(data) || data.length > 10000) throw new Error('群列表格式无效或数量超过安全上限。')
      const list = data.map((group): Group => {
        if (!isRecord(group) || !((typeof group.group_id === 'number' && Number.isSafeInteger(group.group_id) && group.group_id > 0) || (typeof group.group_id === 'string' && /^\d{1,24}$/.test(group.group_id))) || typeof group.group_name !== 'string' || group.group_name.length > 256) throw new Error('群列表中包含无效的群 ID 或群名称。')
        return { id: String(group.group_id), name: group.group_name || String(group.group_id) }
      })
      if (request.current !== controller) return
      setGroups([...new Map(list.map(group => [group.id, group])).values()])
      setConnection('online')
      setCheckedAt(new Date().toLocaleTimeString('zh-CN'))
      setMessage('群列表已读取 · 消息监听及云端 AI 未启用。')
    } catch (cause) {
      if (request.current !== controller) return
      setConnection('error')
      setMessage(timedOut ? '连接超时（12 秒），请检查 NapCat 是否运行、API 地址及网络。' : cause instanceof TypeError ? '网络请求失败：请检查 NapCat 地址、Token、跨域 CORS 和浏览器本地网络访问权限。' : cause instanceof Error ? `连接失败：${cause.message}` : '连接失败，请检查 NapCat 配置。')
    } finally {
      window.clearTimeout(timer)
      if (request.current === controller) request.current = null
    }
  }

  const connectionLabel = connection === 'online' ? '最近校验在线' : connection === 'connecting' ? '连接中' : connection === 'error' ? '连接失败' : '未连接'

  return <div className="ds-page-stack">
    <div className="ds-row-between"><Typography component="h1" variant="h5">消息接入</Typography><Button variant="contained" startIcon={<Icon name="add" />} onClick={onAdd}>手动录入</Button></div>
    <Tabs label="选择消息平台" value={platformId} onChange={value => { setPlatformId(value); setQuery('') }} options={platforms} />
    <Surface><div className="ds-row-between"><Typography component="h2" variant="h6">{platform.label}</Typography><Chip label={platformId === 'manual' ? '本页可用' : platformId === 'qq' ? connectionLabel : '未接入'} /></div></Surface>
    {platformId === 'qq' && <Section title="NapCat 连接" icon="link" defaultExpanded>
      <div className="ds-page-stack">
        <div className="ds-field-grid">
          <Field label="NapCat API 地址" value={apiUrl} onChange={event => { disconnect(); setApiUrl(event.target.value) }} placeholder="http://127.0.0.1:3001" disabled={connection === 'connecting'} />
          <Field label="Token（可选）" type="password" autoComplete="off" value={token} onChange={event => { if (connection === 'online' || connection === 'error') { setConnection('idle'); setGroups([]); setCheckedAt(''); setMessage('连接凭据已修改，请重新连接。') } setToken(event.target.value) }} disabled={connection === 'connecting'} helperText="仅本页内存保留" />
        </div>
        <div className="ds-actions"><Button variant="contained" onClick={connect} disabled={connection === 'connecting'}>{connection === 'connecting' ? '连接中…' : connection === 'online' ? '重新校验并刷新群列表' : '连接并获取群列表'}</Button>{connection !== 'idle' && <Button onClick={disconnect}>{connection === 'connecting' ? '取消连接' : '断开连接'}</Button>}</div>
        {message && <Alert severity={connection === 'error' ? 'error' : 'info'}>{message}</Alert>}
        {checkedAt && <Typography className="ds-muted">上次校验：{checkedAt} · 非持续监测</Typography>}
        <Typography className="ds-muted">群开关仅本机预览 · 不改变真实订阅</Typography>
      </div>
    </Section>}
    {platformId !== 'qq' && platformId !== 'manual' && <Alert severity="info">{platform.label}尚未接入，以下为来源示例。</Alert>}
    <Field label="搜索来源或群号" value={query} onChange={event => setQuery(event.target.value)} />
    {platformId === 'qq' && connection === 'online' && <Section title={`真实 QQ 群列表 · ${groups.length}`} icon="sources" defaultExpanded>
      {groupSubscriptions.error && <Alert severity="error">{groupSubscriptions.error}</Alert>}
      <div className="ds-list">{visibleGroups.map(group => <div className="ds-item ds-row-between" key={group.id}><div><Typography>{group.name}</Typography><Typography className="ds-muted">群号 {group.id}</Typography></div><Toggle label={`本机选择 ${group.name}`} checked={groupSubscriptions.value[group.id] === true} onChange={enabled => groupSubscriptions.setValue(current => ({ ...current, [group.id]: enabled }))} /></div>)}</div>
      {!visibleGroups.length && <EmptyState title={query ? '没有匹配的 QQ 群' : '该账号暂无 QQ 群'} />}
    </Section>}
    <Section title={platformId === 'manual' ? '手动录入的来源' : '接入来源示例'} icon="sources" defaultExpanded>
      {subscriptions.error && <Alert severity="error">{subscriptions.error}</Alert>}
      <div className="ds-list">{sourceGroups.map(group => <div className="ds-item ds-row-between" key={group}><div><div className="ds-row"><Typography>{group}</Typography><Chip size="small" label={platformId === 'manual' && group === '手动录入' ? '本页录入' : '示例'} /></div><Typography className="ds-muted">{sourceTasks.filter(task => task.source === group).length} 件事项</Typography></div><Toggle label={`来源选择预览 ${group}`} checked={subscriptions.value[`${platformId}:${group}`] !== false} onChange={enabled => subscriptions.setValue(current => ({ ...current, [`${platformId}:${group}`]: enabled }))} /></div>)}</div>
      {!sourceGroups.length && <EmptyState title={query ? '没有匹配的来源' : '暂无来源，可手动录入事项'} />}
    </Section>
  </div>
}
