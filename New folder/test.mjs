import { chromium } from 'playwright-core'
import { strict as assert } from 'node:assert'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
const url = process.env.URL || 'http://localhost:3000'
const errors = []
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1100, height: 740 },
      hasTouch: mobile,
      isMobile: mobile,
      reducedMotion: 'reduce',
    })
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(url, { timeout: 60000 })
    assert.equal(await page.locator('#error').isVisible(), false)
    assert.equal(await page.locator('#pause').getAttribute('aria-label'), 'Play animation')
    const frames = (n) =>
      page.evaluate(async (num) => {
        for (let i = 0; i < num; i++) await new Promise(requestAnimationFrame)
      }, n)
    const shot = async () => {
      await frames(10)
      return page.screenshot()
    }
    const start = await shot()
    assert(start.length > 40000)
    assert(start.equals(await shot()), 'Reduced motion should start still')
    await page.click('#audio')
    assert.equal(await page.locator('#audio').innerText(), 'Sound on')
    await page.click('#audio')
    if (mobile) {
      assert((await page.locator('.hint').innerText()).includes('Pinch'))
      const cdp = await page.context().newCDPSession(page)
      const touch = (type, ...points) =>
        cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: points.map((x, id) => ({ x, y: 350, id })),
        })
      await touch('touchStart', 170)
      await touch('touchMove', 255)
      await touch('touchEnd')
      const rotated = await shot()
      assert(!start.equals(rotated))
      await touch('touchStart', 145, 245)
      await touch('touchMove', 100, 290)
      await touch('touchEnd')
      const zoom = await shot()
      assert(zoom.length > rotated.length * 1.25, 'Pinch must enlarge the bouquet')
      await page.setViewportSize({ width: 844, height: 390 })
      await frames(4)
      assert.equal(await page.locator('#scene').evaluate((el) => el.clientWidth), 844)
      console.log('Touch drag, pinch, rotation to landscape and responsive controls passed')
    } else {
      await page.mouse.move(520, 340)
      await page.mouse.down()
      await page.mouse.move(730, 415)
      await page.mouse.up()
      const rotated = await shot()
      assert(!start.equals(rotated))
      await page.mouse.wheel(0, -400)
      const zoom = await shot()
      assert(zoom.length > rotated.length * 1.2, 'Scroll must enlarge the bouquet')
      await page.mouse.dblclick(500, 300)
      await frames(14)
      await page.click('#full')
      await page.waitForFunction(() => document.fullscreenElement !== null)
      await page.click('#full')
      await page.waitForFunction(() => document.fullscreenElement === null)
      console.log('Desktop drag, wheel, reset gesture, fullscreen and sound controls passed')
    }
    await page.click('#replay')
    const progress = () => page.locator('.progress').evaluate((el) => parseFloat(el.style.strokeDashoffset))
    await frames(2)
    assert((await progress()) > 83, 'Replay should return to the first seconds')
    await frames(6)
    await page.click('#pause')
    const stopped = await progress()
    await frames(4)
    assert.equal(await progress(), stopped)
    await page.click('#pause')
    await frames(4)
    assert((await progress()) < stopped)
    console.log('Replay, pause, resume and reduced motion passed')
    await page.close()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
