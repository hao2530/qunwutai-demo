import type { ReactNode } from 'react'
import { useDesign } from './DesignProvider'
import { GlassMaterial } from './GlassMaterial'

export function GlassNavigation({ children }: { children: ReactNode }) {
  const { glassEnabled } = useDesign()
  return <nav aria-label="主导航" className={`ds-glass-nav ${glassEnabled ? 'is-glass' : 'is-solid'}`}>
    <GlassMaterial />
    <div className="ds-navigation-content">{children}</div>
  </nav>
}
