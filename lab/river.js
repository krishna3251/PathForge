import * as T from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

// Keep the normal render path available on devices without floating point buffers.
export function finish(renderer, scene, camera, button) {
  const capable = renderer.extensions.has("EXT_color_buffer_float");
  let enabled = capable && innerWidth > 760,
    composer,
    bloom,
    grade;
  const size = new T.Vector2();
  function resize() {
    if (!composer) return;
    renderer.getSize(size);
    composer.setSize(size.x, size.y);
    bloom.setSize(Math.ceil(size.x * 0.6), Math.ceil(size.y * 0.6));
  }
  function toggle() {
    button.disabled = !capable;
    button.setAttribute("aria-pressed", String(enabled));
    if (!enabled || composer) return;
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(1);
    const samples = Math.min(4, renderer.capabilities.maxSamples);
    composer.renderTarget1.samples = samples;
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new T.Vector2(320, 180), 0.35, 0.36, 0.93);
    composer.addPass(bloom);
    grade = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, tint: { value: new T.Vector3() } },
      vertexShader:
        "varying vec2 v; void main(){ v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 tint; varying vec2 v;
    void main(){
     vec3 col=texture2D(tDiffuse,v).rgb;
     float y=dot(col,vec3(.2126,.7152,.0722));
     col=mix(vec3(y),col,1.08)*tint+vec3(.003,.006,.011)*exp(-4.*y);
     gl_FragColor=vec4(max(col,vec3(0.))*(1.04-.38*dot(v-.5,v-.5)),1.);
    }`,
    });
    composer.addPass(grade);
    composer.addPass(new OutputPass());
    resize();
  }
  toggle();
  button.onclick = () => {
    enabled = !enabled;
    toggle();
  };
  return {
    resize,
    render(night) {
      if (!enabled) return renderer.render(scene, camera);
      grade.uniforms.tint.value.set(
        night ? 0.89 : 1.06,
        1,
        night ? 1.12 : 0.96,
      );
      bloom.strength = night ? 0.58 : 0.16;
      composer.render();
    },
  };
}

export function waterfront(scene, box, lit, part, rand) {
  const uniforms = { clock: { value: 0 }, dusk: { value: 0 } };
  const water = new T.Mesh(
    new T.PlaneGeometry(1050, 1050).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: `varying vec3 p; void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `
 varying vec3 p;uniform float clock,dusk;
 float wave(vec2 q){
  return .5*sin(q.x*3.+sin(q.y*2.2-clock)+clock)+.31*sin(q.y*7.5+q.x*1.8-clock*2.)+.19*sin(q.x*8.-q.y*13.+clock*3.);
 }
 void main(){
  vec2 q=p.xz;
  vec3 v=normalize(cameraPosition-p);
  float r=wave(q);
  vec3 n=normalize(vec3(.12*r,1.,.17*wave(q.yx)));
  float f=pow(1.-clamp(dot(v,n),0.,1.),3.);
  float light=pow(max(0.,dot(reflect(-normalize(vec3(-.62,.58,.53)),n),v)),95.);
  float shore=abs(max(abs(q.x),abs(q.y))-117.);
  float glitter=pow(max(0.,cos((abs(q.x)>abs(q.y)?q.y:q.x)*.3927+r)),8.);
  vec3 sky=mix(vec3(.53,.78,.95),vec3(.025,.065,.17),dusk);
  vec3 body=mix(vec3(.026,.27,.31),vec3(.004,.032,.078),dusk);
  vec3 color=mix(body*(1.+.16*r),sky,f)+vec3(1.,.78,.47)*(light+glitter*dusk*exp(-shore*.12));
  gl_FragColor=vec4(mix(color,sky,smoothstep(260.,500.,distance(cameraPosition,p))),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`,
    }),
  );
  water.position.y = -1.15;
  scene.add(water);
  for (const side of [-1, 1]) {
    for (let i = -112; i <= 112; i += 16) {
      for (const [x, z] of [
        [side * 116, i],
        [i, side * 116],
      ]) {
        box(x, 0.62, z, 0.25, 1.25, 0.25, 0x414954);
        lit.push(part(x, 1.3, z, 0.42, 0.32, 0.42, 0xffbd6b));
      }
    }
    for (let i = -168; i <= 168; i += 16) {
      const h = 14 + rand() ** 2 * 57;
      for (const [x, z] of [
        [side * 186, i],
        [i, side * 186],
      ]) {
        box(x, h / 2 - 2, z, 15, h, 16, 0x537386);
        box(x, h - 2, z, 11, 4, 12, 0x708494);
        for (let j = 4; j < h - 3; j += 5)
          box(x, j, z, 15.15, 1.8, 16.15, 0x284259);
      }
    }
    box(0, -2, side * 208, 460, 3, 72, 0x425957);
    box(side * 208, -2, 0, 72, 3, 360, 0x425957);
  }
  // Timber landing and mooring posts below Harbour.
  for (let i = 0; i < 40; i++)
    box(-84, 0.02, 117 + i * 0.49, 5, 0.3, 0.46, 0x946244);
  for (let i = 0; i <= 5; i++)
    for (const side of [-1, 1])
      box(-84 + side * 2.5, -0.4, 117 + i * 3.8, 0.28, 2.6, 0.28, 0x58392c);
  const ferry = new T.Group();
  for (const [x, y, w, h, d, c] of [
    [0, 0, 14, 1.35, 4.6, 0x174961],
    [-1, 1, 11, 1.2, 4, 0xffecd0],
    [-1, 1.9, 9, 0.86, 3.9, 0x26435c],
    [-1, 2.45, 10, 0.28, 4.3, 0xdd5d38],
    [1, 3.3, 2, 1.45, 2.8, 0xffe8d3],
  ]) {
    const m = new T.Mesh(
      new T.BoxGeometry(w, h, d),
      new T.MeshStandardMaterial({ color: c, roughness: 0.38, metalness: 0.2 }),
    );
    m.position.set(x, y, 0);
    ferry.add(m);
  }
  scene.add(ferry);
  // Animate rain on the GPU. A single draw call covers the whole district.
  const geo = new T.BufferGeometry(),
    points = [];
  for (let i = 0; i < 14500; i++) {
    const x = rand() * 245 - 122,
      y = rand() * 50,
      z = rand() * 245 - 122;
    points.push(x, y, z, x + 0.14, y + 0.76, z);
  }
  geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  const rain = new T.LineSegments(
    geo,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `uniform float clock; void main(){
 vec3 p=position;float tip=float(gl_VertexID%2);
 p.y=mod(p.y-tip*.76-21.*clock,50.)+tip*.76;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`,
      fragmentShader: "void main(){gl_FragColor=vec4(.71,.85,1.,.37);}",
    }),
  );
  scene.add(rain);
  return (sim, night) => {
    const t = sim.time;
    uniforms.clock.value = t;
    uniforms.dusk.value = +night;
    rain.visible = sim.rain;
    ferry.position.set(
      -44 + Math.sin(t * 0.049) * 84,
      -0.87 + Math.sin(2 * t) * 0.09,
      148 + Math.cos(t * 0.049) * 6,
    );
    ferry.rotation.y = Math.atan2(
      6 * Math.sin(t * 0.049),
      84 * Math.cos(t * 0.049),
    );
    ferry.rotation.x = 0.03 * Math.sin(t * 1.9);
  };
}
