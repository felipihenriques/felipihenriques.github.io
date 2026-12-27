import * as THREE from "../vendor/three.module.min.js";

/**
 * Núcleo Cerebral Holográfico Interativo em 3D (WebGL / Three.js):
 * - Estrutura cortical anatômica (dois hemisférios, sulcos, lobos e cerebelo)
 * - Milhares de partículas luminosas adaptativas ao desempenho
 * - Impulsos elétricos viajando pelas sinapses em shader GLSL
 * - Aceleração, brilho e aumento suave de escala no hover
 */
export function mountNeuralCoreWebGL(options) {
  const opts = options || {};
  const canvas = opts.canvas;
  const hostLayer = opts.hostLayer;
  if (!canvas) {
    throw new Error("Canvas WebGL do núcleo neural não encontrado.");
  }

  let currentTier = opts.tier === "BALANCED" ? "BALANCED" : "HIGH";
  let isPaused = Boolean(opts.paused);
  let isOpen = false;
  let isHovering = false;
  let isZooming = false;
  let pointerX = 0;
  let pointerY = 0;
  let targetCamZ = 3.2;
  let pulseEnergy = 0;
  let rafId = null;
  let disposed = false;

  const renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    alpha: true,
    antialias: currentTier === "HIGH",
    powerPreference: "high-performance"
  });
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 20);
  camera.position.set(0, 0, targetCamZ);

  const brainGroup = new THREE.Group();
  brainGroup.scale.set(0.72, 0.72, 0.72);
  brainGroup.position.set(0, -0.02, 0);
  scene.add(brainGroup);

  function createHaloTexture() {
    const texCanvas = document.createElement("canvas");
    texCanvas.width = 128;
    texCanvas.height = 128;
    const g = texCanvas.getContext("2d");
    const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    grad.addColorStop(0, "rgba(255, 59, 78, 0.42)");
    grad.addColorStop(0.35, "rgba(239, 35, 60, 0.2)");
    grad.addColorStop(0.7, "rgba(180, 14, 34, 0.06)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(texCanvas);
  }

  const haloTexture = createHaloTexture();
  const coreSpriteMat = new THREE.SpriteMaterial({
    map: haloTexture,
    color: 0xff3b4e,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const coreSprite = new THREE.Sprite(coreSpriteMat);
  coreSprite.scale.set(2.0, 1.75, 1);
  brainGroup.add(coreSprite);

  // Partículas corticais em densidade 4K adaptativa
  const pointCount = currentTier === "HIGH" ? 4200 : 1850;
  const positions = new Float32Array(pointCount * 3);
  const phases = new Float32Array(pointCount);
  const sizes = new Float32Array(pointCount);
  const nodeNodesForLinks = [];

  for (let i = 0; i < pointCount; i++) {
    const hemisphere = i % 2 === 0 ? 1 : -1;
    const u = (i + 0.5) / pointCount;
    const phi = Math.acos(1 - 2 * u);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;

    const shellBias = 0.8 + 0.22 * Math.pow(Math.random(), 0.52);
    let x = Math.sin(phi) * Math.cos(theta) * 0.66 * shellBias;
    let y = Math.cos(phi) * 0.72 * shellBias;
    let z = Math.sin(phi) * Math.sin(theta) * 0.94 * shellBias;

    // Fissura longitudinal entre hemisférios + afunilamento frontal/occipital + cerebelo
    x = Math.abs(x) * hemisphere + hemisphere * 0.08;
    if (z > 0.25) {
      x *= 0.92;
      y -= 0.04;
    }
    if (y < -0.2) {
      z *= 0.84;
      y *= 0.8;
    }
    const fold = Math.sin(x * 9.0 + z * 6.0) * Math.cos(y * 7.2) * 0.052;
    x += fold;
    y += fold * 0.62;

    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    phases[i] = Math.random() * Math.PI * 2;
    sizes[i] = i % 11 === 0 ? 2.45 : 0.95 + Math.random() * 1.15;

    if (i < 240 && shellBias > 0.86) {
      nodeNodesForLinks.push(new THREE.Vector3(x, y, z));
    }
  }

  const pointsGeo = new THREE.BufferGeometry();
  pointsGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  pointsGeo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
  pointsGeo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));

  const uniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: 1 },
    uOpen: { value: 0 },
    uHover: { value: 0 },
    uPulse: { value: 0 },
    uZoom: { value: 0 }
  };

  const pointsMat = new THREE.ShaderMaterial({
    uniforms: uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute float aPhase;
      attribute float aSize;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uOpen;
      uniform float uHover;
      uniform float uPulse;
      uniform float uZoom;
      varying float vIntensity;
      varying float vHot;

      void main() {
        vec3 pos = position;
        float dist = length(pos);
        float speed = 2.3 + uHover * 1.6 + uOpen * 1.1;
        float wave = sin(uTime * speed - dist * 5.0 + aPhase);
        float pulseBurst = uPulse * (0.45 + 0.55 * sin(dist * 7.2 - uPulse * 9.5));
        float expand = 1.0 + uHover * 0.055 + uOpen * 0.08 + pulseBurst * 0.09 + uZoom * 0.07;
        pos *= expand;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float shimmer = 0.56 + 0.44 * wave;
        vIntensity = clamp(shimmer + uHover * 0.28 + uOpen * 0.24 + pulseBurst * 0.5, 0.28, 1.35);
        vHot = smoothstep(0.8, 1.18, shimmer + uHover * 0.22 + pulseBurst * 0.5);

        float baseSize = aSize * (1.0 + uHover * 0.14 + uOpen * 0.12 + pulseBurst * 0.26);
        gl_PointSize = clamp(baseSize * uPixelRatio * (7.4 / max(1.0, -mvPosition.z)), 1.5, 11.0);
      }
    `,
    fragmentShader: `
      varying float vIntensity;
      varying float vHot;

      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv);
        if (d > 0.5) discard;

        float halo = smoothstep(0.5, 0.06, d);
        float core = smoothstep(0.22, 0.0, d);

        vec3 deepRuby = vec3(0.84, 0.09, 0.18);
        vec3 crimsonGlow = vec3(1.0, 0.24, 0.32);
        vec3 amberSpark = vec3(1.0, 0.78, 0.56);

        vec3 color = mix(deepRuby, crimsonGlow, clamp(vIntensity * 0.78, 0.0, 1.0));
        color = mix(color, amberSpark, clamp(core * 0.55 + vHot * 0.42, 0.0, 0.92));

        float alpha = (halo * 0.28 + core * 0.46) * clamp(vIntensity * 0.68, 0.18, 0.76);
        gl_FragColor = vec4(color, alpha);
      }
    `
  });

  const brainPoints = new THREE.Points(pointsGeo, pointsMat);
  brainGroup.add(brainPoints);

  // Sinapses com impulsos elétricos animados viajando ao longo dos axônios
  const linkVerts = [];
  const linkProgress = [];
  const linkSeed = [];
  const maxLinks = currentTier === "HIGH" ? 520 : 220;
  const maxDistSq = 0.26 * 0.26;
  for (let i = 0; i < nodeNodesForLinks.length && linkVerts.length < maxLinks * 6; i++) {
    const a = nodeNodesForLinks[i];
    for (let j = i + 1; j < nodeNodesForLinks.length && linkVerts.length < maxLinks * 6; j++) {
      const b = nodeNodesForLinks[j];
      if (a.distanceToSquared(b) < maxDistSq) {
        const seed = ((i * 17 + j * 31) % 100) / 100;
        linkVerts.push(a.x, a.y, a.z, b.x, b.y, b.z);
        linkProgress.push(0, 1);
        linkSeed.push(seed, seed);
      }
    }
  }

  const linesGeo = new THREE.BufferGeometry();
  linesGeo.setAttribute("position", new THREE.Float32BufferAttribute(linkVerts, 3));
  linesGeo.setAttribute("aAlong", new THREE.Float32BufferAttribute(linkProgress, 1));
  linesGeo.setAttribute("aSeed", new THREE.Float32BufferAttribute(linkSeed, 1));

  const linesMat = new THREE.ShaderMaterial({
    uniforms: uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute float aAlong;
      attribute float aSeed;
      uniform float uTime;
      uniform float uHover;
      uniform float uOpen;
      uniform float uPulse;
      varying float vAlong;
      varying float vSeed;

      void main() {
        vAlong = aAlong;
        vSeed = aSeed;
        float expand = 1.0 + uHover * 0.055 + uOpen * 0.08 + uPulse * 0.06;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position * expand, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uHover;
      uniform float uOpen;
      uniform float uPulse;
      varying float vAlong;
      varying float vSeed;

      void main() {
        float speed = 0.85 + uHover * 1.45 + uOpen * 0.9 + uPulse * 1.8;
        float head = fract(uTime * speed + vSeed * 3.7);
        float dist = abs(vAlong - head);
        float spark = exp(-dist * 14.0);

        vec3 baseCol = vec3(0.92, 0.14, 0.24);
        vec3 sparkCol = vec3(1.0, 0.76, 0.58);
        vec3 col = mix(baseCol, sparkCol, spark);

        float baseAlpha = 0.1 + uHover * 0.14 + uOpen * 0.12;
        float alpha = clamp(baseAlpha + spark * (0.48 + uHover * 0.28 + uPulse * 0.32), 0.0, 0.88);
        gl_FragColor = vec4(col, alpha);
      }
    `
  });
  const axonLines = new THREE.LineSegments(linesGeo, linesMat);
  brainGroup.add(axonLines);

  // Duplo anel giroscópico 3D ao redor do córtex
  const ringGeo = new THREE.RingGeometry(1.06, 1.08, 96);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xff3b4e,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.18,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const orbitRing = new THREE.Mesh(ringGeo, ringMat);
  orbitRing.rotation.x = Math.PI * 0.42;
  orbitRing.rotation.y = 0.24;
  brainGroup.add(orbitRing);

  const ringGeo2 = new THREE.RingGeometry(1.16, 1.175, 96);
  const ringMat2 = new THREE.MeshBasicMaterial({
    color: 0xff9e5e,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.13,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const orbitRing2 = new THREE.Mesh(ringGeo2, ringMat2);
  orbitRing2.rotation.x = Math.PI * 0.34;
  orbitRing2.rotation.y = -0.46;
  brainGroup.add(orbitRing2);

  function getDprLimit() {
    const isMobile = (window.innerWidth || 1280) < 768;
    const raw = window.devicePixelRatio || 1;
    if (isMobile) return Math.min(raw, 1.5);
    if (currentTier === "HIGH") return Math.min(raw, 2.0);
    if (currentTier === "BALANCED") return Math.min(raw, 1.6);
    return 1;
  }

  function resize() {
    if (disposed) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(80, Math.round(rect.width || 220));
    const h = Math.max(80, Math.round(rect.height || 220));
    const dpr = getDprLimit();
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    uniforms.uPixelRatio.value = dpr;
  }

  let resizeObserver = null;
  if (typeof ResizeObserver === "function") {
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
  }
  window.addEventListener("resize", resize);
  resize();

  let lastFrameMs = performance.now();
  let slowFrameStreak = 0;

  function renderOnce(nowMs) {
    if (disposed) return;
    const dtSec = Math.min(0.08, Math.max(0.001, (nowMs - lastFrameMs) * 0.001));
    lastFrameMs = nowMs;

    if (!isPaused && dtSec > 0.048 && currentTier === "HIGH" && typeof opts.onSlowFrames === "function") {
      slowFrameStreak += 1;
      if (slowFrameStreak >= 18) {
        slowFrameStreak = 0;
        opts.onSlowFrames();
      }
    } else {
      slowFrameStreak = Math.max(0, slowFrameStreak - 1);
    }

    uniforms.uTime.value += dtSec;
    uniforms.uOpen.value += ((isOpen ? 1 : 0) - uniforms.uOpen.value) * Math.min(1, dtSec * 6);
    uniforms.uHover.value += ((isHovering ? 1 : 0) - uniforms.uHover.value) * Math.min(1, dtSec * 7);
    uniforms.uZoom.value += ((isZooming ? 1 : 0) - uniforms.uZoom.value) * Math.min(1, dtSec * 7);
    pulseEnergy = Math.max(0, pulseEnergy - dtSec * 1.55);
    uniforms.uPulse.value = pulseEnergy;

    const rotSpeed = isOpen ? 0.36 : isHovering ? 0.28 : 0.18;
    brainGroup.rotation.y += dtSec * rotSpeed;
    const targetTiltX = pointerY * 0.22 + (isOpen ? 0.14 : 0.04);
    const targetTiltZ = -pointerX * 0.16;
    brainGroup.rotation.x += (targetTiltX - brainGroup.rotation.x) * Math.min(1, dtSec * 5);
    brainGroup.rotation.z += (targetTiltZ - brainGroup.rotation.z) * Math.min(1, dtSec * 5);

    orbitRing.rotation.z += dtSec * (0.28 + uniforms.uHover.value * 0.26);
    orbitRing2.rotation.z -= dtSec * (0.22 + uniforms.uHover.value * 0.2);
    orbitRing2.rotation.y += dtSec * 0.14;
    ringMat.opacity = 0.16 + uniforms.uHover.value * 0.16 + uniforms.uOpen.value * 0.16 + pulseEnergy * 0.22;
    ringMat2.opacity = 0.12 + uniforms.uHover.value * 0.14 + uniforms.uOpen.value * 0.14 + pulseEnergy * 0.18;
    coreSpriteMat.opacity = 0.22 + uniforms.uHover.value * 0.16 + uniforms.uOpen.value * 0.12 + pulseEnergy * 0.16;

    targetCamZ = isZooming ? 1.94 : isOpen ? 2.86 : isHovering ? 3.04 : 3.2;
    camera.position.z += (targetCamZ - camera.position.z) * Math.min(1, dtSec * 6.5);

    renderer.render(scene, camera);
  }

  function loop(nowMs) {
    if (disposed || isPaused) {
      rafId = null;
      return;
    }
    renderOnce(nowMs);
    rafId = requestAnimationFrame(loop);
  }

  if (hostLayer) {
    hostLayer.classList.add("has-webgl");
  }
  renderOnce(performance.now());
  if (!isPaused) {
    rafId = requestAnimationFrame(loop);
  }

  return {
    setPointer: function (nx, ny) {
      pointerX = nx || 0;
      pointerY = ny || 0;
    },
    setState: function (state) {
      const s = state || {};
      if (typeof s.open === "boolean") isOpen = s.open;
      if (typeof s.hovering === "boolean") isHovering = s.hovering;
      if (typeof s.zooming === "boolean") isZooming = s.zooming;
      if (typeof s.paused === "boolean") {
        const nextPaused = s.paused;
        if (nextPaused !== isPaused) {
          isPaused = nextPaused;
          if (isPaused && rafId !== null) {
            cancelAnimationFrame(rafId);
            rafId = null;
          } else if (!isPaused && rafId === null && !disposed) {
            lastFrameMs = performance.now();
            rafId = requestAnimationFrame(loop);
          }
        }
      }
      if (isPaused) {
        renderOnce(performance.now());
      }
    },
    triggerPulse: function () {
      pulseEnergy = 1;
      if (isPaused) {
        renderOnce(performance.now());
      }
    },
    setTier: function (nextTier) {
      if (nextTier !== "HIGH" && nextTier !== "BALANCED") return;
      currentTier = nextTier;
      resize();
    },
    dispose: function () {
      disposed = true;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (resizeObserver) resizeObserver.disconnect();
      window.removeEventListener("resize", resize);
      if (hostLayer) hostLayer.classList.remove("has-webgl");
      pointsGeo.dispose();
      pointsMat.dispose();
      linesGeo.dispose();
      linesMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      ringGeo2.dispose();
      ringMat2.dispose();
      coreSpriteMat.dispose();
      haloTexture.dispose();
      renderer.dispose();
    }
  };
}
