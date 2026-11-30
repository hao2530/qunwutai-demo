import { describe, expect, it } from 'vitest'
import { normalizeSettings, validTimeZone } from './DesignProvider'
import { glassTokens, makeTokens, shapes, typeScale } from './tokens'

describe('design settings', () => {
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
describe('semantic tokens', () => {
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
  it.each([false, true])('limits transparency tokens to navigation (dark: %s)', dark => {
    const amounts = [0, 25, 50, 75, 100].map(value => glassTokens(value, dark, true))
    expect(amounts[0]).toEqual({ '--ds-glass-alpha': '1' })
    for (let index = 1; index < amounts.length; index += 1) {
      expect(Number(amounts[index]['--ds-glass-alpha'])).toBeLessThan(Number(amounts[index - 1]['--ds-glass-alpha']))
      expect(Object.keys(amounts[index])).toEqual(['--ds-glass-alpha'])
    }
    expect(glassTokens(100, dark, false)).toEqual(amounts[0])
    expect(glassTokens(-10, dark, true)).toEqual(amounts[0])
    expect(glassTokens(200, dark, true)).toEqual(amounts.at(-1))
  })
})
