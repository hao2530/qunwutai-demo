import { LiquiGlass } from '@liqui-design/glass'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { useDesign } from './DesignProvider'
import './glass.css'

const optics = {
  navigation: { refraction: 145, bezel: 14 },
  surface: { refraction: 125, bezel: 12 },
}

export function GlassMaterial({ radius, variant = 'navigation' }: { radius?: number; variant?: keyof typeof optics } = {}) {
  const { glassEnabled, reducedMotion, tokens, settings, dark } = useDesign()
  const layer = useRef<HTMLDivElement>(null)
  const [geometry, setGeometry] = useState<{ radius: number; mask: string }>()
  const corner = radius ?? (settings.navigationPosition === 'left' ? tokens.radius.large : tokens.radius.full)
  const material = optics[variant]
  useLayoutEffect(() => {
    const host = layer.current?.parentElement
    if (!host || !glassEnabled) return
    const measure = () => {
      const width = host.offsetWidth
      const height = host.offsetHeight
      if (!width || !height) return
      const resolved = getComputedStyle(host).borderTopLeftRadius
      const requested = parseFloat(resolved)
      const measuredRadius = Math.min(width / 2, height / 2, resolved.includes('%') ? Math.min(width, height) * requested / 100 : requested)
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs><filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.5"/></filter></defs><rect width="${width}" height="${height}" rx="${measuredRadius}" fill="none" stroke="white" stroke-width="${material.bezel * 1.5}" filter="url(#soft)"/></svg>`
      const mask = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
      setGeometry(current => current?.radius === measuredRadius && current.mask === mask ? current : { radius: measuredRadius, mask })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(host)
    return () => observer.disconnect()
  }, [glassEnabled, corner, material.bezel])
  useEffect(() => {
    const host = layer.current?.parentElement
    if (!host || !glassEnabled || reducedMotion) return
    let frame = 0
    const reset = () => {
      cancelAnimationFrame(frame)
      host.style.removeProperty('--ds-glass-light-x')
      host.style.removeProperty('--ds-glass-light-y')
      host.style.removeProperty('--ds-glass-light-active')
    }
    const illuminate = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      const { clientX, clientY } = event
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const bounds = host.getBoundingClientRect()
        if (!bounds.width || !bounds.height) return
        const horizontal = Math.max(0, Math.min(100, (clientX - bounds.left) / bounds.width * 100))
        const vertical = Math.max(0, Math.min(100, (clientY - bounds.top) / bounds.height * 100))
        host.style.setProperty('--ds-glass-light-x', `${horizontal}%`)
        host.style.setProperty('--ds-glass-light-y', `${vertical}%`)
        host.style.setProperty('--ds-glass-light-active', '1')
      })
    }
    host.addEventListener('pointermove', illuminate, { passive: true })
    host.addEventListener('pointerleave', reset)
    host.addEventListener('pointercancel', reset)
    return () => {
      host.removeEventListener('pointermove', illuminate)
      host.removeEventListener('pointerleave', reset)
      host.removeEventListener('pointercancel', reset)
      reset()
    }
  }, [glassEnabled, reducedMotion])
  if (!glassEnabled) return null
  return <div ref={layer} className="ds-glass-layer" style={{ '--ds-glass-refraction-mask': geometry?.mask, '--ds-glass-inner-radius': `${Math.max(0, (geometry?.radius ?? corner) - 2)}px` } as CSSProperties} data-static={reducedMotion || undefined} data-theme={dark ? 'dark' : 'light'} aria-hidden="true" inert>
    {!reducedMotion && geometry && <LiquiGlass className="ds-glass-optics" radius={geometry.radius} corner="round" material="auto"
      finish="prism" profile="rim" frost={0} tintFloor={0} blur={0.75} saturation={dark ? 1.08 : 1.02}
      refraction={material.refraction} bezel={material.bezel} dispersion={0}
      lightAngle={-45} specular={0.9} edgeShade={dark ? 0.14 : 0.04} hairline={dark ? 0.18 : 0.1} brightness={1} />}
    <span className="ds-glass-rim" />
    <span className="ds-glass-caustic" />
  </div>
}
