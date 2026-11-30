import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const root = process.cwd()
const dist = resolve(root, 'dist')
const outputDir = resolve(root, 'dist-standalone')
const htmlPath = resolve(dist, 'index.html')

let html = await readFile(htmlPath, 'utf8')
const scriptMatch = html.match(/<script[^>]*src="([^"]+)"[^>]*><\/script>/)
const styleMatch = html.match(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/)

if (!scriptMatch || !styleMatch) {
  throw new Error('Could not find built script or stylesheet in dist/index.html')
}

const assetPath = (url) => resolve(dist, url.replace(/^\//, ''))
const javascript = (await readFile(assetPath(scriptMatch[1]), 'utf8')).replace(/<\/script/gi, '<\\/script')
const stylesheet = (await readFile(assetPath(styleMatch[1]), 'utf8')).replace(/<\/style/gi, '<\\/style')

html = html
  .replace(styleMatch[0], () => `<style>\n${stylesheet}\n</style>`)
  .replace(scriptMatch[0], () => `<script type="module">\n${javascript}\n</script>`)

await mkdir(outputDir, { recursive: true })
await writeFile(resolve(outputDir, 'index.html'), html)
console.log(`Standalone HTML written to ${resolve(outputDir, 'index.html')}`)
