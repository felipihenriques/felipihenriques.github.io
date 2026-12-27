import * as THREE from "../vendor/three.module.min.js";

/**
 * Atmosfera cinematográfica "Eclipse Executive" em WebGL (Three.js):
 * - Chuva fina e discreta sobre a metrópole noturna
 * - Neblina volumétrica suave em shader GLSL
 * - Partículas luminosas suspensas (azul/ciano + raros pontos âmbar quentes)
 * - Paralaxe suave com o cursor e pausa automática quando inativo
 */
export function mountFuturisticBackdropWebGL(options) {
  const opts = options || {};
  const canvas = opts.canvas;
  if (!canvas) {
    throw new Error("Canvas de fundo não encontrado.");
  }

  let isPaused = Boolean(opts.paused);
  let isOpen = Boolean(opts.open);
  let isDimmed = Boolean(opts.dimmed);
  let pointerX = 0;
  let pointerY = 0;
  let smoothPtrX = 0;
  let smoothPtrY = 0;
  let rafId = null;
  let disposed = false;

  const isMobile = (window.innerWidth || 1280) < 768;
  function getDpr() {
    const raw = window.devicePixelRatio || 1;
    return isMobile ? Math.min(raw, 1.5) : Math.min(raw, 2.0);
  }

  const renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    alpha: true,
    antialias: !isMobile,
    powerPreference: "high-performance",
    stencil: false,
    depth: false
  });
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    45,
    (window.innerWidth || 1280) / Math.max(1, window.innerHeight || 800),
    0.1,
    40
  );
  camera.position.set(0, 0, 10);

  const group = new THREE.Group();
  scene.add(group);

  const sharedUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: getDpr() },
    uOpen: { value: isOpen ? 1 : 0 },
    uDim: { value: isDimmed ? 1 : 0 }
  };

  // --------------------------------------------------------------------------
  // 1. Partículas luminosas suspensas em alta densidade (carmesim + bokeh âmbar quente)
  // --------------------------------------------------------------------------
  const count = isMobile ? 80 : 190;
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const sizes = new Float32Array(count);
  const warmMix = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    positions[i * 3] = Math.random() * 17.5 - 7.5;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 9.5;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 6.0 - 1.2;
    phases[i] = Math.random() * Math.PI * 2;
    sizes[i] = i % 11 === 0 ? 5.2 : i % 5 === 0 ? 3.4 : 1.2 + Math.random() * 1.6;
    warmMix[i] = i % 5 === 0 ? 1.0 : 0.0;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
  geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute("aWarm", new THREE.BufferAttribute(warmMix, 1));

  const mat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute float aPhase;
      attribute float aSize;
      attribute float aWarm;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uOpen;
      varying float vAlpha;
      varying float vWarm;

      void main() {
        vec3 p = position;
        p.y += sin(uTime * 0.42 + aPhase) * 0.22;
        p.x += cos(uTime * 0.28 + aPhase * 1.2) * 0.16;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;

        float twinkle = 0.5 + 0.5 * sin(uTime * 1.4 + aPhase);
        vAlpha = (0.2 + twinkle * 0.42) * (1.0 + uOpen * 0.22);
        vWarm = aWarm;
        gl_PointSize = clamp(aSize * uPixelRatio * (24.0 / max(1.8, -mv.z)), 1.5, 13.0);
      }
    `,
    fragmentShader: `
      precision mediump float;
      uniform float uDim;
      varying float vAlpha;
      varying float vWarm;

      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float glow = smoothstep(0.5, 0.04, d);
        vec3 coolCol = mix(vec3(0.75, 0.06, 0.13), vec3(1.0, 0.22, 0.3), smoothstep(0.28, 0.0, d));
        vec3 warmCol = vec3(1.0, 0.64, 0.38);
        vec3 col = mix(coolCol, warmCol, vWarm * 0.72);
        gl_FragColor = vec4(col, glow * vAlpha * (1.0 - uDim * 0.65));
      }
    `
  });

  const points = new THREE.Points(geo, mat);
  group.add(points);

  // --------------------------------------------------------------------------
  // 2. Chuva fina e cinematográfica em profundidade na metrópole noturna
  // --------------------------------------------------------------------------
  const rainCount = isMobile ? 160 : 440;
  const rainPositions = new Float32Array(rainCount * 6);
  const rainSpeeds = new Float32Array(rainCount);
  const rainLengths = new Float32Array(rainCount);

  for (let i = 0; i < rainCount; i++) {
    const x = (Math.random() - 0.42) * 19.0;
    const y = (Math.random() - 0.5) * 11.5;
    const z = -3.8 + Math.random() * 6.0;
    const len = 0.24 + Math.random() * 0.38;
    const idx = i * 6;
    rainPositions[idx] = x;
    rainPositions[idx + 1] = y;
    rainPositions[idx + 2] = z;
    rainPositions[idx + 3] = x - len * 0.08;
    rainPositions[idx + 4] = y + len;
    rainPositions[idx + 5] = z;
    rainSpeeds[i] = 5.4 + Math.random() * 4.8;
    rainLengths[i] = len;
  }

  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xffa6b2,
    transparent: true,
    opacity: 0.21,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  group.add(rainLines);

  // --------------------------------------------------------------------------
  // 3. Neblina volumétrica suave deslizando na altura do terraço/horizonte
  // --------------------------------------------------------------------------
  let mistGeo = null;
  let mistMat = null;
  if (!isMobile) {
    mistGeo = new THREE.PlaneGeometry(20, 4.6);
    mistMat = new THREE.ShaderMaterial({
      uniforms: sharedUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        precision mediump float;
        uniform float uTime;
        uniform float uOpen;
        uniform float uDim;
        varying vec2 vUv;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        void main() {
          float edgeY = smoothstep(0.0, 0.45, vUv.y) * smoothstep(1.0, 0.25, vUv.y);
          float edgeX = smoothstep(0.05, 0.45, vUv.x) * smoothstep(1.0, 0.55, vUv.x);
          float n = noise(vec2(vUv.x * 4.8 - uTime * 0.09, vUv.y * 2.4 + uTime * 0.035));
          float beam = pow(max(0.0, sin((vUv.x * 3.2 + vUv.y * 0.55) * 3.14159 - uTime * 0.18)), 3.0) * 0.35;
          float alpha = edgeY * edgeX * (0.5 + 0.5 * n + beam) * 0.145 * (1.0 + uOpen * 0.24) * (1.0 - uDim * 0.72);
          vec3 col = mix(vec3(0.74, 0.06, 0.12), vec3(1.0, 0.28, 0.32), clamp(n + beam * 0.6, 0.0, 1.0));
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    const mistMesh = new THREE.Mesh(mistGeo, mistMat);
    mistMesh.position.set(1.2, -2.0, -2.0);
    group.add(mistMesh);
  }

  function resize() {
    if (disposed) return;
    const w = Math.max(320, window.innerWidth || 1280);
    const h = Math.max(320, window.innerHeight || 800);
    const dpr = getDpr();
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    sharedUniforms.uPixelRatio.value = dpr;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  window.addEventListener("resize", resize);
  resize();

  let lastMs = performance.now();
  function renderOnce(nowMs) {
    if (disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) * 0.001));
    lastMs = nowMs;

    sharedUniforms.uTime.value += dt;
    sharedUniforms.uOpen.value += ((isOpen ? 1 : 0) - sharedUniforms.uOpen.value) * Math.min(1, dt * 5);
    sharedUniforms.uDim.value += ((isDimmed ? 1 : 0) - sharedUniforms.uDim.value) * Math.min(1, dt * 6);

    const dimFactor = sharedUniforms.uDim.value;
    rainMat.opacity = 0.21 * (1 - dimFactor * 0.72);

    // Atualiza queda da chuva fina e discreta
    const posAttr = rainGeo.getAttribute("position");
    const arr = posAttr.array;
    for (let i = 0; i < rainCount; i++) {
      const idx = i * 6;
      const dy = dt * rainSpeeds[i];
      const dx = -dy * 0.08;
      arr[idx] += dx;
      arr[idx + 1] -= dy;
      if (arr[idx + 1] < -5.8) {
        arr[idx] = (Math.random() - 0.42) * 18.0;
        arr[idx + 1] = 5.6 + Math.random() * 1.4;
      }
      const len = rainLengths[i];
      arr[idx + 3] = arr[idx] - len * 0.08;
      arr[idx + 4] = arr[idx + 1] + len;
    }
    posAttr.needsUpdate = true;

    smoothPtrX += (pointerX - smoothPtrX) * Math.min(1, dt * 4.5);
    smoothPtrY += (pointerY - smoothPtrY) * Math.min(1, dt * 4.5);
    group.rotation.y = smoothPtrX * 0.048;
    group.rotation.x = smoothPtrY * 0.03;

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

  renderOnce(performance.now());
  if (!isPaused) {
    rafId = requestAnimationFrame(loop);
  }

  return {
    setPointer: function (nx, ny) {
      pointerX = Math.max(-1, Math.min(1, nx || 0));
      pointerY = Math.max(-1, Math.min(1, ny || 0));
    },
    setState: function (state) {
      const s = state || {};
      if (typeof s.open === "boolean") isOpen = s.open;
      if (typeof s.dimmed === "boolean") isDimmed = s.dimmed;
      if (typeof s.paused === "boolean") {
        const nextPaused = s.paused;
        if (nextPaused !== isPaused) {
          isPaused = nextPaused;
          if (isPaused && rafId !== null) {
            cancelAnimationFrame(rafId);
            rafId = null;
          } else if (!isPaused && rafId === null && !disposed) {
            lastMs = performance.now();
            rafId = requestAnimationFrame(loop);
          }
        }
      }
      if (isPaused) renderOnce(performance.now());
    },
    dispose: function () {
      disposed = true;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      window.removeEventListener("resize", resize);
      geo.dispose();
      mat.dispose();
      rainGeo.dispose();
      rainMat.dispose();
      if (mistGeo) mistGeo.dispose();
      if (mistMat) mistMat.dispose();
      renderer.dispose();
    }
  };
}
