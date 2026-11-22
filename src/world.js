import * as T from 'three';
import {
  track,
  onRoad,
  newFrame,
  pickupSlots,
  jumps,
  loop,
  gapAt,
  pickupSpacing,
} from './track.js';
import { createScenery } from './scenery.js';
import { createStuntGates } from './stunt-gates.js';
import skyUrl from '../public/assets/choir-rift.webp';
import cloudUrl from '../public/assets/cloud-sea.webp';

const commonVertex = `varying vec2 vUv; varying float depth;
void main(){vUv=uv; vec4 view=modelViewMatrix*vec4(position,1.);depth=-view.z;gl_Position=projectionMatrix*view;}`;
const roadFrag = `varying vec2 vUv;varying float depth;
uniform vec3 sites[${pickupSlots.length}];
uniform float siteSpacing;
float hash(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.545);}
float stroke(float v,float w){return 1.-smoothstep(w,w+fwidth(v),abs(v));}
float band(float v,float period,float w){return stroke((fract(v/period+.5)-.5)*period,w);}
void main(){
float x=vUv.x,z=vUv.y,ax=abs(x);
float side=step(0.,x);vec3 neon=mix(vec3(1.,.018,.24),vec3(.012,.91,.86),side);
float panel=floor((x+10.)/4.);float z2=z+mod(panel,2.)*3.;
float section=floor(z2/12.);float rn=hash(vec2(panel,section));
float grain=(hash(floor(vec2(x*75.,z*65.)))-.5)*.012/(1.+depth*.012);
vec3 col=mix(vec3(.019,.022,.036),vec3(.028,.031,.049),rn);
float brushed=hash(floor(vec2(x*92.,z*.7)))*.008;
col+=vec3(.007,.008,.014)*(1.-smoothstep(0.,240.,depth)) + grain*.46 + brushed;
float ripple=.4+.6*hash(vec2(floor(x*13.),floor(z*.7)));
float railReflection=pow(ax/10.,4.)*(.3+ripple*.7);
col+=neon*railReflection*.105;
float sheen=pow(.5+.5*sin(z*.11+sin(x*1.2)),5.)*.018;
col+=vec3(.98,.37,.68)*sheen;
float cut=stroke(ax-7.46,.042)*step(.16,fract(z/18.));col*=1.-cut*.83;
float bolt=stroke(abs(mod(x+10.,4.)-2.)-1.82,.039)*stroke(abs(mod(z2,12.)-6.)-5.76,.10);
col=mix(col,vec3(.135,.145,.17),bolt*.82);
float lid=band(x+10.,4.,.017)+band(z2,12.,.026);col*=1.-.57*min(lid,1.);
float inset=(1.-smoothstep(.022,.052,abs(abs(mod(z2,12.)-6.)-5.85)))*.35;
col+=inset*.065;
float edge=clamp((ax-6.6)/3.4,0.,1.);col+=neon*edge*edge*(.042+.047*pow(sin(z*.48)*.5+.5,2.));
float marker=stroke(ax-3.32,.047)*step(.67,fract(z/15.));col=mix(col,vec3(.37,.40,.49),marker*.75);
float lip=stroke(ax-8.64,.055);col+=vec3(.32,.32,.39)*lip;
float pace=stroke(ax-8.95,.105)*step(.51,fract(z/6.));col+=neon*pace*.9;
float grid=step(24.,z)*step(z,55.)*stroke(abs(mod(x+1.7,5.)-2.5)-.9,.04)*step(.72,fract(z/9.));
col+=grid*vec3(.30,.30,.26);
float finish=step(57.1,z)*step(z,58.3)*mod(floor((x+10.)*1.65)+floor((z-57.1)*1.66),2.);
col=mix(col,vec3(.62,.63,.67),finish*.88);
// Markings share the asphalt triangles, even where banking changes under a pad.
int site=int(clamp(floor((z-sites[0].x)/siteSpacing+.5),0.,float(${pickupSlots.length - 1})));
vec3 mark=sites[site];vec2 local=vec2(x-mark.y,z-mark.x);
if(mark.z<.5){
  float bounds=(1.-smoothstep(1.75,1.9,abs(local.x)))*(1.-smoothstep(3.88,4.,abs(local.y)));
  float phase=fract((local.y+4.)*.43+abs(local.x)*.23);
  float arrow=smoothstep(.16,.22,phase)*(1.-smoothstep(.62,.68,phase));
  col=mix(col,vec3(.045,1.19,1.55),bounds*(.10+.90*arrow));
}else if(mark.z<2.5){
  float outline=stroke(abs(local.x)+abs(local.y)*.77-1.3,.055);
  vec3 color=mark.z<1.5?vec3(1.6,.07,.34):vec3(.03,1.2,.69);
  col+=color*outline*.78;
}
// Painted launch chevrons converge on the airborne gate's lane.
${jumps
  .map(
    (j) => `{
  float toLip=${j.start.toFixed(3)}-z;
  if(toLip>=0.0 && toLip<52.0){
    float xLane=x-(${j.lane.toFixed(3)});
    float ink=stroke(mod(toLip-abs(xLane)*.36+3.,6.)-3.,.19);
    float lane=(1.-smoothstep(1.55,1.75,abs(xLane)))*ink;
    float hazard=step(7.5,ax)*step(.5,fract((toLip+x*.5)/4.));
    float lip=1.-smoothstep(.30,.48,toLip);
    col+=vec3(1.05,.32,1.5)*(lane*.94+hazard*.47+lip*.6)*min(1.,(52.-toLip)*.15);
  }
}`,
  )
  .join('')}
float crown=z-${loop.crown.toFixed(3)}, conduit=x-${loop.lane.toFixed(2)};
if(abs(crown)<48. && abs(conduit)<2.8){
  float taper=(1.-smoothstep(36.,48.,abs(crown)));
  float bars=stroke(mod(crown-abs(conduit)*.48+2.4,4.8)-2.4,.19);
  float trim=stroke(abs(conduit)-2.45,.095);
  col+=vec3(1.75,.89,.085)*(bars*.78+trim+.07)*taper;
}
col=mix(col,vec3(.21,.15,.29),smoothstep(96.,675.,depth)*.79);
gl_FragColor=vec4(col,1.);
}`;
function ribbon(section, mat, step = 3) {
  const n = Math.ceil(track.length / step),
    v = [],
    uv = [],
    idx = [],
    f = newFrame(),
    p = new T.Vector3();
  const cuts = Array.from({ length: n + 1 }, (_, i) => (i * track.length) / n)
    .concat(jumps.flatMap((j) => [j.start, j.end]))
    .sort((a, b) => a - b);
  for (let i = 0; i < cuts.length; i++) {
    const s = cuts[i];
    const deck = i + 1 < cuts.length && !gapAt((s + cuts[i + 1]) / 2);
    track.frame(s, f);
    for (let k = 0; k < section.length; k++) {
      const [x, h] = section[k];
      onRoad(f, x, h, p);
      v.push(p.x, p.y, p.z);
      uv.push(x, s);
      if (deck && k < section.length - 1) {
        const a = i * section.length + k,
          b = a + section.length;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return new T.Mesh(g, mat);
}
function makeRoad(scene) {
  scene.add(
    ribbon(
      [
        [-10, 0],
        [10, 0],
      ],
      new T.ShaderMaterial({
        uniforms: {
          sites: {
            value: pickupSlots.map(
              (site) =>
                new T.Vector3(
                  site.s,
                  site.x,
                  ['pad', 'weapon', 'shield', 'empty'].indexOf(site.type),
                ),
            ),
          },
          siteSpacing: { value: pickupSpacing },
        },
        vertexShader: commonVertex,
        fragmentShader: roadFrag,
        side: T.DoubleSide,
      }),
    ),
  );
  const steel = new T.MeshStandardMaterial({
    color: 0x555069,
    roughness: 0.67,
    metalness: 0.42,
    side: T.DoubleSide,
  });
  const beams = new T.MeshStandardMaterial({
    color: 0x343548,
    roughness: 0.58,
    metalness: 0.24,
    side: T.DoubleSide,
  });
  for (const side of [-1, 1]) {
    const a = (x) => side * x;
    scene.add(
      ribbon(
        [
          [a(9.6), 0.005],
          [a(9.94), 0.5],
          [a(10.45), 0.5],
          [a(10.55), -0.35],
          [a(9.9), -0.75],
        ],
        steel,
      ),
    );
    scene.add(
      ribbon(
        [
          [a(10.1), -0.45],
          [a(10), -1.18],
          [a(8.5), -1.85],
          [a(7.8), -1.85],
        ],
        beams,
        5,
      ),
    );
    const glow = new T.MeshBasicMaterial({
      color: new T.Color(
        ...(side < 0 ? [2.65, 0.035, 0.41] : [0.015, 1.86, 1.7]),
      ),
      side: T.DoubleSide,
      toneMapped: false,
    });
    scene.add(
      ribbon(
        [
          [a(9.68), 0.19],
          [a(9.85), 0.44],
          [a(10.01), 0.515],
        ],
        glow,
      ),
    );
    scene.add(
      ribbon(
        [
          [a(10.555), -0.03],
          [a(10.55), -0.105],
        ],
        glow,
        5,
      ),
    );
  }
}
function makeSky(scene) {
  const skytex = new T.TextureLoader().load(skyUrl, (tex) => {
    tex.mapping = T.EquirectangularReflectionMapping;
    scene.environment = tex;
    scene.environmentIntensity = 0.86;
  });
  skytex.colorSpace = T.SRGBColorSpace;
  skytex.minFilter = T.LinearFilter;
  skytex.generateMipmaps = false;
  const clouds = new T.TextureLoader().load(cloudUrl);
  clouds.colorSpace = T.SRGBColorSpace;
  clouds.wrapS = clouds.wrapT = T.MirroredRepeatWrapping;
  clouds.anisotropy = 4;
  const sky = new T.Mesh(
    new T.SphereGeometry(1800, 36, 18),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        viewSky: { value: skytex },
        cloudSea: { value: clouds },
        clock: { value: 0 },
      },
      vertexShader: `varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 dir;uniform sampler2D viewSky;uniform sampler2D cloudSea;uniform float clock;
    void main(){vec3 d=normalize(dir);float a=atan(d.x,-d.z);float x=.5+a/2.02;
    if(a>1.01)x=mix(1.,.24,(a-1.01)/2.13159265); if(a< -1.01)x=mix(0.,.24,(-a-1.01)/2.13159265);
    float lat=asin(d.y);float y=clamp(.31+lat*2.03,.002,.998);
    vec3 col=texture2D(viewSky,vec2(x,y)).rgb;
    col=mix(col,vec3(.065,.055,.12),smoothstep(.52,1.28,lat));
    vec2 plane=cameraPosition.xz+d.xz*((cameraPosition.y+112.)/max(.025,-d.y));
    vec2 uv=plane/550.+vec2(clock*.00019,-clock*.00008);
    vec3 clouds=texture2D(cloudSea,uv).rgb;
    clouds=mix(clouds,vec3(.26,.18,.35),.23+smoothstep(300.,1500.,length(plane-cameraPosition.xz))*.49);
    col=mix(col,clouds,1.-smoothstep(-.22,-.067,lat));
    gl_FragColor=vec4(col,1.);}`,
    }),
  );
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  scene.add(sky);
  return sky;
}
export function makeWorld(scene) {
  scene.fog = new T.FogExp2(0xa58ba8, 0.0028);
  const sky = makeSky(scene);
  const hemi = new T.HemisphereLight(0xf5eaff, 0x71617e, 1.23);
  scene.add(hemi);
  const key = new T.DirectionalLight(0xffe2ce, 2.55);
  key.position.set(-80, 100, -40);
  scene.add(key);
  const rim = new T.DirectionalLight(0x86baff, 1.55);
  rim.position.set(80, 38, 80);
  scene.add(rim);
  makeRoad(scene);
  createScenery(scene, track);
  createStuntGates(scene, track, jumps, loop);
  return sky;
}

const quadVertex = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
export function makeRenderer(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.setClearColor(0x232035);
  const linearHDR = renderer.extensions.has('EXT_color_buffer_float');
  const opts = {
    type: linearHDR ? T.HalfFloatType : T.UnsignedByteType,
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
  };
  const full = new T.WebGLRenderTarget(1, 1, opts),
    small = new T.WebGLRenderTarget(1, 1, { ...opts, depthBuffer: false }),
    blur = small.clone();
  full.samples = Math.min(4, renderer.capabilities.maxSamples);
  const post = new T.Scene(),
    cam = new T.Camera(),
    quad = new T.Mesh(new T.PlaneGeometry(2, 2));
  post.add(quad);
  const mat = (fragmentShader, uniforms) =>
    new T.ShaderMaterial({
      vertexShader: quadVertex,
      fragmentShader,
      uniforms,
      depthTest: false,
      depthWrite: false,
    });
  const bloom = mat(
    `varying vec2 vUv;uniform sampler2D tex;uniform vec2 delta;uniform float extract;
    vec3 get(vec2 v){vec3 c=texture2D(tex,v).rgb;float b=max(c.r,max(c.g,c.b));return c*mix(1.,smoothstep(.74,1.40,b),extract);}
    void main(){vec3 c=get(vUv)*.227027;c+=(get(vUv+delta*1.384615)+get(vUv-delta*1.384615))*.316216;c+=(get(vUv+delta*3.230769)+get(vUv-delta*3.230769))*.070270;gl_FragColor=vec4(c,1.);}`,
    {
      tex: { value: null },
      delta: { value: new T.Vector2() },
      extract: { value: 1 },
    },
  );
  const finish = mat(
    `varying vec2 vUv;uniform sampler2D tex;uniform sampler2D bloom;uniform float rush;
    void main(){vec2 d=vUv-vec2(.5,.49);float r=dot(d,d);vec2 v=d*r*rush*.086;
    vec3 c=texture2D(tex,vUv).rgb*.44+texture2D(tex,vUv-v*.32).rgb*.26+texture2D(tex,vUv-v*.66).rgb*.18+texture2D(tex,vUv-v).rgb*.12;
    c+=texture2D(bloom,vUv).rgb*.42;
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    }`,
    {
      tex: { value: full.texture },
      bloom: { value: blur.texture },
      rush: { value: 0 },
    },
  );
  let width,
    height,
    ratio = 1,
    limit = Math.min(devicePixelRatio, 1.55);
  function resize(camera) {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    ratio = Math.min(limit, Math.sqrt(1850000 / (width * height)));
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    full.setSize(
      Math.max(1, Math.round(width * ratio)),
      Math.max(1, Math.round(height * ratio)),
    );
    small.setSize(Math.ceil(full.width / 4), Math.ceil(full.height / 4));
    blur.setSize(small.width, small.height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  function draw(scene, camera, rush) {
    renderer.setRenderTarget(full);
    renderer.render(scene, camera);
    quad.material = bloom;
    bloom.uniforms.tex.value = full.texture;
    bloom.uniforms.extract.value = 1;
    bloom.uniforms.delta.value.set(1.5 / small.width, 0);
    renderer.setRenderTarget(small);
    renderer.render(post, cam);
    bloom.uniforms.tex.value = small.texture;
    bloom.uniforms.extract.value = 0;
    bloom.uniforms.delta.value.set(0, 1.5 / small.height);
    renderer.setRenderTarget(blur);
    renderer.render(post, cam);
    quad.material = finish;
    finish.uniforms.rush.value = rush;
    renderer.setRenderTarget(null);
    renderer.render(post, cam);
  }
  return {
    resize,
    draw,
    reduce(camera) {
      if (limit > 0.72) {
        limit = Math.max(0.72, limit * 0.83);
        resize(camera);
      }
    },
  };
}
