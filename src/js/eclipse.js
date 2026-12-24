import * as T from "../vendor/three.module.min.js";
import { GLTFLoader } from "../vendor/loaders/GLTFLoader.js";
import { RoomEnvironment } from "../vendor/environments/RoomEnvironment.js";

async function mount(layer) {
  if (!layer) return;
  if (document.body.getAttribute("data-quality-tier") === "SAFE_2D") return;

  const { scene } = await new GLTFLoader().loadAsync(
    new URL("../../assets/models/eclipse.glb", import.meta.url).href
  );

  // Acabamento fosco-acetinado fiel ao modelo Hi3D (sem aspecto plástico espelhado)
  scene.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((mat) => {
      if (!mat) return;
      if (mat.name === "VisorEmissive") {
        mat.emissiveIntensity = 2.6;
      } else if (mat.name === "PalmEmissive") {
        mat.emissiveIntensity = 1.35;
      } else if ("envMapIntensity" in mat) {
        mat.envMapIntensity = 0.72;
      }
      mat.needsUpdate = true;
    });
  });

  const bone = (name) => scene.getObjectByName(name);
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = "eclipse-model";

  // Câmera ortográfica ajustada para busto anatômico (cintura até acima da cabeça)
  const camera = new T.OrthographicCamera(-3.2, 3.2, 2.25, -2.55, 0.1, 30);
  camera.position.set(0.05, -0.05, 10);

  const room = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(room);
  room.dispose();
  pmrem.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.74;

  function addDirectional(color, power, x, y, z) {
    const source = new T.DirectionalLight(color, power);
    source.position.set(x, y, z);
    scene.add(source);
    return source;
  }

  // Luz neutra de estúdio superior + preenchimento frontal suave para detalhar cabos/pescoço + recorte cidade
  addDirectional(0xf2f6fc, 2.1, 1.8, 7.0, 5.5);
  addDirectional(0xd6e4f7, 0.9, -1.2, -0.5, 6.0);
  addDirectional(0x6bb8ff, 1.15, -4.5, 1.8, 2.2);
  addDirectional(0xffad66, 1.25, 4.2, 2.4, -4.0);

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const pointer = new T.Vector2();
  const base = bone("Base");
  const head = bone("Head");
  const thorax = bone("Thorax");
  const liftShoulder = bone("LiftShoulder");
  const liftElbow = bone("LiftElbow");
  const liftWrist = bone("LiftWrist");
  const restShoulder = bone("RestShoulder");

  // Posiciona o busto à direita com leve giro para mostrar volume anatômico 3/4
  base.position.set(1.26, -2.52, 0);
  base.rotation.set(0, -0.26, 0);

  const surface = document.createElement("canvas");
  surface.width = surface.height = 128;
  const ctx = surface.getContext("2d");
  const falloff = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [stop, alpha] of [[0, 1], [0.14, 0.55], [0.42, 0.14], [1, 0]]) {
    falloff.addColorStop(stop, "rgba(255,255,255," + alpha + ")");
  }
  ctx.fillStyle = falloff;
  ctx.fillRect(0, 0, 128, 128);
  const halo = new T.CanvasTexture(surface);

  function addFlare(parent, color, pos, width, height) {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        color,
        blending: T.AdditiveBlending,
        depthWrite: false,
        transparent: true
      })
    );
    sprite.position.set(...pos);
    sprite.scale.set(width, height, 1);
    parent.add(sprite);
    return sprite.material;
  }

  // Halo estreito no visor em V âmbar posicionado à frente da fenda para ficar sempre nítido
  const visorFlare = addFlare(head, 0xff9a38, [0, 0.51, 0.62], 0.94, 0.18);
  const palmFlare = addFlare(liftWrist, 0x00e5ff, [-0.04, 0.08, 0.16], 0.58, 0.28);

  // Grupo projetor 3D ancorado exatamente no centro da palma aberta horizontal
  const emitterGroup = new T.Group();
  emitterGroup.position.set(-0.04, 0.075, 0.16);
  liftWrist.add(emitterGroup);

  const ringMat = new T.MeshBasicMaterial({
    color: 0x00e5ff,
    transparent: true,
    opacity: 0.68,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide
  });
  const emitterRing = new T.Mesh(new T.RingGeometry(0.09, 0.14, 32), ringMat);
  emitterRing.rotation.x = -Math.PI / 2;
  emitterGroup.add(emitterRing);

  const beamMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uBoost: { value: 0 }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uBoost;
      varying vec2 vUv;
      void main() {
        float rays = 0.72 + 0.28 * sin(vUv.x * 32.0 + uTime * 2.0);
        float vertical = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.36, vUv.y);
        float coreBeam = (0.14 + uBoost * 0.14) * vertical * rays;
        vec3 col = mix(vec3(0.0, 0.9, 1.0), vec3(0.08, 0.47, 1.0), vUv.y);
        gl_FragColor = vec4(col, coreBeam);
      }
    `
  });
  const beamMesh = new T.Mesh(new T.CylinderGeometry(0.76, 0.1, 1.32, 32, 1, true), beamMat);
  beamMesh.position.set(0, 0.66, 0);
  beamMesh.renderOrder = 2;
  emitterGroup.add(beamMesh);

  // Reflexo ciano controlado na palma e nos dedos (sem lavar o tórax)
  const palmLight = new T.PointLight(0x00e5ff, 2.6, 3.2, 1.7);
  palmLight.position.set(0, 0.45, 0.18);
  emitterGroup.add(palmLight);

  // Âncora do cérebro 3D flutuando diretamente acima da palma em concha
  const brainAnchor = new T.Object3D();
  brainAnchor.position.set(-0.06, 1.02, 0.04);
  emitterGroup.add(brainAnchor);

  const restThoraxY = thorax.position.y;
  const fingers = scene.getObjectsByProperty("isBone", true).filter((b) => b.name.includes("Finger"));
  const brainHotspot = document.querySelector("#brain-hotspot");
  const brainLayer = document.querySelector("#brain-layer");

  const tmpQuat = new T.Quaternion();
  const projVec = new T.Vector3();

  let visible = false;
  let lost = false;
  let frame = 0;
  let last = -100;
  let dirty = true;
  let boostSmooth = 0;
  let smoothPtrX = 0;
  let smoothPtrY = 0;

  function render(now) {
    frame = 0;
    if (document.body.getAttribute("data-quality-tier") === "SAFE_2D") return;
    if (!visible || document.hidden || lost || document.body.dataset.sceneState === "section") return;
    if (!reduced.matches) frame = requestAnimationFrame(render);
    if (!dirty && now - last < 30) return;
    last = now;
    dirty = false;

    const t = reduced.matches ? 0 : now * 0.001;
    const breath = Math.sin(t * 1.55);
    const active = Boolean(
      (brainHotspot && brainHotspot.matches(":hover,:focus-visible")) ||
      (brainLayer && brainLayer.classList.contains("is-primed")) ||
      document.body.dataset.sceneState === "open"
    );
    boostSmooth += ((active ? 1 : 0) - boostSmooth) * (t ? 0.12 : 1);

    smoothPtrX += (pointer.x - smoothPtrX) * (t ? 0.09 : 1);
    smoothPtrY += (pointer.y - smoothPtrY) * (t ? 0.09 : 1);

    // Cabeça acompanha suavemente o cursor, olhando em direção ao cérebro
    head.rotation.order = "YXZ";
    const targetHeadY = -0.22 + (t ? smoothPtrX * 0.22 : 0);
    const targetHeadX = 0.02 + (t ? smoothPtrY * 0.14 : 0);
    head.rotation.y += (targetHeadY - head.rotation.y) * (t ? 0.14 : 1);
    head.rotation.x += (targetHeadX - head.rotation.x) * (t ? 0.14 : 1);

    thorax.position.y = restThoraxY + 0.022 * breath;
    restShoulder.rotation.x = 0.02 * breath;

    // Ombro e antebraço em postura natural segurando o holograma à frente/esquerda
    liftShoulder.rotation.set(-0.06, 0.02, -0.06 + 0.008 * breath);
    liftElbow.rotation.set(-0.04, 0.02, -0.04 - boostSmooth * 0.04 + 0.01 * Math.sin(t * 1.15));
    liftWrist.rotation.set(0.04, 0.02, 0.02 + 0.015 * Math.sin(t * 1.25));

    for (const f of fingers) {
      const idx = Number(f.name.at(-3)) || 0;
      const isLift = f.name.startsWith("Lift");
      f.rotation.x = (isLift ? -0.03 - boostSmooth * 0.04 : 0) + 0.024 * Math.sin(t * 1.7 + idx * 0.6);
    }

    palmLight.intensity = 2.6 + boostSmooth * 3.8 + 0.3 * breath;
    visorFlare.opacity = 0.68 + 0.12 * breath + boostSmooth * 0.14;
    palmFlare.opacity = 0.56 + boostSmooth * 0.26 + 0.12 * Math.sin(2.2 * t);
    ringMat.opacity = 0.64 + boostSmooth * 0.24;
    beamMat.uniforms.uTime.value = t;
    beamMat.uniforms.uBoost.value = boostSmooth;

    scene.updateMatrixWorld(true);
    liftWrist.getWorldQuaternion(tmpQuat);
    emitterGroup.quaternion.copy(tmpQuat).invert();
    emitterGroup.updateMatrixWorld(true);

    if (brainLayer) {
      brainAnchor.getWorldPosition(projVec);
      projVec.project(camera);
      const normX = projVec.x * 0.5 + 0.5;
      const normY = -projVec.y * 0.5 + 0.5;
      if (isFinite(normX) && isFinite(normY) && normX > 0.12 && normX < 0.72 && normY > 0.14 && normY < 0.78) {
        brainLayer.style.left = (normX * 100).toFixed(2) + "%";
        brainLayer.style.top = (normY * 100).toFixed(2) + "%";
      }
    }

    renderer.render(scene, camera);
    layer.classList.add("has-eclipse");
  }

  function refresh() {
    dirty = true;
    if (!frame) frame = requestAnimationFrame(render);
  }

  addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType === "touch") return;
      pointer.set((2 * e.clientX) / innerWidth - 1, (2 * e.clientY) / innerHeight - 1);
    },
    { passive: true }
  );
  document.addEventListener("pointerleave", () => pointer.set(0, 0));

  canvas.addEventListener("webglcontextlost", () => {
    lost = true;
    layer.classList.remove("has-eclipse");
  });
  canvas.addEventListener("webglcontextrestored", () => {
    lost = false;
    refresh();
  });
  document.addEventListener("visibilitychange", refresh);
  reduced.addEventListener("change", refresh);
  new MutationObserver(refresh).observe(document.body, {
    attributes: true,
    attributeFilter: ["data-scene-state", "data-quality-tier"]
  });

  if (brainHotspot) {
    brainHotspot.addEventListener("mouseenter", refresh);
    brainHotspot.addEventListener("mouseleave", refresh);
    brainHotspot.addEventListener("focus", refresh);
    brainHotspot.addEventListener("blur", refresh);
  }

  new ResizeObserver(() => {
    const tier = document.body.getAttribute("data-quality-tier");
    renderer.setPixelRatio(Math.min(devicePixelRatio, tier === "BALANCED" ? 1.25 : 1.6));
    renderer.setSize(layer.clientWidth || 820, layer.clientHeight || 615, false);
    refresh();
  }).observe(layer);

  new IntersectionObserver(([entry]) => {
    visible = Boolean(entry && entry.isIntersecting);
    refresh();
  }).observe(layer);

  layer.append(canvas);
  refresh();
}

const intro = document.querySelector("#intro-portal");
function start() {
  if (intro && !intro.hidden) return;
  observer.disconnect();
  mount(document.querySelector("#robot-character-layer")).catch((err) => {
    window.__eclipseGlbFailed = true;
    window.dispatchEvent(new CustomEvent("eclipse:fallback"));
    console.warn("Eclipse 3D fallback:", err);
  });
}

const observer = new MutationObserver(start);
if (intro) observer.observe(intro, { attributes: true, attributeFilter: ["hidden"] });
start();
