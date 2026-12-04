import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { completedTaskIds, fallbackDemoTasks, fallbackToday, fetchLiveState, mapBackendTasks, type BackendState } from './backend'
import type { Task } from './data'

type BackendSource = 'demo' | 'backend'
type BackendContextValue = {
  source: BackendSource
  ready: boolean
  today: string
  tasks: Task[]
  completed: string[]
  state: BackendState | null
  refresh: () => Promise<void>
}

/** 后端每 5 秒检查一次新消息，前端按同样节奏刷新，保持收件箱自动更新。 */
const POLL_MS = 5000

const BackendContext = createContext<BackendContextValue | null>(null)

export function BackendProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<BackendState | null>(null)
  const [source, setSource] = useState<'demo' | 'backend'>('demo')
  const signature = useRef('')
  // 内容未变化时不替换状态，避免每轮轮询重置本地完成 / 归档标记。
  function apply(next: BackendState) {
    const key = JSON.stringify(next)
    if (key === signature.current) return
    signature.current = key
    setState(next)
    setSource('backend')
  }
  async function refresh() {
    apply(await fetchLiveState())
  }
  useEffect(() => {
    const controller = new AbortController()
    fetchLiveState(controller.signal)
      .then(apply)
      .catch(error => {
        if (error instanceof DOMException && error.name === 'AbortError') return
        setState(null)
      })
    const timer = window.setInterval(() => {
      if (document.hidden) return
      fetchLiveState().then(apply).catch(() => {})
    }, POLL_MS)
    return () => { controller.abort(); window.clearInterval(timer) }
  }, [])
  const today = state?.today || state?.day || fallbackToday
  const tasks = useMemo(() => state ? mapBackendTasks(state) : fallbackDemoTasks, [state])
  const completed = useMemo(() => state ? completedTaskIds(state) : [], [state])
  const value: BackendContextValue = { source, ready: true, today, tasks, completed, state, refresh }
  return <BackendContext.Provider value={value}>{children}</BackendContext.Provider>
}

export function useBackend() {
  const context = useContext(BackendContext)
  if (!context) throw new Error('BackendProvider is required')
  return context
}
