import * as T from 'three'
import { gsap } from 'gsap'
import { makeGarden } from './garden.js'
import { surfaces, dust, motes } from './surface.js'
import { butterfly } from './butterfly.js'
import { sound } from './sound.js'

const get = (id) => document.getElementById(id)
const canvas = get('scene')
if (!canvas.getContext('webgl2', { antialias: true, alpha: false })) get('error').hidden = false
else start()
function start() {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false })
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(25, innerWidth / innerHeight, 0.2, 65)
  const gl = renderer.getContext(),
    debug = gl.getExtension('WEBGL_debug_renderer_info')
  const cpu = debug && /swiftshader|llvmpipe|software/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL))
  const low = cpu || Math.min(innerWidth, innerHeight) < 600
  const uniforms = {
    progress: { value: 1 },
    clock: { value: 0 },
    guide: { value: new T.Vector3() },
    density: { value: 1 },
  }
  const geo = makeGarden(low, cpu)
  const bouquet = surfaces(renderer, geo, uniforms, low)
  const particles = dust(geo, uniforms, low ? 52000 : 96000)
  scene.add(bouquet, particles, motes(uniforms))
  const flights = [butterfly(scene, 0), butterfly(scene, 1)]
  let compact = false,
    fit,
    dirty = true
  function resize() {
    const w = innerWidth,
      h = innerHeight
    camera.aspect = w / h
    compact = w / h < 0.92
    fit = Math.max(camera.aspect < 1.2 ? 9.65 : 8.92, 6.38 / camera.aspect)
    let ratio = Math.min(devicePixelRatio, 2, Math.sqrt((cpu ? 1500000 : 3200000) / (w * h)))
    uniforms.density.value = ratio * Math.max(0.68, Math.min(1.56, h / 810))
    renderer.setPixelRatio(ratio)
    renderer.setSize(w, h)
    camera.updateProjectionMatrix()
    dirty = true
  }
  resize()
  window.addEventListener('resize', resize)
  const view = { zoom: 1, angle: 0, tilt: 0 },
    pose = { zoom: 1, target: 0, elevation: 0.195, orbit: 0, progress: 0 }
  const cycle = 24
  const timeline = gsap.timeline({ paused: true, defaults: { ease: 'sine.inOut' } })
  timeline
    .to(pose, { progress: 1, duration: 3.6, ease: 'none' }, 0)
    .to(pose, { orbit: 0.4 / Math.PI, duration: 9 }, 0)
    .to(pose, { orbit: 1, duration: 15 }, 9)
    .to(pose, { zoom: 1.045, target: -0.09, duration: 8 }, 0)
    .to(pose, { zoom: 2.06, target: 1.58, elevation: 0.7, duration: 3.5 }, 8)
    .to(pose, { zoom: 2.29, target: 1.66, elevation: 0.84, duration: 2.5 }, 11.5)
    .to(pose, { zoom: 1.038, target: -0.075, elevation: 0.195, duration: 3.7 }, 14)
    .to(pose, { zoom: 1, target: 0, duration: 6.3 }, 17.7)
    .to(pose, { progress: 0, duration: 3.05, ease: 'none' }, 20.95)
  const pause = get('pause'),
    full = get('full'),
    bar = document.querySelector('.progress')
  let time = 4.3,
    paused = matchMedia('(prefers-reduced-motion: reduce)').matches
  function label(button, title, active) {
    button.title = title
    button.setAttribute('aria-label', title)
    button.classList.toggle('active', active)
  }
  function playback(state) {
    paused = state
    label(pause, paused ? 'Play animation' : 'Pause animation', paused)
  }
  playback(paused)
  pause.onclick = () => playback(!paused)
  function home() {
    gsap.to(view, { zoom: 1, angle: 0, tilt: 0, overwrite: true, duration: 0.65, ease: 'power2.out' })
  }
  get('replay').onclick = () => {
    time = 0
    bar.style.strokeDashoffset = 100
    home()
    playback(false)
  }
  if (!document.fullscreenEnabled) full.hidden = true
  full.onclick = () =>
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
  document.addEventListener('fullscreenchange', () =>
    label(
      full,
      document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen',
      !!document.fullscreenElement,
    ),
  )
  sound(get('audio'))
  const pointers = new Map(),
    clamp = T.MathUtils.clamp
  function distance() {
    const [a, b] = pointers.values()
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    gsap.killTweensOf(view)
    pointers.set(e.pointerId, e)
  }
  canvas.onlostpointercapture =
    canvas.onpointercancel =
    canvas.onpointerup =
      (e) => pointers.delete(e.pointerId)
  canvas.onpointermove = (e) => {
    const prev = pointers.get(e.pointerId)
    if (!prev) return
    let d = pointers.size === 2 ? distance() : 0
    pointers.set(e.pointerId, e)
    if (d > 1) view.zoom = clamp((view.zoom * distance()) / d, 0.66, 2.8)
    else if (pointers.size === 1) {
      view.angle -= ((e.clientX - prev.clientX) * 5) / Math.min(innerWidth, innerHeight)
      view.tilt = clamp(view.tilt + ((e.clientY - prev.clientY) * 3) / innerHeight, -0.81, 1.11)
    }
  }
  canvas.ondblclick = home
  canvas.onwheel = (e) => {
    e.preventDefault()
    view.zoom = clamp(view.zoom * Math.exp(-e.deltaY * (e.deltaMode ? 0.035 : 0.0013)), 0.66, 2.8)
  }
  window.onkeydown = (e) => {
    if (e.target instanceof HTMLButtonElement) return
    switch (e.key) {
      case ' ':
        playback(!paused)
        break
      case 'ArrowLeft':
        view.angle -= 0.12
        break
      case 'ArrowRight':
        view.angle += 0.12
        break
      case 'ArrowUp':
        view.tilt = Math.min(1.11, view.tilt + 0.09)
        break
      case 'ArrowDown':
        view.tilt = Math.max(-0.81, view.tilt - 0.09)
        break
      case '+':
      case '=':
        view.zoom = Math.min(2.8, view.zoom * 1.1)
        break
      case '-':
        view.zoom = Math.max(0.66, view.zoom / 1.1)
        break
      case 'Home':
        home()
        break
      default:
        return
    }
    e.preventDefault()
  }
  if (matchMedia('(pointer:coarse)').matches) document.querySelector('.hint span').textContent = 'Pinch'
  const smooth = { ...view }
  function render(dt) {
    timeline.time(time)
    const phase = Math.PI * 2 * time / cycle
    const greeting = get("birthday")
    greeting.style.transform = `translate(-50%, -50%) translateY(${0.62 * Math.sin(phase * 5)}vh)`
    greeting.style.opacity = T.MathUtils.smoothstep(pose.progress, 0.38, 0.87)
    for (let k of Object.keys(smooth)) smooth[k] = T.MathUtils.damp(smooth[k], view[k], 15, dt)
    const angle = (pose.orbit % 1) * Math.PI * 2 - 0.4 + smooth.angle
    const elevation = clamp(pose.elevation + smooth.tilt, -1.21, 1.49)
    const distance = Math.max(
      4.2,
      fit / (2 * Math.tan((camera.fov * Math.PI) / 360) * pose.zoom * smooth.zoom),
    )
    const target = pose.target + (camera.aspect < 0.67 ? 0.1 : 0.285)
    camera.position.setFromSphericalCoords(distance, Math.PI * 0.5 - elevation, angle)
    camera.position.y += target
    camera.lookAt(0, target, 0)
    uniforms.clock.value = time
    uniforms.progress.value = pose.progress
    particles.visible = pose.progress < 0.93
    bouquet.visible = pose.progress > 0.145
    flights.forEach((f) => f(time, angle, compact, pose.progress, uniforms.guide.value))
    bar.style.strokeDashoffset = 100 - (time / cycle) * 100
    renderer.render(scene, camera)
  }
  render(0.016)
  let previous = 0
  dirty = false
  function frame(now) {
    let dt = previous ? Math.min(cpu ? 0.16 : 0.1, (now - previous) / 1000) : 0
    previous = now
    if (!paused) time = (time + dt) % cycle
    if (!paused || dirty || Object.keys(smooth).some((k) => Math.abs(smooth[k] - view[k]) > 0.0001))
      render(dt)
    dirty = false
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
