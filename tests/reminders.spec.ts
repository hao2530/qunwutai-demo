import { expect, test } from '@playwright/test'

test.use({ channel: 'chromium' })

test('关闭自动通知时仍可发送真实测试通知', async ({ context, page }) => {
  await context.grantPermissions(['notifications'])
  await page.goto('/?page=reminders')
  await expect(page.getByLabel('发送系统通知', { exact: true })).not.toBeChecked()
  const send = page.getByRole('button', { name: '发送测试通知', exact: true })
  await send.click()
  await expect(page.getByText(/浏览器已受理测试通知/)).toBeVisible()
  const notifications = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration('./reminder-notifications/')
    return (await registration?.getNotifications({ tag: 'qw-reminder-test' }))?.map(notification => notification.title)
  })
  expect(notifications).toContain('群务台 · 测试通知')
  await send.click()
  await expect(page.getByText(/浏览器已受理测试通知/)).toBeVisible()
  await expect(page.getByLabel('发送系统通知', { exact: true })).not.toBeChecked()
  await expect(page.getByText('免打扰时段跨越午夜，次日结束。')).toHaveCount(0)
})

test('未授权时可以发起测试，拒绝后给出反馈', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Notification, 'permission', { value: 'default' })
    Notification.requestPermission = async () => 'denied'
  })
  await page.goto('/?page=reminders')
  await page.getByRole('button', { name: '发送测试通知', exact: true }).click()
  await expect(page.getByText(/通知权限已拒绝。/)).toBeVisible()
  await expect(page.getByText(/浏览器已受理测试通知/)).toHaveCount(0)
})

test('已拒绝通知权限时点击测试仍有明确反馈', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(Notification, 'permission', { value: 'denied' }))
  await page.goto('/?page=reminders')
  await page.getByRole('button', { name: '发送测试通知', exact: true }).click()
  await expect(page.getByText(/通知权限已拒绝。/)).toBeVisible()
})

test('通知发送失败时如实提示', async ({ context, page }) => {
  await context.grantPermissions(['notifications'])
  await page.addInitScript(() => {
    ServiceWorkerRegistration.prototype.showNotification = async () => { throw new Error('delivery failed') }
  })
  await page.goto('/?page=reminders')
  await page.getByRole('button', { name: '发送测试通知', exact: true }).click()
  await expect(page.getByText(/测试通知未发送。/)).toBeVisible()
  await expect(page.getByText(/浏览器已受理测试通知/)).toHaveCount(0)
  await expect(page.getByRole('button', { name: '发送测试通知', exact: true })).toBeEnabled()
})

test('不支持通知的环境显示说明', async ({ page }) => {
  await page.addInitScript(() => Reflect.deleteProperty(window, 'Notification'))
  await page.goto('/?page=reminders')
  await expect(page.getByText('当前环境不支持', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '发送测试通知', exact: true })).toHaveCount(0)
})
