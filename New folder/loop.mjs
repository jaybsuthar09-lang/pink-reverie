import { chromium } from 'playwright-core'
import { strict as assert } from 'node:assert'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
try {
  const errors = []
  const page = await browser.newPage({
    viewport: { width: 412, height: 720 },
    isMobile: true,
    hasTouch: true,
  })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto(process.env.URL || 'http://localhost:3000', { timeout: 60000 })
  const seen = await page.evaluate(
    () =>
      new Promise((resolve) => {
        let ring = document.querySelector('.progress'),
          val = () => parseFloat(ring.style.strokeDashoffset),
          start = val(),
          last = start,
          ticks = 0,
          wrapped = false
        function check() {
          const now = val()
          ticks++
          if (now > 99 && last < 1) wrapped = true
          if (wrapped && now < start) resolve({ wrapped, ticks })
          else {
            last = now
            requestAnimationFrame(check)
          }
        }
        requestAnimationFrame(check)
        setTimeout(() => resolve({ wrapped: false, ticks }), 150000)
      }),
  )
  assert(seen.wrapped)
  assert.deepEqual(errors, [])
  console.log('Autoplay completed an entire cycle, including the loop boundary', seen)
} finally {
  await browser.close()
}
