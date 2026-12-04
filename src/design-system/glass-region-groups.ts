import type { GlassRegion } from './DesignProvider'

type GlassRegionGroup = {
  id: string
  label: string
  description: string
  regions: readonly GlassRegion[]
}

export const glassRegionGroups = [
  { id: 'navigation', label: '导航栏', description: '底部或左侧的主导航', regions: ['navigation'] },
  { id: 'weather', label: '天气与日期', description: '天气预报、日期与时钟', regions: ['weather', 'date'] },
  { id: 'schedule', label: '日程与事项', description: '优先处理、时间线、日历与事项卡片', regions: ['priority', 'timeline', 'calendar', 'tasks'] },
  { id: 'courses', label: '课表', description: '课表页的课程容器', regions: ['courses'] },
  { id: 'cards', label: '资料与统计', description: '消息接入与数据统计卡片', regions: ['cards'] },
] as const satisfies readonly GlassRegionGroup[]

export function glassGroupState(regions: Record<GlassRegion, boolean>, group: GlassRegionGroup) {
  const selected = group.regions.filter(region => regions[region]).length
  return selected === 0 ? 'off' : selected === group.regions.length ? 'on' : 'partial'
}

export function setGlassGroupEnabled(regions: Record<GlassRegion, boolean>, group: GlassRegionGroup, enabled: boolean): Record<GlassRegion, boolean> {
  return { ...regions, ...Object.fromEntries(group.regions.map(region => [region, enabled])) }
}
