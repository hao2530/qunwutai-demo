import { expect, test } from '@playwright/test'

const forecast = {
  current: { time: '2026-12-03T14:30', temperature_2m: 13.6, apparent_temperature: 12.6, weather_code: 2 },
  daily: { time: ['2026-12-03'], temperature_2m_max: [18], temperature_2m_min: [7] },
  hourly: { time: ['2026-12-03T15:00', '2026-12-03T16:00'], temperature_2m: [14, 13], weather_code: [3, 61] },
}

test('天气搜索优先显示同名城市、键盘选择并用所选坐标加载天气', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('qw-md3-weather-city', JSON.stringify('上海')))
  await page.route('https://geocoding-api.open-meteo.com/v1/search?**', async route => {
    const name = new URL(route.request().url()).searchParams.get('name')
    const results = name === '长沙市' ? [
      { name: '长沙市', latitude: 28.19874, longitude: 112.97087, admin1: '湖南', admin2: '长沙市', country_code: 'CN', feature_code: 'PPLA' },
    ] : name === '长沙' ? [
      { name: '长沙', latitude: 31.1, longitude: 108.4, admin1: '重庆市', country_code: 'CN', feature_code: 'PPLA4' },
    ] : []
    await route.fulfill({ json: { results } })
  })
  await page.route('https://api.open-meteo.com/v1/forecast?**', async route => {
    const params = new URL(route.request().url()).searchParams
    expect(params.get('longitude')).toBe('112.97087')
    expect(params.get('timezone')).toBe('auto')
    await route.fulfill({ json: forecast })
  })
  await page.goto('/?page=display')
  await expect(page.getByText('当前地区：上海 · 中国')).toBeVisible()
  const search = page.getByRole('combobox', { name: '搜索天气地区' })
  await search.fill('长沙')
  await expect(page.getByRole('option', { name: '长沙市 · 湖南' })).toBeVisible()
  await expect(page.getByRole('option')).toHaveCount(1)
  await search.press('Enter')
  await expect(page.getByText('当前地区：长沙市 · 湖南')).toBeVisible()
  await page.reload()
  await expect(page.getByText('当前地区：长沙市 · 湖南')).toBeVisible()
  await page.goto('/?page=schedule')
  await expect(page.locator('.ds-weather-card')).toContainText('14°C')
  await expect(page.locator('.ds-weather-card')).toContainText('长沙市 · 多云')
  await page.locator('.ds-weather-trigger').click()
  const weather = page.getByRole('dialog', { name: '长沙市天气' })
  await expect(weather.getByText('18° / 7°')).toBeVisible()
  await expect(weather.getByText('15:00')).toBeVisible()
  await expect(weather.getByText('小雨')).toBeVisible()
  await expect(weather.getByText(/当地时间/)).toBeVisible()
  await expect(weather.getByText('示例', { exact: true })).toHaveCount(0)
})

test('天气失败时不显示示例温度，支持重试', async ({ page }) => {
  let requestCount = 0
  await page.route('https://api.open-meteo.com/v1/forecast?**', async route => {
    requestCount += 1
    if (requestCount === 1) await route.fulfill({ status: 503 })
    else await route.fulfill({ json: forecast })
  })
  await page.goto('/')
  await expect(page.locator('.ds-weather-card')).toContainText('天气暂不可用')
  await expect(page.locator('.ds-weather-card')).not.toContainText('°C')
  await page.locator('.ds-weather-trigger').click()
  await page.getByRole('button', { name: '重试天气' }).click()
  await expect(page.getByRole('dialog', { name: '武汉天气' })).toContainText('14°C')
})

test('事项外置标签，待确认模式不保存暂填的时刻', async ({ page }) => {
  await page.goto('/?page=tasks')
  await expect(page.locator('.ds-add-task')).toHaveCount(0)
  await page.getByRole('main').getByRole('button', { name: '添加事项' }).click()
  const form = page.getByRole('dialog', { name: '手动添加事项' })
  const title = form.getByRole('textbox', { name: '事项名称' })
  const box = await title.boundingBox()
  const label = await form.locator('label').filter({ hasText: '事项名称' }).boundingBox()
  expect(label!.y + label!.height).toBeLessThan(box!.y)
  await title.fill('等群通知')
  await form.getByRole('textbox', { name: '消息原文' }).fill('等通知再定具体时间。')
  await expect(form.locator('input[type="time"]')).toHaveCount(0)
  await form.getByRole('button', { name: '开始', exact: true }).click()
  await form.getByLabel(/^开始时间/).fill('09:30')
  await form.getByRole('button', { name: '待确认', exact: true }).click()
  await form.getByRole('button', { name: '添加事项' }).click()
  await expect(form).toBeHidden()
  await page.getByRole('group', { name: '事项状态' }).getByRole('button', { name: /待确认/ }).click()
  const card = page.locator('.ds-task-card').filter({ hasText: '等群通知' })
  await expect(card).toContainText('时间待确认')
  await expect(card).not.toContainText('09:30')
})
