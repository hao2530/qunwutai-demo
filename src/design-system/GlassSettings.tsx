import { useState } from 'react'
import { Alert, Button, Chip, Range, Section, SelectField, Surface, Toggle, Typography } from './components'
import { defaultGlassRegions, glassRegionList, useDesign, type GlassRegion } from './DesignProvider'
import { glassGroupState, glassRegionGroups, setGlassGroupEnabled } from './glass-region-groups'
import './material-settings.css'

export function GlassSettings() {
  const { settings, update, glassEnabled, glassRegions, reducedTransparency } = useDesign()
  const [previewGroupId, setPreviewGroupId] = useState('weather')
  const previewGroup = glassRegionGroups.find(group => group.id === previewGroupId) ?? glassRegionGroups[1]
  const previewEnabled = glassGroupState(glassRegions, previewGroup) !== 'off'
  const selected = glassRegionGroups.filter(group => glassGroupState(settings.glassRegions, group) !== 'off').length
  function selectRegions(regions: GlassRegion[]) {
    update({ glassRegions: Object.fromEntries(glassRegionList.map(region => [region, regions.includes(region)])) as Record<GlassRegion, boolean> })
  }
  return <Section title="Liquid Glass 设置" icon="palette" defaultExpanded>
    {!settings.glass && <Typography className="ds-muted">当前使用经典材质。切换到 Liquid Glass 后会恢复已保存的透明度和作用区域。</Typography>}
    <Range label="透明度" value={settings.transparency} onChange={transparency => update({ transparency })} disabled={!settings.glass || reducedTransparency} />
    <div className="ds-row-between"><Typography component="h3" variant="h3">作用区域</Typography><Chip label={`已选择 ${selected} / ${glassRegionGroups.length} 组`} size="small" /></div>
    <div className="ds-actions" role="group" aria-label="玻璃区域预设">
      <Button variant="outlined" disabled={!settings.glass} onClick={() => selectRegions(['navigation'])}>仅导航</Button>
      <Button variant="outlined" disabled={!settings.glass} onClick={() => selectRegions(['navigation', 'weather', 'date', 'courses'])}>常用区域</Button>
      <Button variant="outlined" disabled={!settings.glass} onClick={() => selectRegions(glassRegionList)}>全部区域</Button>
      <Button disabled={!settings.glass} onClick={() => update({ transparency: 75, glassRegions: defaultGlassRegions })}>恢复默认玻璃设置</Button>
    </div>
    <div className="ds-material-choices" role="group" aria-label="玻璃作用区域">
      {glassRegionGroups.map(group => <div key={group.id} className="ds-material-choice">
        <Toggle label={group.label} checked={glassGroupState(settings.glassRegions, group) !== 'off'} onChange={value => update({ glassRegions: setGlassGroupEnabled(settings.glassRegions, group, value) })} disabled={!settings.glass} />
        <Typography variant="body2" className="ds-muted">{group.description}{glassGroupState(settings.glassRegions, group) === 'partial' ? ' · 部分开启，保留原有选择' : ''}</Typography>
      </div>)}
    </div>
    <SelectField label="预览区域" value={previewGroupId} onChange={setPreviewGroupId} options={glassRegionGroups.map(group => ({ value: group.id, label: group.label }))} />
    <div className="ds-material-preview" role="group" aria-label="玻璃效果预览">
      <Surface className="ds-material-sample" glass={previewEnabled}>
        <div className="ds-row-between"><Typography component="h3" variant="h3">{previewGroup.label}</Typography><Chip size="small" label={previewEnabled ? '玻璃效果' : '原有实色'} /></div>
        <Typography>文字与按钮保持清晰，变化只发生在表面材质。</Typography>
      </Surface>
    </div>
    <Typography variant="body2" className="ds-muted">每组开关统一控制所含区域。未勾选的区域保持实色，预览底纹不会更换壁纸。</Typography>
    {reducedTransparency ? <Alert severity="info">系统已启用减少透明度或高对比度，暂用实色背景，你的选择仍会保留。</Alert>
      : settings.glass && !glassEnabled ? <Alert severity="info">透明度为 0，所有区域暂用实色背景。调高透明度即可恢复所选效果。</Alert> : null}
    <Typography variant="body2" className="ds-muted">Safari / Firefox 使用磨砂与边缘高光，折射效果可能与 Chromium 不同；不支持背景滤镜时自动使用实色。</Typography>
  </Section>
}
