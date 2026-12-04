import { describe, expect, it } from 'vitest'
import { defaultGlassRegions, glassRegionDescriptions, glassRegionLabels, glassRegionList, normalizeGlassRegions, normalizeSettings, resolveGlassRegions, validTimeZone } from './DesignProvider'
import { glassTokens, makeTokens, shapes, typeScale } from './tokens'
import { glassGroupState, glassRegionGroups, setGlassGroupEnabled } from './glass-region-groups'

describe('design settings', () => {
  it('defaults old or invalid navigation preferences to bottom independently of theme', () => {
    expect(normalizeSettings({ theme: 'campus' }).navigationPosition).toBe('bottom')
    expect(normalizeSettings({ navigationPosition: 'top' }).navigationPosition).toBe('bottom')
    for (const theme of ['material', 'campus']) {
      expect(normalizeSettings({ theme, navigationPosition: 'left' }).navigationPosition).toBe('left')
      expect(normalizeSettings({ theme, navigationPosition: 'bottom' }).navigationPosition).toBe('bottom')
    }
  })
  it('migrates old preferences and validates theme and motion', () => {
    expect(normalizeSettings({})).toMatchObject({ theme: 'material', motion: true })
    expect(normalizeSettings({ theme: 'campus', motion: false })).toMatchObject({ theme: 'campus', motion: false })
    expect(normalizeSettings({ theme: 'unknown', motion: 'false' })).toMatchObject({ theme: 'material', motion: true })
  })
  it('uses system defaults and validates saved settings', () => {
    const settings = normalizeSettings({ timeZone: 'no/such-zone', seed: 'url(unsafe)', transparency: Infinity, font: 'unknown' })
    expect(settings.timeZone).toBe('system')
    expect(settings.mode).toBe('system')
    expect(settings.seed).toBe('#486747')
    expect(settings.transparency).toBe(75)
    expect(settings.font).toBe('system')
  })
  it('retains zero and clamps opacity boundaries', () => {
    expect(normalizeSettings({ transparency: 0 }).transparency).toBe(0)
    expect(normalizeSettings({ transparency: -5 }).transparency).toBe(0)
    expect(normalizeSettings({ transparency: 105 }).transparency).toBe(100)
  })
  it('accepts real IANA time zones and UTC', () => {
    expect(validTimeZone('Asia/Shanghai')).toBe(true)
    expect(validTimeZone('UTC')).toBe(true)
    expect(validTimeZone('system')).toBe(true)
    expect(validTimeZone(null)).toBe(false)
  })
})
describe('liquid glass regions', () => {
  it('keeps glass on the navigation only when nothing is saved yet', () => {
    expect(normalizeGlassRegions(undefined)).toEqual(defaultGlassRegions)
    expect(normalizeSettings({}).glassRegions).toEqual(defaultGlassRegions)
  })
  it('reads every region the user turned on', () => {
    expect(normalizeGlassRegions({ weather: true, calendar: true, courses: true })).toEqual({ ...defaultGlassRegions, weather: true, calendar: true, courses: true })
    expect(normalizeGlassRegions({ navigation: false, courses: true })).toEqual({ ...defaultGlassRegions, navigation: false, courses: true })
  })
  it('ignores unknown regions and non-boolean values', () => {
    expect(normalizeGlassRegions({ navigation: 'yes', cards: 1, unknown: true })).toEqual(defaultGlassRegions)
    expect(normalizeGlassRegions('cards')).toEqual(defaultGlassRegions)
    expect(normalizeGlassRegions(null)).toEqual(defaultGlassRegions)
  })
  it('turns every region off when the master switch is off', () => {
    const all = normalizeGlassRegions(Object.fromEntries(glassRegionList.map(region => [region, true])))
    expect(resolveGlassRegions(true, all)).toEqual(all)
    expect(Object.values(resolveGlassRegions(false, all))).toEqual(glassRegionList.map(() => false))
    expect(resolveGlassRegions(true, normalizeGlassRegions({}))).toEqual(defaultGlassRegions)
  })
  it('exposes a label for each region in navigation order', () => {
    expect(glassRegionList).toEqual(['navigation', 'weather', 'date', 'priority', 'timeline', 'tasks', 'calendar', 'courses', 'cards'])
    expect(glassRegionList.every(region => glassRegionLabels[region] && glassRegionDescriptions[region])).toBe(true)
  })
  it('migrates the previous cards switch without losing enabled surfaces', () => {
    const migrated = normalizeGlassRegions({ cards: true, calendar: false, courses: true })
    for (const region of ['weather', 'date', 'priority', 'timeline', 'tasks', 'cards'] as const) expect(migrated[region]).toBe(true)
    expect(migrated.calendar).toBe(false)
    expect(migrated.courses).toBe(true)
    expect(normalizeGlassRegions(migrated)).toEqual(migrated)
  })
  it('keeps granular preferences independent after migration', () => {
    const regions = normalizeGlassRegions({ ...defaultGlassRegions, cards: true, weather: false, tasks: true })
    expect(regions.weather).toBe(false)
    expect(regions.date).toBe(false)
    expect(regions.tasks).toBe(true)
    expect(regions.cards).toBe(true)
    expect(normalizeGlassRegions(JSON.parse(JSON.stringify(regions)))).toEqual(regions)
  })
})
describe('glass region groups', () => {
  it('covers every existing region exactly once with five choices', () => {
    expect(glassRegionGroups.map(group => group.label)).toEqual(['导航栏', '天气与日期', '日程与事项', '课表', '资料与统计'])
    const members = glassRegionGroups.flatMap(group => [...group.regions])
    expect([...members].sort()).toEqual([...glassRegionList].sort())
    expect(new Set(members).size).toBe(members.length)
  })
  it('describes partial preferences without changing them', () => {
    const regions = { ...defaultGlassRegions, date: true }
    expect(glassGroupState(regions, glassRegionGroups[0])).toBe('on')
    expect(glassGroupState(regions, glassRegionGroups[1])).toBe('partial')
    expect(glassGroupState(regions, glassRegionGroups[2])).toBe('off')
    expect(regions).toEqual({ ...defaultGlassRegions, date: true })
  })
  it('changes only the selected group and survives normalization', () => {
    const regions = { ...defaultGlassRegions, weather: true, cards: true }
    for (const group of glassRegionGroups) {
      for (const enabled of [false, true]) {
        const next = setGlassGroupEnabled(regions, group, enabled)
        for (const region of glassRegionList) expect(next[region]).toBe((group.regions as readonly string[]).includes(region) ? enabled : regions[region])
        expect(normalizeGlassRegions(next)).toEqual(next)
        expect(glassGroupState(next, group)).toBe(enabled ? 'on' : 'off')
      }
    }
    expect(regions).toEqual({ ...defaultGlassRegions, weather: true, cards: true })
  })
})
describe('semantic tokens', () => {
  it.each([false, true])('uses a neutral campus palette independent of saved material preferences (dark: %s)', dark => {
    const first = makeTokens('#486747', dark, 'expressive', 'serif', false, 'campus')
    const second = makeTokens('#65558f', dark, 'standard', 'system', false, 'campus')
    expect(first.color.primary).toBe(second.color.primary)
    expect(first.color.background).toBe(dark ? '#090909' : '#f5f5f5')
    expect(first.color.surface).toBe(dark ? '#101010' : '#ffffff')
    expect(first.radius).toBe(shapes.expressive)
    expect(first.font).toContain('serif')
    expect(second.radius).toBe(shapes.standard)
    expect(first.font).toBe(makeTokens('#486747', dark, 'expressive', 'serif', false, 'material').font)
    expect(first.variables['--ds-surface']).toBe(first.color.surface)
  })
  it('generates distinct light/dark surface roles', () => {
    const light = makeTokens('#486747', false, 'expressive', 'system', false)
    const dark = makeTokens('#486747', true, 'expressive', 'system', false)
    expect(light.color.surface).not.toBe(dark.color.surface)
    expect(light.color.primaryContainer).not.toBe(light.color.primary)
    expect(light.variables['--ds-on-primary']).toBe(light.color.onPrimary)
    expect(light.radius).toBe(shapes.expressive)
    expect(light.typeScale).toBe(typeScale)
  })
  it('owns shape, font and reduced motion centrally', () => {
    const tokens = makeTokens('#455d92', true, 'standard', 'serif', true)
    expect(tokens.radius).toBe(shapes.standard)
    expect(tokens.font).toContain('serif')
    expect(tokens.variables['--ds-duration-medium']).toBe('0ms')
  })
  it('exports a complete type role for CSS and component typography', () => {
    const tokens = makeTokens('#486747', false, 'expressive', 'system', false)
    for (const [role, scale] of Object.entries(typeScale)) {
      expect(tokens.variables[`--ds-type-${role}`]).toBe(scale.fontSize)
      expect(tokens.variables[`--ds-leading-${role}`]).toBe(String(scale.lineHeight))
      expect(tokens.variables[`--ds-weight-${role}`]).toBe(String(scale.fontWeight))
    }
  })
  it('clears light glass tint without changing dark material color', () => {
    expect(glassTokens(75, false, true)['--ds-glass-clear-mix']).toBe('64%')
    expect(glassTokens(75, true, true)['--ds-glass-clear-mix']).toBe('0%')
  })
  it.each([false, true])('scales navigation and selected content opacity without changing static tokens (dark: %s)', dark => {
    const amounts = [0, 25, 50, 75, 100].map(value => glassTokens(value, dark, true))
    expect(amounts[0]['--ds-glass-alpha']).toBe('1')
    expect(amounts[0]['--ds-glass-surface-alpha']).toBe('1')
    expect(Number(amounts.at(-1)!['--ds-glass-surface-alpha'])).toBeCloseTo(dark ? 0.32 : 0.08)
    expect(Number(amounts[3]['--ds-glass-surface-alpha'])).toBeCloseTo(dark ? 0.49 : 0.31)
    for (let index = 1; index < amounts.length; index += 1) {
      expect(Number(amounts[index]['--ds-glass-alpha'])).toBeLessThan(Number(amounts[index - 1]['--ds-glass-alpha']))
      expect(Number(amounts[index]['--ds-glass-surface-alpha'])).toBeLessThan(Number(amounts[index - 1]['--ds-glass-surface-alpha']))
      expect(Number(amounts[index]['--ds-glass-surface-alpha'])).toBeGreaterThanOrEqual((dark ? 0.32 : 0.08) - Number.EPSILON)
      expect(amounts[index]['--ds-glass-surface-shadow']).toBe(amounts[0]['--ds-glass-surface-shadow'])
      expect(amounts[index]['--ds-material-preview-background']).toBe(amounts[0]['--ds-material-preview-background'])
    }
    expect(glassTokens(100, dark, false)).toEqual(amounts[0])
    expect(glassTokens(-10, dark, true)).toEqual(amounts[0])
    expect(glassTokens(200, dark, true)).toEqual(amounts.at(-1))
  })
  it('separates light transmission from the accepted dark lighting', () => {
    expect(glassTokens(100, true, true)).toMatchObject({
      '--ds-glass-refraction-opacity': '0.42',
      '--ds-glass-inner-shadow': 'inset 0 1px 1px rgb(255 255 255 / 32%), inset 1px 0 2px rgb(255 255 255 / 14%), inset 0 -2px 2px rgb(0 0 0 / 26%), inset -1px 0 2px rgb(0 0 0 / 18%)',
      '--ds-glass-surface-shadow': '0 2px 4px rgb(0 0 0 / 24%), 0 14px 32px -8px rgb(0 0 0 / 36%)',
      '--ds-glass-navigation-shadow': '0 3px 6px rgb(0 0 0 / 32%), 0 20px 48px -12px rgb(0 0 0 / 48%)',
    })
    const light = glassTokens(100, false, true)
    expect(light['--ds-glass-refraction-opacity']).toBe('0.28')
    expect(light['--ds-glass-rim']).not.toContain('rgb(0 0 0')
    expect(light['--ds-glass-inner-shadow']).not.toContain('rgb(0 0 0')
  })
  it('keeps light shadows compact with a slightly elevated navigation', () => {
    expect(glassTokens(100, false, true)).toMatchObject({
      '--ds-glass-surface-shadow': '0 1px 2px rgb(35 55 70 / 2%), 0 4px 12px -6px rgb(35 55 70 / 6%)',
      '--ds-glass-navigation-shadow': '0 1px 3px rgb(35 55 70 / 3%), 0 6px 16px -8px rgb(35 55 70 / 7%)',
    })
  })
})
