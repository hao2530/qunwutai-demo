import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { checkBuiltEntries, checkCss, checkProject, checkSource } from './check-design.mjs'

const temporaryRoots = []
afterEach(async () => {
  await Promise.all(temporaryRoots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

describe('source negative fixtures', () => {
  const fixtures = [
    ['MUI direct import', "import { Button } from '@mui/material'", 'mui-import'],
    ['MUI subpath', "import Button from '@mui/material/Button'", 'mui-import'],
    ['MUI re-export', "export { Button } from '@mui/material'", 'mui-import'],
    ['dynamic MUI', "const module = import('@mui/material')", 'mui-import'],
    ['CommonJS UI', "const module = require('@mui/material')", 'mui-import'],
    ['import equals', "import Buttons = require('@mui/material')", 'mui-import'],
    ['computed import', 'const module = import(source)', 'dynamic-import'],
    ['icon import', "import { Bell } from 'lucide-react'", 'icon-import'],
    ['MUI icon', "import Home from '@mui/icons-material/Home'", 'icon-import'],
    ['alternate icon library', "import { IconBell } from '@tabler/icons-react'", 'icon-import'],
    ['old UI library', "import { Button } from '@mantine/core'", 'ui-library'],
    ['page optics import', "import Glass from 'liquid-glass-react'", 'ui-library'],
    ['private DS import', "import { Button } from '../design-system/components'", 'private-design-import'],
    ['alias private DS import', "import { Button } from '@/design-system/components'", 'private-design-import'],
    ['legacy data', "import { tasks } from '../../legacy/src/data'", 'legacy-import'],
    ['legacy alias', "export * from '@/legacy/src/data'", 'legacy-import'],
    ['legacy shared alias', "import { Button } from '@/components/ui/button'", 'legacy-import'],
    ['legacy dynamic data', "const module = import('../../legacy/src/data')", 'legacy-import'],
    ['native button', 'const Page = () => <button>确认</button>', 'native-control'],
    ['native date', 'const Page = () => <input type="date" />', 'native-control'],
    ['native file', 'const Page = () => <input type="file" />', 'native-control'],
    ['native select', 'const Page = () => <select />', 'native-control'],
    ['native textarea', 'const Page = () => <textarea />', 'native-control'],
    ['createElement escape', "React.createElement('button', {})", 'native-control'],
    ['page sx', 'const Page = () => <Button sx={{ padding: 1 }} />', 'page-sx'],
    ['page css', 'const Page = () => <div css={{ padding: 1 }} />', 'page-css'],
    ['raw color', 'const Page = () => <div style={{ color: "red" }} />', 'raw-visual-value'],
    ['raw font size', 'const Page = () => <div style={{ fontSize: 14 }} />', 'raw-visual-value'],
    ['raw radius', 'const Page = () => <div style={{ borderRadius: "12px" }} />', 'raw-visual-value'],
    ['raw shadow', 'const Page = () => <div style={{ boxShadow: "0 1px 4px #000" }} />', 'raw-visual-value'],
    ['foreign variable', 'const Page = () => <div style={{ color: "var(--mui-palette-primary-main)" }} />', 'raw-visual-value'],
    ['raw fallback', 'const Page = () => <div style={{ color: "var(--ds-ink, #fff)" }} />', 'raw-visual-value'],
    ['inline glass', 'const Page = () => <div style={{ backdropFilter: "blur(12px)" }} />', 'inline-glass'],
    ['inline webkit glass', 'const Page = () => <div style={{ WebkitBackdropFilter: "blur(12px)" }} />', 'inline-glass'],
    ['unmapped svg', 'const Page = () => <svg><path d="M0 0" /></svg>', 'inline-icon'],
    ['custom glass class', 'const Page = () => <div className="card-glass" />', 'glass-class'],
  ]
  it.each(fixtures)('rejects %s', (_label, source, code) => {
    expect(checkSource('src/pages/Fixture.tsx', source).map((diagnostic) => diagnostic.code)).toContain(code)
  })

  it('applies business boundaries outside pages too', () => {
    expect(checkSource('src/App.tsx', "import { Button } from '@mui/material'")).not.toEqual([])
    expect(checkSource('src/domain/data.ts', "export * from '../../legacy/src/data'")).not.toEqual([])
  })

  it('does not confuse comments and ordinary string content with executable JSX', () => {
    expect(checkSource('src/pages/Fixture.tsx', '// <button sx={{}} />\nconst label = "@mui/material <input />"')).toEqual([])
  })

  it('allows public exports, layout CSS, design tokens and wrapped date/file fields', () => {
    expect(checkSource('src/pages/Fixture.tsx', `
      import { Button, Field, Icon } from '../design-system'
      const Page = () => <div className="ds-app" style={{ display: 'grid', gap: 16, color: 'var(--ds-color-on-surface)', fontSize: 'var(--ds-type-body-size)', borderRadius: 'var(--ds-shape-card)', boxShadow: 'none' }}>
        <Field type="date" /><Field type="file" /><Button><Icon name="home" /></Button>
      </div>
    `)).toEqual([])
  })

  it('allows MUI and native field encapsulation only inside the design system', () => {
    expect(checkSource('src/design-system/components.tsx', `
      import { Button, TextField } from '@mui/material'
      const Field = () => <input type="file" />
    `)).toEqual([])
    expect(checkSource('src/design-system/icons.tsx', "import Home from '@mui/icons-material/Home'; const Shape = () => <svg />")).toEqual([])
    expect(checkSource('src/design-system/components.tsx', "import Home from '@mui/icons-material/Home'").map((diagnostic) => diagnostic.code)).toContain('icon-import')
    expect(checkSource('src/design-system/tokens.ts', "const palette = { color: '#fff', fontSize: 16, borderRadius: 12 }")).toEqual([])
    expect(checkSource('src/design-system/GlassMaterial.tsx', "import Glass from 'liquid-glass-react'; const Optics = () => <Glass className=\"ds-glass-optics\" />")).toEqual([])
    expect(checkSource('src/design-system/components.tsx', "import Glass from 'liquid-glass-react'")).not.toEqual([])
  })

  it.each([
    "import { LiquiGlass } from '@liqui-design/glass'",
    "import '@liqui-design/glass/styles.css'",
    "import Glass from 'liquid-glass-react'",
    "import Glass from 'liquid-glass-react/dist/index'",
    "export { default as Glass } from 'liquid-glass-react'",
    "export * from 'liquid-glass-react'",
    "const optics = import('liquid-glass-react')",
    'const optics = import(`liquid-glass-react`)',
    "const optics = require('liquid-glass-react')",
    "import Optics = require('liquid-glass-react')",
  ])('only permits the navigation material wrapper to load optics: %s', (source) => {
    expect(checkSource('src/design-system/GlassMaterial.tsx', source)).toEqual([])
    for (const filename of [
      'src/design-system/GlassNavigation.tsx',
      'src/design-system/GlassCard.tsx',
      'src/design-system/components.tsx',
      'src/design-system/index.ts',
      'src/design-system/nested/GlassMaterial.tsx',
      'src/pages/GlassMaterial.tsx',
    ]) {
      const diagnostics = checkSource(filename, source)
      expect(diagnostics.map((diagnostic) => diagnostic.code), filename).toContain('ui-library')
      expect(diagnostics.find((diagnostic) => diagnostic.code === 'ui-library').message).toContain('GlassMaterial')
    }
  })

  it('allows only the exact navigation material class in business JSX', () => {
    const className = 'ds-glass-nav'
    expect(checkSource('src/pages/Fixture.tsx', `const Page = () => <div className="layout ${className}" />`)).toEqual([])
    for (const rejected of [`${className}-extra`, `${className}-optics`, `${className} is-glass`, `${className} glass`]) {
      expect(checkSource('src/pages/Fixture.tsx', `const Page = () => <div className="${rejected}" />`).map((diagnostic) => diagnostic.code)).toContain('glass-class')
    }
  })

  it.each([
    '<Surface className="ds-glass-card" />',
    '<Section className={"ds-glass-card is-solid"} />',
    '<li class="ds-surface ds-glass-card is-glass" />',
    '<Surface className={`ds-surface ds-glass-card ${enabled ? "is-glass" : "is-solid"}`} />',
    '<Surface className="ds-glass-card-optics" />',
  ])('rejects card glass classes in business and design-system JSX: %s', (element) => {
    for (const filename of ['src/pages/Fixture.tsx', 'src/design-system/components.tsx']) {
      expect(checkSource(filename, `const Card = () => ${element}`).map((diagnostic) => diagnostic.code), filename).toContain('glass-class')
    }
  })

  it('distinguishes font preference data from literal CSS typography without relaxing business styles', () => {
    expect(checkSource('src/design-system/design.test.ts', "const settings = { timeZone: 'system', font: 'unknown' }")).toEqual([])
    expect(checkSource('src/design-system/DesignProvider.tsx', "const theme = { typography: { font: '16px Arial' } }")).not.toEqual([])
    expect(checkSource('src/pages/Fixture.tsx', "const style = { timeZone: 'system', font: '16px Arial' }")).not.toEqual([])
  })
})

describe('CSS negative fixtures', () => {
  it.each([
    ['raw hex', '.card { color: #ffffff; }'],
    ['named color', '.card { color: rebeccapurple; }'],
    ['raw function', '.card { background: rgb(255 255 255); }'],
    ['raw type', '.card { font-size: 14px; }'],
    ['raw radius', '.card { border-radius: 12px; }'],
    ['raw shadow', '.card { box-shadow: 0 2px 8px #0003; }'],
    ['foreign token', '.card { color: var(--mui-palette-text-primary); }'],
    ['raw fallback', '.card { color: var(--ds-color-ink, red); }'],
    ['page color mix', '.card { color: color-mix(in srgb, var(--ds-ink), transparent); }'],
    ['page color-mix variable escape', '.card { --ds-local-surface: color-mix(in srgb, var(--ds-ink), red); color: var(--ds-local-surface); }'],
    ['page system color', '@media (forced-colors: active) { .card { color: CanvasText; } }'],
    ['foreign variable', '.card { --brand: red; color: var(--brand); }'],
    ['page token override', '.card { --ds-color: red; }'],
    ['unapproved glass class', '.glass-card { display: grid; }'],
    ['page backdrop', '.ds-glass-nav { backdrop-filter: blur(12px); }'],
    ['webkit backdrop', '.card { -webkit-backdrop-filter: blur(12px); }'],
    ['blur escape', '.card { filter: blur(12px); }'],
    ['CSS legacy import', '@import "../../legacy/src/app.css";'],
    ['disabled rule', '/* stylelint-disable */\n.card { color: red; }'],
  ])('rejects %s', async (_label, source) => {
    expect(await checkCss('src/pages/fixture.css', source, { standard: false })).not.toEqual([])
  })

  it.each(['ds-glass-nav', 'ds-glass-card'])('rejects descendant or unrelated blur even in glass.css: %s', async (surface) => {
    for (const selector of ['.card', `.${surface} .card`, `.${surface} > .ds-glass-optics`, `.${surface}, .card`, `.${surface}-extra`, `.${surface}.extra`, `.${surface}::before`, `.${surface}.is-glass.is-solid`, `.${surface}:disabled`]) {
      for (const declaration of ['backdrop-filter: blur(12px)', '-webkit-backdrop-filter: blur(12px)', 'filter: blur(12px)']) {
        expect(await checkCss('src/design-system/glass.css', `${selector} { ${declaration}; }`, { standard: false }), `${selector}: ${declaration}`).not.toEqual([])
      }
    }
  })

  it('allows only the exact navigation surface with existing states and pseudo-classes', async () => {
    const surface = 'ds-glass-nav'
    for (const state of ['', '.is-glass', '.is-solid']) {
      for (const pseudo of ['', ':hover', ':focus', ':focus-visible', ':focus-within', ':active']) {
        const source = `.${surface}${state}${pseudo} { backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); filter: blur(12px); }`
        expect(await checkCss('src/design-system/glass.css', source, { standard: false }), source).toEqual([])
      }
    }
    expect(await checkCss('src/design-system/glass.css', '.ds-glass-nav.is-glass, .ds-glass-nav.is-solid { backdrop-filter: blur(12px); }', { standard: false })).toEqual([])
  })

  it.each(['', '.is-glass', '.is-solid'])('rejects card surfaces and optics in every state, including nav descendants: %s', async (state) => {
    for (const selector of [`.ds-glass-card${state}`, `.ds-glass-card${state}:hover`, `.ds-glass-card${state} .ds-glass-optics`, `.ds-glass-nav .ds-glass-card${state}`, `.ds-glass-nav.is-glass, .ds-glass-card${state}`]) {
      for (const declaration of ['display: block', 'background: var(--ds-surface-low)', 'backdrop-filter: none', 'backdrop-filter: blur(12px)', '-webkit-backdrop-filter: blur(12px)', 'filter: blur(12px)']) {
        expect(await checkCss('src/design-system/glass.css', `${selector} { ${declaration}; }`, { standard: false }), `${selector}: ${declaration}`).not.toEqual([])
      }
    }
  })

  it('allows tokenized business styles', async () => {
    expect(await checkCss('src/pages/fixture.css', '.card { display: grid; padding: 12px; color: var(--ds-color-ink); background: var(--ds-color-surface); font-size: var(--ds-type-body-size); border: 1px solid var(--ds-color-outline); border-radius: var(--ds-shape-card); box-shadow: var(--ds-elevation-card); }', { standard: false })).toEqual([])
  })

  it.each([
    '.ds-glass-nav.is-glass { backdrop-filter: blur(24px) saturate(125%); }',
    '.ds-glass-nav.is-solid { backdrop-filter: none; }',
    '.ds-glass-nav .ds-glass-optics > div, .ds-glass-nav .glass { border-radius: var(--ds-shape-full); }',
    '.ds-glass-nav.is-glass { background: color-mix(in srgb, var(--ds-glass-color) calc(var(--ds-glass-alpha) * 100%), transparent); }',
    '@media (forced-colors: active) { .ds-glass-nav { background: Canvas; color: CanvasText; border: 1px solid var(--ds-outline); } }',
    '@supports not (backdrop-filter: blur(1px)) { .ds-glass-nav.is-glass { background: var(--ds-glass-color); backdrop-filter: none; } .ds-glass-nav .ds-glass-optics { display: none; } }',
  ])('allows scoped design-system optics: %s', async (source) => {
    expect(await checkCss('src/design-system/glass.css', source, { standard: false })).toEqual([])
    expect(await checkCss('src/design-system/glass.css', source.replaceAll('ds-glass-nav', 'ds-glass-card'), { standard: false })).not.toEqual([])
  })

  it('allows tinted glass surfaces only in glass.css', async () => {
    const source = '.ds-surface.ds-glassable.is-glass.ds-date-card { --ds-glass-color: var(--ds-primary-container); }'
    expect(await checkCss('src/design-system/glass.css', source, { standard: false })).toEqual([])
    expect(await checkCss('src/app.css', source, { standard: false })).not.toEqual([])
    expect(await checkCss('src/design-system/glass.css', source.replace('ds-date-card', 'ds-other-card'), { standard: false })).not.toEqual([])
  })

  it('only allows static blur on the explicit enabled material plane', async () => {
    for (const surface of ['.ds-glass-nav.is-glass', '.ds-surface.ds-glassable.is-glass']) {
      const source = `${surface} .ds-glass-layer[data-static]::before { backdrop-filter: blur(12px); }`
      expect(await checkCss('src/design-system/glass.css', source, { standard: false })).toEqual([])
      expect(await checkCss('src/app.css', source, { standard: false })).not.toEqual([])
      expect(await checkCss('src/design-system/glass.css', source.replace('.is-glass', ''), { standard: false })).not.toEqual([])
      expect(await checkCss('src/design-system/glass.css', source.replace('[data-static]', ''), { standard: false })).not.toEqual([])
    }
  })

  it('keeps existing navigation descendant scope without sibling escapes', async () => {
    const surface = 'ds-glass-nav'
    for (const selector of [`.${surface} > .glass`, `.${surface}.is-glass > .ds-glass-optics`, `.${surface}.is-solid .ds-glass-layer`]) {
      expect(await checkCss('src/design-system/glass.css', `${selector} { display: block; }`, { standard: false })).toEqual([])
    }
    for (const selector of [`.${surface} + .glass`, `.${surface}  + .glass`, `.${surface}\n  ~ .ds-glass-optics`, `.${surface}.is-glass > + .glass`, `.${surface}.is-solid~.ds-glass-optics`]) {
      expect(await checkCss('src/design-system/glass.css', `${selector} { display: block; }`, { standard: false }), selector).not.toEqual([])
    }
  })

  it.each([
    '.is-glass { backdrop-filter: blur(24px); }',
    '.ds-glass-nav + .glass { display: block; }',
    '.ds-glass-nav ~ .ds-glass-optics { display: block; }',
    '.ds-glass-nav .glass, .glass { display: block; }',
    '.ds-glass-nav .ds-glass-optics { backdrop-filter: blur(24px); }',
    '.ds-glass-nav { background: #ffffff; }',
    '.ds-glass-nav { color: red; }',
    '.ds-glass-nav .glass { box-shadow: 0 2px 8px #0003; }',
    '.ds-glass-nav { background: color-mix(in srgb, var(--ds-ink), red); }',
    '.ds-glass-nav { background: color-mix(in srgb, var(--foreign), transparent); }',
    '.ds-glass-nav { background: color-mix(in srgb, var(--ds-ink, red), transparent); }',
    '.ds-glass-nav { color: CanvasText; }',
    '@supports not (backdrop-filter: blur(1px)) { .card { backdrop-filter: none; } }',
    '@supports not (backdrop-filter: blur(1px)) { .ds-glass-nav { background: Canvas; } }',
  ])('rejects optics escapes even in glass.css: %s', async (source) => {
    expect(await checkCss('src/design-system/glass.css', source, { standard: false })).not.toEqual([])
    expect(await checkCss('src/design-system/glass.css', source.replaceAll('ds-glass-nav', 'ds-glass-card'), { standard: false })).not.toEqual([])
  })

  it.each(['ds-glass-nav', 'ds-glass-card'])('does not grant page or other DS styles the navigation material exception: %s', async (surface) => {
    for (const filename of ['src/pages/fixture.css', 'src/design-system/other.css']) {
      for (const source of [
        `.${surface} { display: block; }`,
        `.${surface} .ds-glass-optics { display: block; }`,
        `.${surface}.is-glass { backdrop-filter: blur(24px); }`,
        `.${surface}.is-solid { -webkit-backdrop-filter: none; }`,
        `.${surface}:hover { filter: blur(24px); }`,
        `@supports not (backdrop-filter: blur(1px)) { .${surface} { background: var(--ds-glass-color); backdrop-filter: none; } }`,
      ]) {
        expect(await checkCss(filename, source, { standard: false }), `${filename}: ${source}`).not.toEqual([])
      }
    }
  })

  it('does not grant other DS styles the glass or forced-color exception', async () => {
    expect(await checkCss('src/design-system/other.css', '.ds-glass-nav.is-glass { backdrop-filter: blur(24px); }', { standard: false })).not.toEqual([])
    expect(await checkCss('src/design-system/other.css', '@media (forced-colors: active) { .card { color: CanvasText; } }', { standard: false })).not.toEqual([])
  })

  it('does not let supports fallbacks bypass page glass boundaries', async () => {
    const source = '@supports not (backdrop-filter: blur(1px)) { .ds-glass-nav { background: var(--ds-glass-color); backdrop-filter: none; } }'
    for (const filename of ['src/pages/fixture.css', 'src/design-system/other.css']) {
      expect(await checkCss(filename, source, { standard: false })).not.toEqual([])
    }
  })

  it('loads the actual standard configuration, not only the custom rule', async () => {
    expect(await checkCss('src/pages/fixture.css', '.card {\n  color: var(--ds-color-ink);\n}\n')).toEqual([])
    expect(await checkCss('src/pages/fixture.css', '.card {\n  unknown-property: value;\n}\n')).not.toEqual([])
    const source = '.ds-glass-nav.is-glass {\n  background: color-mix(in srgb, var(--ds-glass-color) calc(var(--ds-glass-alpha) * 100%), transparent);\n  backdrop-filter: blur(24px);\n}\n\n@media (forced-colors: active) {\n  .ds-glass-nav {\n    background: Canvas;\n    color: CanvasText;\n  }\n}\n'
    expect(await checkCss('src/design-system/glass.css', source)).toEqual([])
    expect(await checkCss('src/design-system/glass.css', source.replaceAll('ds-glass-nav', 'ds-glass-card'))).not.toEqual([])
  })
})

describe('project and built entry fixtures', () => {
  it('completes CLI module evaluation without circular Stylelint top-level await', () => {
    const result = spawnSync(process.execPath, [fileURLToPath(new URL('./check-design.mjs', import.meta.url))], { encoding: 'utf8', timeout: 20_000 })
    expect(result.error).toBeUndefined()
    expect([0, 1]).toContain(result.status)
    expect(result.stderr).not.toMatch(/unsettled top-level await/i)
    expect(`${result.stdout}${result.stderr}`).toMatch(/设计门禁通过|\[[\w/-]+\]/)
  }, 25_000)
  async function temporaryProject() {
    const root = await mkdtemp(path.join(os.tmpdir(), 'design-gates-'))
    temporaryRoots.push(root)
    return root
  }

  it('fails closed when the new source has not landed', async () => {
    const diagnostics = await checkProject(await temporaryProject())
    expect(diagnostics.map((diagnostic) => diagnostic.code)).toContain('required-source')
  })

  it('does not lint the isolated legacy tree', async () => {
    const root = await temporaryProject()
    await mkdir(path.join(root, 'legacy/src'), { recursive: true })
    await writeFile(path.join(root, 'legacy/src/Old.tsx'), "import { Button } from 'antd'; const Old = () => <input />")
    expect((await checkProject(root)).some((diagnostic) => diagnostic.file.startsWith('legacy/'))).toBe(false)
  })

  it('rejects a missing legacy entry, missing chunks and raw source HTML', async () => {
    const root = await temporaryProject()
    await mkdir(path.join(root, 'dist/assets'), { recursive: true })
    await writeFile(path.join(root, 'dist/assets/app.js'), 'export {}')
    await writeFile(path.join(root, 'dist/index.html'), '<script type="module" src="./assets/app.js"></script>')
    expect((await checkBuiltEntries(root)).map((diagnostic) => diagnostic.file)).toEqual(['dist/legacy.html'])
    await writeFile(path.join(root, 'dist/legacy.html'), '<script type="module" src="/legacy/src/main.tsx"></script>')
    expect(await checkBuiltEntries(root)).not.toEqual([])
    await writeFile(path.join(root, 'dist/legacy.html'), '<script type="module" src="./assets/missing.js"></script>')
    expect(await checkBuiltEntries(root)).not.toEqual([])
    await writeFile(path.join(root, 'dist/legacy.html'), '<script type="module" src="./assets/app.js"></script>')
    expect(await checkBuiltEntries(root)).toEqual([])
  })
})
