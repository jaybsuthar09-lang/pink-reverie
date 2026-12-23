// A slow, generative music-box score with soft, detuned overtones.
export function sound(button) {
  let ctx,
    master,
    loop,
    step = 0,
    enabled = false
  function ring(hz, level, decay) {
    let time = ctx.currentTime
    for (const [ratio, vol] of [
      [1, 1],
      [1.003, 0.43],
      [2.001, 0.18],
      [3.02, 0.034],
    ]) {
      let oscillator = ctx.createOscillator(),
        env = ctx.createGain()
      oscillator.frequency.value = hz * ratio
      oscillator.connect(env).connect(master)
      env.gain.setValueAtTime(0, time)
      env.gain.linearRampToValueAtTime(vol * level, time + 0.18)
      env.gain.exponentialRampToValueAtTime(0.00001, time + decay)
      oscillator.start()
      oscillator.stop(time + decay)
    }
  }
  function play() {
    let chords = [
      [146.83, 220, 329.63, 369.99],
      [123.47, 185, 293.66, 440],
      [98, 146.83, 246.94, 329.63],
      [110, 164.81, 220, 293.66],
    ]
    let notes = chords[Math.floor(step / 8) % 4]
    if (step % 8 === 0) ring(notes[0], 0.092, 8)
    if (step % 8 !== 7) ring(notes[[2, 1, 3, 2, 1, 3, 2, 0][step % 8]] * (step % 3 ? 1 : 2), 0.048, 4.5)
    step++
  }
  button.onclick = () => {
    if (!ctx) {
      ctx = new AudioContext()
      master = ctx.createGain()
      master.gain.value = 0
      master.connect(ctx.destination)
    }
    ctx.resume()
    enabled = !enabled
    master.gain.setTargetAtTime(enabled ? 0.65 : 0, ctx.currentTime, 0.1)
    if (enabled) {
      play()
      loop = setInterval(play, 820)
    } else clearInterval(loop)
    button.lastChild.textContent = enabled ? 'Sound on' : 'Sound off'
    button.setAttribute('aria-pressed', enabled)
  }
}
