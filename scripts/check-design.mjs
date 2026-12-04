import { readFile, readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseSync } from 'vite'
import stylelint from 'stylelint'

export const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ruleName = 'design-system/boundaries'
const messages = stylelint.utils.ruleMessages(ruleName, { rejected: (message) => message })
const nativeControls = new Set(['button', 'input', 'select', 'textarea'])
const iconLibrary = /^(?:@mui\/icons-material|lucide(?:-react)?|react-icons|@tabler\/icons(?:-react)?|@heroicons\/react|@phosphor-icons\/react|phosphor-react|@ant-design\/icons|@radix-ui\/react-icons|@fortawesome\/|@iconify\/)/
const otherUiLibrary = /^(?:@mantine\/|antd(?:\/|$)|radix-ui(?:\/|$)|@radix-ui\/)/
const normalized = (filename) => filename.replaceAll('\\', '/')
const isDesignSystem = (filename) => normalized(filename).startsWith('src/design-system/')
const isLegacyImport = (specifier) => /(?:^|\/)legacy(?:\/|\.|$)/i.test(specifier) || /^@\/components(?:\/|$)/.test(specifier)
const toCssProperty = (property) => property.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
const protectedProperty = /^(?:color|background(?:-color|-image)?|(?:border|outline)(?:-(?:top|right|bottom|left|block|inline|block-start|block-end|inline-start|inline-end))?(?:-color|-radius)?|border-(?:top-left|top-right|bottom-left|bottom-right|start-start|start-end|end-start|end-end)-radius|(?:box|text)-shadow|font(?:-size|-family|-weight)?|line-height|letter-spacing|fill|stroke|accent-color|caret-color|text-decoration-color|-webkit-text-fill-color)$/
const glassProperty = /^(?:-webkit-)?backdrop-filter$/
const literalColor = /#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\s*\(/i
const glassSurfaceSelector = /^\.ds-(?:glass-nav(?:\.is-(?:glass|solid))?|surface\.ds-glassable\.is-glass(?:\.(?:ds-date-card|ds-priority|ds-timeline-item|ds-stat))?)(?::(?:hover|focus|focus-visible|focus-within|active))?$/
const glassBaseSelector = /^\.ds-glassable$/
const staticGlassSelector = /^\.ds-(?:glass-nav\.is-glass|surface\.ds-glassable\.is-glass) \.ds-glass-layer\[data-static\]::before$/
const glassScopedSelector = /^\.ds-(?:glass-nav(?:\.is-(?:glass|solid))?|surface\.ds-glassable\.is-glass|glassable)(?:\s+|\s*>\s*)(?![\s>+~])/
const cardGlassClass = /^ds-glass-card(?:$|-)/i

function tokenValueAllowed(property, value, { allowColorMix = false, allowSystemColors = false } = {}) {
  const clean = value.replace(/var\(\s*--ds-[\w-]+\s*\)/g, 'TOKEN').trim()
  if (/^(?:inherit|initial|unset|revert|revert-layer|none|normal|transparent|currentcolor|0)$/i.test(clean)) return true
  if (allowSystemColors && /^(?:canvas|canvastext)$/i.test(clean)) return true
  if (!clean.includes('TOKEN')) return false
  if (allowColorMix && /^color-mix\(/i.test(clean)) {
    const stop = '(?:TOKEN|transparent|currentcolor)(?:\\s+(?:\\d*\\.?\\d+%|calc\\((?:TOKEN|\\d*\\.?\\d+%?|[\\s+*/().-])+\\)))?'
    return new RegExp(`^color-mix\\(in (?:srgb|srgb-linear|oklab|oklch),\\s*${stop},\\s*${stop}\\)$`, 'i').test(clean)
  }
  if (/^(?:border|outline)(?!.*radius)/.test(property)) {
    return /^(?:TOKEN|\s|\d*\.?\d+(?:px|rem|em)?|solid|dashed|dotted|double|none)+$/.test(clean)
  }
  return /^(?:TOKEN|\s|calc|clamp|min|max|[()+*/,.%-]|0)+$/.test(clean)
}

export const designBoundariesPlugin = stylelint.createPlugin(ruleName, (enabled) => (root, result) => {
  if (!enabled) return
  const absolute = root.source?.input.file ?? ''
  const filename = normalized(path.relative(projectRoot, absolute))
  const insideDesignSystem = isDesignSystem(filename)
  const approvedGlassFile = filename === 'src/design-system/glass.css'
  const report = (node, message) => stylelint.utils.report({ ruleName, result, node, message: messages.rejected(message) })
  root.walkComments((comment) => {
    if (/stylelint-disable/.test(comment.text)) result.warn('不允许关闭新 UI 的 Stylelint 门禁。', { node: comment, rule: ruleName })
  })
  root.walkAtRules('import', (atRule) => {
    if (isLegacyImport(atRule.params)) report(atRule, '新 UI 不得导入 legacy，包括旧 CSS 与数据。')
  })
  root.walkRules((rule) => {
    for (const selector of rule.selector.split(',').map((part) => part.trim())) {
      if (/\.ds-glass-card(?:\b|-)/i.test(selector) || (/\.[\w-]*glass[\w-]*/i.test(selector) && (!approvedGlassFile || (!glassSurfaceSelector.test(selector) && !glassBaseSelector.test(selector) && !glassScopedSelector.test(selector))))) {
        report(rule, '玻璃材质只允许 glass.css 中的 .ds-glass-nav 与用户启用的 .ds-surface.ds-glassable.is-glass 本体或其作用域内的 optics 后代；未启用的卡片必须保持不透明 Material。')
      }
    }
  })
  root.walkDecls((declaration) => {
    const property = declaration.prop.toLowerCase()
    const value = declaration.value
    if (glassProperty.test(property) || (property === 'filter' && /\bblur\s*\(/i.test(value))) {
      const selector = declaration.parent.type === 'rule' ? declaration.parent.selector : ''
      const approvedSelector = selector.split(',').every((part) => glassSurfaceSelector.test(part.trim()) || staticGlassSelector.test(part.trim()))
      if (!approvedGlassFile || !approvedSelector) report(declaration, 'backdrop/blur 只允许 glass.css 的已批准容器或其静态材质层，不允许任意卡片或后代。')
    }
    if (property.startsWith('--')) {
      if (!property.startsWith('--ds-')) report(declaration, '自定义变量必须使用 --ds-* 命名。')
      if (!insideDesignSystem && (literalColor.test(value) || protectedProperty.test(property.slice(5)))) {
        if (!tokenValueAllowed(property.slice(5), value)) report(declaration, '页面不得定义绕过设计系统的视觉 token。')
      }
      return
    }
    let ancestor = declaration.parent
    let forcedColors = false
    while (ancestor) {
      if (ancestor.type === 'atrule' && ancestor.name === 'media' && /^\(\s*forced-colors\s*:\s*active\s*\)$/i.test(ancestor.params.trim())) forcedColors = true
      ancestor = ancestor.parent
    }
    const allowed = tokenValueAllowed(property, value, { allowColorMix: insideDesignSystem, allowSystemColors: approvedGlassFile && forcedColors })
    if ((literalColor.test(value) || protectedProperty.test(property)) && !allowed) {
      report(declaration, `${property} 的颜色、字体、圆角和阴影必须引用 var(--ds-*)，不能使用原始值或其他变量。`)
    }
  })
})
designBoundariesPlugin.ruleName = ruleName
designBoundariesPlugin.messages = messages

export function checkSource(filename, text) {
  filename = normalized(filename)
  const lang = /\.[cm]?tsx$/.test(filename) ? 'tsx' : /\.[cm]?ts$/.test(filename) ? 'ts' : 'jsx'
  const source = parseSync(filename, text, { lang })
  const diagnostics = []
  const insideDesignSystem = isDesignSystem(filename)
  const insideIcons = filename === 'src/design-system/icons.tsx'
  const insideTokens = filename === 'src/design-system/tokens.ts'
  const add = (node, code, message) => {
    const preceding = text.slice(0, node.start ?? 0).split('\n')
    diagnostics.push({ file: filename, line: preceding.length, column: preceding.at(-1).length + 1, code, message })
  }
  for (const error of source.errors) add({ start: error.labels?.[0]?.start ?? 0 }, 'source-syntax', error.message)
  const checkModule = (node, specifier) => {
    if (isLegacyImport(specifier)) add(node, 'legacy-import', '新代码不得引用 legacy（含动态导入、重导出和数据）。')
    if (otherUiLibrary.test(specifier) || (/^(?:liquid-glass-react|@liqui-design\/glass)(?:\/|$)/.test(specifier) && filename !== 'src/design-system/GlassMaterial.tsx')) add(node, 'ui-library', '新 UI 统一使用设计系统内的 MUI；光学库只允许由 GlassMaterial 封装。')
    if (/^@mui\//.test(specifier) && !insideDesignSystem) add(node, 'mui-import', '业务代码只能从 design-system 公共出口导入 UI。')
    if (iconLibrary.test(specifier) && !insideIcons) add(node, 'icon-import', '图标库只能在 src/design-system/icons.tsx 中映射。')
    if (!insideDesignSystem) {
      const resolved = specifier.startsWith('.') ? path.posix.normalize(path.posix.join(path.posix.dirname(filename), specifier)) : specifier.replace(/^@\//, 'src/')
      if (/^src\/design-system\//.test(resolved) && !/^src\/design-system\/index(?:\.[cm]?[jt]sx?)?$/.test(resolved)) {
        add(node, 'private-design-import', '业务代码只能使用 design-system 的 index 公共出口，不得深导入。')
      }
    }
  }
  const literal = (node) => node?.type === 'Literal' && typeof node.value === 'string' ? node.value
    : node?.type === 'TemplateLiteral' && node.expressions.length === 0 ? node.quasis[0].value.cooked : undefined
  const checkDynamicModule = (node, argument) => {
    const specifier = literal(argument)
    if (specifier === undefined) add(node, 'dynamic-import', '动态模块路径必须为可审计的字符串字面量。')
    else checkModule(node, specifier)
  }
  const visit = (node, parent) => {
    if (['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration'].includes(node.type) && node.source) checkModule(node, node.source.value)
    if (node.type === 'TSImportEqualsDeclaration' && node.moduleReference.type === 'TSExternalModuleReference') {
      const specifier = literal(node.moduleReference.expression)
      if (specifier !== undefined) checkModule(node, specifier)
    }
    if (node.type === 'ImportExpression') checkDynamicModule(node, node.source)
    if (node.type === 'CallExpression') {
      const callee = text.slice(node.callee.start, node.callee.end)
      if (callee === 'require') checkDynamicModule(node, node.arguments[0])
      if (/^(?:React\.)?createElement$/.test(callee)) {
        const tag = literal(node.arguments[0])
        if (!insideDesignSystem && nativeControls.has(tag)) add(node, 'native-control', '原生业务控件必须通过设计系统封装，包括 date/file。')
        if (!insideIcons && tag === 'svg') add(node, 'inline-icon', 'SVG 图标只能在统一图标映射中定义。')
      }
    }
    if (node.type === 'JSXOpeningElement') {
      const tag = node.name.name
      if (!insideDesignSystem && nativeControls.has(tag)) add(node, 'native-control', '原生业务控件必须通过设计系统封装，包括 date/file。')
      if (!insideIcons && tag === 'svg') add(node, 'inline-icon', 'SVG 图标只能在统一图标映射中定义。')
      for (const attribute of node.attributes) {
        if (attribute.type !== 'JSXAttribute') continue
        const name = attribute.name.name
        if (!insideDesignSystem && name === 'sx') add(attribute, 'page-sx', '业务层禁止 sx；布局用 className/style，视觉值用 --ds-*。')
        if (!insideDesignSystem && name === 'css') add(attribute, 'page-css', '业务层禁止 CSS-in-JS css 属性，避免绕过 CSS 门禁。')
        if ((name === 'className' || name === 'class') && attribute.value) {
          const expression = attribute.value.type === 'JSXExpressionContainer' ? attribute.value.expression : attribute.value
          const value = literal(expression) ?? (expression.type === 'TemplateLiteral' ? expression.quasis.map((part) => part.value.cooked).join(' ') : undefined)
          if (value?.split(/\s+/).some((part) => cardGlassClass.test(part) || (!insideDesignSystem && /glass/i.test(part) && part !== 'ds-glass-nav'))) add(attribute, 'glass-class', '玻璃材质仅限导航；业务层仅允许 ds-glass-nav，设计系统和业务卡片均不得使用 ds-glass-card。')
        }
      }
    }
    if (node.type === 'Property') {
      const propertyName = !node.computed && node.key.type === 'Identifier' ? node.key.name : literal(node.key)
      const property = propertyName ? toCssProperty(propertyName) : ''
      const value = literal(node.value)
      if (!insideDesignSystem && propertyName === 'sx') add(node, 'page-sx', '业务层禁止通过对象或 JSX spread 传入 sx。')
      if (!insideDesignSystem && propertyName === 'css') add(node, 'page-css', '业务层禁止通过对象或 JSX spread 传入 css。')
      if (glassProperty.test(property) || (property === 'filter' && value && /\bblur\s*\(/i.test(value))) add(node, 'inline-glass', '玻璃效果必须写入设计系统 glass.css，不允许内联。')
      const settingsFont = insideDesignSystem && property === 'font' && parent?.type === 'ObjectExpression'
        && parent.properties.some((entry) => entry.type === 'Property' && (entry.key.name ?? literal(entry.key)) === 'timeZone')
      if (!insideTokens && !settingsFont && protectedProperty.test(property)) {
        if ((value !== undefined && !tokenValueAllowed(property, value)) || (node.value.type === 'Literal' && typeof node.value.value === 'number' && node.value.value !== 0)) {
          add(node, 'raw-visual-value', `${propertyName} 必须使用 var(--ds-*) 或设计系统 token 引用。`)
        }
      }
    }
    for (const child of Object.values(node)) {
      if (Array.isArray(child)) {
        for (const element of child) if (element && typeof element.type === 'string') visit(element, node)
      } else if (child && typeof child === 'object' && typeof child.type === 'string') visit(child, node)
    }
  }
  visit(source.program)
  return diagnostics
}

export async function checkCss(filename, text, { standard = true } = {}) {
  const result = await stylelint.lint({
    code: text,
    codeFilename: path.resolve(projectRoot, filename),
    ...(standard ? { configFile: path.join(projectRoot, 'stylelint.config.mjs') } : {
      config: { plugins: [designBoundariesPlugin], rules: { [ruleName]: true } },
    }),
  })
  return result.results.flatMap((entry) => [...entry.warnings, ...entry.parseErrors].map((warning) => ({
    file: filename,
    line: warning.line ?? 1,
    column: warning.column ?? 1,
    code: warning.rule ?? 'css-syntax',
    message: warning.text,
  })))
}

async function sourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  const files = await Promise.all(entries.filter((entry) => !entry.isSymbolicLink()).map(async (entry) => {
    const filename = path.join(directory, entry.name)
    return entry.isDirectory() ? sourceFiles(filename) : /\.(?:[cm]?[jt]sx?|css)$/.test(entry.name) ? [filename] : []
  }))
  return files.flat().sort()
}

export async function checkBuiltEntries(root = projectRoot) {
  const diagnostics = []
  for (const entry of ['index.html', 'legacy.html']) {
    const filename = `dist/${entry}`
    try {
      const html = await readFile(path.join(root, filename), 'utf8')
      const scripts = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)].map((match) => match[1])
      if (!scripts.length) throw new Error('缺少构建后的 JavaScript 入口')
      const assets = [...scripts, ...[...html.matchAll(/<link\b[^>]*\bhref=["']([^"']+\.css(?:\?[^"']*)?)["']/gi)].map((match) => match[1])]
      for (const asset of assets) {
        if (/^(?:https?:)?\/\//.test(asset)) throw new Error('入口不得依赖外部构建脚本或样式')
        const assetPath = path.resolve(root, 'dist', asset.replace(/^\//, '').split(/[?#]/)[0])
        if (!assetPath.startsWith(`${path.resolve(root, 'dist')}${path.sep}`)) throw new Error('资源路径越出 dist')
        if (!(await stat(assetPath)).isFile()) throw new Error(`资源缺失：${asset}`)
      }
    } catch (error) {
      diagnostics.push({ file: filename, line: 1, column: 1, code: 'built-entry', message: `${entry} 必须由 Vite 多入口真实构建：${error.message}` })
    }
  }
  return diagnostics
}

export async function checkProject(root = projectRoot) {
  const required = ['src/App.tsx', 'src/design-system/DesignProvider.tsx', 'src/design-system/tokens.ts', 'src/design-system/icons.tsx', 'src/design-system/components.tsx', 'src/design-system/glass.css']
  const diagnostics = []
  for (const filename of required) {
    try {
      if (!(await stat(path.join(root, filename))).isFile()) throw new Error('not a file')
    } catch {
      diagnostics.push({ file: filename, line: 1, column: 1, code: 'required-source', message: '缺少约定的新 UI/设计系统源文件。' })
    }
  }
  let files = []
  try {
    files = await sourceFiles(path.join(root, 'src'))
  } catch {
    return diagnostics
  }
  for (const absolute of files) {
    const filename = normalized(path.relative(root, absolute))
    const text = await readFile(absolute, 'utf8')
    diagnostics.push(...(filename.endsWith('.css') ? await checkCss(filename, text) : checkSource(filename, text)))
  }
  return diagnostics
}

async function main() {
  try {
    const diagnostics = process.argv.includes('--built') ? await checkBuiltEntries() : await checkProject()
    for (const diagnostic of diagnostics) console.error(`${diagnostic.file}:${diagnostic.line}:${diagnostic.column} [${diagnostic.code}] ${diagnostic.message}`)
    if (diagnostics.length) process.exitCode = 1
    else console.log(process.argv.includes('--built') ? '设计门禁通过：新版与 legacy 构建入口完整。' : '设计门禁通过：新 src 的模块边界、控件、token 与玻璃范围。')
  } catch (error) {
    console.error(`设计门禁执行失败：${error.stack ?? error}`)
    process.exitCode = 1
  }
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) void main()
