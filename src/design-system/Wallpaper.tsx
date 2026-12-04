import { useEffect, useState, type CSSProperties } from 'react'
import { useWallpaper } from '../domain/wallpaper'
import { useDesign } from './DesignProvider'
import { Alert, Button, Chip, FilePicker, Section, Tabs, Typography } from './components'
import { Icon } from './icons'
import './wallpaper.css'

export function WallpaperControls() {
  const { wallpaper, busy, error, status, selectWallpaper, importWallpaper } = useWallpaper()
  return <Section title="壁纸" icon="display" defaultExpanded>
    <Tabs label="选择壁纸" value={wallpaper.mode} onChange={value => { if (!busy && (value === 'default' || value === 'coast' || value === 'sunset')) void selectWallpaper(value) }} options={[{ value: 'default', label: '跟随主题' }, { value: 'coast', label: '海盐蓝' }, { value: 'sunset', label: '落日杏' }]} />
    {wallpaper.mode === 'custom' && <Chip label="本机图片" />}
    <div className="ds-actions"><FilePicker label={busy ? '正在处理壁纸…' : '从相册 / 文件导入'} accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={file => { void importWallpaper(file) }} /><Button variant="text" startIcon={<Icon name="restore" />} disabled={busy || wallpaper.mode === 'default'} onClick={() => { void selectWallpaper('default') }}>恢复默认壁纸</Button></div>
    <Typography className="ds-muted">PNG / JPEG / WebP · 最大 20 MiB</Typography>
    {status && <Typography role="status" className="ds-status">{status}</Typography>}
    {error && <Alert severity="error">{error}</Alert>}
  </Section>
}

export function WallpaperBackdrop() {
  const { wallpaper } = useWallpaper()
  const { glassRegions } = useDesign()
  const [image, setImage] = useState<{ blob: Blob; url: string } | null>(null)
  useEffect(() => {
    if (wallpaper.mode !== 'custom' || !wallpaper.image) { setImage(null); return }
    const url = URL.createObjectURL(wallpaper.image)
    setImage({ blob: wallpaper.image, url })
    return () => URL.revokeObjectURL(url)
  }, [wallpaper.mode, wallpaper.image])
  const url = wallpaper.mode === 'custom' && image && image.blob === wallpaper.image ? image.url : ''
  const safeUrl = url.startsWith('blob:') && !/[\s"'()\\<>]/.test(url) ? url : ''
  const style = safeUrl ? { '--ds-wallpaper-image': `url("${safeUrl}")` } as CSSProperties : undefined
  return <div aria-hidden="true" className="ds-wallpaper-backdrop" data-wallpaper-mode={wallpaper.mode} data-glass={Object.values(glassRegions).some(Boolean)} style={style} />
}
