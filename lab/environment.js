import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const palettes = {
  alpine: {},
  desert: {
    Meadow: 0xdcb775,
    Pasture: 0xf1ce8d,
    Moss: 0xbb954f,
    Alpine: 0xb7754c,
    Scree: 0xb36540,
    Granite: 0x9d4932,
    Snow: 0xe09461,
    Trail: 0x915338,
  },
  snow: {
    Meadow: 0xdbe9f7,
    Pasture: 0xffffff,
    Moss: 0xaccedd,
    Alpine: 0xaac5db,
    Oak: 0x7ca6ac,
    Gold: 0x9bb5bd,
    Copper: 0x578398,
    Clay: 0x718fb0,
    Trail: 0x5a748c,
  },
  tropical: {
    Meadow: 0x69b55e,
    Pasture: 0x97d252,
    Moss: 0x107556,
    Alpine: 0x367854,
    Snow: 0x41955a,
    Oak: 0x33bf5c,
    Gold: 0xadd53c,
    Copper: 0x4eab45,
  },
};
const trees = new Set(["Pine", "Spruce", "Oak", "Copper", "Gold", "Tips"]);
function plants(scene, matrices, desert) {
  const pieces = [];
  if (desert) {
    pieces.push(
      new T.CylinderGeometry(0.085, 0.115, 1.05, 8).translate(0, 0.49, 0),
    );
    for (const s of [-1, 1])
      pieces.push(
        new T.BoxGeometry(0.27, 0.115, 0.105).translate(0.14 * s, 0.4, 0),
        new T.CylinderGeometry(0.056, 0.065, 0.36, 7).translate(
          0.22 * s,
          0.57,
          0,
        ),
      );
  } else {
    for (let i = 0; i < 8; i++) {
      const leaf = new T.OctahedronGeometry(1)
        .scale(0.144, 0.065, 0.45)
        .rotateX(0.4)
        .translate(0, 1.08, 0.33)
        .rotateY((i * Math.PI) / 4);
      pieces.push(leaf);
    }
  }
  const geo = mergeGeometries(
    pieces.map((g) => (g.index ? g.toNonIndexed() : g)),
  );
  const batch = new T.InstancedMesh(
    geo,
    new T.MeshStandardMaterial({ color: desert ? 0x548043 : 0x47ab45 }),
    matrices.length,
  );
  matrices.forEach((m, i) => batch.setMatrixAt(i, m));
  batch.castShadow = true;
  scene.add(batch);
  return batch;
}

export function environment(scene, renderer, camera, sun, sky, batches) {
  const mats = new Map(),
    wind = { value: 0 },
    time = { value: 0 };
  const trunks = batches.filter(
    (b) => b.material.name === "Wood" && b.count > 50,
  );
  const matrices = trunks.flatMap((b) =>
    Array.from({ length: b.count }, (_, i) => {
      const m = new T.Matrix4();
      b.getMatrixAt(i, m);
      return m;
    }),
  );
  const cactus = plants(scene, matrices, true),
    palms = plants(scene, matrices, false);
  function sway(material) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = time;
      shader.uniforms.wind = wind;
      shader.vertexShader =
        "uniform float uTime,wind;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `
      #include <begin_vertex>
      #ifdef USE_INSTANCING
        float phase = dot(instanceMatrix[3].xz, vec2(.45,.37));
        transformed.x+=max(0.,position.y-.25)*wind*(sin(phase+uTime*1.6)+.33*sin(phase*2.+uTime*3.2));
      #endif`,
        );
    };
  }
  const reflection = new T.WebGLRenderTarget(384, 384);
  const reflected = camera.clone(),
    clip = new T.Plane(new T.Vector3(0, 1, 0), -0.01);
  const tint = { value: new T.Color(0x168599) },
    light = { value: 1 },
    useMirror = { value: 1 };
  const surface = new T.ShaderMaterial({
    uniforms: {
      clock: time,
      mirror: { value: reflection.texture },
      tint,
      light,
      useMirror,
    },
    vertexShader: `varying vec4 projected; varying vec3 world;
  void main(){world=(modelMatrix*vec4(position,1.)).xyz;
    projected=projectionMatrix*viewMatrix*vec4(world,1.);gl_Position=projected;}`,
    fragmentShader: `varying vec4 projected; varying vec3 world;
  uniform sampler2D mirror;uniform float clock,light,useMirror;uniform vec3 tint;
  void main(){
    vec2 uv=projected.xy/projected.w*.5+.5;
    vec2 w=world.xz;
    float a=sin(w.x*4.+w.y*8.-clock*2.2)+.45*sin(w.y*18.-clock*3.1);
    float b=sin(w.y*9.+w.x*2.+clock*1.7)+.55*cos(w.x*8.-clock);
    vec3 ray=normalize(cameraPosition-world);
    float edge=pow(1.-clamp(ray.y,0.,1.),2.);
    vec3 image=texture2D(mirror,vec2(1.-uv.x,uv.y)+.004*vec2(a,b)).rgb;
    vec3 sky=vec3(.45,.71,.88)*light;
    vec3 reflected=mix(sky,mix(sky,image,.85),useMirror);
    float sparkle=pow(max(0.,(a+b)/3.),9.);
    vec3 water=mix(tint*light*(.95+.09*a),reflected,.20+.48*edge)+sparkle*light;
    gl_FragColor=vec4(water,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
  });
  let lake;
  scene.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const m = obj.material;
    if (m.name === "Lake") {
      lake = obj;
      obj.material = surface;
      return;
    }
    if (!mats.has(m)) {
      mats.set(m, m.color.clone());
      if (trees.has(m.name) || obj === palms) sway(m);
    }
  });
  const cool = new T.Color(0x8295ff),
    warm = new T.Color(0xff9151),
    day = new T.Color(0xfff1d1);
  let lastBiome = "",
    lastShadow = -1,
    mirrorTime = -1,
    elapsed = 0;
  function animate(dt, weather, biome, hour, eco) {
    time.value += dt;
    elapsed += dt;
    wind.value = { clear: 0.045, rain: 0.09, storm: 0.17 }[weather];
    if (lastBiome !== biome) {
      lastBiome = biome;
      for (const [m, base] of mats)
        m.color.copy(base).set(palettes[biome][m.name] ?? base);
      cactus.visible = biome === "desert";
      palms.visible = biome === "tropical";
      for (const b of batches)
        if (trees.has(b.material.name))
          b.visible = !cactus.visible && !palms.visible;
      for (const b of trunks) b.visible = !cactus.visible;
      tint.value.set(
        {
          alpine: 0x087888,
          snow: 0x4887a4,
          desert: 0x2c8480,
          tropical: 0x009c9c,
        }[biome],
      );
      lastShadow = -1;
    }
    const phi = ((hour - 6) * Math.PI) / 12;
    const elevation = Math.sin(phi);
    const brightness = T.MathUtils.smoothstep(elevation, -0.17, 0.62);
    const weatherScale = { clear: 1, rain: 0.66, storm: 0.39 }[weather];
    light.value = (0.23 + 0.77 * brightness) * weatherScale;
    sky.intensity = (0.48 + 1.2 * brightness) * (0.6 + 0.4 * weatherScale);
    sun.intensity = (0.45 + 2.25 * brightness) * weatherScale;
    sun.color
      .copy(cool)
      .lerp(warm, T.MathUtils.smoothstep(elevation, -0.21, 0.1))
      .lerp(day, brightness);
    const interval = Math.floor(hour * 4);
    if (lastShadow !== interval) {
      sun.position.set(-32 * Math.cos(phi), 14 + 28 * Math.abs(elevation), 15);
      renderer.shadowMap.needsUpdate = true;
      lastShadow = interval;
    }
    for (const m of mats.keys())
      if (m.name === "Window")
        m.emissiveIntensity = 0.24 + 3 * (1 - brightness);
    // Mirror the orthographic camera in the river plane. Clip the underside of the island.
    useMirror.value = eco ? 0 : 1;
    if (!eco && elapsed - mirrorTime > 0.1) {
      mirrorTime = elapsed;
      camera.updateMatrixWorld();
      reflected.copy(camera);
      reflected.position.y *= -1;
      const forward = camera.getWorldDirection(new T.Vector3());
      forward.y *= -1;
      reflected.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
      reflected.up.y *= -1;
      reflected.lookAt(reflected.position.clone().add(forward));
      lake.visible = false;
      renderer.clippingPlanes = [clip];
      renderer.setRenderTarget(reflection);
      renderer.render(scene, reflected);
      renderer.setRenderTarget(null);
      renderer.clippingPlanes = [];
      lake.visible = true;
    }
  }
  return animate;
}
