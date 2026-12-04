import { expect, test, type Page } from '@playwright/test'

const defaults = { navigation: true, weather: false, date: false, priority: false, timeline: false, tasks: false, calendar: false, courses: false, cards: false }
const allRegions = Object.fromEntries(Object.keys(defaults).map(region => [region, true]))
const scheduleSelectors = ['.ds-weather-card', '.ds-date-card', '.ds-priority', '.ds-calendar-panel', '.ds-timeline-item']

test.beforeEach(async ({ page }) => {
  await page.route('**/api/state?mode=live', route => route.fulfill({ json: {
    messages: [],
    tasks: [{ id: 'glass-acceptance-task', title: '玻璃开关验收事项', due_at: '2026-11-27T18:00:00+08:00', evidence: '用于玻璃材质测试的固定事项' }],
    classes: [{ title: '玻璃验收课程', start: '2026-11-27T09:00:00+08:00', end: '2026-11-27T10:00:00+08:00', location: '测试教室' }],
    timetable: { source: 'test' }, plan: { scheduled: [], unscheduled: [] }, profile: {},
    day: '2026-11-27', today: '2026-11-27', groups: [], group_options: [], live_count: 0, received_range: null,
  } }))
  await page.route('https://api.open-meteo.com/v1/forecast?**', route => route.fulfill({ json: {
    current: { time: '2026-11-27T14:30', temperature_2m: 20, apparent_temperature: 19, weather_code: 2 },
    daily: { time: ['2026-11-27'], temperature_2m_max: [22], temperature_2m_min: [12] },
    hourly: { time: ['2026-11-27T15:00', '2026-11-27T16:00'], temperature_2m: [20, 19], weather_code: [2, 2] },
  } }))
})

async function waitForWeatherLayout(page: Page) {
  await expect(page.locator('.ds-weather-card').getByText('20°C', { exact: true })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function waitForFiniteAnimations(page: Page) {
  await page.evaluate(() => Promise.all(document.getAnimations()
    .filter(animation => animation.effect?.getComputedTiming().iterations !== Infinity)
    .map(animation => animation.finished.catch(error => {
      if (!(error instanceof DOMException) || error.name !== 'AbortError') throw error
    }))))
}

async function seed(page: Page, settings: Record<string, unknown>) {
  await page.addInitScript(value => {
    if (localStorage.getItem('qw-md3-design') === null) localStorage.setItem('qw-md3-design', JSON.stringify(value))
  }, { mode: 'light', glass: true, transparency: 75, glassRegions: defaults, ...settings })
}

async function solid(page: Page, selector: string) {
  const surfaces = page.locator(selector)
  await expect(surfaces.first()).toBeVisible()
  await expect.poll(() => surfaces.evaluateAll(elements => elements.every(element => !element.classList.contains('is-glass') && getComputedStyle(element).backdropFilter === 'none'))).toBe(true)
}

async function pixelDifference(page: Page, first: Buffer, second: Buffer) {
  return page.evaluate(async ([before, after]) => {
    const decode = async (encoded: string) => {
      const image = new Image()
      image.src = `data:image/png;base64,${encoded}`
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      const context = canvas.getContext('2d')!
      context.drawImage(image, 0, 0)
      return context.getImageData(0, 0, image.width, image.height).data
    }
    const beforePixels = await decode(before)
    const afterPixels = await decode(after)
    let difference = 0
    for (let index = 0; index < beforePixels.length; index += 4) {
      for (let channel = 0; channel < 3; channel++) difference += Math.abs(beforePixels[index + channel] - afterPixels[index + channel])
    }
    return difference / (beforePixels.length / 4 * 3)
  }, [first.toString('base64'), second.toString('base64')])
}

for (const theme of ['material', 'campus']) {
  for (const mode of ['light', 'dark']) {
    test(`${theme} ${mode} 纯色背景仍有玻璃厚边，中心不被描边覆盖`, async ({ page }) => {
      await seed(page, { theme, mode, glassRegions: allRegions, transparency: 100 })
      await page.goto('/')
      await waitForWeatherLayout(page)
      const surface = page.locator('.ds-weather-card')
      const rim = surface.locator('.ds-glass-rim')
      const caustic = surface.locator('.ds-glass-caustic')
      await expect(rim).toBeVisible()
      await expect(caustic).toBeVisible()
      await waitForFiniteAnimations(page)
      await surface.scrollIntoViewIfNeeded()
      const bounds = await surface.boundingBox()
      expect(bounds).not.toBeNull()
      const styles = await rim.evaluate(element => ({ padding: getComputedStyle(element).padding, mask: getComputedStyle(element).maskComposite, pointerEvents: getComputedStyle(element).pointerEvents }))
      expect(styles.padding).toBe('2px')
      expect(styles.pointerEvents).toBe('none')
      expect(styles.mask.split(',').every(value => value.trim() === 'exclude')).toBe(true)
      expect(await caustic.evaluate(element => ({ padding: getComputedStyle(element).padding, pointerEvents: getComputedStyle(element).pointerEvents }))).toEqual({ padding: '4px', pointerEvents: 'none' })
      const backdrop = await page.addStyleTag({ content: '.ds-wallpaper-backdrop { background: var(--ds-background) !important; background-image: none !important; }' })
      const edgeClip = { x: bounds!.x, y: bounds!.y + bounds!.height / 2, width: 8, height: 8 }
      const centerClip = { x: bounds!.x + bounds!.width / 2 - 3, y: bounds!.y + bounds!.height - 18, width: 6, height: 6 }
      const edge = await page.screenshot({ clip: edgeClip, animations: 'disabled' })
      const center = await page.screenshot({ clip: centerClip, animations: 'disabled' })
      const hideRim = await page.addStyleTag({ content: '.ds-weather-card :is(.ds-glass-rim, .ds-glass-caustic) { visibility: hidden !important; }' })
      const withoutEdge = await page.screenshot({ clip: edgeClip, animations: 'disabled' })
      const withoutCenter = await page.screenshot({ clip: centerClip, animations: 'disabled' })
      expect(await pixelDifference(page, edge, withoutEdge)).toBeGreaterThan(1)
      expect(await pixelDifference(page, center, withoutCenter)).toBeLessThan(0.5)
      expect(await surface.boundingBox()).toEqual(bounds)
      await hideRim.evaluate(element => element.parentNode?.removeChild(element))
      await backdrop.evaluate(element => element.parentNode?.removeChild(element))
      const navigationShadow = await page.locator('.ds-glass-nav').evaluate(element => getComputedStyle(element).boxShadow)
      const surfaceShadow = await surface.evaluate(element => getComputedStyle(element).boxShadow)
      expect(navigationShadow).not.toBe('none')
      expect(surfaceShadow).not.toBe('none')
      expect(navigationShadow).not.toBe(surfaceShadow)
    })
  }

  test(`${theme} 材质实际折射背景，而非仅挂载一个不可见滤镜`, async ({ page }) => {
    test.skip(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), '减少动态使用静态材质')
    await seed(page, { theme, glassRegions: allRegions, transparency: 100 })
    await page.goto('/')
    await waitForWeatherLayout(page)
    const surface = page.locator('.ds-weather-card')
    await expect(surface.locator('.liqui-glass--lit')).toBeVisible()
    expect(await surface.evaluate(element => ({ background: getComputedStyle(element).backgroundColor, filter: getComputedStyle(element).backdropFilter }))).toEqual({ background: 'rgba(0, 0, 0, 0)', filter: 'none' })
    const lens = surface.locator('.liqui-glass__refract')
    await expect(lens).toBeVisible()
    expect(await lens.evaluate(element => {
      const filter = getComputedStyle(element).backdropFilter
      const identifier = filter.match(/#([^"')]+)/)?.[1]
      return Boolean(identifier && document.getElementById(identifier))
    })).toBe(true)
    await page.addStyleTag({ content: '.ds-wallpaper-backdrop { background: repeating-linear-gradient(90deg, #1155bb 0 12px, #ffe8a6 12px 24px) !important; }' })
    const refracted = await surface.screenshot({ animations: 'disabled' })
    const disableRefraction = await page.addStyleTag({ content: '.ds-weather-card .liqui-glass__refract { backdrop-filter: none !important; }' })
    const unrefracted = await surface.screenshot({ animations: 'disabled' })
    expect(await pixelDifference(page, refracted, unrefracted)).toBeGreaterThan(0.5)
    await disableRefraction.evaluate(element => element.parentNode?.removeChild(element))
    await page.addStyleTag({ content: '.ds-wallpaper-backdrop { background: var(--ds-surface) !important; }' })
    const plain = await surface.screenshot({ animations: 'disabled' })
    const bounds = await surface.boundingBox()
    expect(bounds).not.toBeNull()
    const clip = { x: bounds!.x + bounds!.width / 2 - 3, y: bounds!.y + bounds!.height - 10, width: 6, height: 6 }
    const clearSample = await page.screenshot({ clip, animations: 'disabled' })
    const disableTone = await page.addStyleTag({ content: '.ds-weather-card .liqui-glass__refract { backdrop-filter: none !important; }' })
    const withoutTone = await page.screenshot({ clip, animations: 'disabled' })
    expect(await pixelDifference(page, clearSample, withoutTone)).toBeLessThan(12)
    await disableTone.evaluate(element => element.parentNode?.removeChild(element))
    const hideMaterial = await page.addStyleTag({ content: '.ds-weather-card .ds-glass-layer { visibility: hidden; }' })
    const withoutMaterial = await surface.screenshot({ animations: 'disabled' })
    expect(await pixelDifference(page, plain, withoutMaterial)).toBeGreaterThan(0.5)
    await hideMaterial.evaluate(element => element.parentNode?.removeChild(element))
  })

  test(`${theme} 浅色玻璃不在亮背景上叠出厚灰带`, async ({ page }) => {
    test.skip(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), '减少动态不挂载折射层')
    await seed(page, { theme, mode: 'light', glassRegions: allRegions, transparency: 100 })
    await page.goto('/')
    await waitForWeatherLayout(page)
    const surface = page.locator('.ds-weather-card')
    await expect(surface.locator('.liqui-glass__refract')).toBeVisible()
    await waitForFiniteAnimations(page)
    await page.addStyleTag({ content: '.ds-wallpaper-backdrop { background: #fff !important; background-image: none !important; }' })
    await surface.scrollIntoViewIfNeeded()
    const bounds = (await surface.boundingBox())!
    const edgeClip = { x: bounds.x + bounds.width / 2 - 12, y: bounds.y + 3, width: 24, height: 5 }
    const before = await page.screenshot({ clip: edgeClip, animations: 'disabled' })
    const hide = await page.addStyleTag({ content: '.ds-weather-card .liqui-glass__refract { visibility: hidden !important; }' })
    const after = await page.screenshot({ clip: edgeClip, animations: 'disabled' })
    expect(await pixelDifference(page, before, after)).toBeLessThan(8)
    await hide.evaluate(element => element.parentNode?.removeChild(element))
    expect(await surface.locator('.liqui-glass__refract').evaluate(element => getComputedStyle(element).opacity)).toBe('0.28')
  })
}

test('折射贴合真实圆角，缩放后同步，中心不附加灰色光膜', async ({ page }) => {
  await seed(page, { glassRegions: allRegions, shape: 'standard', transparency: 75 })
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
  const surface = page.locator('.ds-weather-card')
  const reduced = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const geometry = () => surface.evaluate(element => {
    const host = getComputedStyle(element)
    const layer = element.querySelector('.ds-glass-layer')!
    const optics = element.querySelector('.ds-glass-optics')
    const mask = (layer as HTMLElement).style.getPropertyValue('--ds-glass-refraction-mask')
    const svg = new DOMParser().parseFromString(decodeURIComponent(mask.slice(mask.indexOf(',') + 1, -2)), 'image/svg+xml')
    const bounds = element.getBoundingClientRect()
    return {
      hostRadius: Math.min(parseFloat(host.borderTopLeftRadius), bounds.width / 2, bounds.height / 2),
      opticalRadius: optics ? parseFloat((optics as HTMLElement).style.getPropertyValue('--lq-radius')) : null,
      maskRadius: Number(svg.querySelector('rect')?.getAttribute('rx')),
      maskWidth: Number(svg.documentElement.getAttribute('width')),
      hostWidth: (element as HTMLElement).offsetWidth,
      innerRadius: parseFloat(getComputedStyle(element.querySelector('.ds-glass-caustic')!).borderTopLeftRadius),
    }
  })
  const checkGeometry = async () => {
    await expect.poll(async () => {
      const measured = await geometry()
      return measured.maskWidth === measured.hostWidth && Math.abs(measured.maskRadius - measured.hostRadius) < 1 && (reduced || Math.abs(measured.opticalRadius! - measured.hostRadius) < 1) && Math.abs(measured.innerRadius - Math.max(0, measured.hostRadius - 2)) < 1
    }).toBe(true)
  }
  await checkGeometry()
  if (!reduced) {
    await page.evaluate(() => Promise.all(document.getAnimations().filter(animation => animation.effect?.getComputedTiming().iterations !== Infinity).map(animation => animation.finished)))
    await surface.scrollIntoViewIfNeeded()
    const bounds = await surface.boundingBox()
    const clip = { x: bounds!.x + bounds!.width / 2 - 3, y: bounds!.y + bounds!.height - 30, width: 6, height: 6 }
    const center = await page.screenshot({ clip, animations: 'disabled' })
    const hide = await page.addStyleTag({ content: '.ds-weather-card .liqui-glass__refract { visibility: hidden !important; }' })
    expect(await pixelDifference(page, center, await page.screenshot({ clip, animations: 'disabled' }))).toBeLessThan(1)
    await hide.evaluate(element => element.parentNode?.removeChild(element))
  }
  const viewport = page.viewportSize()!
  await page.setViewportSize({ width: viewport.width === 390 ? 768 : 390, height: viewport.height })
  await checkGeometry()
  await page.setViewportSize(viewport)
})

test('边缘聚光跟随指针，不移动内容；触摸、减少动态和退出时不残留聚光', async ({ page }) => {
  await seed(page, { glassRegions: allRegions, transparency: 100 })
  await page.goto('/')
  const surface = page.locator('.ds-weather-card')
  await expect(surface.locator('.ds-glass-caustic')).toBeVisible()
  await page.evaluate(() => Promise.all(document.getAnimations().filter(animation => animation.effect?.getComputedTiming().iterations !== Infinity).map(animation => animation.finished)))
  await surface.scrollIntoViewIfNeeded()
  const bounds = await surface.boundingBox()
  expect(bounds).not.toBeNull()
  const active = () => surface.evaluate(element => (element as HTMLElement).style.getPropertyValue('--ds-glass-light-active'))
  const reduced = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  await surface.dispatchEvent('pointermove', { pointerType: 'touch', clientX: bounds!.x + 20, clientY: bounds!.y + 20 })
  expect(await active()).toBe('')
  await surface.hover({ position: { x: bounds!.width * 0.2, y: 3 } })
  await expect.poll(active).toBe(reduced ? '' : '1')
  if (!reduced) {
    const first = await surface.locator('.ds-glass-rim').evaluate(element => getComputedStyle(element).backgroundImage)
    await surface.hover({ position: { x: bounds!.width * 0.8, y: 3 } })
    await expect.poll(() => surface.locator('.ds-glass-rim').evaluate(element => getComputedStyle(element).backgroundImage)).not.toBe(first)
    const edgeClip = { x: bounds!.x + bounds!.width * 0.8 - 4, y: bounds!.y + 2, width: 8, height: 5 }
    const centerClip = { x: bounds!.x + bounds!.width / 2 - 3, y: bounds!.y + bounds!.height / 2 - 3, width: 6, height: 6 }
    const edge = await page.screenshot({ clip: edgeClip, animations: 'disabled' })
    const center = await page.screenshot({ clip: centerClip, animations: 'disabled' })
    const hidden = await page.addStyleTag({ content: '.ds-weather-card .ds-glass-caustic::after { visibility: hidden !important; }' })
    expect(await pixelDifference(page, edge, await page.screenshot({ clip: edgeClip, animations: 'disabled' }))).toBeGreaterThan(0.5)
    expect(await pixelDifference(page, center, await page.screenshot({ clip: centerClip, animations: 'disabled' }))).toBeLessThan(0.5)
    await hidden.evaluate(element => element.parentNode?.removeChild(element))
  }
  expect(await surface.boundingBox()).toEqual(bounds)
  await surface.dispatchEvent('pointercancel')
  expect(await active()).toBe('')
  await surface.dispatchEvent('pointermove', { pointerType: 'mouse', clientX: bounds!.x + 20, clientY: bounds!.y + 20 })
  await expect.poll(active).toBe(reduced ? '' : '1')
  await surface.dispatchEvent('pointerleave')
  expect(await active()).toBe('')
})

test('新用户保留原设计，五组区域均有说明并可键盘选择', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.ds-glass-nav')).toHaveClass(/is-glass/)
  for (const selector of scheduleSelectors) await solid(page, selector)
  await page.goto('/?page=display')
  const regions = page.getByRole('group', { name: '玻璃作用区域', exact: true })
  await expect(regions.getByRole('switch')).toHaveCount(5)
  await expect(regions.getByRole('switch', { name: '导航栏', exact: true })).toBeChecked()
  const weather = regions.getByRole('switch', { name: '天气与日期', exact: true })
  await expect(weather).not.toBeChecked()
  await weather.focus()
  await page.keyboard.press('Space')
  await expect(weather).toBeChecked()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('qw-md3-design')!).glassRegions)).toEqual({ ...defaults, weather: true, date: true })
  await expect(page.getByRole('group', { name: '玻璃效果预览', exact: true }).locator('.ds-surface')).toHaveClass(/is-glass/)
})

test('五组入口保留旧的部分开启状态，只在操作时统一该组', async ({ page }) => {
  const saved = { ...defaults, date: true, courses: true }
  await seed(page, { glassRegions: saved })
  await page.goto('/?page=display')
  const regions = page.getByRole('group', { name: '玻璃作用区域', exact: true })
  const weather = regions.getByRole('switch', { name: '天气与日期', exact: true })
  await expect(weather).toBeChecked()
  await expect(regions.getByText('天气预报、日期与时钟 · 部分开启，保留原有选择', { exact: true })).toBeVisible()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('qw-md3-design')!).glassRegions)).toEqual(saved)
  await expect(page.getByRole('group', { name: '玻璃效果预览', exact: true }).locator('.ds-surface')).toHaveClass(/is-glass/)
  await page.getByRole('combobox', { name: '预览区域', exact: true }).click()
  await expect(page.getByRole('option')).toHaveCount(5)
  await page.keyboard.press('Escape')
  await weather.uncheck()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('qw-md3-design')!).glassRegions)).toEqual({ ...defaults, courses: true })
  await weather.check()
  await page.reload()
  await expect(regions.getByText(/部分开启/)).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('qw-md3-design')!).glassRegions)).toEqual({ ...saved, weather: true })
})

test('日程与事项组一起开关四处内容，其他分组不受影响', async ({ page }) => {
  await seed(page, { glassRegions: { ...defaults, weather: true, date: true } })
  await page.goto('/?page=display')
  const schedule = page.getByRole('group', { name: '玻璃作用区域', exact: true }).getByRole('switch', { name: '日程与事项', exact: true })
  await schedule.check()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('qw-md3-design')!).glassRegions)).toEqual({ ...defaults, weather: true, date: true, priority: true, timeline: true, calendar: true, tasks: true })
  await page.goto('/')
  for (const selector of scheduleSelectors) await expect(page.locator(selector).first()).toHaveClass(/is-glass/)
  await page.goto('/?page=tasks')
  await expect(page.locator('.ds-task-card').first()).toHaveClass(/is-glass/)
  await page.goto('/?page=display')
  await schedule.uncheck()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('qw-md3-design')!).glassRegions)).toEqual({ ...defaults, weather: true, date: true })
  await page.goto('/')
  await expect(page.locator('.ds-weather-card')).toHaveClass(/is-glass/)
  await expect(page.locator('.ds-date-card')).toHaveClass(/is-glass/)
  for (const selector of ['.ds-priority', '.ds-calendar-panel', '.ds-timeline-item']) await solid(page, selector)
})

test('只开天气，不改变其他卡片和布局，刷新后保留', async ({ page }) => {
  await seed(page, { glassRegions: { ...defaults, weather: true } })
  await page.goto('/')
  await expect(page.locator('.ds-weather-card')).toHaveClass(/is-glass/)
  const reducedMotion = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  await expect(page.locator('.ds-weather-card .ds-glass-optics')).toHaveCount(reducedMotion ? 0 : 1)
  for (const selector of scheduleSelectors.slice(1)) await solid(page, selector)
  await page.reload()
  await expect(page.locator('.ds-weather-card')).toHaveClass(/is-glass/)
  await page.locator('.ds-weather-trigger').click()
  await expect(page.getByRole('dialog', { name: /天气/ })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: /天气/ })).toBeHidden()
})

test('默认与全开拥有相同的页面几何尺寸，光学装饰不会产生内部幽灵卡片', async ({ page }) => {
  await seed(page, {})
  const course = page.locator('.ds-timeline').getByText('玻璃验收课程', { exact: true })
  const waitForSchedule = async () => {
    await expect(course).toBeVisible()
    await waitForWeatherLayout(page)
  }
  await page.goto('/')
  await waitForSchedule()
  const surfaces = page.locator(scheduleSelectors.join(','))
  await expect(surfaces.first()).toBeVisible()
  const before = await surfaces.evaluateAll(elements => elements.map(element => element.getBoundingClientRect().toJSON()))
  await page.evaluate(regions => {
    const settings = JSON.parse(localStorage.getItem('qw-md3-design')!)
    localStorage.setItem('qw-md3-design', JSON.stringify({ ...settings, glassRegions: regions }))
  }, allRegions)
  await page.reload()
  await waitForSchedule()
  await expect(surfaces.first()).toHaveClass(/is-glass/)
  expect(await surfaces.evaluateAll(elements => elements.map(element => element.getBoundingClientRect().toJSON()))).toEqual(before)
  await expect(page.locator('.ds-glassable .ds-glass-layer > :not(.ds-glass-optics, .ds-glass-rim, .ds-glass-caustic)')).toHaveCount(0)
  if (await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    await expect(page.locator('.ds-glass-optics')).toHaveCount(0)
  } else {
    await expect(page.locator('.ds-weather-card .ds-glass-optics')).toHaveClass(/liqui-glass/)
    expect(await page.locator('.ds-weather-card .liqui-glass__tint').evaluate(element => getComputedStyle(element).opacity)).toBe('0')
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('预设与恢复只更改玻璃设置，不重置主题、壁纸或字体', async ({ page }) => {
  await seed(page, { theme: 'campus', font: 'serif', seed: '#65558f', navigationPosition: 'left' })
  await page.goto('/?page=display')
  await page.getByRole('button', { name: '常用区域', exact: true }).click()
  const regions = page.getByRole('group', { name: '玻璃作用区域', exact: true })
  await expect(regions.getByRole('switch', { checked: true })).toHaveCount(3)
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('qw-md3-design')!).glassRegions)).toEqual({ ...defaults, weather: true, date: true, courses: true })
  await page.getByRole('button', { name: '全部区域', exact: true }).click()
  await expect(regions.getByRole('switch', { checked: true })).toHaveCount(5)
  await page.getByRole('button', { name: '恢复默认玻璃设置', exact: true }).click()
  await expect(regions.getByRole('switch', { checked: true })).toHaveCount(1)
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('qw-md3-design')!).glassRegions)).toEqual(defaults)
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('qw-md3-design')!))).toMatchObject({ theme: 'campus', font: 'serif', seed: '#65558f', navigationPosition: 'left', transparency: 75 })
})

test('材质主题可切换和保存，回到 Liquid Glass 恢复区域与透明度', async ({ page }) => {
  await seed(page, { glassRegions: allRegions, transparency: 64, theme: 'campus', mode: 'dark' })
  await page.goto('/?page=display')
  const theme = page.getByRole('group', { name: '材质主题', exact: true })
  const classic = theme.getByRole('button', { name: '经典', exact: true })
  const glass = theme.getByRole('button', { name: 'Liquid Glass', exact: true })
  await expect(glass).toHaveAttribute('aria-pressed', 'true')
  expect(await theme.evaluate(element => element.getBoundingClientRect().right <= window.innerWidth)).toBe(true)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await classic.focus()
  await page.keyboard.press('Space')
  await expect(classic).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.ds-glass-layer')).toHaveCount(0)
  const regions = page.getByRole('group', { name: '玻璃作用区域', exact: true })
  await expect(regions.getByRole('switch', { checked: true })).toHaveCount(5)
  await expect(regions.getByRole('switch', { name: '天气与日期', exact: true })).toBeDisabled()
  await expect(page.getByRole('button', { name: '恢复默认玻璃设置', exact: true })).toBeDisabled()
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('qw-md3-design')!))
  await expect.poll(saved).toMatchObject({ glass: false, glassRegions: allRegions, transparency: 64, theme: 'campus', mode: 'dark' })
  await page.reload()
  await expect(classic).toHaveAttribute('aria-pressed', 'true')
  await glass.click()
  await expect(regions.getByRole('switch', { name: '天气与日期', exact: true })).toBeEnabled()
  await expect.poll(saved).toMatchObject({ glass: true, glassRegions: allRegions, transparency: 64, theme: 'campus', mode: 'dark' })
  await page.reload()
  await expect(glass).toHaveAttribute('aria-pressed', 'true')
  await page.goto('/')
  for (const selector of scheduleSelectors) await expect(page.locator(selector).first()).toHaveClass(/is-glass/)
})

test('之前关闭玻璃的用户打开显示页仍使用经典材质', async ({ page }) => {
  await seed(page, { glass: false, glassRegions: allRegions })
  await page.goto('/?page=display')
  const theme = page.getByRole('group', { name: '材质主题', exact: true })
  await expect(theme.getByRole('button', { name: '经典', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.ds-glass-nav')).toHaveClass(/is-solid/)
})

test('透明度 0 与 glass=off 取消所有区域的模糊和光学树，不清空选择', async ({ page }) => {
  await seed(page, { glassRegions: allRegions, transparency: 0 })
  await page.goto('/')
  await expect(page.locator('.ds-glass-layer')).toHaveCount(0)
  for (const selector of scheduleSelectors) await solid(page, selector)
  await page.goto('/?page=display')
  await expect(page.getByText('透明度为 0，所有区域暂用实色背景。调高透明度即可恢复所选效果。')).toBeVisible()
  await page.evaluate(() => {
    const settings = JSON.parse(localStorage.getItem('qw-md3-design')!)
    localStorage.setItem('qw-md3-design', JSON.stringify({ ...settings, transparency: 75 }))
  })
  await page.goto('/?glass=off')
  await expect(page.locator('.ds-glass-layer')).toHaveCount(0)
  for (const selector of scheduleSelectors) await solid(page, selector)
  await page.goto('/')
  await expect(page.locator('.ds-weather-card')).toHaveClass(/is-glass/)
})

test('课表与资料统计独立控制，事项卡片不被其他开关影响', async ({ page }) => {
  await seed(page, { glassRegions: { ...defaults, courses: true, cards: true } })
  await page.goto('/?page=courses')
  await expect(page.locator('.ds-course-surface')).toHaveClass(/is-glass/)
  await page.goto('/?page=data')
  await expect(page.locator('.ds-stat.is-glass')).toHaveCount(4)
  await page.goto('/?page=sources')
  await expect(page.locator('main .ds-surface.is-glass').first()).toBeVisible()
  await page.goto('/?page=tasks')
  await solid(page, '.ds-task-card')
  await page.goto('/?page=display')
  await page.getByRole('group', { name: '玻璃作用区域', exact: true }).getByRole('switch', { name: '日程与事项', exact: true }).check()
  await page.goto('/?page=tasks')
  await expect(page.locator('.ds-task-card').first()).toHaveClass(/is-glass/)
  await page.getByRole('button', { name: '玻璃开关验收事项', exact: true }).click()
  await expect(page.getByRole('dialog').first()).toBeVisible()
})

test('减少动态时保留静态磨砂，强制颜色时全区域实色且保留选择', async ({ page }) => {
  await seed(page, { glassRegions: allRegions })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('.ds-weather-card')).toHaveClass(/is-glass/)
  await expect(page.locator('.ds-glass-optics')).toHaveCount(0)
  expect(await page.locator('.ds-weather-card .ds-glass-layer').evaluate(element => getComputedStyle(element, '::before').backdropFilter)).toContain('blur')
  await page.emulateMedia({ forcedColors: 'active' })
  await expect(page.locator('.ds-glass-layer')).toHaveCount(0)
  for (const selector of scheduleSelectors) await solid(page, selector)
  await page.emulateMedia({ forcedColors: 'none' })
  await expect(page.locator('.ds-weather-card')).toHaveClass(/is-glass/)
})

test('旧版卡片设置自动迁移，关闭天气日期组不改变其他组', async ({ page }) => {
  await seed(page, { glassRegions: { navigation: true, cards: true, calendar: false, courses: false } })
  await page.goto('/')
  await expect(page.locator('.ds-weather-card')).toHaveClass(/is-glass/)
  await expect(page.locator('.ds-date-card')).toHaveClass(/is-glass/)
  await page.goto('/?page=display')
  await page.getByRole('group', { name: '玻璃作用区域', exact: true }).getByRole('switch', { name: '天气与日期', exact: true }).uncheck()
  await page.reload()
  await expect(page.getByRole('group', { name: '玻璃作用区域', exact: true }).getByRole('switch', { name: '天气与日期', exact: true })).not.toBeChecked()
  await page.goto('/')
  await solid(page, '.ds-weather-card')
  await solid(page, '.ds-date-card')
  await expect(page.locator('.ds-priority')).toHaveClass(/is-glass/)
})

test('本机存储写入失败时说明本次生效，不谎报已保存', async ({ page }) => {
  await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new DOMException('验收存储不可用', 'QuotaExceededError') } })
  await page.goto('/?page=display')
  await page.getByRole('button', { name: '全部区域', exact: true }).click()
  await expect(page.getByText('设置已应用，但浏览器无法保存；刷新后将恢复。')).toBeVisible()
  await expect(page.getByRole('group', { name: '玻璃作用区域', exact: true }).getByRole('switch', { checked: true })).toHaveCount(5)
  await page.reload()
  await expect(page.getByRole('group', { name: '玻璃作用区域', exact: true }).getByRole('switch', { checked: true })).toHaveCount(1)
})
