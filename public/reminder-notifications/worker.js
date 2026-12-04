self.addEventListener('install', event => event.waitUntil(self.skipWaiting()))

self.addEventListener('notificationclick', event => {
  event.notification.close()
  const url = new URL('../?page=tasks', self.registration.scope)
  if (event.notification.tag === 'qw-reminder-test') url.searchParams.set('page', 'reminders')
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const existing = windows.find(client => client.url === url.href)
    if (existing) return existing.focus()
    return self.clients.openWindow(url.href)
  })())
})
