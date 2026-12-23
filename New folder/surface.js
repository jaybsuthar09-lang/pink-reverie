import * as T from 'three'
import { random } from './garden.js'

const common = `
uniform float progress, clock;
float hash(vec2 p){
 vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1099,.0973));
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
 vec2 f=fract(p),i=floor(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
float wave(vec3 p){
 return (progress*9.2-4.7-p.y-.2*sin(3.*p.x+2.*p.z)-.15*cos(p.z*4.-p.x*2.));
}
`
export function surfaces(renderer, geo, uniforms, low) {
  const res = low ? 1024 : 2048
  const sun = new T.OrthographicCamera(-3.7, 3.7, 3.7, -3.7, 0.1, 16)
  sun.position.set(-4, 6, 4.5)
  sun.lookAt(0, 0, 0)
  const rt = new T.WebGLRenderTarget(res, res, { depthTexture: new T.DepthTexture(res, res) })
  const stage = new T.Scene(),
    object = new T.Mesh(geo, new T.MeshBasicMaterial({ side: T.DoubleSide }))
  stage.add(object)
  renderer.setRenderTarget(rt)
  renderer.render(stage, sun)
  renderer.setRenderTarget(null)
  object.material.dispose()
  // Write depth at the dissolve boundary first. Only the nearest visible
  // samples need full petal shading, even at the center of a dense rose.
  const vertexShader = `
  attribute vec4 chart;
  attribute vec3 tint;
  varying vec4 uvInfo;
  varying vec3 P,N,base;
  void main(){
    uvInfo=chart; P=position; N=normal; base=tint;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
  const mask = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms,
    colorWrite: false,
    vertexShader,
    fragmentShader:
      common +
      `
   varying vec3 P;
   void main(){
    if(progress<.93 && wave(P)+.25*(hash(gl_FragCoord.xy)-.5)<0.)discard;
    gl_FragColor=vec4(0.);
   }`,
  })
  const material = new T.ShaderMaterial({
    depthWrite: false,
    depthFunc: T.EqualDepth,
    side: T.DoubleSide,
    uniforms: {
      ...uniforms,
      shadow: { value: rt.depthTexture },
      sunVP: { value: new T.Matrix4().multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse) },
      texel: { value: 1 / res },
    },
    vertexShader,
    fragmentShader:
      common +
      `
  uniform sampler2D shadow;
  uniform mat4 sunVP;
  uniform float texel;
  varying vec4 uvInfo;
  varying vec3 P,N,base;
  float visibility(vec3 p){
   vec3 q=(sunVP*vec4(p,1.)).xyz*.5+.5;
   float a=0.;
   for(int i=0;i<6;i++){
    float f=float(i),d=texture2D(shadow,q.xy+texel*1.55*sqrt(f)*vec2(cos(2.4*f),sin(2.4*f))).x;
    a+=smoothstep(-.002,.0001,d-q.z);
   }
   return a/6.;
  }
  void main(){
   vec2 uv=uvInfo.xy;
   float id=uvInfo.z,seed=uvInfo.w,x=uv.x*2.-1.,y=uv.y,edge=abs(x);
   float grain=hash(gl_FragCoord.xy);
   float amount=wave(P)+.25*(grain-.5);

   vec3 eye=normalize(cameraPosition-P),n=normalize(N);
   if(dot(n,eye)<0.) n=-n;
   vec3 light=normalize(vec3(-4.,6.,4.5));
   float ndl=dot(n,light),occ=visibility(P+n*.006);
   float facing=clamp(dot(n,eye),0.,1.);
   float fres=pow(1.-facing,3.);
   float spec=clamp(dot(n,normalize(eye+light)),0.,1.);
   vec3 c=base;
   float ao=1.,gloss=.08,shine=24.,trans=.15;
   float fiber=noise(vec2(uv.x*150.,y*4.)+seed*10.);
   if(id<1.5){
    float lip=smoothstep(.71,1.,y);
    c=mix(c*vec3(.48,.17,.22),c,smoothstep(.29,1.02,y));
    c+=vec3(.058,.125,.098)*lip*(.5+.5*noise(uv*9.));
    c+=.043*(fiber-.5);
    ao=.52+.48*y;
    trans=.28;
   }else if(id<2.5){
    float ridge=exp(-abs(x)*19.);
    float stria=noise(vec2(uv.x*43.+sin(y*3.)*.75,y*2.));
    float white=smoothstep(.43,1.,edge+.18*stria+.29*pow(y,6.)-.06);
    c=mix(vec3(.74,.025,.23),vec3(1.,.42,.65),smoothstep(.07,.82,y+.17*stria));
    c=mix(c,vec3(1.,.94,.962),white);
    c=mix(c,vec3(1.,.8,.83),ridge*.43);
    c=mix(vec3(.81,.87,.39),c,smoothstep(.018,.29,y+.13*edge));
    c+=.074*(fiber-.5)+.032*sin(x*62.)*sin(y*3.14);
    vec2 cell=uv*vec2(15.,32.)+seed*18.;
    float g=hash(floor(cell)),spot=length((fract(cell)-.5+.36*(vec2(hash(floor(cell)+.12),hash(floor(cell)+.34))-.5))*vec2(1.,.79));
    if(g>.60 && edge<.7 && y>.16 && y<.68){
      c=mix(c,vec3(.44,.007,.071),.89*(1.-smoothstep(.095,.21,spot))*(1.-smoothstep(.46,.68,y)));
    }
    trans=.24; gloss=.16; shine=46.;
    ao=.79+.21*smoothstep(.07,.41,y);
   }else if(id<3.5){
    c+=.054*cos(55.*(y-.25*edge))*(1.-edge)+.145*exp(-edge*50.);
    gloss=.18;ao=.5+.5*y;
   }else if(id>4.5&&id<5.5){
    c*=.77+.41*grain;
   }else if(id>5.5&&id<6.5){
    vec2 paper=vec2(atan(P.x,P.z)*max(.4,length(P.xz)),P.y);
    float fleck=noise(paper*vec2(139.,78.));
    c*=.945+.109*fleck+.065*(grain-.5)+.07*(noise(paper*19.)-.5);
    float hem=min(min(uv.x,1.-uv.x),1.-y);
    if(hem<.006)c=mix(c,vec3(1.,.91,.83),.9);
    else if(abs(hem-.014)<.0016)c+=.087;
    ao=.91+.15*smoothstep(-1.75,.25,P.y);
    trans=.19;
   }else if(id>6.5){
    gloss=.3;shine=16.;trans=.24;
    c*=.98+.04*grain;
   }
   float lit=max(0.,ndl)*(.22+.78*occ);
   float scatter=trans*max(0.,-ndl);
   vec3 rim=vec3(1.,.81,.86)*fres*(.14+.22*max(0.,n.y));
   float back=max(0.,dot(n,normalize(vec3(.63,.42,-.63))));
   c*=ao*(vec3(.485,.403,.424)+.124*occ+.151*facing+.397*lit+scatter+.17*back);
   c+=rim+gloss*pow(spec,shine)*occ+.025*(grain-.5);
   c+=vec3(.88,.44,.27)*(1.-smoothstep(.0,.15,amount));
   gl_FragColor=vec4(c,1.);
  }`,
  })
  if (geo.attributes.atlas) return bake(renderer, geo, uniforms, material, sun)
  const group = new T.Group()
  const prepass = new T.Mesh(geo, mask)
  prepass.renderOrder = -1
  group.add(prepass, new T.Mesh(geo, material))
  return group
}

// Select particles in proportion to triangle area to avoid clumps at petal seams.
export function dust(geo, uniforms, count) {
  const rand = random(4093),
    index = geo.index.array
  let a = new T.Vector3(),
    b = a.clone(),
    c = a.clone(),
    tri = new T.Triangle(a, b, c)
  const pos = geo.attributes.position,
    colors = geo.attributes.tint
  const cumulative = new Float32Array(index.length / 3)
  let total = 0
  for (let i = 0; i < index.length; i += 3) {
    tri.setFromAttributeAndIndices(pos, index[i], index[i + 1], index[i + 2])
    total += tri.getArea()
    cumulative[i / 3] = total
  }
  let points = [],
    tints = [],
    seeds = []
  const point = new T.Vector3()
  for (let i = 0, face = 0; i < count; i++) {
    const target = ((i + rand()) / count) * total
    while (cumulative[face] < target) face++
    let k = face * 3
    tri.setFromAttributeAndIndices(pos, index[k], index[k + 1], index[k + 2])
    const u = Math.sqrt(rand()),
      w = rand() * u
    point
      .copy(a)
      .multiplyScalar(1 - u)
      .addScaledVector(b, u - w)
      .addScaledVector(c, w)
    points.push(...point.toArray())
    tints.push(...point.fromBufferAttribute(colors, index[k]).toArray())
    seeds.push(rand(), rand(), rand())
  }
  const geom = new T.BufferGeometry()
  geom.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geom.setAttribute('tint', new T.Float32BufferAttribute(tints, 3))
  geom.setAttribute('seed', new T.Float32BufferAttribute(seeds, 3))
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader:
      common +
      `
 attribute vec3 seed,tint;
 uniform vec3 guide;
 uniform float density;
 varying vec4 ink;
 void main(){
  float w=wave(position);
  float f=1.-smoothstep(-1.66,.12,w+.68*(seed.y-.5));
  float a=seed.x*6.283+f*3.+sin(fract(clock/24.)*12.56637061436+position.y)*.4;
  vec3 p=position;
  p.xz+=vec2(cos(a),sin(a))*f*(.16+4.9*seed.y*seed.y);
  p.y+=f*(seed.z*3.9-1.4)+sin(a*3.+fract(clock/24.)*25.1327412287)*f*.24;
  float stream=smoothstep(.34,.76,seed.x)*smoothstep(.18,1.,f);
  p=mix(p,guide+vec3(sin(a),cos(a*4.),sin(a*3.))*seed.z*.34,stream*.96);
  float alpha=smoothstep(-2.22,-.8,w)*(1.-smoothstep(.01,.43,w));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  gl_PointSize=density*mix(.75,3.12,seed.z)*14./gl_Position.w;
  vec3 color=mix(tint,vec3(1.,.78,.84),seed.x*.54);
  ink=vec4(mix(color,vec3(.39,.77,1.),stream),alpha*(.33+.57*seed.z)*(1.-.6*stream));
 }`,
    fragmentShader: `
 varying vec4 ink;
 void main(){
  float d=length(gl_PointCoord-.5);
  gl_FragColor=vec4(ink.rgb,ink.a*(1.-smoothstep(.12,.5,d)));
 }`,
  })
  return new T.Points(geom, mat)
}
export function motes(uniforms) {
  const rand = random(869),
    pts = []
  for (let i = 0; i < 1620; i++) pts.push(rand(), rand(), rand())
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader: `
 uniform float clock,density;
 varying float sparkle,brightness;
 void main(){
   float a=position.x*6.283, r=.4+pow(position.y,1.7)*4.95;
   float t=fract(clock/24.)*6.28318530718;
   vec3 p=vec3(r*cos(a)+.24*sin(t*2.+a*8.),6.6*(position.z-.5)+.24*sin(t+a*5.),r*sin(a));
   float phase=sin(624.8*a+7.*t)*.5+.5;
   sparkle=step(.968,fract(a*35.));
   brightness=(.24+.92*pow(phase,3.))*(1.-smoothstep(2.4,5.55,r));
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   gl_PointSize=density*(sparkle>.5?12.+8.*phase:1.1+3.3*fract(a*67.))*14./gl_Position.w;
 }`,
    fragmentShader: `
 varying float sparkle,brightness;
 void main(){
  vec2 p=abs(gl_PointCoord-.5)*2.;
  float a=exp(-dot(p,p)*4.);
  if(sparkle>.5) a=exp(-length(p)*6.)+exp(-min(p.x,p.y)*34.)*max(0.,1.-length(p));
  gl_FragColor=vec4(1.,.69,.76,a*brightness);
 }`,
  })
  const mesh = new T.Points(geo, mat)
  mesh.frustumCulled = false
  return mesh
}

// Software WebGL doesn't benefit from early depth rejection. Shade each
// chart once there, retaining geometry, camera, particles and grazing light.
function bake(renderer, geo, uniforms, source, camera) {
  const [width, height] = geo.userData.size
  const size = { value: new T.Vector2(width, height) }
  const atlas = new T.WebGLRenderTarget(width, height, { depthBuffer: false })
  const baker = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { ...source.uniforms, size },
    vertexShader: `
   attribute vec4 chart,atlas;
   attribute vec3 tint;
   varying vec4 uvInfo;
   varying vec3 P,N,base;
   uniform vec2 size;
   void main(){
    uvInfo=chart;P=position;N=normal;base=tint;
    gl_Position=vec4(2.*atlas.xy/size-1.,0.,1.);
   }`,
    fragmentShader: source.fragmentShader.replace(
      'normalize(cameraPosition-P)',
      'normalize(vec3(P.x, id<5.5?P.y-.49:.03,P.z))',
    ),
  })
  renderer.setRenderTarget(atlas)
  renderer.render(new T.Mesh(geo, baker), camera)
  renderer.setRenderTarget(null)
  baker.dispose()
  const mat = new T.ShaderMaterial({
    uniforms: { ...uniforms, size, sheet: { value: atlas.texture } },
    side: T.DoubleSide,
    vertexShader:
      common +
      `
    attribute vec4 atlas;
    uniform vec2 size;
    varying vec2 st;
    varying float rim,arrival;
    void main(){
     st=atlas.zw/size;
     vec3 eye=normalize(cameraPosition-position);
     rim=.115*pow(1.-abs(dot(normal,eye)),3.);
     arrival=wave(position);
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:
      common +
      `
    uniform sampler2D sheet;
    varying vec2 st;
    varying float rim,arrival;
    void main(){
     vec3 c=texture2D(sheet,st).rgb+rim-.014;
     if(progress<.93){
       float amount=arrival+.25*(hash(gl_FragCoord.xy)-.5);
       if(amount<0.)discard;
       c+=vec3(.88,.44,.27)*(1.-smoothstep(.0,.15,amount));
     }
     gl_FragColor=vec4(c,1.);
    }`,
  })
  return new T.Mesh(geo, mat)
}
