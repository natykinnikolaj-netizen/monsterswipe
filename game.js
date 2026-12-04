console.log("GAME BORDERLANDS STYLE loaded");
(function () {
  "use strict";

  const state = JSON.parse(localStorage.getItem("monsterswipe_v1")) || {
    created: false, name: "", stars: 50, level: 1,
    monster: { color: "#ff5964", horns: "imp", eyeColor: "#fde047" }
  };

  function save() { localStorage.setItem("monsterswipe_v1", JSON.stringify(state)); }

  const screens = {
    welcome: document.getElementById("screen-welcome"),
    lobby: document.getElementById("screen-lobby"),
    editor: document.getElementById("screen-editor"),
    shop: document.getElementById("screen-shop")
  };
  function showScreen(name) {
    Object.keys(screens).forEach(k => screens[k].classList.toggle("active", k === name));
    if (name === "lobby") updateLobbyUI();
    if (name === "editor") updateEditorUI();
  }

  // --- WEBGL ---
  const canvas = document.getElementById("gl-canvas");
  const gl = canvas.getContext("webgl", { antialias: true, alpha: false });
  if (!gl) console.error("WebGL not supported");

  function resize() {
    if (!gl) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  window.addEventListener("resize", resize);
  resize();

  // Шейдеры
  const VS = `
    attribute vec3 aPos;
    attribute vec3 aNorm;
    uniform mat4 uProj, uView, uModel;
    uniform float uOutline;
    varying vec3 vNorm;
    varying vec3 vWorldPos;
    void main() {
      vec3 pos = aPos + aNorm * uOutline;
      vNorm = mat3(uModel) * aNorm;
      vWorldPos = (uModel * vec4(pos, 1.0)).xyz;
      gl_Position = uProj * uView * uModel * vec4(pos, 1.0);
    }
  `;

  const FS = `
    precision mediump float;
    varying vec3 vNorm;
    varying vec3 vWorldPos;
    uniform vec3 uColor;
    uniform int uIsOutline;

    void main() {
      vec3 outlineColor = vec3(0.02, 0.02, 0.03);
      
      // Резкие тени (Toon Shading) как в Borderlands
      vec3 n = normalize(vNorm);
      vec3 l = normalize(vec3(0.45, 0.85, 0.75));
      float d = dot(n, l);
      
      float shade = 1.0;
      if (d < -0.1) shade = 0.55;      // Глубокая тень
      else if (d < 0.4) shade = 0.8;   // Полутень
      else shade = 1.0;                // Свет

      // Штриховка (Hatching) в тенях
      float hatch = sin(vWorldPos.x * 80.0 + vWorldPos.y * 80.0) * 0.5 + 0.5;
      float hatchMask = step(shade, 0.6); // Включаем штриховку только в темноте
      vec3 hatchColor = vec3(0.02, 0.02, 0.03);
      
      vec3 baseColor = uColor * shade;
      baseColor = mix(baseColor, hatchColor, hatch * hatchMask * 0.4);

      // Смешиваем с обводкой (без ветвлений, для стабильности на мобилках)
      vec3 finalColor = mix(baseColor, outlineColor, float(uIsOutline));
      gl_FragColor = vec4(finalColor, 1.0);
    }
  `;

  let prog, loc = {}, sphere, cone;

  if (gl) {
    function compile(t, s) { 
      const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); 
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh));
      return sh; 
    }
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog); gl.useProgram(prog);
    
    loc.aPos = gl.getAttribLocation(prog, "aPos");
    loc.aNorm = gl.getAttribLocation(prog, "aNorm");
    loc.uProj = gl.getUniformLocation(prog, "uProj");
    loc.uView = gl.getUniformLocation(prog, "uView");
    loc.uModel = gl.getUniformLocation(prog, "uModel");
    loc.uColor = gl.getUniformLocation(prog, "uColor");
    loc.uOutline = gl.getUniformLocation(prog, "uOutline");
    loc.uIsOutline = gl.getUniformLocation(prog, "uIsOutline");
    
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
  }

  const M4 = {
    ident() { return [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]; },
    persp(fov, asp, n, f) { const t = 1/Math.tan(fov/2), nf = 1/(n-f); return [t/asp,0,0,0, 0,t,0,0, 0,0,(f+n)*nf,-1, 0,0,2*f*n*nf,0]; },
    mul(a,b) { const o=new Array(16); for(let i=0;i<4;i++) for(let j=0;j<4;j++) o[j*4+i]=a[i]*b[j*4]+a[4+i]*b[j*4+1]+a[8+i]*b[j*4+2]+a[12+i]*b[j*4+3]; return o; },
    trans(m,x,y,z) { return M4.mul(m,[1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1]); },
    scale(m,x,y,z) { return M4.mul(m,[x,0,0,0,0,y,0,0,0,0,z,0,0,0,0,1]); },
    rotY(m,a) { const c=Math.cos(a),s=Math.sin(a); return M4.mul(m,[c,0,-s,0,0,1,0,0,s,0,c,0,0,0,0,1]); }
  };

  function hexToRgb(hex) { const v = parseInt(hex.replace("#", ""), 16); return [((v>>16)&255)/255, ((v>>8)&255)/255, (v&255)/255]; }
  
  function uploadMesh(pos, norm, idx) {
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pos), gl.STATIC_DRAW);
    const nb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, nb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(norm), gl.STATIC_DRAW);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    return { vb, nb, ib, count: idx.length };
  }
  function createSphere(lat, lon) {
    const p=[], n=[], i=[];
    for(let y=0;y<=lat;y++){ const phi=(y/lat)*Math.PI; for(let x=0;x<=lon;x++){ const theta=(x/lon)*Math.PI*2; const nx=Math.cos(theta)*Math.sin(phi), ny=Math.cos(phi), nz=Math.sin(theta)*Math.sin(phi); p.push(nx,ny,nz); n.push(nx,ny,nz); } }
    for(let y=0;y<lat;y++) for(let x=0;x<lon;x++){ const a=y*(lon+1)+x, b=a+lon+1; i.push(a,b,a+1, b,b+1,a+1); }
    return uploadMesh(p,n,i);
  }
  function createCone(seg) {
    const p=[0,1,0], n=[0,1,0], i=[];
    for(let k=0;k<=seg;k++){ const a=(k/seg)*Math.PI*2, x=Math.cos(a), z=Math.sin(a); p.push(x,-1,z); const l=Math.hypot(x,0.5,z); n.push(x/l,0.5/l,z/l); }
    for(let k=1;k<=seg;k++) i.push(0,k+1,k);
    return uploadMesh(p,n,i);
  }
  if (gl) { sphere = createSphere(20, 26); cone = createCone(18); }

  // Отрисовка с обводкой
  function drawPart(mesh, model, color, outlineSize = 0.05) {
    if (!gl || !mesh) return;
    
    // Привязываем буферы
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vb); gl.enableVertexAttribArray(loc.aPos); gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.nb); gl.enableVertexAttribArray(loc.aNorm); gl.vertexAttribPointer(loc.aNorm, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ib);
    
    gl.uniformMatrix4fv(loc.uModel, false, model);
    gl.uniform3fv(loc.uColor, hexToRgb(color));

    // 1. Обводка (расширяем меш, рисуем только задние грани)
    if (outlineSize > 0) {
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.FRONT); // Важно: отсекаем передние грани обводки
      gl.uniform1f(loc.uOutline, outlineSize);
      gl.uniform1i(loc.uIsOutline, 1);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    }

    // 2. Основной цвет (рисуем передние грани)
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.uniform1f(loc.uOutline, 0.0);
    gl.uniform1i(loc.uIsOutline, 0);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  }

  let rotY = 0, pointerDown = false, lastX = 0;
  canvas.addEventListener("pointerdown", e => { pointerDown = true; lastX = e.clientX; });
  canvas.addEventListener("pointermove", e => { if(!pointerDown) return; rotY += (e.clientX - lastX) * 0.015; lastX = e.clientX; });
  window.addEventListener("pointerup", () => pointerDown = false);

  function renderMonster(base, cfg, t) {
    let root = M4.trans(base, 0, Math.sin(t*3)*0.05, 0); // Дыхание
    drawPart(sphere, M4.scale(root, 1, 1, 0.92), cfg.color, 0.04);
    
    // Глаза (обводка тоньше)
    [-0.3, 0.3].forEach(ex => {
      drawPart(sphere, M4.scale(M4.trans(root, ex, 0.25, 0.85), 0.2, 0.2, 0.1), cfg.eyeColor, 0.02);
      drawPart(sphere, M4.scale(M4.trans(root, ex, 0.25, 0.92), 0.1, 0.1, 0.05), "#0b0e1a", 0);
    });
    
    // Рога
    if (cfg.horns === "imp") {
      [-0.45, 0.45].forEach(hx => {
        let hm = M4.trans(root, hx, 0.8, 0);
        hm = M4.mul(hm, [1,0,0,0, 0,0.9,-0.1,0, 0,0.1,0.9,0, 0,0,0,1]);
        drawPart(cone, M4.scale(hm, 0.16, 0.4, 0.16), "#fde047", 0.03);
      });
    }
  }

  let last = performance.now();
  function loop(now) {
    const dt = (now - last)/1000; last = now;
    if (gl) {
      gl.clearColor(0.05, 0.07, 0.18, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const aspect = canvas.width / canvas.height;
      gl.uniformMatrix4fv(loc.uProj, false, M4.persp(1.05, aspect, 0.1, 100));
      gl.uniformMatrix4fv(loc.uView, false, M4.mul(M4.trans(M4.ident(),0,0,-4.2), M4.rotY(M4.ident(), rotY)));
      renderMonster(M4.ident(), state.monster, now/1000);
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // --- UI ---
  function updateLobbyUI() {
    document.getElementById("lobby-name").textContent = state.name || "Монстр";
    document.getElementById("lobby-level").textContent = state.level;
    document.getElementById("lobby-stars").textContent = state.stars;
  }

  function updateEditorUI() {
    document.getElementById("editor-name").textContent = state.name;
    document.querySelectorAll("[data-horn]").forEach(btn => {
      btn.classList.toggle("selected", btn.dataset.horn === state.monster.horns);
    });
    const cp = document.getElementById("color-picker");
    cp.innerHTML = "";
    ["#ff5964", "#38bdf8", "#4ade80", "#c084fc", "#fbbf24"].forEach(c => {
      const btn = document.createElement("div");
      btn.style.cssText = `width:30px;height:30px;border-radius:50%;border:2px solid #000;background:${c};cursor:pointer;${state.monster.color === c ? 'transform:scale(1.2); border-color:#fff;' : ''}`;
      btn.onclick = () => { state.monster.color = c; save(); updateEditorUI(); };
      cp.appendChild(btn);
    });
  }

  document.getElementById("btn-start-create").addEventListener("click", () => {
    const val = document.getElementById("input-monster-name").value.trim();
    if (!val) { document.getElementById("input-monster-name").style.borderColor = "#ff5e6c"; return; }
    state.name = val; state.created = true; save();
    showScreen("lobby");
  });

  document.getElementById("btn-open-editor").addEventListener("click", () => showScreen("editor"));
  document.getElementById("btn-open-shop").addEventListener("click", () => showScreen("shop"));
  document.getElementById("btn-close-shop").addEventListener("click", () => showScreen("lobby"));
  document.getElementById("btn-save-editor").addEventListener("click", () => { save(); showScreen("lobby"); });
  
  document.querySelectorAll("[data-horn]").forEach(btn => {
    btn.addEventListener("click", () => { state.monster.horns = btn.dataset.horn; save(); updateEditorUI(); });
  });

  document.getElementById("btn-open-battle").addEventListener("click", () => {
    alert("Готово к бою! (следующий шаг - добавление свайпов)");
  });

  if (state.created) showScreen("lobby");
  else showScreen("welcome");
})();
