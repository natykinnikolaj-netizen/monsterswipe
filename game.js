// MonsterSwipe 3D — исправленная версия (бой с ботом)
(function () {
  "use strict";

  const STORAGE_KEY = "monsterswipe_3d_save_v3";

  const ALL_ITEMS = [
    { id: "boots_rust", name: "Ржавые сапоги", slot: "Ноги", cost: 0, free: true },
    { id: "cap_red", name: "Красная кепка", slot: "Голова", cost: 0, free: true },
    { id: "wings_bat", name: "Крылья летучей мыши", slot: "Спина", cost: 25, free: false },
    { id: "armor_knight", name: "Рыцарские доспехи", slot: "Костюм", cost: 200, free: false },
    { id: "crown_gold", name: "Корона чемпиона", slot: "Голова", cost: 100, free: false },
    { id: "glasses_cool", name: "Очки босса", slot: "Лицо", cost: 40, free: false }
  ];

  const defaultState = {
    created: false,
    name: "",
    level: 1,
    xp: 0,
    stars: 50,
    inventory: ["boots_rust", "cap_red"],
    monster: {
      body: "round",
      skin: "human",
      bodyColor: "#ff5964",
      eyeCount: 2,
      eyeColor: "#fde047",
      horns: "imp",
      legs: "normal",
      arms: "hands",
      mouth: 0,
      beard: 0
    }
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          ...defaultState,
          ...parsed,
          monster: { ...defaultState.monster, ...(parsed.monster || {}) }
        };
      }
    } catch (e) {}
    return JSON.parse(JSON.stringify(defaultState));
  }

  let state = loadState();

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  function xpNeededForLevel(lvl) {
    return 100 + (lvl - 1) * 50;
  }

  // --- ЭКРАНЫ ---
  const screens = {
    welcome: document.getElementById("screen-welcome"),
    editor: document.getElementById("screen-editor"),
    lobby: document.getElementById("screen-lobby"),
    battle: document.getElementById("screen-battle")
  };
  let currentScreen = "welcome";

  function showScreen(name) {
    currentScreen = name;
    Object.keys(screens).forEach(k => {
      if (screens[k]) screens[k].classList.toggle("active", k === name);
    });
    if (name === "lobby") updateLobbyUI();
    if (name === "editor") syncEditorButtons();
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add("active");
  }
  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove("active");
  }
  document.querySelectorAll("[data-close]").forEach(btn => {
    btn.addEventListener("click", () => closeModal(btn.getAttribute("data-close")));
  });

  // --- WEBGL (с защитой) ---
  const canvas = document.getElementById("gl-canvas");
  let gl = null;
  try {
    gl = canvas.getContext("webgl", { antialias: true, alpha: false }) ||
         canvas.getContext("experimental-webgl", { antialias: true, alpha: false });
  } catch (e) {
    gl = null;
  }

  if (!gl) {
    console.error("WebGL не поддерживается — 3D отключено, UI работает.");
    const fb = document.getElementById("gl-fallback");
    if (fb) fb.style.display = "flex";
  }

  function resizeCanvas() {
    if (!gl) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();

  // Шейдеры
  const VS = `
    attribute vec3 aPos;
    attribute vec3 aNorm;
    uniform mat4 uProj;
    uniform mat4 uView;
    uniform mat4 uModel;
    uniform float uOutline;
    varying vec3 vNorm;
    void main() {
      vec3 pos = aPos + aNorm * uOutline;
      vNorm = mat3(uModel) * aNorm;
      gl_Position = uProj * uView * uModel * vec4(pos, 1.0);
    }
  `;

  // ВАЖНО: без раннего return, чтобы uColor не оптимизировался
  const FS = `
    precision mediump float;
    varying vec3 vNorm;
    uniform vec3 uColor;
    uniform int uIsOutline;

    void main() {
      vec3 outlineColor = vec3(0.04, 0.05, 0.10);

      vec3 n = normalize(vNorm);
      vec3 lightDir = normalize(vec3(0.45, 0.85, 0.75));
      float ndotl = dot(n, lightDir);

      float shade = 1.0;
      if (ndotl < -0.15) shade = 0.65;
      else if (ndotl < 0.35) shade = 0.85;
      else shade = 1.05;

      vec3 viewDir = normalize(vec3(0.0, 0.0, 1.0));
      float rim = 1.0 - max(dot(n, viewDir), 0.0);
      float rimBoost = smoothstep(0.6, 0.95, rim) * 0.2;

      vec3 litColor = uColor * shade + vec3(rimBoost);
      vec3 finalColor = mix(litColor, outlineColor, float(uIsOutline));

      gl_FragColor = vec4(clamp(finalColor, 0.0, 1.0), 1.0);
    }
  `;

  function compileShader(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error("Shader error:", gl.getShaderInfoLog(s));
    }
    return s;
  }

  let prog = null;
  const loc = {};
  let sphereMesh = null;
  let coneMesh = null;

  if (gl) {
    prog = gl.createProgram();
    gl.attachShader(prog, compileShader(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compileShader(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error("Program link error:", gl.getProgramInfoLog(prog));
    }
    gl.useProgram(prog);

    loc.aPos = gl.getAttribLocation(prog, "aPos");
    loc.aNorm = gl.getAttribLocation(prog, "aNorm");
    loc.uProj = gl.getUniformLocation(prog, "uProj");
    loc.uView = gl.getUniformLocation(prog, "uView");
    loc.uModel = gl.getUniformLocation(prog, "uModel");
    loc.uColor = gl.getUniformLocation(prog, "uColor");
    loc.uOutline = gl.getUniformLocation(prog, "uOutline");
    loc.uIsOutline = gl.getUniformLocation(prog, "uIsOutline");

    if (loc.uColor === null) {
      console.warn("ВНИМАНИЕ: uniform 'uColor' не найден (оптимизирован?)");
    }
    if (loc.uIsOutline === null) {
      console.warn("ВНИМАНИЕ: uniform 'uIsOutline' не найден");
    }

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
  }

  const M4 = {
    ident() { return [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]; },
    persp(fov, asp, n, f) {
      const t = 1 / Math.tan(fov / 2), nf = 1 / (n - f);
      return [t/asp,0,0,0, 0,t,0,0, 0,0,(f+n)*nf,-1, 0,0,2*f*n*nf,0];
    },
    mul(a, b) {
      const o = new Array(16);
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 4; j++) {
          o[j*4+i] = a[i]*b[j*4] + a[4+i]*b[j*4+1] + a[8+i]*b[j*4+2] + a[12+i]*b[j*4+3];
        }
      }
      return o;
    },
    trans(m, x, y, z) { return M4.mul(m, [1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1]); },
    scale(m, x, y, z) { return M4.mul(m, [x,0,0,0, 0,y,0,0, 0,0,z,0, 0,0,0,1]); },
    rotX(m, a) { const c=Math.cos(a),s=Math.sin(a); return M4.mul(m,[1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]); },
    rotY(m, a) { const c=Math.cos(a),s=Math.sin(a); return M4.mul(m,[c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]); },
    rotZ(m, a) { const c=Math.cos(a),s=Math.sin(a); return M4.mul(m,[c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1]); }
  };

  function hexToRgb(hex) {
    const v = parseInt(hex.replace("#", ""), 16);
    return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
  }

  function uploadMesh(pos, norm, idx) {
    const vb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pos), gl.STATIC_DRAW);
    const nb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, nb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(norm), gl.STATIC_DRAW);
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    return { vb, nb, ib, count: idx.length };
  }

  function createSphere(lat, lon) {
    const pos = [], norm = [], idx = [];
    for (let y = 0; y <= lat; y++) {
      const v = y / lat, phi = v * Math.PI;
      for (let x = 0; x <= lon; x++) {
        const u = x / lon, theta = u * Math.PI * 2;
        const nx = Math.cos(theta) * Math.sin(phi);
        const ny = Math.cos(phi);
        const nz = Math.sin(theta) * Math.sin(phi);
        pos.push(nx, ny, nz); norm.push(nx, ny, nz);
      }
    }
    for (let y = 0; y < lat; y++) {
      for (let x = 0; x < lon; x++) {
        const a = y * (lon + 1) + x, b = a + lon + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    return uploadMesh(pos, norm, idx);
  }

  function createCone(seg) {
    const pos = [0, 1, 0], norm = [0, 1, 0], idx = [];
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const x = Math.cos(a), z = Math.sin(a);
      pos.push(x, -1, z);
      const l = Math.hypot(x, 0.5, z);
      norm.push(x / l, 0.5 / l, z / l);
    }
    for (let i = 1; i <= seg; i++) idx.push(0, i + 1, i);
    const baseCenter = pos.length / 3;
    pos.push(0, -1, 0); norm.push(0, -1, 0);
    for (let i = 1; i <= seg; i++) idx.push(baseCenter, i, i + 1);
    return uploadMesh(pos, norm, idx);
  }

  if (gl) {
    sphereMesh = createSphere(20, 26);
    coneMesh = createCone(18);
  }

  function drawPart(mesh, modelMat, colorHex, outlineSize = 0.045) {
    if (!gl || !mesh) return;
    const rgb = Array.isArray(colorHex) ? colorHex : hexToRgb(colorHex);

    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vb);
    gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(loc.aPos);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.nb);
    gl.vertexAttribPointer(loc.aNorm, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(loc.aNorm);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ib);

    gl.uniformMatrix4fv(loc.uModel, false, modelMat);
    if (loc.uColor !== null) gl.uniform3fv(loc.uColor, rgb);

    // 1. Обводка
    if (outlineSize > 0) {
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.FRONT);
      gl.uniform1f(loc.uOutline, outlineSize);
      gl.uniform1i(loc.uIsOutline, 1);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    }

    // 2. Цветной меш
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.uniform1f(loc.uOutline, 0.0);
    gl.uniform1i(loc.uIsOutline, 0);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  }

  // --- АНИМАЦИИ ---
  let rotY = 0.25;
  let rotX = 0.08;
  let gesture67Timer = 0;
  let idleAction = "breathe";
  let idleActionTimer = 2.5;
  let hitFlashTimer = 0;

  function triggerGesture67() { gesture67Timer = 2.6; }

  function pickRandomIdleAction() {
    const actions = ["breathe", "jump", "dance", "wave", "look"];
    idleAction = actions[Math.floor(Math.random() * actions.length)];
    idleActionTimer = 2.2 + Math.random() * 2.0;
  }

  function renderMonster(baseMat, cfg, time) {
    if (!gl) return;
    const bodyCol = cfg.bodyColor;

    let bx = 1.0, by = 1.0, bz = 0.92;
    if (cfg.body === "pear") { bx = 1.12; by = 1.18; bz = 1.02; }
    if (cfg.body === "titan") { bx = 1.32; by = 1.12; bz = 1.08; }

    let bounceY = Math.sin(time * 3.0) * 0.05;
    let tiltZ = 0;
    let headYaw = 0;
    if (idleAction === "jump") bounceY = Math.abs(Math.sin(time * 6.5)) * 0.32;
    else if (idleAction === "dance") { tiltZ = Math.sin(time * 7.0) * 0.18; bounceY = Math.abs(Math.cos(time * 7.0)) * 0.12; }
    else if (idleAction === "look") headYaw = Math.sin(time * 3.5) * 0.35;

    let root = M4.trans(baseMat, 0, bounceY, 0);
    root = M4.rotZ(root, tiltZ);
    root = M4.rotY(root, headYaw);

    drawPart(sphereMesh, M4.scale(root, bx, by, bz), bodyCol, 0.045);

    const legY = -by * 0.86;
    if (cfg.legs === "normal") {
      [-0.44, 0.44].forEach((lx, i) => {
        const step = Math.sin(time * 4 + i * Math.PI) * 0.06;
        let lm = M4.trans(root, lx * bx, legY + step, 0.12);
        drawPart(sphereMesh, M4.scale(lm, 0.28, 0.32, 0.36), bodyCol, 0.04);
      });
    } else if (cfg.legs === "hooves") {
      [-0.44, 0.44].forEach((lx, i) => {
        const step = Math.sin(time * 4 + i * Math.PI) * 0.06;
        let leg = M4.trans(root, lx * bx, legY + 0.06 + step, 0.06);
        drawPart(sphereMesh, M4.scale(leg, 0.2, 0.28, 0.2), bodyCol, 0.035);
        let hoof = M4.trans(root, lx * bx, legY - 0.15 + step, 0.1);
        drawPart(sphereMesh, M4.scale(hoof, 0.23, 0.14, 0.28), "#2b211e", 0.035);
      });
    } else if (cfg.legs === "chicken") {
      [-0.42, 0.42].forEach((lx, i) => {
        const step = Math.sin(time * 5 + i * Math.PI) * 0.06;
        let shin = M4.trans(root, lx * bx, legY + 0.02 + step, 0.05);
        drawPart(sphereMesh, M4.scale(shin, 0.08, 0.34, 0.08), "#f59e0b", 0.03);
        [-0.12, 0, 0.12].forEach(ang => {
          let toe = M4.trans(root, lx * bx, legY - 0.22 + step, 0.16);
          toe = M4.rotY(toe, ang * 2.2);
          drawPart(sphereMesh, M4.scale(toe, 0.06, 0.05, 0.22), "#f59e0b", 0.025);
        });
      });
    } else if (cfg.legs === "centaur") {
      let cBody = M4.trans(root, 0, -0.35, -0.65);
      drawPart(sphereMesh, M4.scale(cBody, 0.72, 0.56, 0.95), bodyCol, 0.04);
      const coords = [[-0.42, 0.22], [0.42, 0.22], [-0.42, -1.25], [0.42, -1.25]];
      coords.forEach(([lx, lz], i) => {
        const step = Math.sin(time * 5 + i * 1.4) * 0.06;
        let l = M4.trans(root, lx, -0.88 + step, lz);
        drawPart(sphereMesh, M4.scale(l, 0.14, 0.42, 0.14), bodyCol, 0.03);
        let h = M4.trans(root, lx, -1.16 + step, lz + 0.04);
        drawPart(sphereMesh, M4.scale(h, 0.16, 0.12, 0.2), "#1e1b18", 0.03);
      });
    }

    [-1, 1].forEach(side => {
      let armAngleZ = side * 0.45 + Math.sin(time * 3.2) * 0.1;
      let armAngleX = 0.25;
      let armLiftY = 0;
      if (gesture67Timer > 0) {
        const phase = Math.sin(time * 12.0 + (side === 1 ? Math.PI : 0));
        armAngleZ = side * 0.18;
        armAngleX = -1.15 + phase * 0.25;
        armLiftY = phase * 0.18;
      } else if (idleAction === "wave" && side === 1) {
        armAngleZ = 2.3 + Math.sin(time * 10.0) * 0.35;
      }
      let arm = M4.trans(root, side * (bx * 0.96), 0.05 + armLiftY, 0.1);
      arm = M4.rotZ(arm, armAngleZ);
      arm = M4.rotX(arm, armAngleX);
      arm = M4.trans(arm, side * 0.32, -0.1, 0);

      if (cfg.arms === "hands") {
        drawPart(sphereMesh, M4.scale(arm, 0.36, 0.22, 0.24), bodyCol, 0.04);
      } else {
        drawPart(sphereMesh, M4.scale(arm, 0.42, 0.26, 0.3), bodyCol, 0.04);
        [-0.09, 0, 0.09].forEach(cz => {
          let claw = M4.trans(arm, side * 0.38, -0.04, cz);
          claw = M4.rotZ(claw, -side * 1.4);
          drawPart(coneMesh, M4.scale(claw, 0.05, 0.14, 0.05), "#ffffff", 0.02);
        });
      }
    });

    const eyeLayouts = {
      1: [[0, 0.24, 0.94, 0.25]],
      2: [[-0.28, 0.22, 0.9, 0.19], [0.28, 0.22, 0.9, 0.19]],
      3: [[-0.34, 0.18, 0.86, 0.16], [0, 0.34, 0.91, 0.18], [0.34, 0.18, 0.86, 0.16]],
      4: [[-0.36, 0.14, 0.84, 0.15], [-0.14, 0.34, 0.91, 0.15], [0.14, 0.34, 0.91, 0.15], [0.36, 0.14, 0.84, 0.15]]
    };
    const eyes = eyeLayouts[cfg.eyeCount] || eyeLayouts[2];
    eyes.forEach(([ex, ey, ez, er]) => {
      let em = M4.trans(root, ex * bx * 0.88, ey * by, ez * bz);
      drawPart(sphereMesh, M4.scale(em, er, er * 1.08, er * 0.65), cfg.eyeColor, 0.03);
      let pm = M4.trans(root, ex * bx * 0.88, ey * by, (ez + er * 0.42) * bz);
      drawPart(sphereMesh, M4.scale(pm, er * 0.46, er * 0.52, er * 0.35), "#0b0e1a", 0);
    });

    if (cfg.horns === "imp") {
      [-0.45, 0.45].forEach(hx => {
        let hm = M4.trans(root, hx * bx, by * 0.86, 0.05);
        hm = M4.rotZ(hm, -hx * 0.55);
        drawPart(coneMesh, M4.scale(hm, 0.16, 0.38, 0.16), "#fde047", 0.035);
      });
    } else if (cfg.horns === "bull") {
      [-0.65, 0.65].forEach(hx => {
        let hm = M4.trans(root, hx * bx, by * 0.72, 0.1);
        hm = M4.rotZ(hm, -hx * 1.15);
        drawPart(coneMesh, M4.scale(hm, 0.2, 0.46, 0.2), "#f8fafc", 0.035);
      });
    } else if (cfg.horns === "crown") {
      [-0.36, 0, 0.36].forEach((hx, idx) => {
        let hm = M4.trans(root, hx * bx, by * 0.95 + (idx === 1 ? 0.08 : 0), 0.12);
        hm = M4.rotZ(hm, -hx * 0.35);
        drawPart(coneMesh, M4.scale(hm, 0.13, idx === 1 ? 0.36 : 0.28, 0.13), "#fbbf24", 0.035);
      });
    }

    const mouthZ = bz * 0.94;
    if (cfg.mouth === 0) {
      drawPart(sphereMesh, M4.scale(M4.trans(root, 0, -0.18 * by, mouthZ), 0.34, 0.1, 0.12), "#2a0814", 0.025);
      [-0.18, 0.18].forEach(fx => {
        let f = M4.trans(root, fx, -0.23 * by, mouthZ + 0.04);
        f = M4.rotX(f, Math.PI);
        drawPart(coneMesh, M4.scale(f, 0.06, 0.11, 0.06), "#ffffff", 0.02);
      });
    } else if (cfg.mouth === 1) {
      let m = M4.trans(root, 0.06, -0.18 * by, mouthZ);
      m = M4.rotZ(m, 0.22);
      drawPart(sphereMesh, M4.scale(m, 0.38, 0.08, 0.1), "#1e1b4b", 0.025);
    } else if (cfg.mouth === 2) {
      drawPart(sphereMesh, M4.scale(M4.trans(root, 0, -0.2 * by, mouthZ), 0.18, 0.22, 0.14), "#2a0814", 0.03);
    } else {
      drawPart(sphereMesh, M4.scale(M4.trans(root, 0, -0.2 * by, mouthZ), 0.42, 0.16, 0.12), "#ffffff", 0.03);
    }

    if (Number(cfg.beard) === 1) {
      [[0, -0.34, 0.92, 0.48, 0.24, 0.24], [0, -0.54, 0.88, 0.36, 0.24, 0.22], [0, -0.72, 0.82, 0.22, 0.22, 0.18]]
        .forEach(([x, y, z, sx, sy, sz]) => {
          drawPart(sphereMesh, M4.scale(M4.trans(root, x, y * by, z * bz), sx, sy, sz), "#f1f5f9", 0.035);
        });
    }
  }

  // --- УПРАВЛЕНИЕ СВАЙПАМИ ---
  let pointerDown = false;
  let startX = 0, startY = 0, lastX = 0, lastY = 0;

  canvas.addEventListener("pointerdown", e => {
    pointerDown = true;
    startX = lastX = e.clientX;
    startY = lastY = e.clientY;
  });

  canvas.addEventListener("pointermove", e => {
    if (!pointerDown) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    if (currentScreen === "lobby" || currentScreen === "editor") {
      rotY += dx * 0.012;
      rotX = Math.max(-0.6, Math.min(0.7, rotX + dy * 0.008));
    }
  });

  canvas.addEventListener("pointerup", e => {
    if (!pointerDown) return;
    pointerDown = false;
    const totalDx = e.clientX - startX;
    const totalDy = e.clientY - startY;
    if (currentScreen === "battle" && battle.active && Math.hypot(totalDx, totalDy) > 35) {
      let dir;
      if (Math.abs(totalDx) > Math.abs(totalDy)) dir = totalDx > 0 ? "RIGHT" : "LEFT";
      else dir = totalDy > 0 ? "DOWN" : "UP";
      handleBattleSwipe(dir);
    }
  });

  window.addEventListener("keydown", e => {
    if (currentScreen !== "battle" || !battle.active) return;
    const map = { ArrowLeft: "LEFT", ArrowRight: "RIGHT", ArrowUp: "UP", ArrowDown: "DOWN" };
    if (map[e.key]) handleBattleSwipe(map[e.key]);
  });

  // --- БОЙ ---
  const DIRS = [
    { code: "LEFT", sym: "⬅️", text: "СВАЙП ВЛЕВО" },
    { code: "RIGHT", sym: "➡️", text: "СВАЙП ВПРАВО" },
    { code: "UP", sym: "⬆️", text: "СВАЙП ВВЕРХ" },
    { code: "DOWN", sym: "⬇️", text: "СВАЙП ВНИЗ" }
  ];

  const battle = {
    active: false, mistakes: 0, hits: 0, targetHits: 10,
    elapsed: 0, arrowTimer: 2.2, arrowMax: 2.2,
    currentDir: DIRS[0], stakedItemId: null, enemyCfg: null
  };

  function nextBattleArrow() {
    battle.currentDir = DIRS[Math.floor(Math.random() * DIRS.length)];
    const speedMult = 1 + Math.floor(battle.elapsed / 10) * 0.25;
    battle.arrowMax = Math.max(0.75, 2.2 / speedMult);
    battle.arrowTimer = battle.arrowMax;
    document.getElementById("battle-arrow").textContent = battle.currentDir.sym;
    document.getElementById("battle-arrow-text").textContent = battle.currentDir.text;
    document.getElementById("battle-speed-info").textContent = "Скорость: x" + speedMult.toFixed(1);
  }

  function updateBattleHUD() {
    const left = Math.max(0, 3 - battle.mistakes);
    document.getElementById("battle-p1-hearts").textContent =
      "❤️".repeat(left) + "🖤".repeat(battle.mistakes);
    const enemyLost = Math.min(3, Math.floor(battle.hits / Math.max(1, Math.ceil(battle.targetHits / 3))));
    document.getElementById("battle-p2-hearts").textContent =
      "❤️".repeat(3 - enemyLost) + "🖤".repeat(enemyLost);
  }

  function startBattle(stakedItemId) {
    const colors = ["#38bdf8", "#4ade80", "#c084fc", "#fbbf24", "#f43f5e"];
    const bodies = ["round", "pear", "titan"];
    const skins = ["human", "fur", "scales", "feathers"];
    const legs = ["normal", "hooves", "chicken", "centaur"];
    const horns = ["none", "imp", "bull", "crown"];
    const rnd = (arr) => arr[Math.floor(Math.random() * arr.length)];

    battle.active = true;
    battle.mistakes = 0;
    battle.hits = 0;
    battle.targetHits = 10 + Math.min(10, Math.floor(state.level / 25));
    battle.elapsed = 0;
    battle.stakedItemId = stakedItemId;
    battle.enemyCfg = {
      body: rnd(bodies),
      skin: rnd(skins),
      bodyColor: rnd(colors),
      eyeCount: 1 + Math.floor(Math.random() * 4),
      eyeColor: "#fde047",
      horns: rnd(horns),
      legs: rnd(legs),
      arms: Math.random() > 0.5 ? "hands" : "paws",
      mouth: Math.floor(Math.random() * 4),
      beard: Math.random() > 0.75 ? 1 : 0
    };
    document.getElementById("battle-p1-name").textContent = state.name || "Ты";
    document.getElementById("battle-p2-name").textContent = "Бот";
    document.getElementById("battle-stake-badge").textContent = stakedItemId
      ? "Ставка: " + (ALL_ITEMS.find(i => i.id === stakedItemId) || {}).name
      : "Ставка: Опыт";
    showScreen("battle");
    updateBattleHUD();
    nextBattleArrow();
  }

  function handleBattleSwipe(dir) {
    if (!battle.active) return;
    if (dir === battle.currentDir.code) {
      battle.hits++;
      hitFlashTimer = 0.15;
      nextBattleArrow();
      updateBattleHUD();
      if (battle.hits >= battle.targetHits) endBattle(true);
    } else {
      battle.mistakes++;
      updateBattleHUD();
      if (battle.mistakes >= 3) endBattle(false);
    }
  }

  function endBattle(win) {
    battle.active = false;
    let desc = "";

    if (win) {
      const xpGain = 25 + Math.floor(Math.random() * 20);
      const starGain = 5 + Math.floor(Math.random() * 10);
      state.xp += xpGain;
      state.stars += starGain;
      while (state.xp >= xpNeededForLevel(state.level)) {
        state.xp -= xpNeededForLevel(state.level);
        state.level++;
      }
      desc = "🏆 Победа!\n+" + xpGain + " XP, +" + starGain + " ⭐";
      if (battle.stakedItemId) {
        desc += "\nСтавка: предмет остаётся у тебя.";
      }
    } else {
      state.xp = Math.max(0, state.xp - 10);
      desc = "💀 Поражение.\n-10 XP";
      if (battle.stakedItemId) {
        state.inventory = state.inventory.filter(id => id !== battle.stakedItemId);
        desc += "\nСтавка проиграна: предмет потерян.";
      }
    }

    saveState();
    document.getElementById("result-title").textContent = win ? "Победа!" : "Поражение";
    document.getElementById("result-desc").textContent = desc;
    openModal("modal-result");
    updateLobbyUI();
  }

  // --- ЛОББИ / РЕДАКТОР / МАГАЗИН ---
  function updateLobbyUI() {
    const nameEl = document.getElementById("lobby-name");
    const lvlEl = document.getElementById("lobby-level");
    const starsEl = document.getElementById("lobby-stars");
    const xpFill = document.getElementById("lobby-xp-fill");
    const xpText = document.getElementById("lobby-xp-text");
    const invCount = document.getElementById("inv-count");

    if (nameEl) nameEl.textContent = state.name || "Монстр";
    if (lvlEl) lvlEl.textContent = state.level;
    if (starsEl) starsEl.textContent = state.stars;
    const need = xpNeededForLevel(state.level);
    if (xpFill) xpFill.style.width = Math.min(100, (state.xp / need) * 100) + "%";
    if (xpText) xpText.textContent = state.xp + " / " + need + " XP";
    if (invCount) invCount.textContent = state.inventory.length;
  }

  const EDITOR_OPTIONS = {
    body: ["round", "pear", "titan"],
    skin: ["human", "fur", "scales", "feathers"],
    eyeCount: [1, 2, 3, 4],
    horns: ["none", "imp", "bull", "crown"],
    legs: ["normal", "hooves", "chicken", "centaur"],
    arms: ["hands", "paws"],
    mouth: [0, 1, 2, 3],
    beard: [0, 1]
  };
  const BODY_COLORS = ["#ff5964", "#38bdf8", "#4ade80", "#c084fc", "#fbbf24", "#f97316"];
  const EYE_COLORS = ["#fde047", "#f87171", "#a78bfa", "#34d399", "#ffffff"];

  function buildEditorOptions() {
    const map = {
      "opt-body": { key: "body", values: EDITOR_OPTIONS.body },
      "opt-skin": { key: "skin", values: EDITOR_OPTIONS.skin },
      "opt-eye-count": { key: "eyeCount", values: EDITOR_OPTIONS.eyeCount },
      "opt-horns": { key: "horns", values: EDITOR_OPTIONS.horns },
      "opt-legs": { key: "legs", values: EDITOR_OPTIONS.legs },
      "opt-arms": { key: "arms", values: EDITOR_OPTIONS.arms },
      "opt-mouth": { key: "mouth", values: EDITOR_OPTIONS.mouth },
      "opt-beard": { key: "beard", values: EDITOR_OPTIONS.beard }
    };
    Object.keys(map).forEach(containerId => {
      const container = document.getElementById(containerId);
      if (!container) return;
      container.innerHTML = "";
      const { key, values } = map[containerId];
      values.forEach(val => {
        const btn = document.createElement("button");
        btn.className = "opt-btn";
        btn.textContent = String(val);
        btn.dataset.value = String(val);
        btn.addEventListener("click", () => {
          state.monster[key] = isNaN(Number(val)) ? val : Number(val);
          saveState();
          syncEditorButtons();
        });
        container.appendChild(btn);
      });
    });

    const bodyColorContainer = document.getElementById("opt-body-color");
    if (bodyColorContainer) {
      bodyColorContainer.innerHTML = "";
      BODY_COLORS.forEach(c => {
        const dot = document.createElement("div");
        dot.className = "color-dot";
        dot.style.background = c;
        dot.dataset.value = c;
        dot.addEventListener("click", () => {
          state.monster.bodyColor = c;
          saveState();
          syncEditorButtons();
        });
        bodyColorContainer.appendChild(dot);
      });
    }

    const eyeColorContainer = document.getElementById("opt-eye-color");
    if (eyeColorContainer) {
      eyeColorContainer.innerHTML = "";
      EYE_COLORS.forEach(c => {
        const dot = document.createElement("div");
        dot.className = "color-dot";
        dot.style.background = c;
        dot.dataset.value = c;
        dot.addEventListener("click", () => {
          state.monster.eyeColor = c;
          saveState();
          syncEditorButtons();
        });
        eyeColorContainer.appendChild(dot);
      });
    }
  }

  function syncEditorButtons() {
    const label = document.getElementById("editor-name-label");
    if (label) label.textContent = state.name || "Монстр";

    const map = {
      "opt-body": state.monster.body,
      "opt-skin": state.monster.skin,
      "opt-eye-count": state.monster.eyeCount,
      "opt-horns": state.monster.horns,
      "opt-legs": state.monster.legs,
      "opt-arms": state.monster.arms,
      "opt-mouth": state.monster.mouth,
      "opt-beard": state.monster.beard
    };
    Object.keys(map).forEach(containerId => {
      const container = document.getElementById(containerId);
      if (!container) return;
      Array.from(container.children).forEach(child => {
        child.classList.toggle("selected", child.dataset.value === String(map[containerId]));
      });
    });

    const bc = document.getElementById("opt-body-color");
    if (bc) Array.from(bc.children).forEach(d =>
      d.classList.toggle("selected", d.dataset.value === state.monster.bodyColor));
    const ec = document.getElementById("opt-eye-color");
    if (ec) Array.from(ec.children).forEach(d =>
      d.classList.toggle("selected", d.dataset.value === state.monster.eyeColor));
  }

  function renderInventory() {
    const list = document.getElementById("inventory-list");
    if (!list) return;
    list.innerHTML = "";
    if (state.inventory.length === 0) {
      list.innerHTML = "<div class='item-tag'>Пока пусто. Загляни в магазин.</div>";
      return;
    }
    state.inventory.forEach(id => {
      const item = ALL_ITEMS.find(i => i.id === id);
      if (!item) return;
      const card = document.createElement("div");
      card.className = "item-card";
      card.innerHTML =
        "<div><div style='font-weight:800;'>" + item.name + "</div>" +
        "<div class='item-tag'>" + item.slot + "</div></div>" +
        "<div style='font-weight:800;color:#ffd426;'>⭐ " + item.cost + "</div>";
      list.appendChild(card);
    });
  }

  function renderShop() {
    const list = document.getElementById("shop-list");
    if (!list) return;
    list.innerHTML = "";
    ALL_ITEMS.filter(i => !i.free).forEach(item => {
      const owned = state.inventory.includes(item.id);
      const card = document.createElement("div");
      card.className = "item-card";
      card.innerHTML =
        "<div><div style='font-weight:800;'>" + item.name + "</div>" +
        "<div class='item-tag'>" + item.slot + "</div></div>" +
        "<div style='font-weight:800;color:" + (owned ? "#52f25d" : "#ffd426") + ";'>" +
        (owned ? "Куплено" : "⭐ " + item.cost) + "</div>";
      if (!owned) {
        card.addEventListener("click", () => {
          if (state.stars >= item.cost) {
            state.stars -= item.cost;
            state.inventory.push(item.id);
            saveState();
            updateLobbyUI();
            renderShop();
          } else {
            card.style.outline = "3px solid #ff5e6c";
            setTimeout(() => { card.style.outline = ""; }, 400);
          }
        });
      }
      list.appendChild(card);
    });
  }

  function renderStakeList() {
    const list = document.getElementById("stake-list");
    if (!list) return;
    list.innerHTML = "";
    const freeOption = document.createElement("div");
    freeOption.className = "item-card";
    freeOption.innerHTML = "<div style='font-weight:800;'>Опыт (без ставки)</div><div class='item-tag'>безопасно</div>";
    freeOption.addEventListener("click", () => {
      Array.from(list.children).forEach(c => c.classList.remove("selected"));
      freeOption.classList.add("selected");
      battle.stakedItemId = null;
    });
    list.appendChild(freeOption);

    state.inventory.forEach(id => {
      const item = ALL_ITEMS.find(i => i.id === id);
      if (!item) return;
      const card = document.createElement("div");
      card.className = "item-card";
      card.innerHTML =
        "<div><div style='font-weight:800;'>" + item.name + "</div>" +
        "<div class='item-tag'>" + item.slot + "</div></div>" +
        "<div style='font-weight:800;color:#ff5e6c;'>ставка</div>";
      card.addEventListener("click", () => {
        Array.from(list.children).forEach(c => c.classList.remove("selected"));
        card.classList.add("selected");
        battle.stakedItemId = id;
      });
      list.appendChild(card);
    });
  }

  // --- РЕНДЕР-ЦИКЛ ---
  let lastTime = performance.now();
  function renderLoop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (gesture67Timer > 0) gesture67Timer -= dt;
    if (hitFlashTimer > 0) hitFlashTimer -= dt;
    idleActionTimer -= dt;
    if (idleActionTimer <= 0) pickRandomIdleAction();

    if (gl) {
      gl.clearColor(0.05, 0.07, 0.18, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      const aspect = canvas.width / canvas.height;
      const proj = M4.persp(1.05, aspect, 0.1, 100);
      let view = M4.trans(M4.ident(), 0, 0, -4.2);
      view = M4.rotX(view, rotX);
      view = M4.rotY(view, rotY);

      gl.uniformMatrix4fv(loc.uProj, false, proj);
      gl.uniformMatrix4fv(loc.uView, false, view);

      const time = now / 1000;
      if (currentScreen === "lobby" || currentScreen === "editor") {
        const base = M4.trans(M4.ident(), 0, 0, 0);
        renderMonster(base, state.monster, time);
      } else if (currentScreen === "battle" && battle.enemyCfg) {
        const left = M4.trans(M4.ident(), -1.15, 0, 0);
        const right = M4.trans(M4.ident(), 1.15, 0, 0);
        renderMonster(left, state.monster, time);
        renderMonster(right, battle.enemyCfg, time);
      } else if (currentScreen === "welcome") {
        const base = M4.trans(M4.ident(), 0, 0, 0);
        renderMonster(base, state.monster, time);
      }
    }

    requestAnimationFrame(renderLoop);
  }

  // --- ИНИЦИАЛИЗАЦИЯ UI ---
  function initUI() {
    buildEditorOptions();

    const btnStartCreate = document.getElementById("btn-start-create");
    const inputMonsterName = document.getElementById("input-monster-name");

    if (btnStartCreate && inputMonsterName) {
      btnStartCreate.addEventListener("click", () => {
        const name = (inputMonsterName.value || "").trim();
        if (!name) {
          inputMonsterName.style.borderColor = "#ff5e6c";
          inputMonsterName.focus();
          return;
        }
        inputMonsterName.style.borderColor = "#000";
        state.name = name.slice(0, 18);
        state.created = true;
        saveState();
        const editorLabel = document.getElementById("editor-name-label");
        if (editorLabel) editorLabel.textContent = state.name;
        showScreen("editor");
      });
    }

    const btnSaveMonster = document.getElementById("btn-save-monster");
    if (btnSaveMonster) btnSaveMonster.addEventListener("click", () => {
      state.created = true;
      saveState();
      showScreen("lobby");
    });

    const btnEditorRandom = document.getElementById("btn-editor-random");
    if (btnEditorRandom) btnEditorRandom.addEventListener("click", () => {
      const rnd = (arr) => arr[Math.floor(Math.random() * arr.length)];
      state.monster = {
        ...state.monster,
        body: rnd(EDITOR_OPTIONS.body),
        skin: rnd(EDITOR_OPTIONS.skin),
        bodyColor: rnd(BODY_COLORS),
        eyeCount: rnd(EDITOR_OPTIONS.eyeCount),
        eyeColor: rnd(EYE_COLORS),
        horns: rnd(EDITOR_OPTIONS.horns),
        legs: rnd(EDITOR_OPTIONS.legs),
        arms: rnd(EDITOR_OPTIONS.arms),
        mouth: rnd(EDITOR_OPTIONS.mouth),
        beard: rnd(EDITOR_OPTIONS.beard)
      };
      saveState();
      syncEditorButtons();
    });

    const btnOpenEditor = document.getElementById("btn-open-editor");
    if (btnOpenEditor) btnOpenEditor.addEventListener("click", () => showScreen("editor"));

    const btnOpenBattleSetup = document.getElementById("btn-open-battle-setup");
    if (btnOpenBattleSetup) btnOpenBattleSetup.addEventListener("click", () => {
      renderStakeList();
      openModal("modal-stake");
    });

    const btnOpenInventory = document.getElementById("btn-open-inventory");
    if (btnOpenInventory) btnOpenInventory.addEventListener("click", () => {
      renderInventory();
      openModal("modal-inventory");
    });

    const btnOpenShop = document.getElementById("btn-open-shop");
    if (btnOpenShop) btnOpenShop.addEventListener("click", () => {
      renderShop();
      openModal("modal-shop");
    });

    const btnGesture67 = document.getElementById("btn-gesture-67");
    if (btnGesture67) btnGesture67.addEventListener("click", triggerGesture67);

    const btnSurrender = document.getElementById("btn-surrender");
    if (btnSurrender) btnSurrender.addEventListener("click", () => endBattle(false));

    const btnCancelStake = document.getElementById("btn-cancel-stake");
    if (btnCancelStake) btnCancelStake.addEventListener("click", () => closeModal("modal-stake"));

    const btnConfirmBattle = document.getElementById("btn-confirm-battle");
    if (btnConfirmBattle) btnConfirmBattle.addEventListener("click", () => {
      const staked = battle.stakedItemId;
      closeModal("modal-stake");
      startBattle(staked);
    });

    const btnResultOk = document.getElementById("btn-result-ok");
    if (btnResultOk) btnResultOk.addEventListener("click", () => {
      closeModal("modal-result");
      showScreen("lobby");
    });

    showScreen(state.created ? "lobby" : "welcome");
    if (state.created) updateLobbyUI();
  }

  initUI();
  requestAnimationFrame(renderLoop);
})();
