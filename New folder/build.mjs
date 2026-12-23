import { build } from 'esbuild'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

const js = await build({
  entryPoints: ['main.js'],
  bundle: true,
  write: false,
  minify: true,
  legalComments: 'inline',
})
const css = readFileSync('style.css', 'utf8').replace(/url\((.+?)\)/g, (_, name) => {
  const file = 'node_modules/@fontsource/' + name.split('-latin')[0] + '/files/' + name + '.woff2'
  return 'url(data:font/woff2;base64,' + readFileSync(file).toString('base64') + ')'
})
const licenses = readFileSync('NOTICE.txt', 'utf8')
const page = readFileSync('index.html', 'utf8')
  .replace('/*styles*/', () => css)
  .replace('/*script*/', () => js.outputFiles[0].text)
  .replace('</body>', () => '<script type="text/plain" id="licenses">' + licenses + '</script></body>')
mkdirSync('dist', { recursive: true })
writeFileSync('dist/index.html', page)
