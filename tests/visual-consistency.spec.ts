import { expect, test, type Page } from '@playwright/test'

const regions = Object.fromEntries(['navigation', 'weather', 'date', 'priority', 'timeline', 'tasks', 'calendar', 'courses', 'cards'].map(region => [region, true]))

async function seed(page: Page, settings: Record<string, unknown> = {}) {
  await page.addInitScript(value => {
    if (!localStorage.getItem('qw-md3-design')) localStorage.setItem('qw-md3-design', JSON.stringify(value))
  }, { mode: 'light', theme: 'material', glass: true, transparency: 75, font: 'system', glassRegions: regions, ...settings })
}

test('七个页面共用标题尺度、页头高度和内容左边线', async ({ page }) => {
  await seed(page)
  for (const route of ['schedule', 'courses', 'tasks', 'sources', 'reminders', 'display', 'data']) {
    await page.goto(`/?page=${route}`)
    const title = page.locator('main h1')
    await expect(title).toHaveCount(1)
    await expect(title).toHaveCSS('font-size', '28px')
    await expect(title).toHaveCSS('font-weight', '600')
    await expect(title).toHaveCSS('line-height', '36.4px')
    const layout = await page.locator('.ds-page-header').evaluate(header => {
      const main = document.querySelector('main')!
      const mainStyle = getComputedStyle(main)
      return {
        headerLeft: header.getBoundingClientRect().left,
        contentLeft: main.getBoundingClientRect().left + parseFloat(mainStyle.paddingLeft),
        height: header.getBoundingClientRect().height,
        overflow: document.documentElement.scrollWidth > innerWidth,
      }
    })
    expect(layout.headerLeft).toBeCloseTo(layout.contentLeft, 0)
    expect(layout.height).toBeGreaterThanOrEqual(48)
    expect(layout.overflow, route).toBe(false)
    await expect(page.locator('h3 h2, h2 h3')).toHaveCount(0)
  }
})

test('辅助字与设置行遵循同一字体和左右对齐规则', async ({ page }) => {
  await seed(page)
  await page.goto('/?page=display')
  const toggles = page.locator('.ds-toggle')
  await expect(toggles.first()).toBeVisible()
  const alignment = await toggles.evaluateAll(elements => elements.map(element => {
    const bounds = element.getBoundingClientRect()
    const label = element.querySelector('.MuiFormControlLabel-label')!.getBoundingClientRect()
    const control = element.querySelector('.MuiSwitch-root')!.getBoundingClientRect()
    return { left: label.left - bounds.left, right: bounds.right - control.right, gap: control.left - label.right, height: control.height }
  }))
  for (const row of alignment) {
    expect(row.left).toBeCloseTo(0, 0)
    expect(row.right).toBeCloseTo(0, 0)
    expect(row.gap).toBeGreaterThanOrEqual(15)
    expect(row.height).toBe(48)
  }
  const range = await page.locator('.ds-range').evaluate(element => ({
    left: getComputedStyle(element).paddingLeft,
    right: getComputedStyle(element).paddingRight,
  }))
  expect(range).toEqual({ left: '0px', right: '0px' })
  await page.goto('/?page=schedule')
  await expect(page.locator('.MuiTypography-caption').first()).toHaveCSS('font-size', '13px')
  await expect(page.locator('.MuiTypography-caption').first()).toHaveCSS('line-height', '18.2px')
  await expect(page.locator('.ds-date')).toHaveCSS('font-variant-numeric', 'tabular-nums')
})

test('七个页面的提示、辅助说明与字段标签按角色统一排版', async ({ page }) => {
  await seed(page, { mode: 'system' })
  await page.route('**/api/**', route => route.abort())
  const roles = [
    { selector: '.MuiAlert-message, .MuiSnackbarContent-message, .MuiInputBase-input, .MuiFormControlLabel-label', size: '15px', weight: '400' },
    { selector: '.ds-muted, .MuiTypography-caption, .MuiFormHelperText-root', size: '13px', weight: '400' },
    { selector: '.MuiInputLabel-root, .MuiTypography-subtitle2, .MuiChip-root', size: '13px', weight: '500' },
  ]
  for (const route of ['schedule', 'courses', 'tasks', 'sources', 'reminders', 'display', 'data']) {
    await page.goto(`/?page=${route}`)
    await expect(page.locator('main h1')).toBeVisible()
    if (route === 'sources') {
      const notice = page.locator('.MuiAlert-message').filter({ hasText: 'QCE 群历史同步未启用' })
      await expect(notice).toBeVisible()
      expect(await notice.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true)
    }
    if (route === 'tasks') {
      const fieldLabel = page.locator('.MuiInputLabel-root').filter({ hasText: '搜索事项' })
      await expect(fieldLabel).not.toHaveClass(/MuiInputLabel-shrink/)
      await expect(fieldLabel).toHaveCSS('font-size', '13px')
      await page.getByRole('searchbox', { name: '搜索事项' }).focus()
      await expect(fieldLabel).toHaveClass(/MuiInputLabel-shrink/)
      await expect(fieldLabel).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 14, -9)')
      const legend = page.locator('.MuiOutlinedInput-notchedOutline legend').filter({ hasText: '搜索事项' })
      await expect(legend).toHaveCSS('font-size', '13px')
      await expect(legend).toHaveCSS('font-weight', '500')
      await page.getByRole('button', { name: '添加事项', exact: true }).click()
      await expect(page.getByRole('dialog').locator('label.MuiTypography-subtitle2').first()).toBeVisible()
    }
    for (const role of roles) {
      const mismatches = await page.locator(role.selector).evaluateAll((elements, expected) => elements.flatMap(element => {
        if (!element.getClientRects().length) return []
        const { fontSize, fontWeight } = getComputedStyle(element)
        return fontSize === expected.size && fontWeight === expected.weight ? [] : [{ text: element.textContent, fontSize, fontWeight }]
      }), { size: role.size, weight: role.weight })
      expect(mismatches, `${route}: ${role.selector}`).toEqual([])
    }
  }
})

test('三种字体偏好仍传递给标题、正文、辅助文字与控件', async ({ page }) => {
  await seed(page)
  for (const font of ['system', 'rounded', 'serif']) {
    await page.goto('/?page=display')
    await page.evaluate(value => {
      const settings = JSON.parse(localStorage.getItem('qw-md3-design')!)
      localStorage.setItem('qw-md3-design', JSON.stringify({ ...settings, font: value }))
    }, font)
    await page.goto('/?page=schedule')
    const families = await page.locator('main').evaluate(main => {
      const family = getComputedStyle(document.documentElement).getPropertyValue('--ds-font').trim()
      return { family, actual: ['h1', '.MuiTypography-body1', '.MuiTypography-caption', 'button'].map(selector => getComputedStyle(main.querySelector(selector)!).fontFamily) }
    })
    const normalizedFamily = (value: string) => value.replaceAll('"', '').split(',').map(family => family.trim()).join(',')
    for (const actual of families.actual) expect(normalizedFamily(actual)).toBe(normalizedFamily(families.family))
  }
})

test('浅色背景略降明度、玻璃提亮，深色保持原语义色', async ({ page }) => {
  await seed(page)
  for (const theme of ['material', 'campus']) {
    for (const mode of ['light', 'dark']) {
      await page.goto(`/?page=schedule&theme=${theme}&mode=${mode}`)
      await expect(page.locator('.ds-wallpaper-backdrop')).toHaveAttribute('data-glass', 'true')
      const colors = await page.locator('.ds-date-card .ds-glass-layer').evaluate(layer => {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = 1
        const context = canvas.getContext('2d')!
        const rgb = (color: string) => {
          context.clearRect(0, 0, 1, 1)
          context.fillStyle = color
          context.fillRect(0, 0, 1, 1)
          return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3)
        }
        const root = getComputedStyle(document.documentElement)
        return {
          background: rgb(root.getPropertyValue('--ds-background')),
          backdrop: rgb(getComputedStyle(document.querySelector('.ds-wallpaper-backdrop')!).backgroundColor),
          semantic: rgb(getComputedStyle(layer.parentElement!).getPropertyValue('--ds-glass-color')),
          tint: rgb(getComputedStyle(layer, '::after').getPropertyValue('--ds-glass-tint-color')),
        }
      })
      const brightness = (channels: number[]) => channels.reduce((sum, channel) => sum + channel, 0) / 3
      if (mode === 'light') {
        expect(brightness(colors.background) - brightness(colors.backdrop)).toBeGreaterThan(5)
        expect(brightness(colors.background) - brightness(colors.backdrop)).toBeLessThan(16)
        expect(brightness(colors.tint) - brightness(colors.semantic)).toBeGreaterThan(10)
      } else {
        expect(colors.backdrop).toEqual(colors.background)
        expect(colors.tint).toEqual(colors.semantic)
      }
    }
  }
})

test('关闭、零透明度、取消全部区域和强制颜色均退出壁纸补偿', async ({ page }) => {
  await seed(page)
  for (const settings of [{ glass: false }, { glass: true, transparency: 0 }, { glass: true, transparency: 75, glassRegions: Object.fromEntries(Object.keys(regions).map(region => [region, false])) }]) {
    await page.goto('/?page=schedule')
    await page.evaluate(value => localStorage.setItem('qw-md3-design', JSON.stringify(value)), settings)
    await page.reload()
    await expect(page.locator('.ds-wallpaper-backdrop')).toHaveAttribute('data-glass', 'false')
    const colors = await page.locator('.ds-wallpaper-backdrop').evaluate(element => ({
      background: getComputedStyle(element).backgroundColor,
      original: getComputedStyle(document.body).backgroundColor,
    }))
    expect(colors.background).toBe(colors.original)
  }
  await page.evaluate(value => localStorage.setItem('qw-md3-design', JSON.stringify(value)), { glass: true, transparency: 75, glassRegions: regions })
  await page.reload()
  await page.emulateMedia({ forcedColors: 'active' })
  await expect(page.locator('.ds-wallpaper-backdrop')).toHaveAttribute('data-glass', 'false')
})

test('预设降低浅色白雾，自定义图片仍保留原可读性遮罩', async ({ page }) => {
  await seed(page)
  await page.goto('/?page=display')
  const backdrop = page.locator('.ds-wallpaper-backdrop')
  await expect(page.getByRole('button', { name: '从相册 / 文件导入', exact: true })).toBeEnabled()
  await page.getByRole('button', { name: '海盐蓝', exact: true }).click()
  await expect(backdrop).toHaveAttribute('data-wallpaper-mode', 'coast')
  await expect(page.getByRole('status').filter({ hasText: '壁纸已保存到本机' })).toBeVisible()
  const lightScrim = await backdrop.evaluate(element => getComputedStyle(element).getPropertyValue('--ds-wallpaper-scrim'))
  expect(lightScrim).toContain('50%')
  await page.getByRole('button', { name: '落日杏', exact: true }).click()
  await expect(backdrop).toHaveAttribute('data-wallpaper-mode', 'sunset')
  await expect(page.getByRole('status').filter({ hasText: '壁纸已保存到本机' })).toBeVisible()
  await page.reload()
  await expect(backdrop).toHaveAttribute('data-wallpaper-mode', 'sunset')
  await expect(page.getByRole('button', { name: '从相册 / 文件导入', exact: true })).toBeEnabled()
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 16
    const context = canvas.getContext('2d')!
    context.fillStyle = '#56829b'
    context.fillRect(0, 0, 16, 16)
    return canvas.toDataURL().split(',')[1]
  })
  await page.getByLabel('从相册 / 文件导入', { exact: true }).setInputFiles({ name: 'wallpaper.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
  await expect(backdrop).toHaveAttribute('data-wallpaper-mode', 'custom')
  const customScrim = await backdrop.evaluate(element => getComputedStyle(element).getPropertyValue('--ds-wallpaper-scrim'))
  expect(customScrim).toContain('70%')
  await expect.poll(() => backdrop.evaluate(element => getComputedStyle(element).backgroundImage)).toContain('blob:')
})
