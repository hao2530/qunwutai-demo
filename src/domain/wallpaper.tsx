import { useSyncExternalStore } from 'react'

export type WallpaperMode = 'default' | 'coast' | 'sunset' | 'custom'
export type Wallpaper = { mode: WallpaperMode; image?: Blob }
type Snapshot = { wallpaper: Wallpaper; busy: boolean; error: string; status: string }
const allowedTypes = ['image/png', 'image/jpeg', 'image/webp']
const maxBytes = 20 * 1024 * 1024
const initialSnapshot: Snapshot = { wallpaper: { mode: 'default' }, busy: true, error: '', status: '正在读取本机壁纸…' }
let snapshot = initialSnapshot
let initialized = false
let operation: AbortController | null = null
const listeners = new Set<() => void>()

function publish(update: Partial<Snapshot>) {
  snapshot = { ...snapshot, ...update }
  listeners.forEach(listener => listener())
}

function abortError() { return new DOMException('操作已取消', 'AbortError') }

function bounded<T>(work: () => Promise<T>, signal: AbortSignal, message: string): Promise<T> {
  return new Promise((resolve, reject) => {
    let settled = false
    const finish = (error?: unknown, value?: T) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      signal.removeEventListener('abort', onAbort)
      if (error) reject(error)
      else resolve(value as T)
    }
    const onAbort = () => finish(abortError())
    const timer = setTimeout(() => finish(new Error(message)), 10000)
    signal.addEventListener('abort', onAbort, { once: true })
    if (signal.aborted) { onAbort(); return }
    Promise.resolve().then(work).then(value => finish(undefined, value), error => finish(error))
  })
}

export function wallpaperStorage(value?: Wallpaper, signal?: AbortSignal): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let settled = false
    let database: IDBDatabase | undefined
    let transaction: IDBTransaction | undefined
    const finish = (error?: Error | DOMException | null, result?: unknown) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      signal?.removeEventListener('abort', onAbort)
      if (error) { try { transaction?.abort() } catch {} }
      database?.close()
      if (error) reject(error)
      else resolve(result)
    }
    const onAbort = () => finish(abortError())
    const timer = setTimeout(() => finish(new Error('本机壁纸存储超时，请关闭占用存储的其他页面后重试。')), 6000)
    signal?.addEventListener('abort', onAbort, { once: true })
    if (signal?.aborted) { onAbort(); return }
    try {
      const request = indexedDB.open('pw-personalization', 1)
      request.onblocked = () => finish(new Error('本机壁纸存储被其他页面占用，请关闭旧页面后重试。'))
      request.onerror = () => finish(new Error('无法打开本机壁纸存储，请检查浏览器存储权限。'))
      request.onupgradeneeded = () => {
        if (settled) { request.transaction?.abort(); return }
        if (!request.result.objectStoreNames.contains('wallpaper')) request.result.createObjectStore('wallpaper')
      }
      request.onsuccess = () => {
        database = request.result
        if (settled) { database.close(); return }
        database.onversionchange = () => finish(new Error('壁纸存储版本已变更，请刷新页面后重试。'))
        try {
          transaction = database.transaction('wallpaper', value === undefined ? 'readonly' : 'readwrite')
          const store = transaction.objectStore('wallpaper')
          const task = value === undefined ? store.get('current') : store.put(value, 'current')
          transaction.oncomplete = () => finish(undefined, value ?? task.result)
          transaction.onerror = () => finish(new Error('壁纸存储失败，请检查可用空间和浏览器权限。'))
          transaction.onabort = () => finish(new Error('壁纸存储已中止，请重试。'))
        } catch { finish(new Error('本机壁纸存储不可用，请检查浏览器设置。')) }
      }
    } catch { finish(new Error('当前浏览器无法访问本机壁纸存储。')) }
  })
}

export function matchesWallpaperType(type: string, header: Uint8Array): boolean {
  if (type === 'image/png') return [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => header[index] === byte)
  if (type === 'image/jpeg') return header[0] === 255 && header[1] === 216 && header[2] === 255
  return type === 'image/webp' && [82, 73, 70, 70].every((byte, index) => header[index] === byte) && [87, 69, 66, 80].every((byte, index) => header[index + 8] === byte)
}

export function wallpaperDimensions(width: number, height: number): { width: number; height: number } {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width <= 0 || height <= 0 || width * height > 80_000_000) throw new Error('图片尺寸无效或超过 80 MP，请缩小后重试。')
  const scale = Math.min(1, 1920 / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

export async function prepareWallpaper(file: Blob, signal: AbortSignal): Promise<Blob> {
  if (!allowedTypes.includes(file.type)) throw new Error('请选择 PNG、JPEG 或 WebP 图片；HEIC 请先转换。')
  if (!file.size || file.size > maxBytes) throw new Error('图片不能为空，且不能超过 20 MiB。')
  const header = new Uint8Array(await bounded(() => file.slice(0, 12).arrayBuffer(), signal, '读取图片超时，请重试。'))
  if (!matchesWallpaperType(file.type, header)) throw new Error('图片内容与文件类型不符，请选择有效的 PNG、JPEG 或 WebP 图片。')
  if (signal.aborted) throw abortError()
  const source = URL.createObjectURL(file)
  const image = new Image()
  let canvas: HTMLCanvasElement | undefined
  try {
    image.src = source
    await bounded(() => image.decode(), signal, '图片解码超时，请换一张较小的图片。')
    const dimensions = wallpaperDimensions(image.naturalWidth, image.naturalHeight)
    canvas = document.createElement('canvas')
    canvas.width = dimensions.width
    canvas.height = dimensions.height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('当前浏览器无法处理图片，请更换浏览器。')
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const target = canvas
    const result = await bounded(() => new Promise<Blob>((resolve, reject) => target.toBlob(blob => blob ? resolve(blob) : reject(new Error('图片处理失败，请换一张图片。')), 'image/webp', 0.88)), signal, '图片处理超时，请换一张较小的图片。')
    if (!allowedTypes.includes(result.type) || !result.size || result.size > maxBytes) throw new Error('处理后的图片无效或过大，请换一张图片。')
    return result
  } catch (error) {
    if (error instanceof DOMException && error.name !== 'AbortError') throw new Error('无法解码图片，请确认文件完整。')
    throw error
  } finally {
    image.removeAttribute('src')
    URL.revokeObjectURL(source)
    if (canvas) { canvas.width = 0; canvas.height = 0 }
  }
}

async function readWallpaper(raw: unknown, signal: AbortSignal): Promise<Wallpaper> {
  if (raw === undefined) return { mode: 'default' }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('已保存壁纸的格式无效，请重新选择。')
  const record = raw as Record<string, unknown>
  if (record.mode === 'custom' && record.image instanceof Blob) return { mode: 'custom', image: await prepareWallpaper(record.image, signal) }
  if (record.mode === 'default' || record.mode === 'coast' || record.mode === 'sunset') return { mode: record.mode }
  throw new Error('已保存壁纸的格式无效，请重新选择。')
}

async function loadWallpaper() {
  const controller = new AbortController()
  operation = controller
  publish({ busy: true, error: '', status: '正在读取本机壁纸…' })
  try {
    const saved = await readWallpaper(await wallpaperStorage(undefined, controller.signal), controller.signal)
    if (operation === controller && !controller.signal.aborted) publish({ wallpaper: saved, status: '' })
  } catch (cause) {
    if (operation === controller && !controller.signal.aborted) publish({ error: cause instanceof Error ? cause.message : '读取本机壁纸失败。', status: '' })
  } finally {
    if (operation === controller) { operation = null; publish({ busy: false }) }
  }
}

async function applyWallpaper(make: (signal: AbortSignal) => Promise<Wallpaper>) {
  if (snapshot.busy) return
  const controller = new AbortController()
  operation = controller
  publish({ busy: true, error: '', status: '正在处理壁纸…' })
  let applied = false
  try {
    const next = await make(controller.signal)
    if (operation !== controller || controller.signal.aborted) return
    publish({ wallpaper: next, status: '正在保存到本机…' })
    applied = true
    await wallpaperStorage(next, controller.signal)
    if (operation === controller && !controller.signal.aborted) publish({ status: '壁纸已保存到本机。' })
  } catch (cause) {
    if (operation === controller && !controller.signal.aborted) publish({ error: `${applied ? '壁纸已应用，但未保存；刷新后可能丢失。' : ''}${cause instanceof Error ? cause.message : '壁纸处理失败，请重试。'}`, status: '' })
  } finally {
    if (operation === controller) { operation = null; publish({ busy: false }) }
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (!initialized) { initialized = true; void loadWallpaper() }
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      operation?.abort()
      operation = null
      initialized = false
      snapshot = initialSnapshot
    }
  }
}

export function useWallpaper() {
  const state = useSyncExternalStore(subscribe, () => snapshot, () => initialSnapshot)
  return {
    ...state,
    selectWallpaper: (mode: Exclude<WallpaperMode, 'custom'>) => applyWallpaper(async () => {
      if (!['default', 'coast', 'sunset'].includes(mode)) throw new Error('无效的壁纸选项。')
      return { mode }
    }),
    importWallpaper: (file: File) => applyWallpaper(async signal => ({ mode: 'custom', image: await prepareWallpaper(file, signal) })),
  }
}
