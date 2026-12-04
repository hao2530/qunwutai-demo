import { useState } from 'react'
import { Button, Dialog, Field, FilePicker, Typography } from '../design-system'
import { useStored } from '../domain/preferences'

export type Profile = { name: string; detail: string; avatar: string }
const defaultProfile: Profile = { name: '本机用户', detail: '', avatar: '' }
const isProfile = (value: unknown): value is Profile => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const record = value as Record<string, unknown>
  return typeof record.name === 'string' && record.name.length <= 48
    && typeof record.detail === 'string' && record.detail.length <= 80
    && typeof record.avatar === 'string'
}

export function ProfileEntry() {
  const profile = useStored<Profile>('qw-md3-profile', defaultProfile, isProfile)
  const [open, setOpen] = useState(false)
  const [name, setName] = useState(profile.value.name)
  const [detail, setDetail] = useState(profile.value.detail)
  const [avatar, setAvatar] = useState(profile.value.avatar)
  const [error, setError] = useState('')
  const initial = Array.from(profile.value.name || '本')[0] || '本'

  function openDialog() {
    setName(profile.value.name)
    setDetail(profile.value.detail)
    setAvatar(profile.value.avatar)
    setError('')
    setOpen(true)
  }

  function chooseAvatar(file?: File) {
    if (!file) return
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) { setError('请选择 PNG、JPEG 或 WebP 图片。'); return }
    if (file.size > 2 * 1024 * 1024) { setError('头像图片不能超过 2 MB。'); return }
    const reader = new FileReader()
    reader.onload = () => { setAvatar(String(reader.result)); setError('') }
    reader.onerror = () => setError('无法读取图片，请重试。')
    reader.readAsDataURL(file)
  }

  function save() {
    const nextName = name.trim()
    if (!nextName) { setError('请填写昵称。'); return }
    profile.setValue({ name: nextName, detail: detail.trim(), avatar })
    setOpen(false)
  }

  return <>
    <div className="ds-profile-entry ds-row">
      <Button className="ds-profile-avatar" variant="text" aria-label="编辑用户头像和信息" title="用户信息" onClick={openDialog}>
        {avatar ? <img src={avatar} alt="" /> : <span aria-hidden="true">{initial}</span>}
      </Button>
      <div className="ds-profile-copy">
        <Typography component="h2" variant="h2">{profile.value.name}</Typography>
        {profile.value.detail && <Typography className="ds-muted">{profile.value.detail}</Typography>}
      </div>
    </div>
    <Dialog open={open} title="用户信息" onClose={() => setOpen(false)} actions={<><Button variant="text" onClick={() => setOpen(false)}>取消</Button><Button onClick={save}>保存</Button></>}>
      <div className="ds-page-stack">
        <Field label="昵称" required value={name} error={Boolean(error)} helperText={error} onChange={event => { setName(event.target.value); setError('') }} slotProps={{ htmlInput: { maxLength: 48 } }} />
        <Field label="账号信息" value={detail} onChange={event => setDetail(event.target.value)} slotProps={{ htmlInput: { maxLength: 80 } }} />
        <FilePicker label={avatar ? '更换头像' : '选择头像'} accept="image/png,image/jpeg,image/webp" onChange={chooseAvatar} />
        {avatar && <img className="ds-profile-preview" src={avatar} alt="头像预览" />}
      </div>
    </Dialog>
  </>
}
