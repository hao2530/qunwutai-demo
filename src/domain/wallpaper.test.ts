import { afterEach, describe, expect, it, vi } from 'vitest'
import { matchesWallpaperType, prepareWallpaper, wallpaperDimensions, wallpaperStorage } from './wallpaper'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('wallpaper file signatures', () => {
  const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])
  const jpeg = new Uint8Array([255, 216, 255])
  const webp = new Uint8Array([82, 73, 70, 70, 4, 0, 0, 0, 87, 69, 66, 80])

  it.each([['image/png', png], ['image/jpeg', jpeg], ['image/webp', webp]])('accepts a matching %s signature', (type, header) => {
    expect(matchesWallpaperType(type, header)).toBe(true)
    expect(matchesWallpaperType(type, header.slice(0, -1))).toBe(false)
  })

  it.each([['image/png', jpeg], ['image/jpeg', webp], ['image/webp', png], ['image/svg+xml', png], ['', jpeg]])('rejects mismatched or unsupported %s', (type, header) => {
    expect(matchesWallpaperType(type, header)).toBe(false)
  })

  it('checks both RIFF and WEBP markers', () => {
    const corrupted = webp.slice()
    corrupted[8] = 0
    expect(matchesWallpaperType('image/webp', corrupted)).toBe(false)
  })

  it('rejects invalid input before allocating browser image resources', async () => {
    const signal = new AbortController().signal
    await expect(prepareWallpaper(new Blob([png], { type: 'image/svg+xml' }), signal)).rejects.toThrow('PNG、JPEG 或 WebP')
    await expect(prepareWallpaper(new Blob([], { type: 'image/png' }), signal)).rejects.toThrow('20 MiB')
    await expect(prepareWallpaper(new Blob([new Uint8Array(20 * 1024 * 1024 + 1)], { type: 'image/png' }), signal)).rejects.toThrow('20 MiB')
    await expect(prepareWallpaper(new Blob([jpeg], { type: 'image/png' }), signal)).rejects.toThrow('内容与文件类型不符')
  })

  it('rejects already-cancelled uploads before decoding', async () => {
    const controller = new AbortController()
    controller.abort()
    await expect(prepareWallpaper(new Blob([png], { type: 'image/png' }), controller.signal)).rejects.toMatchObject({ name: 'AbortError' })
  })
})

describe('wallpaper dimensions', () => {
  it.each([
    [640, 480, 640, 480],
    [1920, 1080, 1920, 1080],
    [4000, 2000, 1920, 960],
    [2000, 4000, 960, 1920],
    [10000, 8000, 1920, 1536],
    [8000, 10000, 1536, 1920],
    [80000000, 1, 1920, 1],
  ])('scales %i × %i to %i × %i without upscaling', (width, height, expectedWidth, expectedHeight) => {
    expect(wallpaperDimensions(width, height)).toEqual({ width: expectedWidth, height: expectedHeight })
  })

  it.each([[0, 1], [1, 0], [-1, 1], [1.5, 1], [NaN, 1], [1, Infinity], [10000, 8001]])('rejects invalid or oversized %s × %s', (width, height) => {
    expect(() => wallpaperDimensions(width, height)).toThrow('80 MP')
  })
})

describe('wallpaper storage lifecycle', () => {
  it('reports denied IndexedDB access', async () => {
    vi.stubGlobal('indexedDB', { open: () => { throw new Error('denied') } })
    await expect(wallpaperStorage()).rejects.toThrow('无法访问')
  })

  it('does not open storage after cancellation', async () => {
    const open = vi.fn()
    vi.stubGlobal('indexedDB', { open })
    const controller = new AbortController()
    controller.abort()
    await expect(wallpaperStorage(undefined, controller.signal)).rejects.toMatchObject({ name: 'AbortError' })
    expect(open).not.toHaveBeenCalled()
  })

  it.each(['blocked', 'timeout', 'abort'])('closes a late database after %s', async reason => {
    vi.useFakeTimers()
    const close = vi.fn()
    const request = { result: { close }, onblocked: () => {}, onsuccess: () => {} }
    const open = vi.fn(() => request)
    vi.stubGlobal('indexedDB', { open })
    const controller = new AbortController()
    const pending = wallpaperStorage(undefined, controller.signal)
    const rejected = expect(pending).rejects.toThrow()
    if (reason === 'blocked') request.onblocked()
    else if (reason === 'abort') controller.abort()
    else await vi.advanceTimersByTimeAsync(6000)
    await rejected
    request.onsuccess()
    expect(open).toHaveBeenCalledWith('pw-personalization', 1)
    expect(close).toHaveBeenCalledOnce()
    expect(vi.getTimerCount()).toBe(0)
  })

  it.each([false, true])('preserves the legacy store/key and waits for transaction completion (write=%s)', async write => {
    const value = { mode: 'coast' } as const
    const task = { result: value }
    const store = { get: vi.fn(() => task), put: vi.fn(() => task) }
    const transaction = { objectStore: vi.fn(() => store), oncomplete: () => {} }
    const database = { close: vi.fn(), transaction: vi.fn(() => transaction) }
    const request = { result: database, onsuccess: () => {} }
    vi.stubGlobal('indexedDB', { open: () => request })
    const resolved = vi.fn()
    const pending = wallpaperStorage(write ? value : undefined).then(resolved)
    request.onsuccess()
    await Promise.resolve()
    expect(resolved).not.toHaveBeenCalled()
    expect(database.transaction).toHaveBeenCalledWith('wallpaper', write ? 'readwrite' : 'readonly')
    expect(transaction.objectStore).toHaveBeenCalledWith('wallpaper')
    if (write) expect(store.put).toHaveBeenCalledWith(value, 'current')
    else expect(store.get).toHaveBeenCalledWith('current')
    transaction.oncomplete()
    await pending
    expect(resolved).toHaveBeenCalledWith(value)
    expect(database.close).toHaveBeenCalledOnce()
  })
})
