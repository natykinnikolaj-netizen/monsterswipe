// MonsterSwipe 3D — рабочая версия (бой с ботом)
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
    Object.keys(screens).forEach(k => screens[k].classList.toggle("active", k === name));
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

  // --- WEBGL ---
  const canvas = document.getElementById("gl-canvas");
  const gl = canvas.getContext("webgl", { antialias: true });

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();

  const VS = `
    attribute vec3 aPos;
    attribute vec3 aNorm;
    uniform mat4 uProj;
    uniform mat4 uView;
    uniform mat4 uModel;
    uniform float uOutline;
    varying vec3 vNorm;
    varying vec3 vLocalPos;
    void main() {
      vec3 pos = aPos + aNorm * uOutline;
      vLocalPos = aPos;
      vNorm = mat3(uModel) * aNorm;
      gl_Position = uProj * uView * uModel * vec4(pos, 1.0);
    }
  `;

  const FS = `
    precision mediump float;
    varying vec3 vNorm;
    varying vec3 vLocalPos;
    uniform vec3 uColor;
    uniform int uIsOutline;
    uniform int uSkinType;
    void main() {
      if (uIsOutline == 1) {
        gl_FragColor = vec4(0.04, 0.05, 0.10, 1.0);
        return;
      }
      vec3 n = normalize(vNorm);
      vec3 lightDir = normalize(vec3(0.45, 0.85, 0.75));
      float ndotl = dot(n, lightDir);
      float shade = 1.0;
      if (ndotl < -0.15) shade = 0.62;
      else if (ndotl < 0.35) shade = 0.84;
      else shade = 1.08;

      vec3 base = uColor;
      if (uSkinType == 1) {
        float fur = sin(vLocalPos.x * 42.0 + sin(vLocalPos.y * 30.0)) * cos(vLocalPos.y * 45.0);
        base *= (0.92 + 0.12 * fur);
      } else if (uSkinType == 2) {
        float s1 = sin((vLocalPos.x + vLocalPos.y) * 28.0);
        float s2 = sin((vLocalPos.x - vLocalPos.y) * 28.0);
        float cell = smoothstep(0.0, 0.35, abs(s1 * s2));
        base *= (0.78 + 0.28 * cell);
      } else if (uSkinType == 3) {
        float f = sin(vLocalPos.y * 26.0 + cos(vLocalPos.x * 18.0) * 1.5);
        base *= (0.86 + 0.18 * step(0.0, f));
      }

      vec3 viewDir = normalize(vec3(0.0, 0.2, 1.0));
      float rim = 1.0 - max(dot(n, viewDir), 0.0);
      float rimBoost = smoothstep(0.62, 0.95, rim) * 0.22;

      vec3 col = base * shade + vec3(rimBoost);
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `;

  function compileShader(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(s));
    }
    return s;
  }
  const prog = gl.createProgram();
  gl.attachShader(prog, compileShader(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, compileShader(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const loc = {
    aPos: gl.getAttribLocation(prog, "aPos"),
    aNorm: gl.getAttribLocation(prog, "aNorm"),
    uProj: gl.getUniformLocation(prog, "uProj"),
    uView: gl.getUniformLocation(prog, "uView"),
    uModel: gl.getUniformLocation(prog, "uModel"),
    uColor: gl.getUniformLocation(prog, "uColor"),
    uOutline: gl.getUniformLocation(prog, "uOutline"),
    uIsOutline: gl.getUniformLocation(prog, "uIsOutline"),
    uSkinType: gl.getUniformLocation(prog, "uSkinType")
  };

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

  const sphereMesh = createSphere(20, 26);
  const coneMesh = createCone(18);

  function drawPart(mesh, modelMat, colorHex, skinType = 0, outlineSize = 0.045) {
    const rgb = Array.isArray(colorHex) ? colorHex : hexToRgb(colorHex);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vb);
    gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(loc.aPos);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.nb);
    gl.vertexAttribPointer(loc.aNorm, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(loc.aNorm);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ib);
    gl.uniformMatrix4fv(loc.uModel, false, modelMat);
    gl.uniform3fv(loc.uColor, rgb);
    gl.uniform1i(loc.uSkinType, skinType);

    if (outlineSize > 0) {
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.FRONT);
      gl.uniform1f(loc.uOutline, outlineSize);
      gl.uniform1i(loc.uIsOutline, 1);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    }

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

  function skinCode(s) {
    if (s === "fur") return 1;
    if (s === "scales") return 2;
    if (s === "feathers") return 3;
    return 0;
  }

  function renderMonster(baseMat, cfg, time) {
    const sType = skinCode(cfg.skin);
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

    // Туловище
    drawPart(sphereMesh, M4.scale(root, bx, by, bz), bodyCol, sType, 0.045);

    // Ноги
    const legY = -by * 0.86;
    if (cfg.legs === "normal") {
      [-0.44, 0.44].forEach((lx, i) => {
        const step = Math.sin(time * 4 + i * Math.PI) * 0.06;
        let lm = M4.trans(root, lx * bx, legY + step, 0.12);
        drawPart(sphereMesh, M4.scale(lm, 0.28, 0.32, 0.36), bodyCol, sType, 0.04);
      });
    } else if (cfg.legs === "hooves") {
      [-0.44, 0.44].forEach((lx, i) => {
        const step = Math.sin(time * 4 + i * Math.PI) * 0.06;
        let leg = M4.trans(root, lx * bx, legY + 0.06 + step, 0.06);
        drawPart(sphereMesh, M4.scale(leg, 0.2, 0.28, 0.2), bodyCol, sType, 0.035);
        let hoof = M4.trans(root, lx * bx, legY - 0.15 + step, 0.1);
        drawPart(sphereMesh, M4.scale(hoof, 0.23, 0.14, 0.28), "#2b211e", 0, 0.035);
      });
    } else if (cfg.legs === "chicken") {
      [-0.42, 0.42].forEach((lx, i) => {
        const step = Math.sin(time * 5 + i * Math.PI) * 0.06;
        let shin = M4.trans(root, lx * bx, legY + 0.02 + step, 0.05);
        drawPart(sphereMesh, M4.scale(shin, 0.08, 0.34, 0.08), "#f59e0b", 0, 0.03);
        [-0.12, 0, 0.12].forEach(ang => {
          let toe = M4.trans(root, lx * bx, legY - 0.22 + step, 0.16);
          toe = M4.rotY(toe, ang * 2.2);
          drawPart(sphereMesh, M4.scale(toe, 0.06, 0.05, 0.22), "#f59e0b", 0, 0.025);
        });
      });
    } else if (cfg.legs === "centaur") {
      let cBody = M4.trans(root, 0, -0.35, -0.65);
      drawPart(sphereMesh, M4.scale(cBody, 0.72, 0.56, 0.95), bodyCol, sType, 0.04);
      const coords = [[-0.42, 0.22], [0.42, 0.22], [-0.42, -1.25], [0.42, -1.25]];
      coords.forEach(([lx, lz], i) => {
        const step = Math.sin(time * 5 + i * 1.4) * 0.06;
        let l = M4.trans(root, lx, -0.88 + step, lz);
        drawPart(sphereMesh, M4.scale(l, 0.14, 0.42, 0.14), bodyCol, sType, 0.03);
        let h = M4.trans(root, lx, -1.16 + step, lz + 0.04);
        drawPart(sphereMesh, M4.scale(h, 0.16, 0.12, 0.2), "#1e1b18", 0, 0.03);
      });
    }

    // Руки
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
        drawPart(sphereMesh, M4.scale(arm, 0.36, 0.22, 0.24), bodyCol, sType, 0.04);
      } else {
        drawPart(sphereMesh, M4.scale(arm, 0.42, 0.26, 0.3), bodyCol, sType, 0.04);
        [-0.09, 0, 0.09].forEach(cz => {
          let claw = M4.trans(arm, side * 0.38, -0.04, cz);
          claw = M4.rotZ(claw, -side * 1.4);
          drawPart(coneMesh, M4.scale(claw, 0.05, 0.14, 0.05), "#ffffff", 0, 0.02);
        });
      }
    });

    // Глаза
    const eyeLayouts = {
      1: [[0, 0.24, 0.94, 0.25]],
      2: [[-0.28, 0.22, 0.9, 0.19], [0.28, 0.22, 0.9, 0.19]],
      3: [[-0.34, 0.18, 0.86, 0.16], [0, 0.34, 0.91, 0.18], [0.34, 0.18, 0.86, 0.16]],
      4: [[-0.36, 0.14, 0.84, 0.15], [-0.14, 0.34, 0.91, 0.15], [0.14, 0.34, 0.91, 0.15], [0.36, 0.14, 0.84, 0.15]]
    };
    const eyes = eyeLayouts[cfg.eyeCount] || eyeLayouts[2];
    eyes.forEach(([ex, ey, ez, er]) => {
      let em = M4.trans(root, ex * bx * 0.88, ey * by, ez * bz);
      drawPart(sphereMesh, M4.scale(em, er, er * 1.08, er * 0.65), cfg.eyeColor, 0, 0.03);
      let pm = M4.trans(root, ex * bx * 0.88, ey * by, (ez + er * 0.42) * bz);
      drawPart(sphereMesh, M4.scale(pm, er * 0.46, er * 0.52, er * 0.35), "#0b0e1a", 0, 0);
    });

    // Рога
    if (cfg.horns === "imp") {
      [-0.45, 0.45].forEach(hx => {
        let hm = M4.trans(root, hx * bx, by * 0.86, 0.05);
        hm = M4.rotZ(hm, -hx * 0.55);
        drawPart(coneMesh, M4.scale(hm, 0.16, 0.38, 0.16), "#fde047", 0, 0.035);
      });
    } else if (cfg.horns === "bull") {
      [-0.65, 0.65].forEach(hx => {
        let hm = M4.trans(root, hx * bx, by * 0.72, 0.1);
        hm = M4.rotZ(hm, -hx * 1.15);
        drawPart(coneMesh, M4.scale(hm, 0.2, 0.46, 0.2), "#f8fafc", 0, 0.035);
      });
    } else if (cfg.horns === "crown") {
      [-0.36, 0, 0.36].forEach((hx, idx) => {
        let hm = M4.trans(root, hx * bx, by * 0.95 + (idx === 1 ? 0.08 : 0), 0.12);
        hm = M4.rotZ(hm, -hx * 0.35);
        drawPart(coneMesh, M4.scale(hm, 0.13, idx === 1 ? 0.36 : 0.28, 0.13), "#fbbf24", 0, 0.035);
      });
    }

    // Рот
    const mouthZ = bz * 0.94;
    if (cfg.mouth === 0) {
      drawPart(sphereMesh, M4.scale(M4.trans(root, 0, -0.18 * by, mouthZ), 0.34, 0.1, 0.12), "#2a0814", 0, 0.025);
      [-0.18, 0.18].forEach(fx => {
        let f = M4.trans(root, fx, -0.23 * by, mouthZ + 0.04);
        f = M4.rotX(f, Math.PI);
        drawPart(coneMesh, M4.scale(f, 0.06, 0.11, 0.06), "#ffffff", 0, 0.02);
      });
    } else if (cfg.mouth === 1) {
      let m = M4.trans(root, 0.06, -0.18 * by, mouthZ);
      m = M4.rotZ(m, 0.22);
      drawPart(sphereMesh, M4.scale(m, 0.38, 0.08, 0.1), "#1e1b4b", 0, 0.025);
    } else if (cfg.mouth === 2) {
      drawPart(sphereMesh, M4.scale(M4.trans(root, 0, -0.2 * by, mouthZ), 0.18, 0.22, 0.14), "#2a0814", 0, 0.03);
    } else {
      drawPart(sphereMesh, M4.scale(M4.trans(root, 0, -0.2 * by, mouthZ), 0.42, 0.16, 0.12), "#ffffff", 0, 0.03);
    }

    // Борода
    if (Number(cfg.beard) === 1) {
      [[0, -0.34, 0.92, 0.48, 0.24, 0.24], [0, -0.54, 0.88, 0.36, 0.24, 0.22], [0, -0.72, 0.82, 0.22, 0.22, 0.18]]
        .forEach(([x, y, z, sx, sy, sz]) => {
          drawPart(sphereMesh, M4.scale(M4.trans(root, x, y * by, z * bz), sx, sy, sz), "#f1f5f9", 1, 0.035);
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
    document.getElementById("battle-p1-hearts").textContent = "❤️".repeat(left) + "🖤".repeat(battle.mistakes);
    document.getElementById("battle-p2-hearts").textContent = "❤️".repeat(Math.max(0, 3 - Math.floor(battle.hits / Math.ceil(battle.targetHits / 3)))) + "🖤".repeat(Math.min(3, Math.floor(battle.hits / Math.ceil(battle.targetHits / 3))));
  }

  function startBattle(stakedItemId) {
    const colors = ["#38bdf8", "#4ade80", "#c084fc", "#fbbf24", "#f43f5e"];
    const bodies = ["round", "pear", "titan"];
    const skins = ["human", "fur", "scales", "feathers"];
    const legs = ["normal", "hooves", "chicken", "centaur"];
    const horns = ["none", "imp", "bull", "crown"];

    battle.active = true;
    battle.mistakes = 0;
    battle.hits = 0;
    battle.targetHits = 10 + Math.min(10, Math.floor(state.level / 25));
    battle.elapsed = 0;
    battle.stakedItemId = stakedItemId;
    battle.enemyCfg = {
      body: bodies[Math.floor(Math.random() * bodies.length)],
      skin: skins[Math.floor(Math.random() * skins.length)],
      bodyColor: colors[Math.floor(Math.random() * colors.length)],
      eyeCount: 1 + Math.floor(Math.random() * 4),
      eyeColor: "#fde047",
      horns: horns[Math.floor(Math.random() * horns.length)],
      legs: legs[Math.floor(Math.random() * legs.length)],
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
      hitFlashTimer = 0.25;
      updateBattleHUD();
      if (battle.hits >= battle.targetHits) finishBattle(true);
      else nextBattleArrow();
    } else {
      registerBattleMistake();
    }
  }

  function registerBattleMistake() {
    battle.mistakes++;
    updateBattleHUD();
    if (battle.mistakes >= 3) finishBattle(false);
    else nextBattleArrow();
  }

  function finishBattle(win) {
    battle.active = false;
    const titleEl = document.getElementById("result-title");
    const descEl = document.getElementById("result-desc");
    if (win) {
      state.xp += 10; state.stars += 15;
      while (state.level < 5000 && state.xp >= xpNeededForLevel(state.level)) {
        state.xp -= xpNeededForLevel(state.level);
        state.level++;
      }
      const reward = ALL_ITEMS[Math.floor(Math.random() * ALL_ITEMS.length)];
      if (!state.inventory.includes(reward.id)) state.inventory.push(reward.id);
      titleEl.textContent = "ПОБЕДА В ДУЭЛИ!";
      descEl.textContent = `+10 опыта, +15 ⭐ и трофей: «${reward.name}»!`;
    } else {
      if (battle.stakedItemId) {
        const idx = state.inventory.indexOf(battle.stakedItemId);
        if (idx !== -1) state.inventory.splice(idx, 1);
      }
      titleEl.textContent = "ПОРАЖЕНИЕ (3 ОШИБКИ)";
      descEl.textContent = battle.stakedItemId ? "Соперник забрал твою ставку!" : "Ты проиграл тренировочный бой.";
    }
    saveState();
    openModal("modal-result");
  }

  // --- ЛОББИ UI ---
  function updateLobbyUI() {
    document.getElementById("lobby-name").textContent = state.name || "МОНСТР";
    document.getElementById("lobby-level").textContent = state.level;
    document.getElementById("lobby-stars").textContent = state.stars;
    document.getElementById("inv-count").textContent = state.inventory.length;
    const need = xpNeededForLevel(state.level);
    document.getElementById("lobby-xp-text").textContent = `${state.xp} / ${need} XP`;
    document.getElementById("lobby-xp-fill").style.width = `${Math.min(100, (state.xp / need) * 100)}%`;
  }

  // --- РЕДАКТОР ---
  const EDITOR_OPTS = {
    body: [["round","Круглый"],["pear","Груша"],["titan","Титан"]],
    skin: [["human","Кожа"],["fur","Шерсть"],["scales","Чешуя"],["feathers","Перья"]],
    horns: [["none","Нет"],["imp","Бесы"],["bull","Бык"],["crown","Корона"]],
    legs: [["normal","Обычные"],["hooves","Копыта"],["chicken","Куриные"],["centaur","Кентавр"]],
    arms: [["hands","Руки"],["paws","Лапы"]],
    mouth: [[0,"Клыки"],[1,"Ухмылка"],[2,"Шок"],[3,"Оскал"]],
    beard: [[0,"Нет"],[1,"Есть"]],
    eyeCount: [[1,"1"],[2,"2"],[3,"3"],[4,"4"]]
  };
  const BODY_COLORS = ["#ff5964","#38bdf8","#4ade80","#c084fc","#fbbf24","#f43f5e","#fb923c","#a3e635"];
  const EYE_COLORS = ["#fde047","#38bdf8","#f43f5e","#a3e635","#ffffff","#c084fc"];

  function buildEditor() {
    Object.keys(EDITOR_OPTS).forEach(opt => {
      const box = document.getElementById("opt-" + (opt === "eyeCount" ? "eye-count" : opt));
      if (!box) return;
      box.innerHTML = "";
      EDITOR_OPTS[opt].forEach(([val, label]) => {
        const b = document.createElement("button");
        b.className = "opt-btn";
        b.setAttribute("data-opt", opt);
        b.setAttribute("data-val", String(val));
        b.textContent = label;
        b.addEventListener("click", () => {
          let v = val;
          if (["eyeCount","mouth","beard"].includes(opt)) v = Number(val);
          state.monster[opt] = v;
          saveState();
          syncEditorButtons();
        });
        box.appendChild(b);
      });
    });

    ["bodyColor","eyeColor"].forEach(opt => {
      const box = document.getElementById("opt-" + (opt === "bodyColor" ? "body-color" : "eye-color"));
      if (!box) return;
      box.innerHTML = "";
      const colors = opt === "bodyColor" ? BODY_COLORS : EYE_COLORS;
      colors.forEach(c => {
        const d = document.createElement("div");
        d.className = "color-dot";
        d.style.background = c;
        d.setAttribute("data-opt", opt);
        d.setAttribute("data-val", c);
        d.addEventListener("click", () => {
          state.monster[opt] = c;
          saveState();
          syncEditorButtons();
        });
        box.appendChild(d);
      });
    });
    syncEditorButtons();
  }

  function syncEditorButtons() {
    document.getElementById("editor-name-label").textContent = state.name || "Монстр";
    document.querySelectorAll("#screen-editor [data-opt]").forEach(el => {
      const opt = el.getAttribute("data-opt");
      const cur = String(state.monster[opt]);
      el.classList.toggle("selected", el.getAttribute("data-val") === cur);
    });
  }

  document.getElementById("btn-editor-random").addEventListener("click", () => {
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    state.monster.body = pick(["round","pear","titan"]);
    state.monster.skin = pick(["human","fur","scales","feathers"]);
    state.monster.bodyColor = pick(BODY_COLORS);
    state.monster.eyeCount = 1 + Math.floor(Math.random() * 4);
    state.monster.eyeColor = pick(EYE_COLORS);
    state.monster.horns = pick(["none","imp","bull","crown"]);
    state.monster.legs = pick(["normal","hooves","chicken","centaur"]);
    state.monster.arms = pick(["hands","paws"]);
    state.monster.mouth = Math.floor(Math.random() * 4);
    state.monster.beard = Math.random() > 0.6 ? 1 : 0;
    saveState();
    syncEditorButtons();
  });

  // --- НАВИГАЦИЯ ---
  document.getElementById("btn-start-create").addEventListener("click", () => {
    const raw = document.getElementById("input-monster-name").value.trim();
    state.name = raw || "Гром-Клык";
    saveState();
    showScreen("editor");
  });

  document.getElementById("btn-save-monster").addEventListener("click", () => {
    state.created = true;
    saveState();
    rotY = 0.25; rotX = 0.08;
    showScreen("lobby");
  });

  document.getElementById("btn-open-editor").addEventListener("click", () => showScreen("editor"));
  document.getElementById("btn-gesture-67").addEventListener("click", triggerGesture67);

  // --- СТАВКИ ---
  let selectedStakeId = null;
  document.getElementById("btn-open-battle-setup").addEventListener("click", () => {
    const list = document.getElementById("stake-list");
    list.innerHTML = "";
    selectedStakeId = null;
    const noneCard = document.createElement("div");
    noneCard.className = "item-card selected";
    noneCard.innerHTML = `<div>Без ставки</div><span class="item-tag">Бой на опыт</span>`;
    noneCard.onclick = () => {
      selectedStakeId = null;
      list.querySelectorAll(".item-card").forEach(c => c.classList.remove("selected"));
      noneCard.classList.add("selected");
    };
    list.appendChild(noneCard);
    state.inventory.forEach(itemId => {
      const item = ALL_ITEMS.find(x => x.id === itemId);
      if (!item) return;
      const card = document.createElement("div");
      card.className = "item-card";
      card.innerHTML = `<div>${item.name}</div><span class="item-tag">${item.free ? "Бесплатная" : item.cost + " ⭐"}</span>`;
      card.onclick = () => {
        selectedStakeId = item.id;
        list.querySelectorAll(".item-card").forEach(c => c.classList.remove("selected"));
        card.classList.add("selected");
      };
      list.appendChild(card);
    });
    openModal("modal-stake");
  });

  document.getElementById("btn-cancel-stake").addEventListener("click", () => closeModal("modal-stake"));
  document.getElementById("btn-confirm-battle").addEventListener("click", () => {
    closeModal("modal-stake");
    startBattle(selectedStakeId);
  });
  document.getElementById("btn-surrender").addEventListener("click", () => { if (battle.active) finishBattle(false); });
  document.getElementById("btn-result-ok").addEventListener("click", () => {
    closeModal("modal-result");
    showScreen("lobby");
  });

  // --- ИНВЕНТАРЬ ---
  document.getElementById("btn-open-inventory").addEventListener("click", () => {
    const list = document.getElementById("inventory-list");
    list.innerHTML = "";
    if (state.inventory.length === 0) {
      list.innerHTML = `<div class="item-card">Пусто. Купи что-нибудь в магазине.</div>`;
    } else {
      state.inventory.forEach(id => {
        const item = ALL_ITEMS.find(x => x.id === id);
        if (!item) return;
        const card = document.createElement("div");
        card.className = "item-card";
        card.innerHTML = `<div>${item.name}</div><span class="item-tag">${item.slot}</span>`;
        list.appendChild(card);
      });
    }
    openModal("modal-inventory");
  });

  // --- МАГАЗИН ---
  function renderShop() {
    const list = document.getElementById("shop-list");
    list.innerHTML = "";
    ALL_ITEMS.forEach(item => {
      const owned = state.inventory.includes(item.id);
      const card = document.createElement("div");
      card.className = "item-card" + (owned ? " selected" : "");
      card.innerHTML = `
        <div><div style="font-weight:800;">${item.name}</div><div class="item-tag">${item.slot}</div></div>
        <span class="item-tag">${owned ? "В инвентаре ✔" : "Купить: " + item.cost + " ⭐"}</span>
      `;
      if (!owned && state.stars >= item.cost) {
        card.onclick = () => {
          state.stars -= item.cost;
          state.inventory.push(item.id);
          saveState();
          updateLobbyUI();
          renderShop();
        };
      }
      list.appendChild(card);
    });
  }
  document.getElementById("btn-open-shop").addEventListener("click", () => { renderShop(); openModal("modal-shop"); });

  // --- ГЛАВНЫЙ ЦИКЛ ---
  let prevTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - prevTime) / 1000);
    prevTime = now;
    const t = now / 1000;

    if (gesture67Timer > 0) gesture67Timer = Math.max(0, gesture67Timer - dt);
    if (hitFlashTimer > 0) hitFlashTimer = Math.max(0, hitFlashTimer - dt);

    idleActionTimer -= dt;
    if (idleActionTimer <= 0) pickRandomIdleAction();

    if (currentScreen === "battle" && battle.active) {
      battle.elapsed += dt;
      battle.arrowTimer -= dt;
      const pct = Math.max(0, (battle.arrowTimer / battle.arrowMax) * 100);
      document.getElementById("arrow-timer").style.width = pct + "%";
      if (battle.arrowTimer <= 0) registerBattleMistake();
    }

    gl.clearColor(0.11, 0.14, 0.34, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);

    const proj = M4.persp(0.85, canvas.width / canvas.height, 0.1, 40.0);
    gl.uniformMatrix4fv(loc.uProj, false, proj);

    if (currentScreen === "battle") {
      const view = M4.trans(M4.ident(), 0, -0.35, -5.6);
      gl.uniformMatrix4fv(loc.uView, false, view);
      let leftM = M4.trans(M4.ident(), -1.35, 0, 0);
      leftM = M4.rotY(leftM, 0.25);
      renderMonster(leftM, state.monster, t);
      if (battle.enemyCfg) {
        let rightM = M4.trans(M4.ident(), 1.35, 0, hitFlashTimer > 0 ? -0.25 : 0);
        rightM = M4.rotY(rightM, -0.25);
        renderMonster(rightM, battle.enemyCfg, t + 1.1);
      }
    } else {
      const offsetY = currentScreen === "editor" ? 0.65 : 0.1;
      const zoomZ = currentScreen === "editor" ? -4.7 : -4.2;
      const view = M4.trans(M4.ident(), 0, offsetY, zoomZ);
      gl.uniformMatrix4fv(loc.uView, false, view);
      let m = M4.ident();
      m = M4.rotX(m, rotX);
      m = M4.rotY(m, rotY);
      renderMonster(m, state.monster, t);
    }
    requestAnimationFrame(loop);
  }

  // --- СТАРТ ---
  buildEditor();
  if (state.created && state.name) showScreen("lobby");
  else showScreen("welcome");
  requestAnimationFrame(loop);

  // Telegram WebApp (мягко, с фолбэком)
  if (window.Telegram && window.Telegram.WebApp) {
    try { window.Telegram.WebApp.ready(); window.Telegram.WebApp.expand(); } catch (e) {}
  }
})();
