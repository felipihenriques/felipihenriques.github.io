import * as THREE from "../vendor/three.module.min.js";

/**
 * Portal de Entrada 4K — IDE / Compiler Hyperspace (Three.js + GLSL):
 * - Mantém fundo obsidiana sólido até a abertura da íris (~80%) para zero vazamento visual
 * - Corredor cibernético em perspectiva (pisos/tetos em shader grid coordenado)
 * - Janelas flutuantes de código Python / AWS / SQL / Three.js voando em paralaxe Z
 * - Feixes de dados binários & partículas sintáticas (`01`, `{}`, `</>`) em 60 FPS / DPR até 3x
 */
export function startPortalWarpWebGL(options) {
  const opts = options || {};
  const canvas = opts.canvas;
  const onProgress = typeof opts.onProgress === "function" ? opts.onProgress : null;
  const onExitStart = typeof opts.onExitStart === "function" ? opts.onExitStart : null;
  const onComplete = typeof opts.onComplete === "function" ? opts.onComplete : null;
  const durationMs = Math.max(2200, opts.durationMs || 3100);

  if (!canvas) {
    throw new Error("Canvas do portal não encontrado.");
  }

  const isMobile = (window.innerWidth || 1280) < 768;
  const dpr = isMobile
    ? Math.min(window.devicePixelRatio || 1, 2.2)
    : Math.min(window.devicePixelRatio || 1, 3.0);

  const renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
    stencil: false,
    depth: true
  });
  renderer.setClearColor(0x050103, 1);
  renderer.setPixelRatio(dpr);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x050103, 0.026);

  const camera = new THREE.PerspectiveCamera(
    58,
    (window.innerWidth || 1280) / Math.max(1, window.innerHeight || 800),
    0.1,
    180
  );
  camera.position.set(0.4, 0, 14.0);

  function syncSize() {
    const w = Math.max(1, window.innerWidth || 1280);
    const h = Math.max(1, window.innerHeight || 800);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  syncSize();
  window.addEventListener("resize", syncSize);

  const disposables = [];
  function track(obj) {
    disposables.push(obj);
    return obj;
  }

  // --------------------------------------------------------------------------
  // 1. Corredor IDE em Grade GLSL (Chão + Teto com pulso de pacotes de dados)
  // --------------------------------------------------------------------------
  const gridUniforms = {
    uTime: { value: 0 },
    uSpeed: { value: 0 },
    uAlpha: { value: 1 }
  };

  function createGridPlaneMaterial() {
    return track(
      new THREE.ShaderMaterial({
        uniforms: gridUniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        vertexShader: `
          varying vec2 vWorldXZ;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldXZ = wp.xz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uSpeed;
          uniform float uAlpha;
          varying vec2 vWorldXZ;

          void main() {
            float zScroll = vWorldXZ.y + uSpeed;
            vec2 coord = vec2(vWorldXZ.x * 0.72, zScroll * 0.65);

            vec2 grid = abs(fract(coord - 0.5) - 0.5) / fwidth(coord);
            float line = 1.0 - min(min(grid.x, grid.y), 1.0);

            vec2 majorCoord = coord * 0.25;
            vec2 majorGrid = abs(fract(majorCoord - 0.5) - 0.5) / fwidth(majorCoord);
            float majorLine = 1.0 - min(min(majorGrid.x, majorGrid.y), 1.0);

            // Pulso de dados viajando pelas linhas Z
            float pulse = exp(-abs(fract(zScroll * 0.08 - uTime * 1.4) - 0.5) * 14.0);
            float edgeFade = smoothstep(22.0, 3.0, abs(vWorldXZ.x)) * smoothstep(78.0, 6.0, abs(vWorldXZ.y));

            vec3 crimson = vec3(1.0, 0.15, 0.26);
            vec3 ice = vec3(0.88, 0.94, 1.0);
            vec3 mint = vec3(0.42, 0.96, 0.78);

            vec3 col = mix(crimson * 0.75, ice, majorLine * 0.55);
            col = mix(col, mint, pulse * 0.38 * majorLine);

            float intensity = (line * 0.34 + majorLine * 0.62 + majorLine * pulse * 0.55) * edgeFade * uAlpha;
            gl_FragColor = vec4(col * intensity, clamp(intensity, 0.0, 1.0));
          }
        `
      })
    );
  }

  const gridPlaneGeo = track(new THREE.PlaneGeometry(46, 130, 1, 1));
  const floorGrid = new THREE.Mesh(gridPlaneGeo, createGridPlaneMaterial());
  floorGrid.rotation.x = -Math.PI / 2;
  floorGrid.position.set(0, -4.4, -24);
  scene.add(floorGrid);

  const ceilingGrid = new THREE.Mesh(gridPlaneGeo, createGridPlaneMaterial());
  ceilingGrid.rotation.x = Math.PI / 2;
  ceilingGrid.position.set(0, 4.4, -24);
  scene.add(ceilingGrid);

  // --------------------------------------------------------------------------
  // 2. Núcleo Compilador / Íris Ótica Central (sem borrão laranja)
  // --------------------------------------------------------------------------
  const irisUniforms = {
    uTime: { value: 0 },
    uProgress: { value: 0 }
  };

  const irisGeo = track(new THREE.PlaneGeometry(18, 18, 1, 1));
  const irisMat = track(
    new THREE.ShaderMaterial({
      uniforms: irisUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv * 2.0 - 1.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uProgress;
        varying vec2 vUv;

        void main() {
          float r = length(vUv);
          float angle = atan(vUv.y, vUv.x);

          float openPhase = smoothstep(0.70, 1.0, uProgress);
          float radius = mix(0.14, 0.28, smoothstep(0.0, 0.72, uProgress)) + openPhase * 0.78;
          float d = abs(r - radius);

          float razor = exp(-d * 68.0);
          float outerArcMask = step(0.15, sin(angle * 6.0 - uTime * 3.8));
          float segmentedRing = exp(-abs(r - (radius + 0.055)) * 46.0) * outerArcMask * 0.85;
          float innerTickMask = step(0.45, cos(angle * 16.0 + uTime * 2.6));
          float innerTicks = exp(-abs(r - (radius - 0.035)) * 55.0) * innerTickMask * 0.65;

          float reticle = (exp(-abs(vUv.x) * 90.0) + exp(-abs(vUv.y) * 90.0)) * smoothstep(radius + 0.14, radius, r) * 0.22;
          float halo = exp(-d * 10.0) * 0.45;
          float centerFlash = exp(-r * 3.8) * (0.18 + openPhase * 1.45);

          vec3 crimson = vec3(1.0, 0.14, 0.26);
          vec3 ivory = vec3(0.96, 0.98, 1.0);
          vec3 mint = vec3(0.45, 0.96, 0.80);

          vec3 col = crimson * (halo + segmentedRing * 0.9) + ivory * (razor * 1.15 + reticle) + mint * innerTicks * 0.7;
          float fadeOut = 1.0 - smoothstep(0.88, 1.0, uProgress);
          vec3 finalCol = (col + mix(crimson, ivory, 0.68) * centerFlash) * fadeOut;
          float alpha = clamp((razor + segmentedRing + innerTicks + halo + centerFlash) * fadeOut, 0.0, 1.0);

          gl_FragColor = vec4(finalCol, alpha);
        }
      `
    })
  );
  const irisMesh = new THREE.Mesh(irisGeo, irisMat);
  irisMesh.position.set(0, 0, -18);
  scene.add(irisMesh);

  // Anéis octogonais vetoriais giratórios ao redor do eixo
  const compilerRings = [];
  const octGeo = track(new THREE.RingGeometry(2.55, 2.61, 8));
  for (let i = 0; i < 10; i++) {
    const rMat = track(
      new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xf2f7ff : i % 3 === 1 ? 0xff223b : 0x7cf7c9,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    const ring = new THREE.Mesh(octGeo, rMat);
    ring.position.z = 8 - i * 3.2;
    ring.rotation.z = i * 0.35;
    ring.userData.baseZ = ring.position.z;
    ring.userData.spin = (i % 2 === 0 ? 1 : -1) * (0.28 + (i % 3) * 0.14);
    scene.add(ring);
    compilerRings.push(ring);
  }

  // --------------------------------------------------------------------------
  // 3. Janelas de Código 3D Flutuantes (Syntax Highlighting Real)
  // --------------------------------------------------------------------------
  function createSnippetCardTexture(cardConfig) {
    const W = 768;
    const H = 360;
    const texCanvas = document.createElement("canvas");
    texCanvas.width = W;
    texCanvas.height = H;
    const ctx = texCanvas.getContext("2d");

    // Fundo escuro translúcido de janela IDE
    ctx.fillStyle = "rgba(10, 3, 7, 0.86)";
    ctx.beginPath();
    ctx.roundRect(8, 8, W - 16, H - 16, 22);
    ctx.fill();

    // Borda luminosa carmesim/titânio
    ctx.strokeStyle = "rgba(255, 58, 84, 0.62)";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Barra superior da janela
    ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
    ctx.fillRect(10, 10, W - 20, 48);

    // Pontos de janela
    const dotColors = ["#ff3b52", "#ffbd6b", "#7cf7c9"];
    for (let d = 0; d < 3; d++) {
      ctx.fillStyle = dotColors[d];
      ctx.beginPath();
      ctx.arc(36 + d * 20, 34, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Nome do arquivo
    ctx.font = '600 20px "JetBrains Mono", Consolas, monospace';
    ctx.fillStyle = "rgba(235, 242, 250, 0.82)";
    ctx.textBaseline = "middle";
    ctx.fillText(cardConfig.file, 108, 34);

    // Linhas de código com realce de sintaxe
    ctx.font = '500 23px "JetBrains Mono", Consolas, monospace';
    ctx.textBaseline = "top";
    cardConfig.lines.forEach(function (tokens, rowIdx) {
      let x = 34;
      const y = 82 + rowIdx * 48;
      // Número da linha
      ctx.fillStyle = "rgba(255, 255, 255, 0.24)";
      ctx.fillText("0" + (rowIdx + 1), x, y);
      x += 46;

      tokens.forEach(function (tok) {
        ctx.fillStyle = tok.color;
        ctx.fillText(tok.text, x, y);
        x += ctx.measureText(tok.text).width;
      });
    });

    const tex = new THREE.CanvasTexture(texCanvas);
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 2);
    return track(tex);
  }

  const KW = "#ff4c65";
  const FN = "#ffffff";
  const STR = "#7cf7c9";
  const NUM = "#ffad66";
  const DIM = "#a8b8cc";

  const codeCardsSpec = [
    {
      file: "neural_core.py",
      lines: [
        [{ text: "class ", color: KW }, { text: "NeuralCore", color: FN }, { text: ":", color: DIM }],
        [{ text: "  def ", color: KW }, { text: "boot", color: FN }, { text: "(self):", color: DIM }],
        [{ text: "    return ", color: KW }, { text: '"4K_WEBGL"', color: STR }],
        [{ text: "status = ", color: DIM }, { text: "200", color: NUM }, { text: " # READY", color: STR }]
      ]
    },
    {
      file: "aws_pipeline.ts",
      lines: [
        [{ text: "await ", color: KW }, { text: "aws.deploy(", color: FN }, { text: '"ecs"', color: STR }, { text: ");", color: DIM }],
        [{ text: "const ", color: KW }, { text: "latency = ", color: FN }, { text: "0.02", color: NUM }, { text: ";", color: DIM }],
        [{ text: "if ", color: KW }, { text: "(ready) ", color: DIM }, { text: "mountUI();", color: FN }],
        [{ text: "// HTTP/2 ", color: DIM }, { text: "200 OK", color: STR }]
      ]
    },
    {
      file: "portfolio.sql",
      lines: [
        [{ text: "SELECT ", color: KW }, { text: "stack, ml_ops", color: FN }],
        [{ text: "FROM ", color: KW }, { text: "felipi_guimaraes", color: STR }],
        [{ text: "WHERE ", color: KW }, { text: "aws_grad = ", color: DIM }, { text: "TRUE", color: NUM }],
        [{ text: "ORDER BY ", color: KW }, { text: "impact ", color: FN }, { text: "DESC;", color: KW }]
      ]
    },
    {
      file: "eclipse_shader.glsl",
      lines: [
        [{ text: "uniform float ", color: KW }, { text: "uWarp;", color: FN }],
        [{ text: "vec3 ", color: KW }, { text: "crimson = vec3(", color: FN }, { text: "1.0", color: NUM }, { text: ");", color: DIM }],
        [{ text: "gl_FragColor = ", color: FN }, { text: "render4K();", color: STR }],
        [{ text: "// FPS: ", color: DIM }, { text: "60.0", color: NUM }]
      ]
    }
  ];

  const cardTextures = codeCardsSpec.map(createSnippetCardTexture);
  const cardGeo = track(new THREE.PlaneGeometry(3.4, 1.6, 1, 1));
  const floatingCards = [];
  const cardCount = isMobile ? 8 : 14;

  for (let i = 0; i < cardCount; i++) {
    const tex = cardTextures[i % cardTextures.length];
    const mat = track(
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    const mesh = new THREE.Mesh(cardGeo, mat);
    const side = i % 2 === 0 ? -1 : 1;
    const baseX = side * (3.1 + (i % 3) * 1.15);
    const baseY = ((i % 5) - 2) * 1.18;
    const baseZ = 4 - i * 2.5;

    mesh.position.set(baseX, baseY, baseZ);
    mesh.rotation.y = side * -0.44;
    mesh.userData = {
      baseX: baseX,
      baseY: baseY,
      baseZ: baseZ,
      side: side,
      speed: 0.85 + (i % 4) * 0.14
    };
    scene.add(mesh);
    floatingCards.push(mesh);
  }

  // --------------------------------------------------------------------------
  // 4. Fluxos de Tokens Sintáticos (`01`, `{}`, `</>`, `fn()`) + Barras de Luz
  // --------------------------------------------------------------------------
  const tokenLabels = ["01", "{}", "</>", "fn()", "=>", "AWS", "PY", "0xFF"];
  const tokenSprites = [];
  const tokenTextures = tokenLabels.map(function (txt, idx) {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 64;
    const g = c.getContext("2d");
    g.font = '700 32px "JetBrains Mono", Consolas, monospace';
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = idx % 3 === 0 ? "#ffffff" : idx % 3 === 1 ? "#ff3b52" : "#7cf7c9";
    g.fillText(txt, 64, 32);
    return track(new THREE.CanvasTexture(c));
  });

  const tokenCount = isMobile ? 48 : 110;
  for (let i = 0; i < tokenCount; i++) {
    const mat = track(
      new THREE.SpriteMaterial({
        map: tokenTextures[i % tokenTextures.length],
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    const sp = new THREE.Sprite(mat);
    const angle = Math.random() * Math.PI * 2;
    const radius = 2.0 + Math.random() * 6.5;
    sp.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius * 0.78, -26 + Math.random() * 38);
    sp.scale.set(0.75, 0.375, 1);
    sp.userData.speed = 0.8 + Math.random() * 1.1;
    scene.add(sp);
    tokenSprites.push(sp);
  }

  const streakCount = isMobile ? 280 : 720;
  const streakPositions = new Float32Array(streakCount * 6);
  const streakColors = new Float32Array(streakCount * 6);
  const streakSpeeds = new Float32Array(streakCount);

  const cIce = new THREE.Color(0xf4f8ff);
  const cCrimson = new THREE.Color(0xff223b);
  const cMint = new THREE.Color(0x7cf7c9);

  for (let i = 0; i < streakCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 1.6 + Math.pow(Math.random(), 0.75) * 8.2;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius * 0.82;
    const z = -28 + Math.random() * 42;
    const len = 0.65 + Math.random() * 2.2;

    const idx = i * 6;
    streakPositions[idx] = x;
    streakPositions[idx + 1] = y;
    streakPositions[idx + 2] = z;
    streakPositions[idx + 3] = x;
    streakPositions[idx + 4] = y;
    streakPositions[idx + 5] = z - len;

    const picked = i % 5 === 0 ? cIce : i % 8 === 0 ? cMint : cCrimson;
    streakColors[idx] = picked.r;
    streakColors[idx + 1] = picked.g;
    streakColors[idx + 2] = picked.b;
    streakColors[idx + 3] = picked.r * 0.16;
    streakColors[idx + 4] = picked.g * 0.24;
    streakColors[idx + 5] = picked.b * 0.35;

    streakSpeeds[i] = 0.78 + Math.random() * 1.15;
  }

  const streakGeo = track(new THREE.BufferGeometry());
  streakGeo.setAttribute("position", new THREE.BufferAttribute(streakPositions, 3));
  streakGeo.setAttribute("color", new THREE.BufferAttribute(streakColors, 3));
  const streakMat = track(
    new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  scene.add(new THREE.LineSegments(streakGeo, streakMat));

  // --------------------------------------------------------------------------
  // Loop de Animação 4K com Revelação Limpa
  // --------------------------------------------------------------------------
  const startMs = performance.now();
  let lastMs = startMs;
  let rafId = null;
  let stopped = false;
  let exitTriggered = false;

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function cleanup() {
    if (stopped) return;
    stopped = true;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    window.removeEventListener("resize", syncSize);
    disposables.forEach(function (item) {
      if (item && typeof item.dispose === "function") {
        item.dispose();
      }
    });
    renderer.dispose();
  }

  function frame(nowMs) {
    if (stopped) return;
    const elapsed = nowMs - startMs;
    const dt = Math.min(0.05, (nowMs - lastMs) * 0.001);
    lastMs = nowMs;

    const rawT = Math.min(1, elapsed / durationMs);
    const warpT = easeInOutCubic(rawT);
    const alignT = easeOutCubic(Math.min(1, rawT / 0.32));

    gridUniforms.uTime.value = elapsed * 0.001;
    gridUniforms.uSpeed.value = warpT * 46;
    gridUniforms.uAlpha.value = 1 - Math.max(0, (rawT - 0.78) / 0.22);

    irisUniforms.uTime.value = elapsed * 0.001;
    irisUniforms.uProgress.value = rawT;

    camera.position.x = 0.4 * (1 - alignT);
    camera.position.z = 14.0 - warpT * 16.5;
    camera.fov = 58 + Math.sin(rawT * Math.PI) * 18;
    camera.updateProjectionMatrix();

    for (let i = 0; i < compilerRings.length; i++) {
      const ring = compilerRings[i];
      let z = ring.userData.baseZ + warpT * 26;
      if (z > camera.position.z + 2) {
        z -= 32;
      }
      ring.position.z = z;
      ring.rotation.z += dt * ring.userData.spin;
      const dist = Math.abs(camera.position.z - z);
      const a = Math.max(0, 1 - dist / 24) * (1 - Math.max(0, (rawT - 0.78) / 0.22));
      ring.material.opacity = a * 0.42;
    }

    for (let i = 0; i < floatingCards.length; i++) {
      const card = floatingCards[i];
      card.position.z += dt * (10 + warpT * 24) * card.userData.speed;
      if (card.position.z > camera.position.z + 3) {
        card.position.z -= 35;
      }
      const dist = Math.abs(camera.position.z - card.position.z);
      const fade = Math.min(1, dist / 4.5) * Math.max(0, 1 - dist / 28);
      card.material.opacity = fade * 0.86 * (1 - Math.max(0, (rawT - 0.78) / 0.22));
    }

    for (let i = 0; i < tokenSprites.length; i++) {
      const sp = tokenSprites[i];
      sp.position.z += dt * (14 + warpT * 32) * sp.userData.speed;
      if (sp.position.z > camera.position.z + 2) {
        sp.position.z -= 38;
      }
      const dist = Math.abs(camera.position.z - sp.position.z);
      sp.material.opacity = Math.max(0, 1 - dist / 26) * 0.78 * (1 - Math.max(0, (rawT - 0.80) / 0.20));
    }

    const speedFactor = 18 + warpT * 52;
    const stretch = 0.75 + warpT * 4.4;
    const posAttr = streakGeo.getAttribute("position");
    const arr = posAttr.array;

    for (let i = 0; i < streakCount; i++) {
      const idx = i * 6;
      const dz = dt * speedFactor * streakSpeeds[i];
      arr[idx + 2] += dz;
      if (arr[idx + 2] > camera.position.z + 2) {
        arr[idx + 2] -= 42;
      }
      arr[idx + 5] = arr[idx + 2] - stretch * streakSpeeds[i];
    }
    posAttr.needsUpdate = true;
    streakMat.opacity = Math.min(0.92, 0.42 + rawT * 0.65) * (1 - Math.max(0, (rawT - 0.80) / 0.20));

    irisMesh.position.z = camera.position.z - 20;
    irisMesh.scale.setScalar(1 + warpT * 0.65);

    renderer.render(scene, camera);

    if (onProgress) {
      onProgress(rawT);
    }

    if (!exitTriggered && rawT >= 0.78) {
      exitTriggered = true;
      if (onExitStart) onExitStart();
    }

    if (rawT >= 1) {
      cleanup();
      if (onComplete) onComplete();
      return;
    }

    rafId = requestAnimationFrame(frame);
  }

  rafId = requestAnimationFrame(frame);

  return {
    stop: cleanup
  };
}
