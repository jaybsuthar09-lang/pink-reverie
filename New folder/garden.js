import * as T from 'three'

const { sin, cos, pow, PI, abs, sqrt } = Math,
  TAU = PI * 2
const v = (...a) => new T.Vector3(...a),
  up = v(0, 1, 0)
const polar = (r, y, a) => v(r * sin(a), y, r * cos(a))
export function random(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
export function makeGarden(low = false, cpu = false) {
  let rand = random(83122)
  const pos = [],
    coords = [],
    idx = [],
    tint = []
  const range = (lo, hi) => lo + rand() * (hi - lo)
  const atlas = [],
    shelves = {}
  let height = 0
  // Pack UV rectangles with a one-texel border for the software renderer.
  function pack(kind, nx, ny) {
    const [w, h] = [
      [0, 0],
      [24, 20],
      [96, 136],
      [22, 30],
      nx > 10 ? [32, 32] : [5, 5],
      [9, 9],
      [184, 152],
      [52, 92],
    ][kind]
    if (!shelves[h] || shelves[h].x + w > 2048) {
      shelves[h] = { x: 0, y: height }
      height += h
    }
    const row = shelves[h]
    let x = row.x
    row.x += w
    return [x, row.y, w, h]
  }
  // One indexed draw call. Each parametric patch carries a UV chart and material ID.
  function patch(nx, ny, kind, color, fn) {
    const rect = cpu ? pack(kind, nx, ny) : null
    if (cpu) {
      if (kind === 1) {
        nx = 10
        ny = 6
      }
      if (kind === 2) {
        nx = 11
        ny = 17
      }
      if (kind === 3) {
        nx = 4
        ny = 7
      }
      if (kind === 4 || kind === 5) {
        nx = Math.max(4, Math.floor(nx * 0.65))
        ny = Math.max(1, Math.floor(ny * 0.68))
      }
      if (kind === 6) {
        nx = Math.floor(nx * 0.72)
        ny = 13
      }
    }
    let base = pos.length / 3,
      seed = rand(),
      c = new T.Color().setHex(color, T.LinearSRGBColorSpace)
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const p = fn(i / nx, j / ny)
        if (cpu) {
          const [x, y, w, h] = rect
          atlas.push(
            x + (i / nx) * w,
            y + (j / ny) * h,
            x + 1 + (i / nx) * (w - 2),
            y + 1 + (j / ny) * (h - 2),
          )
        }
        pos.push(p.x, p.y, p.z)
        coords.push(i / nx, j / ny, kind, seed)
        tint.push(c.r, c.g, c.b)
        if (i && j) {
          let k = base + j * (nx + 1) + i
          idx.push(k - nx - 2, k - nx - 1, k, k, k - 1, k - nx - 2)
        }
      }
  }
  function basis(normal) {
    const y = normal.clone().normalize(),
      x = v()
        .crossVectors(abs(y.y) > 0.99 ? v(0, 0, 1) : up, y)
        .normalize(),
      z = v().crossVectors(x, y)
    return (p, a, b, c) => p.clone().addScaledVector(x, a).addScaledVector(y, b).addScaledVector(z, c)
  }
  function tube(a, b, r, color, kind = 4, bend = v(), n = 6, m = 3) {
    const frame = basis(b.clone().sub(a))
    patch(n, m, kind, color, (u, t) =>
      frame(
        a
          .clone()
          .lerp(b, t)
          .addScaledVector(bend, 4 * t * (1 - t)),
        r * cos(u * TAU),
        0,
        r * sin(u * TAU),
      ),
    )
  }
  function oval(p, dir, w, h, color, kind = 4, n = 8, m = 6) {
    const frame = basis(dir)
    patch(n, m, kind, color, (u, t) =>
      frame(p, w * sin(PI * t) * cos(TAU * u), h * cos(PI * t), w * sin(PI * t) * sin(TAU * u)),
    )
  }
  function rose(p, axis, size, color) {
    let frame = basis(axis),
      spin = rand() * TAU
    // The outer guard petals reflex at their lips. Inner petals wind up into a tight spiral.
    const rows = [
      [7, 1, 0.92, 1.02],
      [6, 0.79, 1.08, 1.06],
      [5, 0.58, 1.19, 1.17],
      [4, 0.39, 1.24, 1.32],
      [3, 0.232, 1.28, 1.68],
      [2, 0.115, 1.31, 2.1],
    ]
    rows.forEach(([count, R, H, angle], row) => {
      spin += 2.38
      for (let k = 0; k < count; k++) {
        let theta = spin + (TAU * k) / count + range(-0.07, 0.07),
          s = size * range(0.96, 1.04),
          wave = rand() * 6.28
        let a = angle * range(0.9, 1.04),
          h = H + range(-0.05, 0.05)
        patch(low ? 9 : 14, low ? 7 : 10, 1, color, (u, t) => {
          const x = u * 2 - 1,
            xx = x * x,
            ang = theta + x * a * (0.62 + 0.38 * Math.sin(1.65 * t)) + 0.28 * t
          const lip = pow(t, 5),
            roll = 0.62 + 0.38 * cos(4 * x + wave)
          let r =
            R * (0.22 + 0.73 * sin(t * 1.87) - 0.16 * xx * t + 0.18 * x * t) +
            lip * (0.19 * R * roll + 0.033) * (1 - xx)
          let y =
            -0.75 +
            t * (h - 0.32 * xx - 0.1 * x) +
            0.115 * sin(t * PI) -
            lip * (0.137 * R * roll + 0.032 * sin(x * 8 + wave))
          r += 0.052 * R * sin(PI * t) * sin(x * 3.1 + wave)
          r -= 0.021 * R * lip * sin(wave + 11 * x)
          if (row === 5) r *= 0.26 + 0.58 * u
          return frame(p, s * r * cos(ang), s * y, s * r * sin(ang))
        })
      }
    })
    // Closed calyx beneath the spiral prevents sight lines through the flower.
    patch(24, 10, 1, color, (u, t) => {
      const rad = size * (0.055 + 0.731 * sin(t * PI) ** 0.66)
      return frame(p, rad * cos(u * TAU), size * (t - 0.835), rad * sin(u * TAU))
    })
  }
  function lily(p, axis, s) {
    let frame = basis(axis),
      spin = rand() * TAU
    for (let k = 0; k < 6; k++) {
      const a = spin + (k * PI) / 3,
        len = s * range(0.92, 1.1),
        w = s * (k % 2 ? 0.207 : 0.266),
        curl = range(0.31, 0.49),
        phase = rand() * 6
      patch(low ? 14 : 22, low ? 21 : 31, 2, 0xff80b4, (u, t) => {
        const x = 2 * u - 1,
          edge = x * x,
          width = w * pow(sin(t * PI), 0.87) * (0.6 + 0.78 * t)
        const r = len * (1.07 * t - 0.13 * t ** 6)
        const lateral = width * x + 0.06 * s * t * t * sin(phase + 3 * t)
        let h = 0.57 * sin(t * 2.07) - curl * t ** 5 + (k % 2 ? -0.057 : 0.03) * sin(PI * t)
        h +=
          sin(PI * t) *
          (0.113 * edge +
            0.028 * x * sin(phase + 4 * t) -
            0.025 * Math.exp(-x * x * 28) +
            0.024 * edge * sin(29 * t + phase + 2 * x))
        const point = frame(p, r * cos(a) - lateral * sin(a), s * h, r * sin(a) + lateral * cos(a))
        if (point.y < 1.06) {
          const z = (1.06 - point.y) / 0.62
          point.y += 0.174 * z * z
          point.addScaledVector(axis, 0.15 * z * z)
        }
        return point
      })
    }
    for (let k = 0; k <= 6; k++) {
      const a = (k * TAU) / 6 + spin,
        r = k === 6 ? 0 : range(0.19, 0.315)
      let end = frame(p, s * r * cos(a), s * (k === 6 ? 0.81 : range(0.57, 0.74)), s * r * sin(a))
      tube(
        p,
        end,
        s * (k === 6 ? 0.018 : 0.012),
        0xfdf4bf,
        4,
        frame(v(), -0.046 * s * cos(a), 0, -0.046 * s * sin(a)),
        6,
        7,
      )
      oval(
        end,
        frame(v(), -sin(a), range(-0.45, 0.45), cos(a)),
        s * 0.032,
        s * (k === 6 ? 0.041 : 0.091),
        k === 6 ? 0x963343 : 0xe67a18,
        5,
        10,
        8,
      )
    }
  }
  function leaf(p, dir, width, color) {
    const frame = basis(dir),
      phase = rand() * 6.28
    patch(7, 12, 3, color, (u, t) => {
      const x = 2 * u - 1
      return frame(
        p.clone().addScaledVector(dir, t),
        width * x * pow(sin(t * PI), 0.83),
        0,
        width * (0.48 * sin(t * PI) + 0.22 * abs(x) + x * 0.21 * cos(4 * t + phase)),
      )
    })
  }
  // A leafy core and longer leaves breaking through the rim
  patch(36, 20, 4, 0x223620, (u, t) =>
    polar(1.325 * cos(t * PI * 0.5), 0.41 + 1.64 * sin(t * PI * 0.5), TAU * u),
  )
  for (let i = 0; i < 24; i++) {
    const a = 0.51 + (i * PI) / 6 + range(-0.041, 0.041)
    leaf(
      polar(1.36, 0.39, a),
      polar(range(0.65, 0.89), range(0.59, 1.02), a + range(-0.074, 0.074)),
      range(0.096, 0.165),
      i % 2 ? 0x42633b : 0x375835,
    )
  }
  // Keep bloom placement independent of the amount of foliage.
  rand = random(2241983979)
  const roses = [0xfc889b, 0xffb9ba, 0xf37891, 0xffcacf, 0xffa0ae, 0xffddc2, 0xff9fb7]
  for (const [n, r, y, tilt, s, start] of [
    [12, 1.53, 0.88, 0.28, 0.487, 0.25],
    [10, 1.32, 1.55, 0.67, 0.475, -0.03],
    [6, 0.798, 2.087, 1.05, 0.47, 0.24],
    [1, 0, 2.31, 1.5, 0.46, 0],
  ]) {
    for (let i = 0; i < n; i++) {
      let a = (i * TAU) / n + start
      rose(
        polar(r, y + range(-0.055, 0.055), a),
        polar(cos(tilt), sin(tilt), a + range(-0.22, 0.22)),
        s * range(0.94, 1.08),
        roses[Math.floor(rand() * roses.length)],
      )
    }
  }
  for (const [n, r, y, tilt, s, start] of [
    [6, 1.812, 1.272, 0.28, 0.782, 0.084],
    [4, 1.26, 2.054, 0.83, 0.795, -0.55],
    [1, 0.06, 2.366, 1.42, 0.72, 0],
  ]) {
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n + start
      lily(
        polar(r, y + range(-0.095, 0.095), a),
        polar(cos(tilt), sin(tilt), a + range(-0.15, 0.15)),
        s * range(0.95, 1.04),
      )
    }
  }
  // Branching sprays of baby's breath
  for (let i = 0; i < 18; i++) {
    let a = (((i % 9) + 0.52) * TAU) / 9 + (i >= 9 ? 0.24 : 0),
      tip = i < 9 ? polar(2.15, range(1.02, 1.62), a) : polar(1.3, 2.36, a)
    let base = tip.clone().multiplyScalar(0.76)
    tube(base, tip, 0.011, 0x65844a)
    for (let j = 0; j < 8; j++) {
      let p = tip.clone().add(v(range(-0.16, 0.16), range(-0.15, 0.16), range(-0.16, 0.16)))
      tube(base.clone().lerp(tip, rand() * 0.7), p, 0.005, 0x91a15d, 4, v(), 4, 1)
      let rad = range(0.029, 0.052)
      for (let k = 0; k < 5; k++) {
        let d = polar(rad * 0.59, 0.004, (k * TAU) / 5)
        oval(p.clone().add(d), d, rad * 0.53, rad * 0.72, 0xfff4e6, 4, 5, 3)
      }
    }
  }
  // Layered paper sheets, gathered below the cone
  for (const [n, offset, R, H, col] of [
    [7, 0.31, 2.31, 0.55, 0xffd2db],
    [6, -0.14, 2.385, 0.3, 0xffaabe],
    [5, 0.28, 2.21, -0.08, 0xf189a6],
  ]) {
    for (let j = 0; j < n; j++) {
      let a = offset + (j * TAU) / n,
        skew = n === 6 ? -0.61 : 0.49,
        h = H + range(-0.072, 0.08)
      patch(54, 24, 6, col, (u, t) => {
        const x = 2 * u - 1,
          theta = a + ((x * PI) / n) * 1.39 + skew * (t - 1),
          c = cos(theta * 11) + 0.36 * cos(21 * theta)
        const radius =
          0.335 +
          (R - 0.335) * pow(t, 1.38) +
          (0.032 + 0.047 * t) * c +
          0.096 * t * x +
          0.091 * x * x * t ** 4 +
          0.043 * t * sin(theta * 5 + t * 2)
        const y = -1.76 + t * (h + 1.76 + (n === 6 ? -0.245 : 0.245) * x + 0.093 * x * x)
        return polar(radius, y, theta)
      })
    }
  }
  patch(144, 18, 6, 0xf28faa, (u, t) => {
    let a = TAU * u,
      b = sin(a * 13) + 0.55 * sin(21 * a) + 0.27 * cos(31 * a)
    return polar(
      0.314 + 0.357 * t + (0.03 + t * 0.052) * b,
      -1.69 - t * (1 + 0.104 * cos(a * 7) + 0.056 * sin(a * 13)),
      a,
    )
  })
  // Satin sash and hand-tied bow
  patch(112, 12, 7, 0xfff8f1, (u, t) =>
    polar(
      0.405 + 0.019 * sin(t * PI) + 0.016 * cos(12 * u * PI),
      -1.83 + 0.206 * t + 0.045 * sin(TAU * u),
      u * TAU,
    ),
  )
  for (let side of [-1, 1]) {
    let f = side < 0 ? 1 : 0.88
    patch(16, 55, 7, 0xfffbf6, (u, t) => {
      let w = (u - 0.5) * (0.186 + 0.164 * sin(PI * t)),
        a = TAU * t
      return v(
        side * (0.075 + f * 0.458 * (1 - cos(a)) + w * sin(PI * (t - 0.5))),
        -1.705 + 0.207 * sin(a) + 0.111 * (1 - cos(a)) + w * cos(PI * (t - 0.5)),
        0.48 + 0.206 * sin(a) + 0.089 * sin(PI * t) + 0.043 * sin(u * PI) + 0.08 * sin(2 * a) * u,
      )
    })
    patch(14, 36, 7, 0xfffaf6, (u, t) => {
      let w = (u - 0.5) * (0.201 + 0.089 * t),
        twist = sin(t * 6 + side) * 0.9
      return v(
        side * (0.08 + 0.58 * t + 0.075 * sin(t * 5) + w * cos(twist)),
        -1.72 - (side < 0 ? 1.1 : 0.93) * t + w * 0.47 + 0.11 * abs(2 * u - 1) * t ** 8,
        0.5 + 0.22 * t + 0.09 * sin(7 * t) + w * sin(twist) + 0.029 * sin(u * PI),
      )
    })
  }
  oval(v(0, -1.675, 0.63), v(0.2, 1, 0), 0.155, 0.146, 0xfff7ef, 7, 24, 14)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('chart', new T.Float32BufferAttribute(coords, 4))
  geo.setAttribute('tint', new T.Float32BufferAttribute(tint, 3))
  if (cpu) {
    geo.setAttribute('atlas', new T.Float32BufferAttribute(atlas, 4))
    geo.userData.size = [2048, height]
  }
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}
