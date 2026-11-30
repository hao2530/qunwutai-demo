import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Check, ImagePlus, RotateCcw } from 'lucide-react'

const fonts = [
  { id: 'system', name: '清晰黑体', family: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif' },
  { id: 'humanist', name: '人文黑体', family: '"Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif' },
  { id: 'rounded', name: '柔和圆体', family: '"Yuanti SC", "YouYuan", "Hiragino Maru Gothic ProN", sans-serif' },
  { id: 'serif', name: '书卷宋体', family: '"Songti SC", "Noto Serif CJK SC", "SimSun", serif' },
]
const palettes = [
  { id: 'original', name: '原有浅色', colors: ['#c9b4df', '#a9cce5', '#9bcdd8', '#abd0b7'] },
  { id: 'summer', name: '夏日果汽', colors: ['#ac78ee', '#529fe3', '#f4b350', '#57bca0'] },
  { id: 'garden', name: '花园漫游', colors: ['#e986a1', '#9d92eb', '#edb06f', '#91bd6b'] },
  { id: 'coast', name: '海岸假日', colors: ['#ef987f', '#7da0ef', '#57bfc4', '#dfbd59'] },
]
const backgrounds = [
  { id: 'default', name: '跟随主题', background: 'linear-gradient(130deg,#cfebe5,#d4e5f3,#edf2ef)' },
  { id: 'coast', name: '海盐蓝', background: 'radial-gradient(ellipse at 12% 20%,#9edbd0,transparent 60%),linear-gradient(140deg,#d4e9fa,#83b3d8)' },
  { id: 'sunset', name: '落日杏', background: 'radial-gradient(ellipse at 80% 15%,#f8db9d,transparent 55%),linear-gradient(145deg,#edb3ab,#c7b9e4)' },
]
type Wallpaper = { mode: string; image?: Blob }

function readChoice(key: string, choices: { id: string }[]) {
  try { return choices.find(item => item.id === localStorage.getItem(key))?.id ?? choices[0].id } catch { return choices[0].id }
}
function wallpaperStorage(value?: Wallpaper): Promise<Wallpaper | undefined> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('pw-personalization', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('wallpaper')
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('storage blocked'))
    request.onsuccess = () => {
      const database = request.result
      const transaction = database.transaction('wallpaper', value ? 'readwrite' : 'readonly')
      const operation = value ? transaction.objectStore('wallpaper').put(value, 'current') : transaction.objectStore('wallpaper').get('current')
      transaction.oncomplete = () => { database.close(); resolve(value ?? operation.result) }
      transaction.onerror = () => { database.close(); reject(transaction.error) }
      transaction.onabort = () => { database.close(); reject(transaction.error) }
    }
  })
}
async function prepareWallpaper(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('请选择 JPG、PNG 或 WebP 图片；HEIC 照片请先转换为 JPG。')
  if (file.size > 20 * 1024 * 1024) throw new Error('图片超过 20 MB，请选择小一些的图片。')
  const source = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = source
    await image.decode()
    if (!image.naturalWidth || image.naturalWidth * image.naturalHeight > 80_000_000) throw new Error('图片尺寸过大，请缩小后重试。')
    const scale = Math.min(1, 1920 / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('当前浏览器无法处理图片，请更换浏览器重试。')
    context.fillStyle = '#edf2ef'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('图片处理失败，请换一张图片。')), 'image/jpeg', .88))
  } catch (error) {
    if (error instanceof DOMException) throw new Error('无法读取这张图片，请确认文件完整，或换一张 JPG 图片。')
    throw error
  } finally { URL.revokeObjectURL(source) }
}

export function usePersonalization() {
  const [font, setFont] = useState(() => readChoice('pw-font', fonts))
  const [palette, setPalette] = useState(() => readChoice('pw-course-palette', palettes))
  const [wallpaper, setWallpaper] = useState<Wallpaper>({ mode: 'default' })
  const [imageUrl, setImageUrl] = useState('')
  const [busy, setBusy] = useState(true)
  const [message, setMessage] = useState('')
  const [wallpaperError, setWallpaperError] = useState('')
  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(() => setMessage(''), 4000)
    return () => window.clearTimeout(timer)
  }, [message])
  useEffect(() => {
    let active = true
    wallpaperStorage().then(saved => {
      if (active && saved && (backgrounds.some(item => item.id === saved.mode) || (saved.mode === 'custom' && saved.image instanceof Blob))) setWallpaper(saved)
    }).catch(() => { if (active) setWallpaperError('浏览器本地存储不可用；壁纸仍可预览，但刷新后不会保留。') }).finally(() => { if (active) setBusy(false) })
    return () => { active = false }
  }, [])
  useEffect(() => {
    if (!wallpaper.image || wallpaper.mode !== 'custom') { setImageUrl(''); return }
    const url = URL.createObjectURL(wallpaper.image)
    setImageUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [wallpaper])
  function choose(key: string, value: string, setter: (value: string) => void) {
    setter(value)
    try { localStorage.setItem(key, value); setMessage('已应用并保存在此浏览器。') } catch { setMessage('已应用；浏览器禁止存储，刷新后不会保留。') }
  }
  async function saveWallpaper(next: Wallpaper) {
    setWallpaper(next)
    try { await wallpaperStorage(next) } catch { setWallpaperError('壁纸已应用，但本地保存失败；请检查浏览器存储空间，刷新后可能丢失。') }
  }
  async function selectWallpaper(mode: string) {
    setBusy(true); setWallpaperError(''); setMessage('')
    try { await saveWallpaper({ mode }) } finally { setBusy(false) }
  }
  async function importWallpaper(file: File) {
    setBusy(true); setWallpaperError(''); setMessage('')
    try { await saveWallpaper({ mode: 'custom', image: await prepareWallpaper(file) }) }
    catch (error) { setWallpaperError(error instanceof Error ? error.message : '导入失败，请换一张图片重试。') }
    finally { setBusy(false) }
  }
  const background = wallpaper.mode === 'custom' && imageUrl ? `url("${imageUrl}")` : backgrounds.find(item => item.id === wallpaper.mode)?.background
  const style = { '--pw-user-font': fonts.find(item => item.id === font)!.family, '--pw-wallpaper': background } as CSSProperties
  function courseStyle(kind: string) {
    const index = kind === 'math' ? 0 : kind === 'english' ? 1 : kind === 'sport' ? 2 : 3
    return { '--pw-course-color': palettes.find(item => item.id === palette)!.colors[index] } as CSSProperties
  }
  return { font, palette, wallpaper, background, busy, message, wallpaperError, style, courseStyle, selectWallpaper, importWallpaper, chooseFont: (value: string) => choose('pw-font', value, setFont), choosePalette: (value: string) => choose('pw-course-palette', value, setPalette) }
}
type Personalization = ReturnType<typeof usePersonalization>

export function WallpaperSettings({ settings }: { settings: Personalization }) {
  const input = useRef<HTMLInputElement>(null)
  return <div className="pw-disclosure-body pw-personalization">
    <div className="pw-personal-options pw-wallpaper-options" role="group" aria-label="选择壁纸">{backgrounds.map(item => <button key={item.id} aria-pressed={settings.wallpaper.mode === item.id} disabled={settings.busy} onClick={() => void settings.selectWallpaper(item.id)}><span className="pw-wallpaper-swatch" style={{ background: item.background }} /><strong>{item.name}</strong>{settings.wallpaper.mode === item.id && <Check size={16} />}</button>)}</div>
    <input ref={input} className="pw-sr" type="file" accept="image/jpeg,image/png,image/webp" aria-label="选择本地壁纸图片" tabIndex={-1} onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void settings.importWallpaper(file) }} />
    <div className="pw-theme-actions"><button className="pw-button pw-primary" disabled={settings.busy} onClick={() => input.current?.click()}><ImagePlus size={17} />{settings.busy ? '正在处理壁纸…' : '从相册 / 文件导入'}</button><button className="pw-button" disabled={settings.busy || settings.wallpaper.mode === 'default'} onClick={() => void settings.selectWallpaper('default')}><RotateCcw size={15} />恢复默认壁纸</button></div>
    {settings.wallpaperError && <p className="pw-error" role="alert">{settings.wallpaperError}</p>}
  </div>
}
export function PaletteSettings({ settings }: { settings: Personalization }) {
  return <div className="pw-disclosure-body pw-personalization"><div className="pw-personal-options" role="group" aria-label="课表配色方案">{palettes.map(item => <button key={item.id} aria-pressed={settings.palette === item.id} onClick={() => settings.choosePalette(item.id)}><span className="pw-palette-swatches">{item.colors.map(color => <i key={color} style={{ background: color }} />)}</span><span><strong>{item.name}</strong></span>{settings.palette === item.id && <Check size={16} />}</button>)}</div></div>
}
export function FontSettings({ settings }: { settings: Personalization }) {
  return <div className="pw-disclosure-body pw-personalization"><div className="pw-personal-options" role="group" aria-label="界面字体">{fonts.map(item => <button key={item.id} aria-pressed={settings.font === item.id} onClick={() => settings.chooseFont(item.id)}><span style={{ fontFamily: item.family }}><strong>{item.name}</strong></span>{settings.font === item.id && <Check size={16} />}</button>)}</div></div>
}
