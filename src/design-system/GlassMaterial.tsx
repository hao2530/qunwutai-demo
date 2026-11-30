import LiquidGlass from 'liquid-glass-react'
import { useDesign } from './DesignProvider'
import './glass.css'

const origin = { x: 0, y: 0 }

function prepareOptics(layer: HTMLDivElement | null) {
  layer?.querySelectorAll('feImage[id="feimage"]').forEach(image => image.removeAttribute('id'))
}

export function GlassMaterial() {
  const { glassEnabled, reducedMotion, tokens } = useDesign()
  if (!glassEnabled || reducedMotion) return null
  return <div ref={prepareOptics} className="ds-glass-layer" aria-hidden="true" inert>
    <LiquidGlass className="ds-glass-optics" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}
      padding="0" cornerRadius={tokens.radius.full}
      displacementScale={24} blurAmount={0.08} saturation={105}
      aberrationIntensity={1} elasticity={0} mode="standard"
      globalMousePos={origin} mouseOffset={origin}>
      <span className="ds-glass-spacer" />
    </LiquidGlass>
  </div>
}
