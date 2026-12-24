import * as THREE from "../vendor/three.module.min.js";

/**
 * Robô Humanoide 3D Articulado "Eclipse Executive" (Three.js PBR).
 * - Materiais PBR em grafite metálico escovado, titânio preto fosco e aço usinado
 * - Iluminação baseada em ambiente (PMREMGenerator) + luz dinâmica do cérebro na palma
 * - Hierarquia articulada (cintura, coluna, tórax, pescoço, cabeça, ombros, cotovelos, punhos e 5 dedos)
 */
export function mountEclipseRobot3D(options) {
  const opts = options || {};
  const canvas = opts.canvas;
  const hostLayer = opts.hostLayer;
  if (!canvas) {
    throw new Error("Canvas WebGL do robô 3D não encontrado.");
  }

  let currentTier = opts.tier === "BALANCED" ? "BALANCED" : "HIGH";
  let isPaused = Boolean(opts.paused);
  let isOpen = false;
  let isHoveringBrain = false;
  let isZooming = false;
  let pointerX = 0;
  let pointerY = 0;
  let smoothPtrX = 0;
  let smoothPtrY = 0;
  let pulseEnergy = 0;
  let rafId = null;
  let disposed = false;

  const renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    alpha: true,
    antialias: true,
    powerPreference: "high-performance"
  });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 4 / 3, 0.1, 40);
  camera.position.set(0.05, 0.28, 3.35);
  camera.lookAt(-0.08, 0.22, 0);

  const disposables = [];
  function track(item) {
    disposables.push(item);
    return item;
  }

  // --------------------------------------------------------------------------
  // 1. Ambiente PBR de Metrópole Noturna via PMREMGenerator
  // --------------------------------------------------------------------------
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x040914);

  const studioGeo = new THREE.PlaneGeometry(1, 1);
  const stripCyanMat = new THREE.MeshBasicMaterial({ color: 0x62d6ff, side: THREE.DoubleSide });
  const stripBlueMat = new THREE.MeshBasicMaterial({ color: 0x1677ff, side: THREE.DoubleSide });
  const stripWhiteMat = new THREE.MeshBasicMaterial({ color: 0xdff4ff, side: THREE.DoubleSide });

  const envStrips = [
    { pos: [-4, 3.5, 3], scale: [3.2, 6, 1], rot: [0, 0.8, 0], mat: stripWhiteMat },
    { pos: [4.5, 2.2, -2.5], scale: [2.5, 7, 1], rot: [0, -1.0, 0], mat: stripCyanMat },
    { pos: [0, 5.5, 0], scale: [8, 4, 1], rot: [Math.PI / 2, 0, 0], mat: stripBlueMat },
    { pos: [3.6, -1.5, -3.5], scale: [2.4, 2.2, 1], rot: [0, -0.7, 0], mat: stripBlueMat },
    { pos: [-3.5, -2.0, 2.0], scale: [4, 2, 1], rot: [0, 1.1, 0], mat: stripBlueMat }
  ];
  envStrips.forEach(function (cfg) {
    const m = new THREE.Mesh(studioGeo, cfg.mat);
    m.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
    m.scale.set(cfg.scale[0], cfg.scale[1], cfg.scale[2]);
    m.rotation.set(cfg.rot[0], cfg.rot[1], cfg.rot[2]);
    envScene.add(m);
  });

  const envRT = track(pmrem.fromScene(envScene, 0.04));
  scene.environment = envRT.texture;
  studioGeo.dispose();
  stripCyanMat.dispose();
  stripBlueMat.dispose();
  stripWhiteMat.dispose();
  pmrem.dispose();

  // --------------------------------------------------------------------------
  // 2. Texturas Procedurais de Grafite Escovado & Titânio Micro-texturizado
  // --------------------------------------------------------------------------
  function createBrushedMetalMaps() {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#888888";
    ctx.fillRect(0, 0, 512, 512);

    for (let y = 0; y < 512; y++) {
      const shade = 112 + Math.floor(Math.random() * 44);
      ctx.fillStyle = "rgb(" + shade + "," + shade + "," + shade + ")";
      ctx.fillRect(0, y, 512, 1);
    }
    for (let i = 0; i < 650; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const w = 18 + Math.random() * 96;
      const v = 90 + Math.floor(Math.random() * 90);
      ctx.fillStyle = "rgba(" + v + "," + v + "," + v + ",0.22)";
      ctx.fillRect(x, y, w, 1);
    }

    const tex = track(new THREE.CanvasTexture(c));
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    return tex;
  }

  function createMicroWeaveMap() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#686868";
    ctx.fillRect(0, 0, 256, 256);

    for (let y = 0; y < 256; y += 8) {
      for (let x = 0; x < 256; x += 8) {
        ctx.fillStyle = (x + y) % 16 === 0 ? "#8a8a8a" : "#505050";
        ctx.fillRect(x, y, 6, 6);
      }
    }

    const tex = track(new THREE.CanvasTexture(c));
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 6);
    return tex;
  }

  const brushedMap = createBrushedMetalMaps();
  const weaveMap = createMicroWeaveMap();

  const brushedGraphiteMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x2b3646,
      metalness: 0.9,
      roughness: 0.28,
      clearcoat: 0.52,
      clearcoatRoughness: 0.2,
      bumpMap: brushedMap,
      bumpScale: 0.008,
      roughnessMap: brushedMap,
      envMapIntensity: 1.45
    })
  );

  const darkArmorMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x161d26,
      metalness: 0.86,
      roughness: 0.32,
      clearcoat: 0.38,
      clearcoatRoughness: 0.26,
      bumpMap: brushedMap,
      bumpScale: 0.006,
      envMapIntensity: 1.25
    })
  );

  const matteTitaniumMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0c1118,
      metalness: 0.72,
      roughness: 0.52,
      bumpMap: weaveMap,
      bumpScale: 0.012,
      envMapIntensity: 0.9
    })
  );

  const machinedSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x677c96,
      metalness: 0.96,
      roughness: 0.16,
      envMapIntensity: 1.6
    })
  );

  const visorGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x050a12,
      metalness: 0.18,
      roughness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.85
    })
  );

  const electricBlueMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x00bfff,
      emissive: 0x00bfff,
      emissiveIntensity: 2.5,
      roughness: 0.15,
      metalness: 0.1
    })
  );

  const cyanAccMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00e5ff,
      emissiveIntensity: 1.45,
      roughness: 0.2,
      metalness: 0.2
    })
  );

  // --------------------------------------------------------------------------
  // 3. Iluminação Cinematográfica + Luz Dinâmica do Cérebro na Palma
  // --------------------------------------------------------------------------
  const hemiLight = new THREE.HemisphereLight(0x88ccff, 0x07111f, 0.75);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xd9f0ff, 2.2);
  keyLight.position.set(-2.4, 2.8, 3.2);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x00bfff, 2.6);
  rimLight.position.set(2.8, 1.8, -2.4);
  scene.add(rimLight);

  const duskAccentLight = new THREE.DirectionalLight(0xffad66, 0.45);
  duskAccentLight.position.set(3.2, 0.3, -1.6);
  scene.add(duskAccentLight);

  // Luz ciano emitida diretamente pelo cérebro holográfico sobre dedos, braço e rosto
  const brainPointLight = new THREE.PointLight(0x00e5ff, 3.4, 2.8, 1.8);
  scene.add(brainPointLight);

  // --------------------------------------------------------------------------
  // 4. Construção Anatômica Esculpida com Hierarquia Articulada (Cintura p/ cima)
  // --------------------------------------------------------------------------
  const rootGroup = new THREE.Group();
  rootGroup.position.set(0.32, -0.58, 0);
  rootGroup.rotation.y = -0.34;
  scene.add(rootGroup);

  function addMesh(parent, geo, mat, pos, rot, scale) {
    track(geo);
    const mesh = new THREE.Mesh(geo, mat);
    if (pos) mesh.position.set(pos[0], pos[1], pos[2]);
    if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
    if (scale) mesh.scale.set(scale[0], scale[1], scale[2]);
    parent.add(mesh);
    return mesh;
  }

  function createBeveledPlateGeo(points, depth, bevelSize) {
    const shape = new THREE.Shape();
    shape.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) {
      shape.lineTo(points[i][0], points[i][1]);
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: depth,
      bevelEnabled: true,
      bevelThickness: bevelSize,
      bevelSize: bevelSize,
      bevelSegments: 3
    });
    geo.center();
    return geo;
  }

  // ---- Cintura & Coluna Abdominal Articulada ----
  const spineGroup = new THREE.Group();
  spineGroup.position.set(0, 0.08, 0);
  rootGroup.add(spineGroup);

  // Núcleo pélvico/cintura
  addMesh(spineGroup, new THREE.CylinderGeometry(0.21, 0.23, 0.2, 24), darkArmorMat, [0, -0.02, 0]);
  addMesh(spineGroup, new THREE.TorusGeometry(0.215, 0.014, 12, 32), machinedSteelMat, [0, 0.06, 0], [Math.PI / 2, 0, 0]);

  // 3 gomos abdominais em titânio segmentado
  for (let s = 0; s < 3; s++) {
    const y = 0.14 + s * 0.11;
    const rx = 0.195 + s * 0.018;
    addMesh(spineGroup, new THREE.CylinderGeometry(rx, rx * 0.96, 0.085, 24), matteTitaniumMat, [0, y, 0]);
    const abPlate = createBeveledPlateGeo(
      [[-0.12, -0.036], [0.12, -0.036], [0.15, 0.036], [-0.15, 0.036]],
      0.04,
      0.012
    );
    addMesh(spineGroup, abPlate, darkArmorMat, [0, y, 0.15 + s * 0.012], [-0.08, 0, 0]);
  }

  // Pistões hidráulicos laterais da cintura
  [-1, 1].forEach(function (side) {
    addMesh(
      spineGroup,
      new THREE.CylinderGeometry(0.016, 0.016, 0.28, 12),
      machinedSteelMat,
      [side * 0.2, 0.22, 0.04],
      [0, 0, side * 0.14]
    );
  });

  // ---- Tórax Executivo Esculpido ----
  const chestGroup = new THREE.Group();
  chestGroup.position.set(0, 0.44, 0);
  spineGroup.add(chestGroup);

  // Estrutura torácica interna
  addMesh(
    chestGroup,
    new THREE.CylinderGeometry(0.27, 0.21, 0.36, 28),
    matteTitaniumMat,
    [0, 0.16, -0.02],
    [0, 0, 0],
    [1.22, 1, 0.78]
  );

  // Placas peitorais anguladas em grafite escovado (com normais positivas nos dois lados)
  [-1, 1].forEach(function (side) {
    const rawPts = [
      [0.015, -0.14],
      [0.24, -0.09],
      [0.31, 0.09],
      [0.22, 0.18],
      [0.025, 0.15]
    ];
    const pecPts = side === 1
      ? rawPts
      : rawPts.slice().reverse().map(function (pt) { return [-pt[0], pt[1]]; });
    const pecGeo = createBeveledPlateGeo(pecPts, 0.08, 0.018);
    addMesh(
      chestGroup,
      pecGeo,
      brushedGraphiteMat,
      [side * 0.155, 0.21, 0.145],
      [-0.12, side * 0.26, side * 0.04]
    );

    // Clavícula mecânica em aço usinado
    addMesh(
      chestGroup,
      new THREE.CapsuleGeometry(0.022, 0.22, 8, 14),
      machinedSteelMat,
      [side * 0.19, 0.37, 0.05],
      [0.12, 0, side * 1.25]
    );
  });

  // Esterno central e discreto filete LED azul-ciano
  const sternumGeo = createBeveledPlateGeo(
    [[-0.045, -0.15], [0.045, -0.15], [0.065, 0.14], [-0.065, 0.14]],
    0.05,
    0.012
  );
  addMesh(chestGroup, sternumGeo, darkArmorMat, [0, 0.19, 0.185], [-0.08, 0, 0]);
  addMesh(chestGroup, new THREE.CapsuleGeometry(0.0055, 0.085, 6, 12), electricBlueMat, [0, 0.21, 0.226], [-0.08, 0, 0]);

  // Gola protetora em titânio
  addMesh(
    chestGroup,
    new THREE.TorusGeometry(0.145, 0.028, 14, 32, Math.PI * 1.35),
    darkArmorMat,
    [0, 0.39, -0.01],
    [Math.PI / 2 + 0.18, 0, Math.PI * 0.82]
  );

  // ---- Pescoço Articulado ----
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 0.42, 0.0);
  chestGroup.add(neckGroup);

  addMesh(neckGroup, new THREE.CylinderGeometry(0.078, 0.095, 0.16, 20), matteTitaniumMat, [0, 0.07, 0]);
  for (let r = 0; r < 3; r++) {
    addMesh(
      neckGroup,
      new THREE.TorusGeometry(0.082, 0.008, 8, 24),
      machinedSteelMat,
      [0, 0.035 + r * 0.036, 0],
      [Math.PI / 2, 0, 0]
    );
  }
  [-1, 1].forEach(function (side) {
    addMesh(
      neckGroup,
      new THREE.CylinderGeometry(0.012, 0.014, 0.15, 10),
      machinedSteelMat,
      [side * 0.075, 0.07, -0.02],
      [0.14, 0, side * -0.18]
    );
  });

  // ---- Cabeça & Capacete Eclipse Executive + Visor Azul Elétrico ----
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.16, 0.01);
  neckGroup.add(headGroup);

  // Crânio esculpido (LatheGeometry suave)
  const skullProfile = [
    new THREE.Vector2(0.01, -0.11),
    new THREE.Vector2(0.085, -0.09),
    new THREE.Vector2(0.118, -0.02),
    new THREE.Vector2(0.132, 0.06),
    new THREE.Vector2(0.122, 0.14),
    new THREE.Vector2(0.085, 0.195),
    new THREE.Vector2(0.005, 0.215)
  ];
  const skullGeo = new THREE.LatheGeometry(skullProfile, 32);
  addMesh(headGroup, skullGeo, brushedGraphiteMat, [0, 0.06, -0.01], [0.06, 0, 0], [0.92, 1.05, 1.12]);

  // Cúpula frontal do visor em vidro fumê obsidiana
  addMesh(
    headGroup,
    new THREE.SphereGeometry(0.122, 32, 24),
    visorGlassMat,
    [0, 0.09, 0.036],
    [0.08, 0, 0],
    [0.88, 0.96, 1.04]
  );

  // Queixo / mandíbula metálica lapidada
  const jawGeo = createBeveledPlateGeo(
    [[-0.06, -0.07], [0.06, -0.07], [0.095, 0.02], [-0.095, 0.02]],
    0.09,
    0.015
  );
  addMesh(headGroup, jawGeo, darkArmorMat, [0, 0.01, 0.065], [0.22, 0, 0]);

  // Fenda horizontal fina do visor em azul elétrico (#00BFFF) posicionada na superfície externa do vidro
  const visorSlitGeo = new THREE.TorusGeometry(0.118, 0.0082, 12, 42, Math.PI * 0.56);
  addMesh(
    headGroup,
    visorSlitGeo,
    electricBlueMat,
    [0, 0.112, 0.062],
    [Math.PI / 2 + 0.08, 0, Math.PI * 0.22]
  );

  // Cápsulas temporais (orelhas) em titânio + anel usinado
  [-1, 1].forEach(function (side) {
    addMesh(
      headGroup,
      new THREE.CylinderGeometry(0.046, 0.046, 0.026, 24),
      darkArmorMat,
      [side * 0.114, 0.095, -0.005],
      [0, 0, Math.PI / 2]
    );
    addMesh(
      headGroup,
      new THREE.TorusGeometry(0.036, 0.0045, 8, 24),
      machinedSteelMat,
      [side * 0.128, 0.095, -0.005],
      [0, Math.PI / 2, 0]
    );
  });

  // --------------------------------------------------------------------------
  // 5. Braço Direito (Lado do Centro da Tela — Estendido com Mão Aberta e 5 Dedos)
  // --------------------------------------------------------------------------
  const rightShoulderGroup = new THREE.Group();
  rightShoulderGroup.position.set(-0.34, 0.31, 0.01);
  chestGroup.add(rightShoulderGroup);

  // Junta esférica do ombro + ombreira em grafite escovado
  addMesh(rightShoulderGroup, new THREE.SphereGeometry(0.088, 20, 16), matteTitaniumMat, [0, 0, 0]);
  addMesh(
    rightShoulderGroup,
    new THREE.SphereGeometry(0.108, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.58),
    brushedGraphiteMat,
    [-0.02, 0.03, 0],
    [0, 0, 0.36],
    [1.06, 1.0, 1.12]
  );

  // Braço superior direito
  const rightUpperArm = new THREE.Group();
  rightUpperArm.rotation.set(0.32, 0.08, 0.24);
  rightShoulderGroup.add(rightUpperArm);

  addMesh(rightUpperArm, new THREE.CapsuleGeometry(0.058, 0.24, 10, 18), darkArmorMat, [0, -0.18, 0]);
  addMesh(rightUpperArm, new THREE.CylinderGeometry(0.068, 0.06, 0.18, 18), brushedGraphiteMat, [-0.01, -0.16, 0.01]);

  // Cotovelo direito
  const rightElbowGroup = new THREE.Group();
  rightElbowGroup.position.set(0, -0.34, 0);
  rightElbowGroup.rotation.set(-1.38, -0.18, -0.16);
  rightUpperArm.add(rightElbowGroup);

  addMesh(rightElbowGroup, new THREE.CylinderGeometry(0.052, 0.052, 0.1, 18), machinedSteelMat, [0, 0, 0], [0, 0, Math.PI / 2]);

  // Antebraço direito projetado para frente/esquerda
  const rightForearm = new THREE.Group();
  rightElbowGroup.add(rightForearm);

  addMesh(rightForearm, new THREE.CylinderGeometry(0.058, 0.044, 0.28, 20), brushedGraphiteMat, [0, -0.16, 0]);
  addMesh(rightForearm, new THREE.CylinderGeometry(0.05, 0.048, 0.045, 18), darkArmorMat, [0, -0.29, 0]);
  addMesh(rightForearm, new THREE.TorusGeometry(0.046, 0.004, 8, 24), cyanAccMat, [0, -0.31, 0], [Math.PI / 2, 0, 0]);

  // Punho e Palma Aberta (orientada para cima sustentando o cérebro)
  const rightWristGroup = new THREE.Group();
  rightWristGroup.position.set(0, -0.33, 0);
  rightWristGroup.rotation.set(0.18, 0.15, -0.08);
  rightForearm.add(rightWristGroup);

  addMesh(rightWristGroup, new THREE.SphereGeometry(0.038, 14, 12), matteTitaniumMat, [0, 0, 0]);

  const rightPalmGroup = new THREE.Group();
  rightPalmGroup.position.set(0, -0.06, 0);
  rightWristGroup.add(rightPalmGroup);

  const palmPlateGeo = createBeveledPlateGeo(
    [[-0.048, -0.05], [0.048, -0.05], [0.056, 0.048], [-0.056, 0.048]],
    0.024,
    0.008
  );
  addMesh(rightPalmGroup, palmPlateGeo, darkArmorMat, [0, 0, 0], [Math.PI / 2, 0, 0]);

  // Emissor holográfico circular na face superior (+Z local = para cima acima da palma)
  addMesh(rightPalmGroup, new THREE.RingGeometry(0.014, 0.024, 24), cyanAccMat, [0, 0, 0.021], [0, 0, 0]);
  addMesh(rightPalmGroup, new THREE.CircleGeometry(0.013, 20), electricBlueMat, [0, 0, 0.0215], [0, 0, 0]);

  // Feixe holográfico volumétrico subindo da palma da mão (+Z local -> cima) em direção ao cérebro
  const beamConeGeo = new THREE.ConeGeometry(0.17, 0.34, 28, 1, true);
  const beamConeMat = track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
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
          float rays = 0.65 + 0.35 * sin(vUv.x * 38.0 + uTime * 2.4);
          float fade = smoothstep(0.0, 0.32, vUv.y) * smoothstep(1.0, 0.45, vUv.y);
          float alpha = fade * rays * (0.16 + uBoost * 0.18);
          vec3 col = mix(vec3(0.0, 0.9, 1.0), vec3(0.08, 0.48, 1.0), vUv.y);
          gl_FragColor = vec4(col, alpha);
        }
      `
    })
  );
  const beamCone = addMesh(rightPalmGroup, beamConeGeo, beamConeMat, [0, -0.01, 0.2], [-Math.PI / 2, 0, 0]);
  beamCone.renderOrder = 2;

  // Ponto de ancoragem 3D do cérebro exatamente acima da palma aberta (+Z local = cima)
  const brainAnchor = new THREE.Object3D();
  brainAnchor.position.set(0, -0.01, 0.32);
  rightPalmGroup.add(brainAnchor);

  // ---- 5 Dedos Articulados (Metacarpo + Falange Proximal + Falange Distal) ----
  const fingerRigs = [];

  function buildFinger(basePos, baseRot, lengthScale, isThumb) {
    const knuckle = new THREE.Group();
    knuckle.position.set(basePos[0], basePos[1], basePos[2]);
    knuckle.rotation.set(baseRot[0], baseRot[1], baseRot[2]);
    rightPalmGroup.add(knuckle);

    addMesh(knuckle, new THREE.SphereGeometry(0.011 * lengthScale, 10, 8), machinedSteelMat, [0, 0, 0]);

    const proxLen = 0.044 * lengthScale;
    const proxGroup = new THREE.Group();
    knuckle.add(proxGroup);

    addMesh(proxGroup, new THREE.CapsuleGeometry(0.0085 * lengthScale, proxLen, 6, 10), brushedGraphiteMat, [0, -proxLen * 0.55, 0]);

    const distGroup = new THREE.Group();
    distGroup.position.set(0, -proxLen * 1.08, 0);
    proxGroup.add(distGroup);

    addMesh(distGroup, new THREE.SphereGeometry(0.009 * lengthScale, 8, 8), matteTitaniumMat, [0, 0, 0]);
    const distLen = 0.036 * lengthScale;
    addMesh(distGroup, new THREE.CapsuleGeometry(0.0072 * lengthScale, distLen, 6, 10), darkArmorMat, [0, -distLen * 0.55, 0]);

    fingerRigs.push({
      proxGroup: proxGroup,
      distGroup: distGroup,
      baseCurlX: isThumb ? 0.36 : 0.38,
      baseDistX: isThumb ? 0.42 : 0.46,
      phase: fingerRigs.length * 1.15
    });
  }

  // Polegar + Indicador + Médio + Anelar + Mínimo curvados naturalmente para cima
  buildFinger([-0.056, -0.018, -0.012], [0.22, -0.35, -0.68], 0.92, true);
  buildFinger([-0.038, -0.054, -0.004], [0.18, 0, -0.06], 0.96, false);
  buildFinger([-0.013, -0.058, -0.004], [0.15, 0, 0], 1.04, false);
  buildFinger([0.013, -0.055, -0.004], [0.2, 0, 0.05], 0.96, false);
  buildFinger([0.037, -0.049, -0.004], [0.26, 0, 0.12], 0.82, false);

  // --------------------------------------------------------------------------
  // 6. Braço Esquerdo (Lado Direito da Tela — Postura Executiva Serena)
  // --------------------------------------------------------------------------
  const leftShoulderGroup = new THREE.Group();
  leftShoulderGroup.position.set(0.34, 0.31, -0.01);
  chestGroup.add(leftShoulderGroup);

  addMesh(leftShoulderGroup, new THREE.SphereGeometry(0.088, 20, 16), matteTitaniumMat, [0, 0, 0]);
  addMesh(
    leftShoulderGroup,
    new THREE.SphereGeometry(0.108, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.58),
    brushedGraphiteMat,
    [0.02, 0.03, 0],
    [0, 0, -0.36],
    [1.06, 1.0, 1.12]
  );

  const leftUpperArm = new THREE.Group();
  leftUpperArm.rotation.set(0.08, -0.06, -0.18);
  leftShoulderGroup.add(leftUpperArm);

  addMesh(leftUpperArm, new THREE.CapsuleGeometry(0.058, 0.24, 10, 18), darkArmorMat, [0, -0.18, 0]);
  addMesh(leftUpperArm, new THREE.CylinderGeometry(0.068, 0.06, 0.18, 18), brushedGraphiteMat, [0.01, -0.16, 0.01]);

  const leftElbowGroup = new THREE.Group();
  leftElbowGroup.position.set(0, -0.34, 0);
  leftElbowGroup.rotation.set(-0.24, 0, 0.08);
  leftUpperArm.add(leftElbowGroup);

  addMesh(leftElbowGroup, new THREE.CylinderGeometry(0.052, 0.052, 0.1, 18), machinedSteelMat, [0, 0, 0], [0, 0, Math.PI / 2]);
  addMesh(leftElbowGroup, new THREE.CylinderGeometry(0.056, 0.042, 0.28, 20), brushedGraphiteMat, [0, -0.16, 0]);

  // --------------------------------------------------------------------------
  // 7. Resize, Projeção da Palma & Loop de Animação Articulada
  // --------------------------------------------------------------------------
  const palmWorldVec = new THREE.Vector3();
  const palmProjectedVec = new THREE.Vector3();
  let width = 800;
  let height = 600;

  function getDprLimit() {
    if (currentTier === "HIGH") return Math.min(window.devicePixelRatio || 1, 2);
    if (currentTier === "BALANCED") return Math.min(window.devicePixelRatio || 1, 1.4);
    return 1;
  }

  function resize() {
    if (disposed) return;
    const rect = canvas.getBoundingClientRect();
    width = Math.max(240, Math.round(rect.width || 800));
    height = Math.max(200, Math.round(rect.height || 600));
    const dpr = getDprLimit();
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  let resizeObserver = null;
  if (typeof ResizeObserver === "function") {
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
  }
  window.addEventListener("resize", resize);
  resize();

  let startMs = performance.now();
  let lastMs = startMs;
  let openFactor = 0;
  let hoverFactor = 0;
  let zoomFactor = 0;

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function renderOnce(nowMs) {
    if (disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) * 0.001));
    lastMs = nowMs;
    const t = (nowMs - startMs) * 0.001;

    smoothPtrX += (pointerX - smoothPtrX) * Math.min(1, dt * 4.5);
    smoothPtrY += (pointerY - smoothPtrY) * Math.min(1, dt * 4.5);

    openFactor += ((isOpen ? 1 : 0) - openFactor) * Math.min(1, dt * 5.2);
    hoverFactor += ((isHoveringBrain ? 1 : 0) - hoverFactor) * Math.min(1, dt * 6.5);
    zoomFactor += ((isZooming ? 1 : 0) - zoomFactor) * Math.min(1, dt * 6.0);
    pulseEnergy = Math.max(0, pulseEnergy - dt * 1.45);

    const energyBoost = Math.min(1.4, hoverFactor * 0.55 + openFactor * 0.7 + pulseEnergy * 0.9);

    // 1. Respiração e postura executiva discreta na coluna e ombros
    const breath = Math.sin(t * 1.25);
    spineGroup.rotation.x = 0.02 + breath * 0.015 + smoothPtrY * 0.025;
    spineGroup.rotation.y = smoothPtrX * 0.04;
    chestGroup.position.y = 0.44 + breath * 0.006;

    rightShoulderGroup.position.y = 0.31 + breath * 0.005 + openFactor * 0.025;
    leftShoulderGroup.position.y = 0.31 + breath * 0.005;
    leftUpperArm.rotation.z = -0.18 - breath * 0.012;

    // 2. Cabeça acompanhando suavemente o cursor dentro de limites anatômicos
    const targetHeadYaw = clamp(smoothPtrX * 0.24 - 0.14 + openFactor * 0.06, -0.38, 0.22);
    const targetHeadPitch = clamp(smoothPtrY * 0.14 + 0.06 - openFactor * 0.08, -0.18, 0.24);
    headGroup.rotation.y += (targetHeadYaw - headGroup.rotation.y) * Math.min(1, dt * 5.5);
    headGroup.rotation.x += (targetHeadPitch - headGroup.rotation.x) * Math.min(1, dt * 5.5);
    headGroup.rotation.z = clamp(-smoothPtrX * 0.04, -0.06, 0.06);

    // 3. Ajustes delicados no braço, punho e 5 dedos articulados
    rightElbowGroup.rotation.x = -1.38 - openFactor * 0.08 + Math.sin(t * 0.9) * 0.02;
    rightWristGroup.rotation.x = 0.18 + Math.sin(t * 1.1) * 0.03 + smoothPtrY * 0.04;
    rightWristGroup.rotation.z = -0.08 + smoothPtrX * 0.04;

    for (let i = 0; i < fingerRigs.length; i++) {
      const f = fingerRigs[i];
      const wave = Math.sin(t * (1.5 + energyBoost * 0.7) + f.phase);
      const relaxOpen = energyBoost * 0.08;
      f.proxGroup.rotation.x = f.baseCurlX + wave * 0.04 - relaxOpen;
      f.distGroup.rotation.x = f.baseDistX + wave * 0.055 - relaxOpen * 0.6;
    }

    // 4. Visor azul elétrico & luz dinâmica do cérebro sobre o robô
    const visorPulse = 2.25 + Math.sin(t * 2.2) * 0.25 + energyBoost * 1.35;
    electricBlueMat.emissiveIntensity = visorPulse;
    cyanAccMat.emissiveIntensity = 1.3 + energyBoost * 1.1;

    beamConeMat.uniforms.uTime.value = t;
    beamConeMat.uniforms.uBoost.value = energyBoost;

    brainAnchor.getWorldPosition(palmWorldVec);
    brainPointLight.position.copy(palmWorldVec);
    brainPointLight.intensity = 3.2 + Math.sin(t * 2.8) * 0.35 + energyBoost * 2.8;

    // 5. Aproximação suave de câmera ao clicar / abrir rede
    const targetCamZ = 3.35 - openFactor * 0.22 - zoomFactor * 0.85;
    const targetCamX = 0.05 - openFactor * 0.14 + smoothPtrX * 0.06;
    const targetCamY = 0.28 + openFactor * 0.05 - smoothPtrY * 0.04;
    camera.position.x += (targetCamX - camera.position.x) * Math.min(1, dt * 4.5);
    camera.position.y += (targetCamY - camera.position.y) * Math.min(1, dt * 4.5);
    camera.position.z += (targetCamZ - camera.position.z) * Math.min(1, dt * 5.0);
    camera.lookAt(-0.08 - openFactor * 0.06, 0.22, 0);

    renderer.render(scene, camera);

    // Atualiza posição da âncora da palma na tela para manter o cérebro 3D alinhado acima da mão
    if (typeof opts.onPalmProject === "function") {
      palmProjectedVec.copy(palmWorldVec).project(camera);
      const normX = (palmProjectedVec.x + 1) * 0.5;
      const normY = (1 - palmProjectedVec.y) * 0.5;
      opts.onPalmProject(normX, normY);
    }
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
    hostLayer.classList.add("has-3d-robot");
  }
  renderOnce(performance.now());
  if (!isPaused) {
    rafId = requestAnimationFrame(loop);
  }

  return {
    setPointer: function (nx, ny) {
      pointerX = clamp(nx || 0, -1, 1);
      pointerY = clamp(ny || 0, -1, 1);
    },
    setState: function (state) {
      const s = state || {};
      if (typeof s.open === "boolean") isOpen = s.open;
      if (typeof s.hoveringBrain === "boolean") isHoveringBrain = s.hoveringBrain;
      if (typeof s.zooming === "boolean") isZooming = s.zooming;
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
    triggerPulse: function () {
      pulseEnergy = 1;
      if (isPaused) renderOnce(performance.now());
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
      if (hostLayer) hostLayer.classList.remove("has-3d-robot");
      disposables.forEach(function (item) {
        if (item && typeof item.dispose === "function") {
          item.dispose();
        }
      });
      renderer.dispose();
    }
  };
}
