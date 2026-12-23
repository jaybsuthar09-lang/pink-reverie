import * as T from 'three'
const { sin, cos, PI } = Math
const v = (...p) => new T.Vector3(...p)
function wing(upper) {
  const pos = [],
    coords = [],
    index = []
  for (let j = 0; j <= 64; j++)
    for (let i = 0; i <= 12; i++) {
      let t = j / 64,
        s = i / 12
      const angle = upper ? -0.17 + t * 1.36 : -1.38 + t * 1.35
      const r = upper
        ? 0.65 + 0.56 * sin(t * 2.1) - 0.72 * t ** 9 + 0.023 * cos(28 * t)
        : 0.29 + 0.47 * sin(t * 2.7) ** 0.62 + 0.078 * t + 0.022 * cos(t * 39)
      pos.push(
        r * s * cos(angle),
        r * s * sin(angle) + (upper ? 0.025 : -0.045),
        0.14 * s * s + 0.014 * sin(t * 22) * s,
      )
      coords.push(s, t)
      let k = j * 13 + i
      if (i && j) index.push(k - 14, k - 13, k, k, k - 1, k - 14)
    }
  const geo = new T.BufferGeometry()
  geo.setIndex(index)
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(coords, 2))
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader: `
 varying vec2 p;
 void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
 varying vec2 p;
 void main(){
   float s=p.x,t=p.y;
   float vein=t*8.+.29*sin(3.*s+4.*t);
   float edge=.84-.18*pow(t,3.)+.025*cos(vein*6.283);
   vec3 ink=vec3(.016,.027,.092);
   vec3 c=mix(vec3(.03,.25,1.),vec3(.13,.94,1.),.5+.5*sin(4.*s+2.*t));
   c*=.75+.25*sin(t*3.14);
   c*=1.-.59*exp(-abs(fract(vein)-.5)*26.);
   c=mix(c,ink,smoothstep(edge-.082,edge,s)+.0);
   c=mix(ink,c,smoothstep(.0,.26,s)*smoothstep(.0,.052,min(t,1.-t)));
   float d=length(vec2((s-.89)*7.,fract(t*9.)-.5));
   c+=vec3(.64,.84,1.)*(1.-smoothstep(.10,.22,d));
   c+=.19*smoothstep(.95,1.,s)+.102*fract(sin(dot(gl_FragCoord.xy,vec2(13.,21.)))*875.5);
   gl_FragColor=vec4(c,1.);
 }`,
  })
  return new T.Mesh(geo, mat)
}
export function butterfly(scene, id) {
  const group = new T.Group(),
    wings = []
  const dark = new T.MeshBasicMaterial({ color: 0x111a31 })
  for (const sign of [-1, 1]) {
    const hinge = new T.Group()
    hinge.scale.x = sign
    hinge.add(wing(true), wing(false))
    wings.push(hinge)
    group.add(hinge)
    const arc = new T.QuadraticBezierCurve3(v(0, 0.15, 0), v(0.05 * sign, 0.42, 0), v(0.2 * sign, 0.49, 0.04))
    group.add(new T.Mesh(new T.TubeGeometry(arc, 12, 0.009, 5), dark))
  }
  const body = new T.Mesh(new T.SphereGeometry(1, 12, 12), dark)
  body.scale.set(0.053, 0.335, 0.06)
  group.add(body)
  scene.add(group)
  group.scale.setScalar(id ? 0.33 : 0.445)
  return (time, cam, compact, progress, guide) => {
    let a = (time * PI) / 12,
      phase = a + id * 2.18
    let x = cos(phase) * 3.02 + 0.28 * sin(phase * 5),
      y = 1.33 + 1.36 * sin(phase) + 0.24 * cos(6 * phase)
    if (id) y = 0.62 + 0.7 * cos(phase * 2.0) + 0.25 * sin(phase * 5)
    let z = 2.21 * sin(phase + 0.66) + 0.56
    // During assembly the lead butterfly follows the rising front of petals.
    if (!id) {
      const follow = 1 - T.MathUtils.smoothstep(progress, 0.78, 1)
      x = T.MathUtils.lerp(x, -2.21 * cos(progress * PI * 1.44), follow)
      y = T.MathUtils.lerp(
        y,
        T.MathUtils.clamp(progress * 9.2 - 4.15, -2.29, 2.6) + 0.13 * sin(a * 8),
        follow,
      )
      z = T.MathUtils.lerp(z, 2.53, follow)
    }
    group.position.set(x * (compact ? 0.76 : 1), y, z)
    group.position.applyAxisAngle(v(0, 1, 0), cam)
    if (!id) guide.copy(group.position)
    group.rotation.set(
      0.2 + sin(phase * 5) * 0.24,
      cam - 0.3 * cos(phase),
      0.57 * cos(phase) + 0.18 * sin(phase * 6),
      'YXZ',
    )
    const flap = 0.66 + 0.61 * sin(a * (id ? 91 : 83) + id * 4.1 + 1.6 * sin(phase * 5))
    wings[0].rotation.y = flap
    wings[1].rotation.y = -flap
  }
}
