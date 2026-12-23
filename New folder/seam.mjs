import { chromium } from 'playwright-core'
import { build } from 'esbuild'
import fs from 'node:fs'
import { strict as assert } from 'node:assert'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 540, height: 750 }, reducedMotion: 'reduce' })
  // Freeze the animation loop and read the same framebuffer at both ends of the timeline.
  let source = fs.readFileSync('main.js', 'utf8').replace(
    /  requestAnimationFrame\(frame\)\n}\s*$/,
    `  window.snap=(t)=>{
 time=t;render(.1)
 const raw=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
 gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,raw)
 return raw
 }
 }`,
  )
  const js = await build({
    stdin: { contents: source, resolveDir: process.cwd() },
    bundle: true,
    write: false,
  })
  const html =
    fs.readFileSync('dist/index.html', 'utf8').split('<script>')[0] +
    '<script>' +
    js.outputFiles[0].text +
    '</script>'
  await page.setContent(html)
  const delta = await page.evaluate(() => {
    const last = window.snap(24),
      first = window.snap(0)
    let sum = 0
    for (let i = 0; i < last.length; i++) sum += (first[i] - last[i]) ** 2
    return Math.sqrt(sum / last.length) / 255
  })
  console.log('Normalized loop boundary error', delta)
  assert(delta < 0.001)
} finally {
  await browser.close()
}
