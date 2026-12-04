console.log("GAME v1 loaded");

(function () {
  "use strict";

  const SAVE_KEY = "monsterswipe_v1";
  const defaultState = {
    created: false,
    name: "",
    stars: 50,
    level: 1,
    monster: { color: "#ff5964", body: "round", horns: "imp", eyeColor: "#fde047" }
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      return raw ? { ...defaultState, ...JSON.parse(raw), monster: { ...defaultState.monster, ...(JSON.parse(raw).monster || {}) } } : { ...defaultState };
    } catch (e) { return { ...defaultState }; }
  }
  const state = loadState();
  function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) {} }

  // --- ЭКРАНЫ ---
  const screens = {
    welcome: document.getElementById("screen-welcome"),
    lobby: document.getElementById("screen-lobby"),
    editor: document.getElementById("screen-editor"),
    battle: document.getElementById("screen-battle")
  };
  function showScreen(name) {
    Object.keys(screens).forEach(k => screens[k].classList.toggle("active", k === name));
    if (name === "lobby") updateLobby();
    if (name === "editor") document.getElementById("editor-name").textContent = state.name || "Монстр";
  }

  // --- WEBGL ---
  const canvas = document.getElementById("gl");
  let gl = null;
  try { gl = canvas.getContext("webgl", { antialias: true, alpha: false }); } catch (e) {}
  if (!gl) console.error("WebGL не поддерживается");

  function resize() {
    if (!gl) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  window.addEventListener("resize", resize);
  resize();

  const VS = `
    attribute vec3 aPos;
    attribute vec3 aNorm;
    uniform mat4 uProj;
    uniform mat4 uView;
    uniform mat4 uModel;
    varying vec3 vNorm;
    void main() {
      vNorm = mat3(uModel) * aNorm;
      gl_Position = uProj * uView * uModel * vec4(aPos, 1.0);
    }
  `;
  const FS = `
    precision mediump float;
    varying vec3 vNorm;
    uniform vec3 uColor;
    void main() {
      vec3 n = normalize(vNorm);
      vec3 lightDir = normalize(vec3(0.45, 0.85, 0.75));
      float d = max(dot(n, lightDir), 0.0);
      float shade = 0.55 + d * 0.55;
      gl_FragColor = vec4(clamp(uColor * shade, 0.0, 1.0), 1.0);
    }
  `;

  let prog = null, loc = {}, sphere = null, cone = null;

  if (gl) {
    function compile(type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error("Shader:", gl.getShaderInfoLog(s));
      return s;
    }
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) console.error("Link:", gl.getProgramInfoLog(prog));
    gl.useProgram(prog);

    loc.aPos = gl.getAttribLocation(prog, "aPos");
    loc.aNorm = gl.getAttribLocation(prog, "aNorm");
    loc.uProj = gl.getUniformLocation(prog, "uProj");
    loc.uView = gl.getUniformLocation(prog, "uView");
    loc.uModel = gl.getUniformLocation(prog, "uModel");
    loc.uColor = gl.getUniformLocation(prog, "uColor");

    console.log("uColor loc =", loc.uColor, "aPos =", loc.aPos);

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
  }

  const M4 = {
    ident() { return [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]; },
    persp(fov, asp, n, f) {
      const t = 1/Math.tan(fov/2), nf = 1/(n-f);
      return [t/asp,0,0,0, 0,t,0,0, 0,0,(f+n)*nf,-1, 0,0,2*f*n*nf,0];
    },
    mul(a, b) {
      const o = new Array(16);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++)
        o[j*4+i] = a[i]*b[j*4] + a[4+i]*b[j*4+1] + a[8+i]*b[j*4+2] + a[12+i]*b[j*4+3];
      return o;
    },
    trans(m,x,y,z){return M4.mul(m,[1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1]);},
    scale(m,x,y,z){return M4.mul(m,[x,0,0,0,0,y,0,0,0,0,z,0,0,0,0,1]);},
    rotY(m,a){const c=Math.cos(a),s=Math.sin(a);return M4.mul(m,[c,0,-s,0,0,1,0,0,s,0,c,0,0,0,0,1]);}
  };

  function hexToRgb(hex) {
    const v = parseInt(hex.replace("#", ""), 16);
    return [((v>>16)&255)/255, ((v>>8)&255)/255, (v&255)/255];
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
      const phi = (y/lat)*Math.PI;
      for (let x = 0; x <= lon; x++) {
        const theta = (x/lon)*Math.PI*2;
        const nx = Math.cos(theta)*Math.sin(phi);
        const ny = Math.cos(phi);
        const nz = Math.sin(theta)*Math.sin(phi);
        pos.push(nx,ny,nz); norm.push(nx,ny,nz);
      }
    }
    for (let y = 0; y < lat; y++) for (let x = 0; x < lon; x++) {
      const a = y*(lon+1)+x, b = a+lon+1;
      idx.push(a,b,a+1, b,b+1,a+1);
    }
    return uploadMesh(pos, norm, idx);
  }

  function createCone(seg) {
    const pos = [0,1,0], norm = [0,1,0], idx = [];
    for (let i = 0; i <= seg; i++) {
      const a = (i/seg)*Math.PI*2, x = Math.cos(a), z = Math.sin(a);
      pos.push(x,-1,z);
      const l = Math.hypot(x,0.5,z);
      norm.push(x/l, 0.5/l, z/l);
    }
    for (let i = 1; i <= seg; i++) idx.push(0, i+1, i);
    const base = pos.length/3;
    pos.push(0,-1,0); norm.push(0,-1,0);
    for (let i = 1; i <= seg; i++) idx.push(base, i, i+1);
    return uploadMesh(pos, norm, idx);
  }

  if (gl) { sphere = createSphere(20, 26); cone = createCone(18); }

  function drawPart(mesh, model, color) {
    if (!gl || !mesh) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vb);
    gl.enableVertexAttribArray(loc.aPos);
    gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.nb);
    gl.enableVertexAttribArray(loc.aNorm);
    gl.vertexAttribPointer(loc.aNorm, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ib);
    gl.uniformMatrix4fv(loc.uModel, false, model);
    const rgb = Array.isArray(color) ? color : hexToRgb(color);
    gl.uniform3fv(loc.uColor, rgb);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  }

  let rotY = 0.25;
  let pointerDown = false, lastX = 0;

  canvas.addEventListener("pointerdown", e => { pointerDown = true; lastX = e.clientX; });
  canvas.addEventListener("pointermove", e => {
    if (!pointerDown) return;
    rotY += (e.clientX - lastX) * 0.012;
    lastX = e.clientX;
  });
  canvas.addEventListener("pointerup", () => pointerDown = false);

  function renderMonster(base, cfg, t) {
    const body = cfg.color || "#ff5964";
    const bounce = Math.sin(t * 3) * 0.05;
    let root = M4.trans(base, 0, bounce, 0);
    root = M4.rotY(root, Math.sin(t * 1.5) * 0.1);

    drawPart(sphere, M4.scale(root, 1, 1, 0.92), body); // тело

    // Глаза
    [-0.28, 0.28].forEach(ex => {
      let em = M4.trans(root, ex, 0.22, 0.85);
      drawPart(sphere, M4.scale(em, 0.19, 0.19, 0.12), cfg.eyeColor || "#fde047");
      let pm = M4.trans(root, ex, 0.22, 0.94);
      drawPart(sphere, M4.scale(pm, 0.09, 0.09, 0.07), "#0b0e1a");
    });

    // Рога
    if (cfg.horns === "imp") {
      [-0.45, 0.45].forEach(hx => {
        let hm = M4.trans(root, hx, 0.86, 0.05);
        hm = M4.mul(hm, [1,0,0,0, 0,0.9,-0.1,0, 0,0.1,0.9,0, 0,0,0,1]);
        drawPart(cone, M4.scale(hm, 0.16, 0.38, 0.16), "#fde047");
      });
    }
  }

  let last = performance.now();
  function loop(now) {
    const dt = (now - last) / 1000; last = now;
    if (gl) {
      gl.clearColor(0.05, 0.07, 0.18, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const aspect = canvas.width / canvas.height;
      const proj = M4.persp(1.05, aspect, 0.1, 100);
      let view = M4.trans(M4.ident(), 0, 0, -4.2);
      view = M4.rotY(view, rotY);
      gl.uniformMatrix4fv(loc.uProj, false, proj);
      gl.uniformMatrix4fv(loc.uView, false, view);
      renderMonster(M4.ident(), state.monster, now / 1000);
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // --- UI ---
  function updateLobby() {
    document.getElementById("lobby-name").textContent = state.name || "Монстр";
    document.getElementById("lobby-stars").textContent = state.stars;
    document.getElementById("lobby-level").textContent = state.level;
  }

  document.getElementById("btn-create").addEventListener("click", () => {
    const name = document.getElementById("name-input").value.trim();
    if (!name) { document.getElementById("name-input").style.borderColor = "#ff5e6c"; return; }
    state.name = name.slice(0, 18);
    state.created = true;
    save();
    showScreen("lobby");
  });

  document.getElementById("btn-battle").addEventListener("click", () => {
    showScreen("battle");
    document.getElementById("battle-info").textContent = "Бой начался! (пока просто кнопка)";
  });

  document.getElementById("btn-editor").addEventListener("click", () => showScreen("editor"));

  document.getElementById("btn-random").addEventListener("click", () => {
    const colors = ["#ff5964", "#38bdf8", "#4ade80", "#c084fc", "#fbbf24", "#f97316"];
    const eyeColors = ["#fde047", "#f87171", "#a78bfa", "#34d399", "#ffffff"];
    const horns = ["imp", "none"];
    const rnd = a => a[Math.floor(Math.random() * a.length)];
    state.monster.color = rnd(colors);
    state.monster.eyeColor = rnd(eyeColors);
    state.monster.horns = rnd(horns);
    save();
  });

  document.getElementById("btn-save").addEventListener("click", () => { save(); showScreen("lobby"); });
  document.getElementById("btn-surrender").addEventListener("click", () => showScreen("lobby"));

  showScreen(state.created ? "lobby" : "welcome");
})();
