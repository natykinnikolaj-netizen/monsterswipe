// MonsterSwipe 3D — Brawl Stars Toon Style (Standalone WebGL 3D Engine + Procedural Geometry)
(() => {
  const canvas = document.getElementById('game-canvas');
  const gl = canvas.getContext('webgl', { antialias: true, alpha: true });

  if (!gl) {
    alert('WebGL не поддерживается в вашем браузере.');
    return;
  }

  // --- GAME STATE (5000 LEVELS + PVP + CUSTOMIZATION) ---
  const MAX_LEVEL = 5000;
  const state = {
    level: Number(localStorage.getItem('ms3d_level')) || 1,
    coins: Number(localStorage.getItem('ms3d_coins')) || 1000,
    mouthType: 0, // 0: Клыки, 1: Широкая ухмылка, 2: О-шок, 3: Зубастый оскал
    hasBeard: true,
    gestureTimer: 0,
    squash: 0,
    rotY: 0,
    rotX: 0,
    targetRotY: 0,
    targetRotX: 0,
    swipesDone: 0,
    swipesRequired: 5,
    expectedDir: 'UP',
    pvpActive: false,
    pvpStake: 100,
    pvpPlayerScore: 0,
    pvpBotScore: 0,
    pvpTarget: 10,
    pvpBotInterval: null,
    time: 0
  };

  const MOUTH_NAMES = ['КЛЫКИ', 'УХМЫЛКА', 'ШОК-О', 'ОСКАЛ'];
  const DIRS = [
    { id: 'UP', label: '⬆️ ВВЕРХ' },
    { id: 'DOWN', label: '⬇️ ВНИЗ' },
    { id: 'LEFT', label: '⬅️ ВЛЕВО' },
    { id: 'RIGHT', label: '➡️ ВПРАВО' }
  ];

  const BIOMES = [
    { name: 'АРЕНА ГНОМОВ', color: [0.35, 0.85, 0.45] },
    { name: 'КРИСТАЛЬНАЯ ШАХТА', color: [0.65, 0.35, 0.95] },
    { name: 'ЛАВОВЫЙ КОТЕЛ', color: [0.98, 0.38, 0.22] },
    { name: 'ЛЕДЯНОЙ ПИК', color: [0.22, 0.78, 0.98] },
    { name: 'ЗОЛОТОЙ ТРОН', color: [1.0, 0.80, 0.15] }
  ];

  function saveProgress() {
    localStorage.setItem('ms3d_level', String(state.level));
    localStorage.setItem('ms3d_coins', String(state.coins));
  }

  function showToast(text, color = '#38ef7d') {
    const el = document.getElementById('toast');
    el.textContent = text;
    el.style.color = color;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), 850);
  }

  function pickNextDirection() {
    const next = DIRS[Math.floor(Math.random() * DIRS.length)];
    state.expectedDir = next.id;
    document.getElementById('prompt-dir').textContent = next.label;
  }

  function getLevelConfig(lvl) {
    const biome = BIOMES[Math.floor((lvl - 1) / 100) % BIOMES.length];
    const req = Math.min(25, 5 + Math.floor((lvl - 1) / 250));
    const reward = 25 + Math.floor(lvl * 1.5);
    return { biome, req, reward };
  }

  function updateHUD() {
    const cfg = getLevelConfig(state.level);
    state.swipesRequired = cfg.req;
    document.getElementById('level-display').textContent = `УРОВЕНЬ ${state.level} / ${MAX_LEVEL}`;
    document.getElementById('biome-display').textContent = cfg.biome.name;
    document.getElementById('coins-display').textContent = `💰 ${state.coins.toLocaleString('ru-RU')}`;
    const pct = Math.min(100, (state.swipesDone / state.swipesRequired) * 100);
    document.getElementById('progress-bar').style.width = `${pct}%`;
    document.getElementById('progress-label').textContent = `${state.swipesDone} / ${state.swipesRequired} СВАЙПОВ`;
  }

  // --- WEBGL SHADERS (CEL-SHADED TOON + INVERTED HULL OUTLINE) ---
  const vsSource = `
    attribute vec3 aPos;
    attribute vec3 aNorm;
    uniform mat4 uProj;
    uniform mat4 uView;
    uniform mat4 uModel;
    uniform float uOutline;
    varying vec3 vNormal;
    void main() {
      vec3 pos = aPos + aNorm * uOutline;
      gl_Position = uProj * uView * uModel * vec4(pos, 1.0);
      vNormal = mat3(uModel) * aNorm;
    }
  `;

  const fsSource = `
    precision mediump float;
    uniform vec3 uColor;
    uniform vec3 uLightDir;
    uniform float uIsOutline;
    varying vec3 vNormal;
    void main() {
      if (uIsOutline > 0.5) {
        gl_FragColor = vec4(0.05, 0.05, 0.08, 1.0);
        return;
      }
      vec3 n = normalize(vNormal);
      float ndotl = dot(n, normalize(uLightDir));
      // Brawl Stars Cel-Shading bands
      float shade = 1.0;
      if (ndotl < 0.15) shade = 0.58;
      else if (ndotl < 0.55) shade = 0.85;
      else shade = 1.08;
      // Rim light
      float rim = 1.0 - max(dot(n, vec3(0.0, 0.0, 1.0)), 0.0);
      vec3 finalCol = uColor * shade + vec3(0.18) * pow(rim, 3.0);
      gl_FragColor = vec4(finalCol, 1.0);
    }
  `;

  function compileShader(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  }

  const prog = gl.createProgram();
  gl.attachShader(prog, compileShader(gl.VERTEX_SHADER, vsSource));
  gl.attachShader(prog, compileShader(gl.FRAGMENT_SHADER, fsSource));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const loc = {
    aPos: gl.getAttribLocation(prog, 'aPos'),
    aNorm: gl.getAttribLocation(prog, 'aNorm'),
    uProj: gl.getUniformLocation(prog, 'uProj'),
    uView: gl.getUniformLocation(prog, 'uView'),
    uModel: gl.getUniformLocation(prog, 'uModel'),
    uOutline: gl.getUniformLocation(prog, 'uOutline'),
    uColor: gl.getUniformLocation(prog, 'uColor'),
    uLightDir: gl.getUniformLocation(prog, 'uLightDir'),
    uIsOutline: gl.getUniformLocation(prog, 'uIsOutline')
  };

  // --- MATRIX MATH ---
  function mat4Identity() {
    return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
  }
  function mat4Perspective(fov, aspect, near, far) {
    const f = 1.0 / Math.tan(fov / 2);
    const nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, (2 * far * near) * nf, 0
    ]);
  }
  function mat4Multiply(a, b) {
    const out = new Float32Array(16);
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        out[j * 4 + i] =
          a[0 * 4 + i] * b[j * 4 + 0] +
          a[1 * 4 + i] * b[j * 4 + 1] +
          a[2 * 4 + i] * b[j * 4 + 2] +
          a[3 * 4 + i] * b[j * 4 + 3];
      }
    }
    return out;
  }
  function mat4Transform(tx, ty, tz, rx, ry, rz, sx, sy, sz) {
    const cx = Math.cos(rx), sxn = Math.sin(rx);
    const cy = Math.cos(ry), syn = Math.sin(ry);
    const cz = Math.cos(rz), szn = Math.sin(rz);

    const rotX = new Float32Array([1,0,0,0, 0,cx,sxn,0, 0,-sxn,cx,0, 0,0,0,1]);
    const rotY = new Float32Array([cy,0,-syn,0, 0,1,0,0, syn,0,cy,0, 0,0,0,1]);
    const rotZ = new Float32Array([cz,szn,0,0, -szn,cz,0,0, 0,0,1,0, 0,0,0,1]);
    const scale = new Float32Array([sx,0,0,0, 0,sy,0,0, 0,0,sz,0, 0,0,0,1]);
    const trans = new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, tx,ty,tz,1]);

    let m = mat4Multiply(trans, rotY);
    m = mat4Multiply(m, rotX);
    m = mat4Multiply(m, rotZ);
    m = mat4Multiply(m, scale);
    return m;
  }

  // --- MESH BUILDERS (SPHERE & CONE) ---
  function createSphere(latBands = 20, longBands = 20) {
    const pos = [], norm = [], idx = [];
    for (let lat = 0; lat <= latBands; lat++) {
      const theta = (lat * Math.PI) / latBands;
      const sinT = Math.sin(theta), cosT = Math.cos(theta);
      for (let lon = 0; lon <= longBands; lon++) {
        const phi = (lon * 2 * Math.PI) / longBands;
        const x = Math.cos(phi) * sinT;
        const y = cosT;
        const z = Math.sin(phi) * sinT;
        pos.push(x, y, z);
        norm.push(x, y, z);
      }
    }
    for (let lat = 0; lat < latBands; lat++) {
      for (let lon = 0; lon < longBands; lon++) {
        const first = lat * (longBands + 1) + lon;
        const second = first + longBands + 1;
        idx.push(first, second, first + 1, second, second + 1, first + 1);
      }
    }
    return uploadMesh(pos, norm, idx);
  }

  function createCone(segs = 18) {
    const pos = [0, 1, 0], norm = [0, 1, 0], idx = [];
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const x = Math.cos(a), z = Math.sin(a);
      pos.push(x, -1, z);
      norm.push(x * 0.8, 0.5, z * 0.8);
    }
    for (let i = 1; i <= segs; i++) {
      idx.push(0, i + 1, i);
    }
    return uploadMesh(pos, norm, idx);
  }

  function uploadMesh(pos, norm, idx) {
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pos), gl.STATIC_DRAW);

    const nbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, nbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(norm), gl.STATIC_DRAW);

    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);

    return { vbo, nbo, ibo, count: idx.length };
  }

  const sphereMesh = createSphere(22, 22);
  const coneMesh = createCone(18);

  function drawMesh(mesh, modelMat, color, outlineWidth = 0.045) {
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo);
    gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(loc.aPos);

    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.nbo);
    gl.vertexAttribPointer(loc.aNorm, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(loc.aNorm);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
    gl.uniformMatrix4fv(loc.uModel, false, modelMat);

    // 1. Toon Black Outline Pass (Front-Face Culled)
    if (outlineWidth > 0) {
      gl.cullFace(gl.FRONT);
      gl.uniform1f(loc.uIsOutline, 1.0);
      gl.uniform1f(loc.uOutline, outlineWidth);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    }

    // 2. Main Cel-Shaded Pass (Back-Face Culled)
    gl.cullFace(gl.BACK);
    gl.uniform1f(loc.uIsOutline, 0.0);
    gl.uniform1f(loc.uOutline, 0.0);
    gl.uniform3fv(loc.uColor, color);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  }

  // --- RENDER MONSTER ---
  function render() {
    if (canvas.width !== window.innerWidth || canvas.height !== window.innerHeight) {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      gl.viewport(0, 0, canvas.width, canvas.height);
    }

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const proj = mat4Perspective(Math.PI / 4, canvas.width / canvas.height, 0.1, 100);
    const view = mat4Transform(0, -0.1, -6.2, 0, 0, 0, 1, 1, 1);
    gl.uniformMatrix4fv(loc.uProj, false, proj);
    gl.uniformMatrix4fv(loc.uView, false, view);
    gl.uniform3fv(loc.uLightDir, [0.5, 0.85, 1.0]);

    // Smooth animation interpolation
    state.time += 0.04;
    state.rotY += (state.targetRotY - state.rotY) * 0.16;
    state.rotX += (state.targetRotX - state.rotX) * 0.16;
    state.targetRotY *= 0.88;
    state.targetRotX *= 0.88;
    state.squash *= 0.85;

    const bobY = Math.sin(state.time * 2.2) * 0.08;
    const sx = 1.15 + state.squash * 0.25;
    const sy = 1.10 - state.squash * 0.22;
    const sz = 1.12 + state.squash * 0.15;

    const cfg = getLevelConfig(state.level);
    const bodyCol = cfg.biome.color;

    // Helper for monster-local transforms
    function part(tx, ty, tz, rx, ry, rz, psx, psy, psz) {
      const root = mat4Transform(0, bobY, 0, state.rotX, state.rotY, 0, sx, sy, sz);
      const local = mat4Transform(tx, ty, tz, rx, ry, rz, psx, psy, psz);
      return mat4Multiply(root, local);
    }

    // 1. Torso / Head (Brawl Stars chunky monster proportions)
    drawMesh(sphereMesh, part(0, 0, 0, 0, 0, 0, 1.05, 1.0, 0.95), bodyCol, 0.048);

    // 2. Horns (Left & Right)
    drawMesh(coneMesh, part(-0.72, 0.82, 0.05, 0.1, 0, 0.55, 0.24, 0.42, 0.24), [1.0, 0.82, 0.2], 0.05);
    drawMesh(coneMesh, part(0.72, 0.82, 0.05, 0.1, 0, -0.55, 0.24, 0.42, 0.24), [1.0, 0.82, 0.2], 0.05);

    // 3. Big Expressive Brawl Eyes + Pupils + Angry Eyebrows
    drawMesh(sphereMesh, part(-0.34, 0.28, 0.82, 0, 0, 0, 0.27, 0.30, 0.16), [1, 1, 1], 0.04);
    drawMesh(sphereMesh, part(0.34, 0.28, 0.82, 0, 0, 0, 0.27, 0.30, 0.16), [1, 1, 1], 0.04);
    drawMesh(sphereMesh, part(-0.32, 0.28, 0.96, 0, 0, 0, 0.11, 0.13, 0.08), [0.08, 0.08, 0.12], 0.0);
    drawMesh(sphereMesh, part(0.32, 0.28, 0.96, 0, 0, 0, 0.11, 0.13, 0.08), [0.08, 0.08, 0.12], 0.0);

    // Eyebrows
    drawMesh(sphereMesh, part(-0.36, 0.54, 0.86, 0, 0, -0.32, 0.30, 0.07, 0.10), [0.15, 0.1, 0.2], 0.03);
    drawMesh(sphereMesh, part(0.36, 0.54, 0.86, 0, 0, 0.32, 0.30, 0.07, 0.10), [0.15, 0.1, 0.2], 0.03);

    // 4. 4 MOUTH VARIATIONS (4 вида рта)
    if (state.mouthType === 0) {
      // Тип 1: Клыки (Dark mouth + 2 sharp white fangs)
      drawMesh(sphereMesh, part(0, -0.16, 0.88, 0, 0, 0, 0.44, 0.18, 0.14), [0.22, 0.05, 0.12], 0.035);
      drawMesh(coneMesh, part(-0.22, -0.07, 0.96, Math.PI, 0, 0, 0.08, 0.13, 0.08), [1, 1, 1], 0.03);
      drawMesh(coneMesh, part(0.22, -0.07, 0.96, Math.PI, 0, 0, 0.08, 0.13, 0.08), [1, 1, 1], 0.03);
    } else if (state.mouthType === 1) {
      // Тип 2: Широкая ухмылка (Wide cheeky grin)
      drawMesh(sphereMesh, part(0, -0.14, 0.86, 0, 0, 0.08, 0.56, 0.14, 0.15), [1.0, 0.95, 0.85], 0.04);
    } else if (state.mouthType === 2) {
      // Тип 3: О-шок (Round surprised O-mouth)
      drawMesh(sphereMesh, part(0, -0.18, 0.90, 0, 0, 0, 0.22, 0.26, 0.16), [0.18, 0.04, 0.10], 0.04);
    } else {
      // Тип 4: Зубастый оскал (Big open roar with upper & lower teeth)
      drawMesh(sphereMesh, part(0, -0.18, 0.85, 0, 0, 0, 0.50, 0.28, 0.18), [0.35, 0.05, 0.15], 0.04);
      for (let t = -0.24; t <= 0.24; t += 0.16) {
        drawMesh(coneMesh, part(t, -0.05, 0.96, Math.PI, 0, 0, 0.06, 0.09, 0.06), [1, 1, 1], 0.02);
        drawMesh(coneMesh, part(t, -0.30, 0.94, 0, 0, 0, 0.06, 0.09, 0.06), [1, 1, 1], 0.02);
      }
    }

    // 5. DWARF BEARD (Борода гнома — пышная седо-рыжая окладистая борода с усами)
    if (state.hasBeard) {
      const beardCol = [0.92, 0.94, 0.98];
      const mustacheCol = [0.85, 0.88, 0.94];
      // Пышные усы под носом
      drawMesh(sphereMesh, part(-0.26, -0.03, 0.94, 0, 0, 0.25, 0.28, 0.11, 0.14), mustacheCol, 0.04);
      drawMesh(sphereMesh, part(0.26, -0.03, 0.94, 0, 0, -0.25, 0.28, 0.11, 0.14), mustacheCol, 0.04);
      // Основная масса бороды гнома (3 яруса)
      drawMesh(sphereMesh, part(0, -0.52, 0.78, 0.15, 0, 0, 0.62, 0.45, 0.34), beardCol, 0.045);
      drawMesh(sphereMesh, part(-0.34, -0.44, 0.72, 0, 0, 0.2, 0.36, 0.38, 0.28), beardCol, 0.04);
      drawMesh(sphereMesh, part(0.34, -0.44, 0.72, 0, 0, -0.2, 0.36, 0.38, 0.28), beardCol, 0.04);
      drawMesh(coneMesh, part(0, -0.96, 0.72, Math.PI - 0.15, 0, 0, 0.42, 0.48, 0.28), beardCol, 0.045);
    }

    // 6. ARMS & "6-7" GESTURE ANIMATION (Жест 6-7: поочередные качели ладонями вверх-вниз)
    let leftArmY = -0.15, rightArmY = -0.15;
    let leftHandRot = 0, rightHandRot = 0;

    if (state.gestureTimer > 0) {
      state.gestureTimer -= 0.025;
      const wave = Math.sin(state.time * 7.5);
      leftArmY = 0.05 + wave * 0.28;
      rightArmY = 0.05 - wave * 0.28;
      leftHandRot = wave * 0.45;
      rightHandRot = -wave * 0.45;
    }

    // Left Arm + Palm (6)
    drawMesh(sphereMesh, part(-1.18, leftArmY, 0.25, 0, 0, leftHandRot, 0.26, 0.22, 0.26), bodyCol, 0.045);
    drawMesh(sphereMesh, part(-1.26, leftArmY + 0.12, 0.48, 0.3, 0, leftHandRot, 0.24, 0.10, 0.26), [1.0, 0.85, 0.65], 0.04);

    // Right Arm + Palm (7)
    drawMesh(sphereMesh, part(1.18, rightArmY, 0.25, 0, 0, rightHandRot, 0.26, 0.22, 0.26), bodyCol, 0.045);
    drawMesh(sphereMesh, part(1.26, rightArmY + 0.12, 0.48, 0.3, 0, rightHandRot, 0.24, 0.10, 0.26), [1.0, 0.85, 0.65], 0.04);

    // 7. Stubby Legs
    drawMesh(sphereMesh, part(-0.45, -1.02, 0.05, 0, 0, 0, 0.28, 0.22, 0.34), [0.2, 0.22, 0.35], 0.045);
    drawMesh(sphereMesh, part(0.45, -1.02, 0.05, 0, 0, 0, 0.28, 0.22, 0.34), [0.2, 0.22, 0.35], 0.045);

    requestAnimationFrame(render);
  }

  // --- SWIPE INPUT & GAMEPLAY LOGIC ---
  function handleSwipe(dir) {
    state.squash = 1.0;
    if (dir === 'LEFT') state.targetRotY = -0.65;
    if (dir === 'RIGHT') state.targetRotY = 0.65;
    if (dir === 'UP') state.targetRotX = -0.55;
    if (dir === 'DOWN') state.targetRotX = 0.55;

    if (dir === state.expectedDir) {
      if (state.pvpActive) {
        state.pvpPlayerScore++;
        updatePvPUI();
        pickNextDirection();
        if (state.pvpPlayerScore >= state.pvpTarget) {
          finishPvP(true);
        }
        return;
      }

      state.swipesDone++;
      state.coins += 5 + Math.floor(state.level * 0.2);

      if (state.swipesDone >= state.swipesRequired) {
        const cfg = getLevelConfig(state.level);
        state.coins += cfg.reward;
        showToast(`УРОВЕНЬ ${state.level} ПРОЙДЕН! +${cfg.reward} 💰`, '#ffcf24');
        state.swipesDone = 0;
        if (state.level < MAX_LEVEL) {
          state.level++;
        }
        state.gestureTimer = 1.6; // Авто-жест 6-7 при победе!
      }
      saveProgress();
      pickNextDirection();
      updateHUD();
    } else {
      showToast('НЕ ТУДА! СМОТРИ СТРЕЛКУ', '#ef4444');
    }
  }

  let startX = 0, startY = 0, isDown = false;
  canvas.addEventListener('pointerdown', (e) => {
    isDown = true;
    startX = e.clientX;
    startY = e.clientY;
  });

  window.addEventListener('pointerup', (e) => {
    if (!isDown) return;
    isDown = false;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (Math.hypot(dx, dy) < 28) return;

    if (Math.abs(dx) > Math.abs(dy)) {
      handleSwipe(dx > 0 ? 'RIGHT' : 'LEFT');
    } else {
      handleSwipe(dy > 0 ? 'DOWN' : 'UP');
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' || e.key === 'w') handleSwipe('UP');
    if (e.key === 'ArrowDown' || e.key === 's') handleSwipe('DOWN');
    if (e.key === 'ArrowLeft' || e.key === 'a') handleSwipe('LEFT');
    if (e.key === 'ArrowRight' || e.key === 'd') handleSwipe('RIGHT');
  });

  // --- UI CONTROLS ---
  document.getElementById('btn-mouth').addEventListener('click', () => {
    state.mouthType = (state.mouthType + 1) % 4;
    document.getElementById('btn-mouth').textContent = `👄 РОТ: ${MOUTH_NAMES[state.mouthType]} (${state.mouthType + 1}/4)`;
    state.squash = 0.8;
  });

  document.getElementById('btn-beard').addEventListener('click', () => {
    state.hasBeard = !state.hasBeard;
    document.getElementById('btn-beard').textContent = `🧔 БОРОДА ГНОМА: ${state.hasBeard ? 'ВКЛ' : 'ВЫКЛ'}`;
    state.squash = 0.8;
  });

  document.getElementById('btn-gesture').addEventListener('click', () => {
    state.gestureTimer = 2.4;
    showToast('ЖЕСТ 6-7! 🤟', '#3b82f6');
  });

  document.getElementById('btn-skip-lvl').addEventListener('click', () => {
    state.level = Math.min(MAX_LEVEL, state.level + 100);
    state.swipesDone = 0;
    saveProgress();
    updateHUD();
    showToast(`ПРЫЖОК НА УРОВЕНЬ ${state.level}!`, '#38ef7d');
  });

  // --- PVP STAKES SYSTEM ---
  const pvpModal = document.getElementById('pvp-modal');
  document.getElementById('btn-open-pvp').addEventListener('click', () => {
    pvpModal.style.display = 'flex';
  });
  document.getElementById('btn-close-pvp').addEventListener('click', () => {
    if (!state.pvpActive) pvpModal.style.display = 'none';
  });

  document.querySelectorAll('.stake-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.pvpActive) return;
      document.querySelectorAll('.stake-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.pvpStake = Number(btn.dataset.stake);
    });
  });

  function updatePvPUI() {
    document.getElementById('pvp-score-text').textContent =
      `ТЫ: ${state.pvpPlayerScore}/${state.pvpTarget} | БОТ: ${state.pvpBotScore}/${state.pvpTarget}`;
    document.getElementById('pvp-bot-bar').style.width = `${(state.pvpBotScore / state.pvpTarget) * 100}%`;
  }

  function finishPvP(playerWon) {
    state.pvpActive = false;
    clearInterval(state.pvpBotInterval);
    document.getElementById('pvp-arena-bar').style.display = 'none';
    if (playerWon) {
      const winAmount = state.pvpStake * 2;
      state.coins += winAmount;
      state.gestureTimer = 2.2;
      showToast(`ПОБЕДА В PVP! +${winAmount} 💰`, '#ffcf24');
    } else {
      showToast(`БОТ ОПЕРЕДИЛ! -${state.pvpStake} 💰`, '#ef4444');
    }
    saveProgress();
    updateHUD();
  }

  document.getElementById('btn-start-pvp').addEventListener('click', () => {
    if (state.pvpActive) return;
    if (state.coins < state.pvpStake) {
      document.getElementById('pvp-status').textContent = 'НЕ ХВАТАЕТ МОНЕТ ДЛЯ СТАВКИ!';
      return;
    }
    state.coins -= state.pvpStake;
    saveProgress();
    updateHUD();

    state.pvpActive = true;
    state.pvpPlayerScore = 0;
    state.pvpBotScore = 0;
    pvpModal.style.display = 'none';
    document.getElementById('pvp-arena-bar').style.display = 'block';
    updatePvPUI();
    pickNextDirection();
    showToast(`PVP НА ${state.pvpStake} 💰 — СВАЙПАЙ БЫСТРЕЕ!`, '#ffcf24');

    state.pvpBotInterval = setInterval(() => {
      if (!state.pvpActive) return;
      state.pvpBotScore++;
      updatePvPUI();
      if (state.pvpBotScore >= state.pvpTarget) {
        finishPvP(false);
      }
    }, 680);
  });

  // Start Game
  pickNextDirection();
  updateHUD();
  requestAnimationFrame(render);
})();
