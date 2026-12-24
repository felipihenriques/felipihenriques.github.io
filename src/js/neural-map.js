(function (global) {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function mixChannel(a, b, t) {
    return Math.round(a + (b - a) * t);
  }

  function addUniqueEdge(edgeSet, edgeList, a, b, isDetail) {
    if (a === b) return;
    const i = Math.min(a, b);
    const j = Math.max(a, b);
    const key = i + ":" + j;
    if (!edgeSet.has(key)) {
      edgeSet.add(key);
      edgeList.push([i, j, Boolean(isDetail)]);
    }
  }

  function finalizeMesh(rawVerts, faces, extraEdges, opts) {
    const cfg = opts || {};
    const edgeSet = new Set();
    const edges = [];

    (faces || []).forEach(function (tri) {
      addUniqueEdge(edgeSet, edges, tri[0], tri[1], false);
      addUniqueEdge(edgeSet, edges, tri[1], tri[2], false);
      addUniqueEdge(edgeSet, edges, tri[2], tri[0], false);
    });

    (extraEdges || []).forEach(function (pair) {
      addUniqueEdge(edgeSet, edges, pair[0], pair[1], true);
    });

    // Normaliza o centro de gravidade para (0,0,0) e escala unitária aproximada [-1..1]
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    rawVerts.forEach(function (v) {
      if (v[0] < minX) minX = v[0];
      if (v[0] > maxX) maxX = v[0];
      if (v[1] < minY) minY = v[1];
      if (v[1] > maxY) maxY = v[1];
      if (v[2] < minZ) minZ = v[2];
      if (v[2] > maxZ) maxZ = v[2];
    });

    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const span = Math.max(maxX - minX, maxY - minY, 0.001);
    const norm = 1.72 / span;

    const vertices = rawVerts.map(function (v, idx) {
      return {
        x: (v[0] - cx) * norm,
        y: (v[1] - cy) * norm,
        z: (v[2] - cz) * norm,
        major: idx % 3 === 0
      };
    });

    return {
      vertices: vertices,
      faces: faces || [],
      edges: edges,
      baseYaw: cfg.baseYaw !== undefined ? cfg.baseYaw : -0.26,
      basePitch: cfg.basePitch !== undefined ? cfg.basePitch : 0.16,
      baseRoll: cfg.baseRoll || 0,
      yawAmp: cfg.yawAmp !== undefined ? cfg.yawAmp : 0.28,
      pitchAmp: cfg.pitchAmp !== undefined ? cfg.pitchAmp : 0.12,
      speed: cfg.speed || 0.72,
      phase: cfg.phase || 0,
      scale: cfg.scale || 1
    };
  }

  /**
   * 1) SOBRE — Cérebro anatômico 3D volumétrico (dois hemisférios simétricos + fissura + sulcos internos)
   */
  function createBrainMesh() {
    const verts = [];
    const faces = [];
    const extras = [];

    // Perfil lateral em camadas de profundidade formando hemisfério convexo 3D
    const outerPts = [
      [-10, -44], [-34, -42], [-56, -30], [-72, -12], [-78, 12],
      [-70, 34], [-50, 48], [-22, 52], [-8, 38], [-8, 8], [-8, -22]
    ];
    const midPts = [
      [-14, -30], [-36, -24], [-52, -8], [-54, 16], [-38, 32], [-16, 26], [-14, -4]
    ];
    const innerPts = [
      [-26, -12], [-38, 4], [-28, 18], [-18, 6]
    ];

    function buildHemisphere(signX) {
      const base = verts.length;

      // Anel externo (borda medial / silhueta) em z = -10..+12
      outerPts.forEach(function (p, idx) {
        const z = idx >= 8 ? -4 : (idx % 2 === 0 ? -12 : 10);
        verts.push([p[0] * signX, p[1], z]);
      });
      // Anel médio elevado convexo (z = +26)
      midPts.forEach(function (p) {
        verts.push([p[0] * signX, p[1], 26]);
      });
      // Domo central saliente (z = +38)
      innerPts.forEach(function (p) {
        verts.push([p[0] * signX, p[1], 38]);
      });
      // Camada posterior espelhada para dar volume 3D completo ao rotacionar
      midPts.forEach(function (p) {
        verts.push([p[0] * signX, p[1], -28]);
      });
      innerPts.forEach(function (p) {
        verts.push([p[0] * signX, p[1], -38]);
      });

      const o = base;
      const m = base + 11;
      const c = base + 18;
      const mb = base + 22;
      const cb = base + 29;

      // Triangulação frontal
      faces.push(
        [o + 0, o + 1, m + 0], [o + 1, m + 1, m + 0], [o + 1, o + 2, m + 1],
        [o + 2, o + 3, m + 1], [o + 3, m + 2, m + 1], [o + 3, o + 4, m + 2],
        [o + 4, o + 5, m + 3], [o + 4, m + 3, m + 2], [o + 5, o + 6, m + 4],
        [o + 5, m + 4, m + 3], [o + 6, o + 7, m + 4], [o + 7, o + 8, m + 5],
        [o + 7, m + 5, m + 4], [o + 8, o + 9, m + 5], [o + 9, m + 6, m + 5],
        [o + 9, o + 10, m + 6], [o + 10, o + 0, m + 0], [o + 10, m + 0, m + 6],
        [m + 0, m + 1, c + 0], [m + 1, m + 2, c + 1], [m + 1, c + 1, c + 0],
        [m + 2, m + 3, c + 1], [m + 3, c + 2, c + 1], [m + 3, m + 4, c + 2],
        [m + 4, m + 5, c + 2], [m + 5, c + 3, c + 2], [m + 5, m + 6, c + 3],
        [m + 6, m + 0, c + 0], [m + 6, c + 0, c + 3], [c + 0, c + 1, c + 3],
        [c + 1, c + 2, c + 3]
      );

      // Triangulação traseira (mesma silhueta com profundidade oposta)
      faces.push(
        [o + 0, o + 1, mb + 0], [o + 1, mb + 1, mb + 0], [o + 2, o + 3, mb + 1],
        [o + 3, o + 4, mb + 2], [o + 4, o + 5, mb + 3], [o + 5, o + 6, mb + 4],
        [o + 6, o + 7, mb + 4], [o + 7, o + 8, mb + 5], [o + 8, o + 9, mb + 5],
        [o + 9, o + 10, mb + 6], [o + 10, o + 0, mb + 0],
        [mb + 0, mb + 1, cb + 0], [mb + 1, mb + 2, cb + 1], [mb + 2, mb + 3, cb + 1],
        [mb + 3, mb + 4, cb + 2], [mb + 4, mb + 5, cb + 2], [mb + 5, mb + 6, cb + 3],
        [mb + 6, mb + 0, cb + 0], [cb + 0, cb + 1, cb + 3], [cb + 1, cb + 2, cb + 3]
      );

      // Conexões internas entre camadas (frente ↔ trás) dando volume sináptico
      for (let i = 0; i < 7; i++) {
        extras.push([m + i, mb + i]);
      }
      for (let j = 0; j < 4; j++) {
        extras.push([c + j, cb + j]);
      }

      return base;
    }

    const leftBase = buildHemisphere(1);
    const rightBase = buildHemisphere(-1);

    // Pontes centrais do corpo caloso ligando os dois hemisférios
    extras.push(
      [leftBase + 0, rightBase + 0],
      [leftBase + 8, rightBase + 8],
      [leftBase + 9, rightBase + 9],
      [leftBase + 10, rightBase + 10],
      [leftBase + 11, rightBase + 11],
      [leftBase + 17, rightBase + 17]
    );

    return finalizeMesh(verts, faces, extras, {
      baseYaw: 0.24,
      basePitch: 0.18,
      yawAmp: 0.6,
      pitchAmp: 0.24,
      speed: 1.04,
      phase: 0.2,
      scale: 1.04
    });
  }

  /**
   * 2) JORNADA — Foguete espacial 3D volumétrico (ogiva, anéis cilíndricos, escotilha, 3 aletas e bocal)
   */
  function createRocketMesh() {
    const verts = [];
    const faces = [];
    const extras = [];

    const sides = 8;
    // Seções longitudinais ao longo do eixo Y do foguete (-72 topo .. +56 base)
    const rings = [
      { y: -48, r: 12 },
      { y: -24, r: 21 },
      { y: 6, r: 23 },
      { y: 34, r: 18 },
      { y: 48, r: 12 }
    ];

    const tipIdx = 0;
    verts.push([0, -72, 0]);

    const ringOffsets = [];
    rings.forEach(function (ring) {
      ringOffsets.push(verts.length);
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2;
        verts.push([Math.cos(a) * ring.r, ring.y, Math.sin(a) * ring.r]);
      }
    });

    // Cone frontal ligando ponta ao primeiro anel
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      faces.push([tipIdx, ringOffsets[0] + i, ringOffsets[0] + next]);
    }

    // Corpo facetado entre anéis consecutivos
    for (let r = 0; r < ringOffsets.length - 1; r++) {
      const curr = ringOffsets[r];
      const nextRing = ringOffsets[r + 1];
      for (let i = 0; i < sides; i++) {
        const next = (i + 1) % sides;
        faces.push(
          [curr + i, nextRing + i, nextRing + next],
          [curr + i, nextRing + next, curr + next]
        );
      }
    }

    // Bocal traseiro aberto
    const nozzleRing = verts.length;
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      verts.push([Math.cos(a) * 15, 62, Math.sin(a) * 15]);
    }
    const baseRing = ringOffsets[ringOffsets.length - 1];
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      faces.push(
        [baseRing + i, nozzleRing + i, nozzleRing + next],
        [baseRing + i, nozzleRing + next, baseRing + next]
      );
    }

    // 3 aletas estabilizadoras com volume triangular
    const finAngles = [0, Math.PI, Math.PI * 0.5];
    finAngles.forEach(function (ang) {
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      const rootTop = verts.length;
      verts.push([cos * 21, 14, sin * 21]);
      verts.push([cos * 16, 44, sin * 16]);
      verts.push([cos * 39, 54, sin * 39]);
      verts.push([cos * 34, 34, sin * 34]);
      faces.push(
        [rootTop, rootTop + 1, rootTop + 2],
        [rootTop, rootTop + 2, rootTop + 3]
      );
    });

    // Escotilha circular frontal
    const portholeStart = verts.length;
    const portSides = 6;
    for (let i = 0; i < portSides; i++) {
      const a = (i / portSides) * Math.PI * 2;
      verts.push([Math.cos(a) * 8, -4 + Math.sin(a) * 8, 24.5]);
    }
    for (let i = 0; i < portSides; i++) {
      extras.push([portholeStart + i, portholeStart + ((i + 1) % portSides)]);
    }

    return finalizeMesh(verts, faces, extras, {
      baseYaw: -0.35,
      basePitch: 0.24,
      baseRoll: 0.54,
      yawAmp: 0.64,
      pitchAmp: 0.24,
      speed: 1.12,
      phase: 1.1,
      scale: 1.02
    });
  }

  /**
   * 3) HABILIDADES — Símbolo </> extrudado em 3D com volume e malha interna
   */
  function createCodeMesh() {
    const verts = [];
    const faces = [];
    const extras = [];
    const depth = 11;

    function addExtrudedQuadStrip(pts2d) {
      const f = verts.length;
      pts2d.forEach(function (p) {
        verts.push([p[0], p[1], depth]);
      });
      const b = verts.length;
      pts2d.forEach(function (p) {
        verts.push([p[0], p[1], -depth]);
      });

      const n = pts2d.length;
      for (let i = 0; i < n; i++) {
        const next = (i + 1) % n;
        // Laterais de extrusão (dão espessura 3D real)
        faces.push([f + i, b + i, b + next], [f + i, b + next, f + next]);
      }
      // Diagonais da face frontal e traseira
      for (let i = 1; i < n - 1; i++) {
        faces.push([f + 0, f + i, f + i + 1]);
        faces.push([b + 0, b + i, b + i + 1]);
      }
      // Arestas internas de reforço
      for (let i = 0; i < n; i++) {
        extras.push([f + i, b + i]);
      }
    }

    // Colchete '<'
    addExtrudedQuadStrip([
      [-24, -30], [-16, -22], [-44, 0], [-16, 22], [-24, 30], [-60, 0]
    ]);
    // Barra inclinada '/'
    addExtrudedQuadStrip([
      [8, -36], [18, -33], [-8, 36], [-18, 33]
    ]);
    // Colchete '>'
    addExtrudedQuadStrip([
      [24, -30], [60, 0], [24, 30], [16, 22], [44, 0], [16, -22]
    ]);

    return finalizeMesh(verts, faces, extras, {
      baseYaw: 0.28,
      basePitch: 0.16,
      yawAmp: 0.62,
      pitchAmp: 0.24,
      speed: 1.06,
      phase: 2.1,
      scale: 0.98
    });
  }

  /**
   * 4) LIDERANÇA — Equipe de 3 pessoas em 3D volumétrico (cabeças geodésicas + ombros arqueados)
   */
  function createTeamMesh() {
    const verts = [];
    const faces = [];
    const extras = [];

    function addPerson(cx, cz, headY, headR, shoulderY, shoulderW, shoulderD) {
      // Cabeça esférica 3D em 3 anéis de latitude
      const topIdx = verts.length;
      verts.push([cx, headY - headR, cz]);
      const rings = [
        { y: headY - headR * 0.42, r: headR * 0.84 },
        { y: headY + headR * 0.22, r: headR * 0.94 }
      ];
      const segs = 7;
      const ringStarts = [];

      rings.forEach(function (ring) {
        ringStarts.push(verts.length);
        for (let i = 0; i < segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          verts.push([cx + Math.cos(a) * ring.r, ring.y, cz + Math.sin(a) * ring.r]);
        }
      });

      const chinIdx = verts.length;
      verts.push([cx, headY + headR * 0.98, cz]);

      for (let i = 0; i < segs; i++) {
        const next = (i + 1) % segs;
        faces.push([topIdx, ringStarts[0] + i, ringStarts[0] + next]);
        faces.push(
          [ringStarts[0] + i, ringStarts[1] + i, ringStarts[1] + next],
          [ringStarts[0] + i, ringStarts[1] + next, ringStarts[0] + next]
        );
        faces.push([ringStarts[1] + i, chinIdx, ringStarts[1] + next]);
      }

      // Tronco / ombros 3D com arco superior e base oval
      const neckIdx = verts.length;
      verts.push([cx, shoulderY - shoulderW * 0.62, cz]);

      const midRow = verts.length;
      const torsoSegs = 8;
      for (let i = 0; i < torsoSegs; i++) {
        const a = (i / torsoSegs) * Math.PI * 2;
        verts.push([
          cx + Math.cos(a) * (shoulderW * 0.85),
          shoulderY - shoulderW * 0.2,
          cz + Math.sin(a) * (shoulderD * 0.85)
        ]);
      }

      const hemRow = verts.length;
      for (let i = 0; i < torsoSegs; i++) {
        const a = (i / torsoSegs) * Math.PI * 2;
        verts.push([
          cx + Math.cos(a) * shoulderW,
          shoulderY + 14,
          cz + Math.sin(a) * shoulderD
        ]);
      }

      for (let i = 0; i < torsoSegs; i++) {
        const next = (i + 1) % torsoSegs;
        faces.push([neckIdx, midRow + i, midRow + next]);
        faces.push(
          [midRow + i, hemRow + i, hemRow + next],
          [midRow + i, hemRow + next, midRow + next]
        );
      }
      extras.push([chinIdx, neckIdx]);
    }

    addPerson(-44, -14, -22, 11, 20, 22, 11);
    addPerson(44, -14, -22, 11, 20, 22, 11);
    addPerson(0, 14, -14, 13.5, 32, 29, 14);

    return finalizeMesh(verts, faces, extras, {
      baseYaw: -0.22,
      basePitch: 0.16,
      yawAmp: 0.56,
      pitchAmp: 0.22,
      speed: 0.98,
      phase: 3.1,
      scale: 1.02
    });
  }

  /**
   * 5) PROJETOS — Engrenagem mecânica 3D extrudada (10 dentes, aro interno e eixo vazado)
   */
  function createGearMesh() {
    const verts = [];
    const faces = [];
    const extras = [];

    const teeth = 10;
    const steps = teeth * 2;
    const depth = 10;

    function addRingLayer(zOffset) {
      const innerStart = verts.length;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2 - Math.PI / 2;
        verts.push([Math.cos(a) * 20, Math.sin(a) * 20, zOffset]);
      }
      const midStart = verts.length;
      for (let i = 0; i < steps; i++) {
        const a = ((i + 0.5) / steps) * Math.PI * 2 - Math.PI / 2;
        verts.push([Math.cos(a) * 34, Math.sin(a) * 34, zOffset]);
      }
      const rootStart = verts.length;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2 - Math.PI / 2;
        verts.push([Math.cos(a) * 45, Math.sin(a) * 45, zOffset]);
      }
      const tipStart = verts.length;
      for (let t = 0; t < teeth; t++) {
        const ca = (t / teeth) * Math.PI * 2 - Math.PI / 2;
        verts.push([Math.cos(ca - 0.12) * 58, Math.sin(ca - 0.12) * 58, zOffset]);
        verts.push([Math.cos(ca + 0.12) * 58, Math.sin(ca + 0.12) * 58, zOffset]);
      }

      for (let i = 0; i < steps; i++) {
        const next = (i + 1) % steps;
        faces.push(
          [innerStart + i, innerStart + next, midStart + i],
          [innerStart + next, midStart + next, midStart + i],
          [midStart + i, midStart + next, rootStart + next],
          [midStart + i, rootStart + next, rootStart + i]
        );
      }

      for (let t = 0; t < teeth; t++) {
        const r1 = rootStart + ((t * 2 - 1 + steps) % steps);
        const rC = rootStart + t * 2;
        const r2 = rootStart + ((t * 2 + 1) % steps);
        const t1 = tipStart + t * 2;
        const t2 = t1 + 1;
        faces.push([r1, rC, t1], [rC, t2, t1], [rC, r2, t2]);
      }

      return { innerStart: innerStart, tipStart: tipStart };
    }

    const front = addRingLayer(depth);
    const back = addRingLayer(-depth);

    // Laterais ligando frente ↔ trás (nos dentes e no furo interno)
    for (let i = 0; i < steps; i++) {
      const next = (i + 1) % steps;
      faces.push(
        [front.innerStart + i, back.innerStart + i, back.innerStart + next],
        [front.innerStart + i, back.innerStart + next, front.innerStart + next]
      );
    }
    for (let t = 0; t < teeth; t++) {
      const t1 = t * 2;
      const t2 = t1 + 1;
      extras.push([front.tipStart + t1, back.tipStart + t1]);
      extras.push([front.tipStart + t2, back.tipStart + t2]);
      extras.push([front.tipStart + t1, back.tipStart + t2]);
    }

    return finalizeMesh(verts, faces, extras, {
      baseYaw: 0.34,
      basePitch: 0.24,
      yawAmp: 0.58,
      pitchAmp: 0.26,
      speed: 0.96,
      phase: 4.0,
      scale: 0.96
    });
  }

  /**
   * 6) CONTATO — Avião de papel 3D em origami (asas elevadas, dobra central e quilha inferior)
   */
  function createPaperPlaneMesh() {
    const verts = [
      [58, -28, 0],     // 0: bico frontal
      [-52, 8, -32],    // 1: ponta asa esquerda
      [-28, 12, -16],   // 2: meio asa esquerda
      [-16, 46, 0],     // 3: base inferior da quilha
      [-2, 16, 0],      // 4: dobra central (vinco superior)
      [22, 26, 26],     // 5: asa direita traseira
      [-10, -8, -14],   // 6: bordo de ataque esquerdo
      [18, -4, 4],      // 7: nervura frontal
      [34, 4, 22],      // 8: bordo de ataque direito
      [-22, 24, -6],    // 9: dobra interna esquerda
      [14, -14, -8],    // 10: subdivisão asa esquerda
      [30, -8, 12]      // 11: subdivisão asa direita
    ];

    const faces = [
      [1, 6, 2], [6, 10, 2], [10, 0, 7], [10, 7, 2],
      [7, 0, 4], [2, 7, 4], [2, 4, 9], [2, 9, 3],
      [4, 9, 3], [4, 0, 11], [4, 11, 8], [4, 8, 5],
      [11, 0, 8], [8, 0, 5]
    ];

    const extras = [
      [0, 3],
      [6, 4],
      [3, 5]
    ];

    return finalizeMesh(verts, faces, extras, {
      baseYaw: -0.24,
      basePitch: 0.26,
      yawAmp: 0.62,
      pitchAmp: 0.24,
      speed: 1.14,
      phase: 5.0,
      scale: 1.04
    });
  }

  const MESHES = {
    sobre: createBrainMesh(),
    jornada: createRocketMesh(),
    habilidades: createCodeMesh(),
    lideranca: createTeamMesh(),
    projetos: createGearMesh(),
    contato: createPaperPlaneMesh()
  };

  function rotateAndProject(mesh, rx, ry, rz, size) {
    const cosY = Math.cos(ry);
    const sinY = Math.sin(ry);
    const cosX = Math.cos(rx);
    const sinX = Math.sin(rx);
    const cosZ = Math.cos(rz);
    const sinZ = Math.sin(rz);

    const fov = 4.2;
    const half = size * 0.5;
    const scale = size * 0.39 * mesh.scale;

    return mesh.vertices.map(function (v) {
      // Rotação em Z (inclinação base)
      const xz = v.x * cosZ - v.y * sinZ;
      const yz = v.x * sinZ + v.y * cosZ;
      const zz = v.z;

      // Rotação em Y (giro em perspectiva)
      const xy = xz * cosY + zz * sinY;
      const zy = -xz * sinY + zz * cosY;
      const yy = yz;

      // Rotação em X (inclinação leve)
      const yx = yy * cosX - zy * sinX;
      const zx = yy * sinX + zy * cosX;
      const xx = xy;

      const persp = fov / (fov + zx * 0.85);
      return {
        sx: half + xx * scale * persp,
        sy: half + yx * scale * persp,
        depth: zx,
        major: v.major
      };
    });
  }

  /**
   * Desenha uma constelação 3D no <canvas> com pontos luminosos, malha interna, pulsos sinápticos e hover glow azul.
   */
  function drawMeshCanvas(canvas, mesh, rx, ry, rz, hoverMix, tSec) {
    const rect = canvas.getBoundingClientRect();
    const cssSize = Math.max(48, Math.round(rect.width || canvas.clientWidth || 72));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pixelSize = Math.round(cssSize * dpr);

    if (canvas.width !== pixelSize || canvas.height !== pixelSize) {
      canvas.width = pixelSize;
      canvas.height = pixelSize;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssSize, cssSize);

    const projected = rotateAndProject(mesh, rx, ry, rz, cssSize);
    const t = clamp(hoverMix, 0, 1);
    const time = tSec || 0;
    const breathe = 0.5 + 0.5 * Math.sin(time * 1.45 + mesh.phase);

    // Aura holográfica branca limpa em torno dos nós da rede neural
    const auraAlpha = 0.06 + breathe * 0.04 + t * 0.16;
    const grad = ctx.createRadialGradient(
      cssSize * 0.5,
      cssSize * 0.5,
      cssSize * 0.06,
      cssSize * 0.5,
      cssSize * 0.5,
      cssSize * 0.48
    );
    grad.addColorStop(0, "rgba(255, 255, 255, " + auraAlpha.toFixed(3) + ")");
    grad.addColorStop(0.65, "rgba(255, 240, 242, " + (auraAlpha * 0.36).toFixed(3) + ")");
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cssSize, cssSize);

    // Facetas sutis translúcidas em branco puro
    const facetAlpha = 0.03 + t * 0.085;
    ctx.fillStyle = "rgba(255, 255, 255, " + facetAlpha.toFixed(3) + ")";

    mesh.faces.forEach(function (tri) {
      const a = projected[tri[0]];
      const b = projected[tri[1]];
      const c = projected[tri[2]];
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.lineTo(c.sx, c.sy);
      ctx.closePath();
      ctx.fill();
    });

    // Arestas internas da constelação em branco luminoso nítido
    const lineR = 255;
    const lineG = 255;
    const lineB = 255;

    ctx.save();
    ctx.lineCap = "round";

    mesh.edges.forEach(function (edge) {
      const a = projected[edge[0]];
      const b = projected[edge[1]];
      const avgDepth = (a.depth + b.depth) * 0.5;
      const depthShade = clamp(0.76 - avgDepth * 0.22, 0.42, 1);
      const baseAlpha = edge[2] ? 0.44 : 0.68;
      const alpha = (baseAlpha + t * 0.3) * depthShade;
      ctx.strokeStyle =
        "rgba(" + lineR + "," + lineG + "," + lineB + "," + clamp(alpha, 0.24, 0.98).toFixed(3) + ")";
      ctx.lineWidth = (edge[2] ? 0.72 : 0.94) + t * 0.35;
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.stroke();
    });

    // Pulsos sinápticos brancos luminosos percorrendo os ícones wireframe
    if (time > 0 && mesh.edges.length > 0) {
      const sparkCount = 4;
      for (let s = 0; s < sparkCount; s++) {
        const travel = time * (0.62 + s * 0.13) + s * 1.37 + mesh.phase;
        const edgeIdx = Math.floor(travel * 1.8) % mesh.edges.length;
        const p = (travel * 1.8) % 1;
        const edge = mesh.edges[edgeIdx];
        const a = projected[edge[0]];
        const b = projected[edge[1]];
        const sx = a.sx + (b.sx - a.sx) * p;
        const sy = a.sy + (b.sy - a.sy) * p;
        const fade = Math.sin(p * Math.PI);

        ctx.fillStyle = "rgba(255, 255, 255, " + ((0.38 + t * 0.42) * fade).toFixed(2) + ")";
        ctx.beginPath();
        ctx.arc(sx, sy, 2.2 + t * 0.7, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "rgba(255, 255, 255, " + (0.96 * fade).toFixed(2) + ")";
        ctx.beginPath();
        ctx.arc(sx, sy, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Vértices luminosos em branco puro (#ffffff)
    const dotR = 255;
    const dotG = 255;
    const dotB = 255;

    projected.forEach(function (pt, idx) {
      const depthFactor = clamp(0.84 - pt.depth * 0.22, 0.5, 1.05);
      const twinkle = time > 0 ? 0.5 + 0.5 * Math.sin(time * 2.6 + idx * 0.9 + mesh.phase) : 0.5;
      const radius =
        (pt.major ? 1.55 : 1.05) * (0.88 + depthFactor * 0.2 + twinkle * 0.14) + t * 0.3;

      if (pt.major || twinkle > 0.68 || t > 0.2) {
        const haloAlpha = (pt.major ? 0.22 : 0.12) + twinkle * 0.14 + t * 0.26;
        ctx.fillStyle = "rgba(255, 255, 255, " + haloAlpha.toFixed(2) + ")";
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, radius * 2.1, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle =
        "rgba(" + dotR + "," + dotG + "," + dotB + "," +
        clamp(0.76 * depthFactor + twinkle * 0.16 + t * 0.24, 0.45, 1).toFixed(2) + ")";
      ctx.beginPath();
      ctx.arc(pt.sx, pt.sy, radius, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  /**
   * Gera versão SVG estática 3D para o selo de cabeçalho quando o painel da seção é aberto.
   */
  function buildStaticMeshSvg(uid, mesh) {
    const size = 100;
    const projected = rotateAndProject(mesh, mesh.basePitch, mesh.baseYaw, mesh.baseRoll, size);

    const defs =
      "<defs>" +
      '<filter id="glow-' + uid + '" x="-35%" y="-35%" width="170%" height="170%">' +
      '<feGaussianBlur stdDeviation="1.8" result="blur" />' +
      "<feMerge>" +
      '<feMergeNode in="blur" />' +
      '<feMergeNode in="SourceGraphic" />' +
      "</feMerge>" +
      "</filter>" +
      "</defs>";

    const facets = mesh.faces
      .map(function (tri) {
        const a = projected[tri[0]];
        const b = projected[tri[1]];
        const c = projected[tri[2]];
        return (
          '<polygon points="' +
          a.sx.toFixed(1) + "," + a.sy.toFixed(1) + " " +
          b.sx.toFixed(1) + "," + b.sy.toFixed(1) + " " +
          c.sx.toFixed(1) + "," + c.sy.toFixed(1) +
          '" fill="rgba(255, 255, 255, 0.12)" />'
        );
      })
      .join("");

    const lines = mesh.edges
      .map(function (edge) {
        const a = projected[edge[0]];
        const b = projected[edge[1]];
        return (
          '<line class="wireframe-stroke" x1="' +
          a.sx.toFixed(1) + '" y1="' + a.sy.toFixed(1) +
          '" x2="' + b.sx.toFixed(1) + '" y2="' + b.sy.toFixed(1) +
          '" stroke-width="0.82" stroke-linecap="round" />'
        );
      })
      .join("");

    const dots = projected
      .map(function (pt) {
        const r = pt.major ? 1.55 : 1.0;
        return (
          '<circle class="wireframe-vertex" cx="' +
          pt.sx.toFixed(1) + '" cy="' + pt.sy.toFixed(1) +
          '" r="' + r + '" />'
        );
      })
      .join("");

    return (
      '<svg viewBox="0 0 100 100" fill="none" aria-hidden="true">' +
      defs +
      facets +
      '<g filter="url(#glow-' + uid + ')">' +
      lines +
      dots +
      "</g>" +
      "</svg>"
    );
  }

  const ICONS = {
    sobre: buildStaticMeshSvg("sobre", MESHES.sobre),
    jornada: buildStaticMeshSvg("jornada", MESHES.jornada),
    habilidades: buildStaticMeshSvg("habilidades", MESHES.habilidades),
    lideranca: buildStaticMeshSvg("lideranca", MESHES.lideranca),
    projetos: buildStaticMeshSvg("projetos", MESHES.projetos),
    contato: buildStaticMeshSvg("contato", MESHES.contato)
  };

  const SECTION_ORDER = ["sobre", "jornada", "habilidades", "lideranca", "projetos", "contato"];

  /**
   * Desktop (820x690):
   * - Orbe holográfico central acima da palma aberta em x=251, y=207.
   * - Todas as 6 constelações 3D em wireframe conectadas radialmente sem sobrepor o cérebro ou o visor.
   */
  const LAYOUTS = {
    desktop: {
      viewBox: "0 0 820 690",
      width: 820,
      height: 690,
      nodes: {
        sobre: {
          x: 132,
          y: 84,
          label: "Sobre",
          wire: "M 206 138 C 182 118, 166 104, 152 94"
        },
        contato: {
          x: 82,
          y: 410,
          label: "Contato",
          wire: "M 192 270 C 148 318, 122 356, 102 384"
        },
        jornada: {
          x: 84,
          y: 240,
          label: "Jornada",
          wire: "M 166 216 C 142 222, 126 228, 114 234"
        },
        habilidades: {
          x: 322,
          y: 64,
          label: "Habilidades",
          wire: "M 278 134 C 294 112, 304 98, 314 86"
        },
        lideranca: {
          x: 476,
          y: 44,
          label: "Liderança",
          wire: "M 308 148 C 362 110, 412 80, 456 58"
        },
        projetos: {
          x: 702,
          y: 178,
          label: "Projetos",
          wire: "M 328 176 C 434 114, 566 84, 672 158"
        }
      },
      secondaryWires: [
        { d: "M 84 374 C 74 334, 74 298, 82 272", pair: ["contato", "jornada"] },
        { d: "M 96 206 C 106 168, 116 138, 126 112", pair: ["jornada", "sobre"] },
        { d: "M 164 74 C 212 60, 254 56, 286 58", pair: ["sobre", "habilidades"] },
        { d: "M 352 54 C 394 46, 426 44, 450 44", pair: ["habilidades", "lideranca"] },
        { d: "M 508 54 C 584 72, 646 106, 682 148", pair: ["lideranca", "projetos"] }
      ]
    },
    mobile: {
      viewBox: "0 0 420 575",
      width: 420,
      height: 575,
      nodes: {
        jornada: {
          x: 74,
          y: 74,
          label: "Jornada",
          wire: "M 118 264 C 100 202, 86 150, 76 112"
        },
        habilidades: {
          x: 210,
          y: 74,
          label: "Habilidades",
          wire: "M 132 260 C 156 196, 184 146, 204 112"
        },
        lideranca: {
          x: 346,
          y: 74,
          label: "Liderança",
          wire: "M 146 266 C 216 202, 284 150, 336 112"
        },
        sobre: {
          x: 74,
          y: 172,
          label: "Sobre",
          wire: "M 114 268 C 98 242, 88 222, 80 204"
        },
        projetos: {
          x: 210,
          y: 172,
          label: "Projetos",
          wire: "M 140 264 C 166 238, 186 218, 202 204"
        },
        contato: {
          x: 346,
          y: 172,
          label: "Contato",
          wire: "M 152 272 C 224 246, 288 224, 334 204"
        }
      },
      secondaryWires: [
        { d: "M 110 74 C 140 62, 168 62, 184 72", pair: ["jornada", "habilidades"] },
        { d: "M 244 74 C 274 62, 300 62, 316 72", pair: ["habilidades", "lideranca"] },
        { d: "M 110 172 C 140 160, 168 160, 184 170", pair: ["sobre", "projetos"] },
        { d: "M 244 172 C 274 160, 300 160, 316 170", pair: ["projetos", "contato"] }
      ]
    }
  };

  function createSvgEl(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    Object.keys(attrs).forEach(function (key) {
      el.setAttribute(key, String(attrs[key]));
    });
    return el;
  }

  function createNeuralProjectionController(options) {
    const wiresSvg = options.wiresSvg;
    const nodesLayer = options.nodesLayer;
    const onSelectSection = options.onSelectSection;
    const onFocusSection = options.onFocusSection;
    const onHoverSound = options.onHoverSound;

    let currentMode = getMode();
    let nodeAriaPrefix = options.nodeAriaPrefix || "Abrir seção ";
    let isNetworkOpen = false;
    let isPaused = false;
    let activeSection = null;
    let focusedSection = null;
    let wireEls = {};
    let wireTables = {};
    let secondaryLinks = [];
    let nodeButtons = {};
    let nodeCanvases = {};
    let nodeHoverMix = {};
    let ambientPulses = [];
    let animId = null;
    let openTimers = [];

    function getMode() {
      return window.innerWidth < 980 ? "mobile" : "desktop";
    }

    function prefersReducedMotion() {
      return (
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      );
    }

    function clearTimers() {
      openTimers.forEach(function (t) {
        clearTimeout(t);
      });
      openTimers = [];
    }

    function stopLoop() {
      if (animId !== null) {
        cancelAnimationFrame(animId);
        animId = null;
      }
    }

    function drawStaticMeshes() {
      SECTION_ORDER.forEach(function (id) {
        const canvas = nodeCanvases[id];
        const mesh = MESHES[id];
        if (!canvas || !mesh) return;
        const targetHover = id === focusedSection || id === activeSection ? 1 : 0;
        nodeHoverMix[id] = targetHover;
        drawMeshCanvas(canvas, mesh, mesh.basePitch, mesh.baseYaw, mesh.baseRoll, targetHover, 0);
      });
    }

    function samplePathTable(pathEl, totalLen, steps) {
      const count = steps || 36;
      const pts = new Float32Array((count + 1) * 2);
      for (let i = 0; i <= count; i++) {
        const pt = pathEl.getPointAtLength((i / count) * totalLen);
        pts[i * 2] = pt.x;
        pts[i * 2 + 1] = pt.y;
      }
      return pts;
    }

    function sampleTable(table, t) {
      if (!table || table.length < 4) return { x: 0, y: 0 };
      const maxIdx = table.length / 2 - 1;
      const f = clamp(t, 0, 1) * maxIdx;
      const idx = Math.min(maxIdx - 1, Math.floor(f));
      const frac = f - idx;
      const x0 = table[idx * 2];
      const y0 = table[idx * 2 + 1];
      const x1 = table[(idx + 1) * 2];
      const y1 = table[(idx + 1) * 2 + 1];
      return { x: x0 + (x1 - x0) * frac, y: y0 + (y1 - y0) * frac };
    }

    function render() {
      currentMode = getMode();
      const layout = LAYOUTS[currentMode];

      stopLoop();
      wiresSvg.innerHTML = "";
      nodesLayer.innerHTML = "";
      wireEls = {};
      wireTables = {};
      secondaryLinks = [];
      nodeButtons = {};
      nodeCanvases = {};
      nodeHoverMix = {};
      ambientPulses = [];

      wiresSvg.setAttribute("viewBox", layout.viewBox);

      // Conexões secundárias curvas entre as seis seções
      (layout.secondaryWires || []).forEach(function (item) {
        const secPath = createSvgEl("path", {
          d: item.d,
          class: "fan-wire is-secondary"
        });
        const len = secPath.getTotalLength();
        secPath.style.strokeDasharray = String(len);
        secPath.style.strokeDashoffset = isNetworkOpen ? "0" : String(len);
        secPath.style.opacity = isNetworkOpen ? "1" : "0";
        wiresSvg.appendChild(secPath);
        secondaryLinks.push({ el: secPath, pair: item.pair || [] });
      });

      // Ramos principais do cérebro até cada seção
      SECTION_ORDER.forEach(function (id, idx) {
        const node = layout.nodes[id];

        const path = createSvgEl("path", {
          d: node.wire,
          class: "fan-wire",
          "data-section": id
        });
        const len = path.getTotalLength();
        const table = samplePathTable(path, len, 36);
        path.style.strokeDasharray = String(len);
        path.style.strokeDashoffset = isNetworkOpen ? "0" : String(len);
        path.style.opacity = isNetworkOpen ? "1" : "0";
        wiresSvg.appendChild(path);
        wireEls[id] = path;
        wireTables[id] = table;

        // Pulso lento contínuo enquanto a rede estiver aberta
        const dot = createSvgEl("circle", {
          class: "fan-wire-dot",
          r: 2.2,
          cx: 0,
          cy: 0,
          opacity: 0
        });
        wiresSvg.appendChild(dot);
        ambientPulses.push({
          id: id,
          dot: dot,
          table: table,
          offset: idx * 0.17,
          speed: 0.00018 + (idx % 3) * 0.00004
        });

        // Botão real acessível para cada destino com constelação 3D em canvas
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className =
          "fan-node fan-node--" +
          id +
          (isNetworkOpen ? " is-revealed" : "");
        btn.setAttribute("data-section", id);
        btn.setAttribute("aria-label", nodeAriaPrefix + node.label);
        btn.style.left = ((node.x / layout.width) * 100).toFixed(2) + "%";
        btn.style.top = ((node.y / layout.height) * 100).toFixed(2) + "%";
        if (!isNetworkOpen) {
          btn.tabIndex = -1;
          btn.setAttribute("aria-hidden", "true");
        }

        const visualEl = document.createElement("span");
        visualEl.className = "fan-node-visual";
        const canvasEl = document.createElement("canvas");
        canvasEl.className = "fan-node-canvas";
        canvasEl.setAttribute("aria-hidden", "true");
        visualEl.appendChild(canvasEl);
        btn.appendChild(visualEl);

        const labelEl = document.createElement("span");
        labelEl.className = "fan-node-label";
        labelEl.textContent = node.label;
        btn.appendChild(labelEl);

        btn.addEventListener("pointerenter", function (event) {
          if (event.pointerType === "touch") return;
          setHighlighted(id);
          if (onHoverSound && isNetworkOpen) onHoverSound(id);
        });
        btn.addEventListener("pointerleave", function (event) {
          if (event.pointerType === "touch") return;
          setHighlighted(activeSection);
        });
        btn.addEventListener("focus", function () {
          setHighlighted(id);
        });
        btn.addEventListener("blur", function () {
          setHighlighted(activeSection);
        });
        btn.addEventListener("click", function (event) {
          event.stopPropagation();
          onSelectSection(id, btn);
        });
        btn.addEventListener("keydown", function (event) {
          const isNext = event.key === "ArrowRight" || event.key === "ArrowDown";
          const isPrev = event.key === "ArrowLeft" || event.key === "ArrowUp";
          if (!isNext && !isPrev) return;

          event.preventDefault();
          const currentIndex = SECTION_ORDER.indexOf(id);
          const nextIndex = isNext
            ? (currentIndex + 1) % SECTION_ORDER.length
            : (currentIndex - 1 + SECTION_ORDER.length) % SECTION_ORDER.length;
          const nextBtn = nodeButtons[SECTION_ORDER[nextIndex]];
          if (nextBtn) {
            nextBtn.focus();
          }
        });

        nodesLayer.appendChild(btn);
        nodeButtons[id] = btn;
        nodeCanvases[id] = canvasEl;
        nodeHoverMix[id] = 0;
      });

      setHighlighted(activeSection);
      drawStaticMeshes();

      if (isNetworkOpen && !isPaused && !prefersReducedMotion()) {
        startLoop();
      }
    }

    function startLoop() {
      stopLoop();
      if (!isNetworkOpen || isPaused || prefersReducedMotion()) {
        drawStaticMeshes();
        return;
      }

      function tick(now) {
        const tSec = now * 0.001;

        ambientPulses.forEach(function (item) {
          const isFocused = focusedSection === item.id;
          const speed = isFocused ? item.speed * 1.45 : item.speed;
          const progress = (now * speed + item.offset) % 1;
          const pt = sampleTable(item.table, progress);
          const fade = Math.sin(progress * Math.PI);
          item.dot.setAttribute("cx", pt.x.toFixed(1));
          item.dot.setAttribute("cy", pt.y.toFixed(1));
          item.dot.setAttribute("opacity", (fade * (isFocused ? 1 : 0.78)).toFixed(2));
        });

        SECTION_ORDER.forEach(function (id) {
          const canvas = nodeCanvases[id];
          const mesh = MESHES[id];
          if (!canvas || !mesh) return;

          const targetHover = id === focusedSection || id === activeSection ? 1 : 0;
          const prevMix = nodeHoverMix[id] || 0;
          const nextMix = prevMix + (targetHover - prevMix) * 0.16;
          nodeHoverMix[id] = Math.abs(targetHover - nextMix) < 0.004 ? targetHover : nextMix;

          const speedBoost = 1 + nodeHoverMix[id] * 0.35;
          const angle = tSec * mesh.speed * speedBoost + mesh.phase;
          const ry = mesh.baseYaw + Math.sin(angle) * mesh.yawAmp;
          const rx = mesh.basePitch + Math.cos(angle * 0.85) * mesh.pitchAmp;

          drawMeshCanvas(canvas, mesh, rx, ry, mesh.baseRoll, nodeHoverMix[id], tSec);
        });

        animId = requestAnimationFrame(tick);
      }

      animId = requestAnimationFrame(tick);
    }

    function setHighlighted(sectionId) {
      focusedSection = sectionId || null;
      SECTION_ORDER.forEach(function (id) {
        const wire = wireEls[id];
        const btn = nodeButtons[id];
        if (!wire || !btn) return;
        const active = id === focusedSection;
        wire.classList.toggle("is-highlighted", active);
        wire.classList.toggle("is-dimmed", Boolean(focusedSection) && !active);
        btn.classList.toggle("is-highlighted", active);
      });

      secondaryLinks.forEach(function (item) {
        const connected = Boolean(focusedSection) && item.pair.indexOf(focusedSection) !== -1;
        item.el.classList.toggle("is-highlighted", connected);
        item.el.classList.toggle("is-dimmed", Boolean(focusedSection) && !connected);
      });

      if (prefersReducedMotion()) {
        drawStaticMeshes();
      }

      if (onFocusSection) {
        onFocusSection(focusedSection);
      }
    }

    function setActiveSection(sectionId) {
      activeSection = sectionId || null;
      setHighlighted(activeSection);
    }

    /**
     * Faz as conexões surgirem do cérebro para os ícones com pequeno intervalo
     * entre cada ramificação, revelando as constelações 3D em sequência.
     */
    function openNetwork(onReady) {
      clearTimers();
      isNetworkOpen = true;
      render();

      if (prefersReducedMotion()) {
        secondaryLinks.forEach(function (sec) {
          sec.el.style.strokeDashoffset = "0";
          sec.el.style.opacity = "1";
        });
        SECTION_ORDER.forEach(function (id) {
          const wire = wireEls[id];
          const btn = nodeButtons[id];
          wire.style.strokeDashoffset = "0";
          wire.style.opacity = "1";
          btn.classList.add("is-revealed");
          btn.tabIndex = 0;
          btn.removeAttribute("aria-hidden");
        });
        drawStaticMeshes();
        if (onReady) onReady();
        return;
      }

      wiresSvg.getBoundingClientRect();

      const formSparkItems = [];
      const baseStart = performance.now();

      SECTION_ORDER.forEach(function (id, idx) {
        const wire = wireEls[id];
        const btn = nodeButtons[id];
        const delay = idx * 70;

        wire.style.transition =
          "stroke-dashoffset 360ms cubic-bezier(0.22, 1, 0.36, 1) " +
          delay +
          "ms, opacity 180ms ease " +
          delay +
          "ms";
        wire.style.strokeDashoffset = "0";
        wire.style.opacity = "1";

        const formDot = createSvgEl("circle", {
          class: "fan-select-pulse",
          r: 3.4,
          cx: 0,
          cy: 0,
          opacity: 0
        });
        wiresSvg.appendChild(formDot);
        formSparkItems.push({
          dot: formDot,
          table: wireTables[id],
          startAt: baseStart + delay,
          done: false
        });

        const timer = window.setTimeout(function () {
          if (!isNetworkOpen) return;
          btn.classList.add("is-revealed");
          btn.tabIndex = 0;
          btn.removeAttribute("aria-hidden");
        }, delay + 190);
        openTimers.push(timer);
      });

      const formDuration = 340;
      function animateAllFormDots(now) {
        if (!isNetworkOpen) {
          formSparkItems.forEach(function (s) {
            s.dot.remove();
          });
          return;
        }
        let anyPending = false;
        formSparkItems.forEach(function (s) {
          if (s.done) return;
          const elapsed = now - s.startAt;
          if (elapsed < 0) {
            anyPending = true;
            return;
          }
          const t = Math.min(1, elapsed / formDuration);
          const eased = 1 - Math.pow(1 - t, 2.4);
          const pt = sampleTable(s.table, eased);
          s.dot.setAttribute("cx", pt.x.toFixed(1));
          s.dot.setAttribute("cy", pt.y.toFixed(1));
          s.dot.setAttribute("opacity", t < 0.86 ? "1" : ((1 - t) / 0.14).toFixed(2));
          if (t < 1) {
            anyPending = true;
          } else {
            s.done = true;
            s.dot.remove();
          }
        });
        if (anyPending) {
          requestAnimationFrame(animateAllFormDots);
        }
      }
      requestAnimationFrame(animateAllFormDots);

      secondaryLinks.forEach(function (item, idx) {
        const delay = 280 + idx * 60;
        item.el.style.transition =
          "stroke-dashoffset 420ms ease " + delay + "ms, opacity 240ms ease " + delay + "ms";
        item.el.style.strokeDashoffset = "0";
        item.el.style.opacity = "1";
      });

      const doneTimer = window.setTimeout(function () {
        if (!isNetworkOpen) return;
        SECTION_ORDER.forEach(function (id) {
          if (wireEls[id]) wireEls[id].style.transition = "";
        });
        secondaryLinks.forEach(function (item) {
          item.el.style.transition = "";
        });
        startLoop();
        if (onReady) onReady();
      }, 680);
      openTimers.push(doneTimer);
    }

    function closeNetwork(onDone) {
      clearTimers();
      isNetworkOpen = false;
      activeSection = null;
      setHighlighted(null);
      stopLoop();

      ambientPulses.forEach(function (item) {
        item.dot.setAttribute("opacity", "0");
      });

      if (prefersReducedMotion()) {
        secondaryLinks.forEach(function (item) {
          item.el.style.strokeDashoffset = String(item.el.getTotalLength());
          item.el.style.opacity = "0";
        });
        SECTION_ORDER.forEach(function (id) {
          const wire = wireEls[id];
          const btn = nodeButtons[id];
          if (btn) {
            btn.classList.remove("is-revealed", "is-highlighted");
            btn.tabIndex = -1;
            btn.setAttribute("aria-hidden", "true");
          }
          if (wire) {
            wire.style.strokeDashoffset = String(wire.getTotalLength());
            wire.style.opacity = "0";
          }
        });
        if (onDone) onDone();
        return;
      }

      secondaryLinks.forEach(function (item) {
        item.el.style.transition =
          "stroke-dashoffset 240ms ease, opacity 180ms ease";
        item.el.style.strokeDashoffset = String(item.el.getTotalLength());
        item.el.style.opacity = "0";
      });

      SECTION_ORDER.slice()
        .reverse()
        .forEach(function (id, idx) {
          const wire = wireEls[id];
          const btn = nodeButtons[id];
          const delay = idx * 32;
          if (btn) {
            btn.classList.remove("is-revealed", "is-highlighted");
            btn.tabIndex = -1;
            btn.setAttribute("aria-hidden", "true");
          }
          if (wire) {
            const len = wire.getTotalLength();
            wire.style.transition =
              "stroke-dashoffset 280ms cubic-bezier(0.4, 0, 0.8, 1) " +
              delay +
              "ms, opacity 200ms ease " +
              (delay + 80) +
              "ms";
            wire.style.strokeDashoffset = String(len);
            wire.style.opacity = "0";
          }
        });

      const closeTimer = window.setTimeout(function () {
        if (onDone) onDone();
      }, 360);
      openTimers.push(closeTimer);
    }

    function pulseWireAndRun(sectionId, onDone) {
      const table = wireTables[sectionId];
      if (!table || prefersReducedMotion()) {
        if (onDone) onDone();
        return;
      }

      setHighlighted(sectionId);
      const pulse = createSvgEl("circle", {
        class: "fan-select-pulse",
        r: 4.5,
        cx: 0,
        cy: 0
      });
      wiresSvg.appendChild(pulse);

      const start = performance.now();
      const duration = 220;

      function step(now) {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 2);
        const pt = sampleTable(table, eased);
        pulse.setAttribute("cx", pt.x.toFixed(1));
        pulse.setAttribute("cy", pt.y.toFixed(1));
        if (t < 1) {
          requestAnimationFrame(step);
        } else {
          pulse.remove();
          if (onDone) onDone();
        }
      }

      requestAnimationFrame(step);
    }

    function setPaused(paused) {
      isPaused = Boolean(paused);
      if (isPaused) {
        stopLoop();
      } else if (isNetworkOpen) {
        startLoop();
      }
    }

    function setTransitionState(selectedId) {
      if (wiresSvg) {
        wiresSvg.classList.add("is-fading-out");
      }
      SECTION_ORDER.forEach(function (id) {
        const btn = nodeButtons[id];
        if (!btn) return;
        if (id === selectedId) {
          btn.classList.add("is-launching");
          btn.classList.remove("is-fading-out");
        } else {
          btn.classList.add("is-fading-out");
          btn.classList.remove("is-launching");
        }
      });
    }

    function clearTransitionState() {
      if (wiresSvg) {
        wiresSvg.classList.remove("is-fading-out");
      }
      SECTION_ORDER.forEach(function (id) {
        const btn = nodeButtons[id];
        if (!btn) return;
        btn.classList.remove("is-launching", "is-fading-out");
      });
    }

    function setLabels(labelsMap, ariaPrefix) {
      if (ariaPrefix) {
        nodeAriaPrefix = ariaPrefix;
      }
      if (!labelsMap) return;
      ["desktop", "mobile"].forEach(function (modeKey) {
        const nodes = LAYOUTS[modeKey].nodes;
        SECTION_ORDER.forEach(function (id) {
          if (nodes[id] && labelsMap[id]) {
            nodes[id].label = labelsMap[id];
          }
        });
      });
      SECTION_ORDER.forEach(function (id) {
        const btn = nodeButtons[id];
        const nextLabel = labelsMap[id];
        if (!btn || !nextLabel) return;
        btn.setAttribute("aria-label", nodeAriaPrefix + nextLabel);
        const labelEl = btn.querySelector(".fan-node-label");
        if (labelEl) {
          labelEl.textContent = nextLabel;
        }
      });
    }

    window.addEventListener("resize", function () {
      const next = getMode();
      if (next !== currentMode) {
        render();
      } else {
        drawStaticMeshes();
      }
    });

    render();

    return {
      render: render,
      openNetwork: openNetwork,
      closeNetwork: closeNetwork,
      pulseWireAndRun: pulseWireAndRun,
      setActiveSection: setActiveSection,
      setPaused: setPaused,
      setLabels: setLabels,
      setTransitionState: setTransitionState,
      clearTransitionState: clearTransitionState,
      getNodeButton: function (id) {
        return nodeButtons[id] || null;
      },
      isOpen: function () {
        return isNetworkOpen;
      }
    };
  }

  global.NeuralProjectionFactory = {
    create: createNeuralProjectionController,
    getIconMarkup: function (id) {
      return ICONS[id] || "";
    }
  };
})(window);
