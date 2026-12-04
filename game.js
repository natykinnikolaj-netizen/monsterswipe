console.log("GAME 3D - ANATOMY FIX");
(function () {
  "use strict";

  const state = window.currentMonsterState || {
    monster: { color: "#ff5964", horns: "imp", eyeColor: "#fde047", skin: "smooth", eyes: "human", beard: "none", hair: "none" }
  };
  const cfg = state.monster;

  const canvas = document.getElementById("gl-canvas");
  const gl = canvas.getContext("webgl", { antialias: true, alpha: false });
  if (!gl) return;

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  window.addEventListener("resize", resize);
  resize();

  const VS = `
    attribute vec3 aPos;
    attribute vec3 aNorm;
    uniform mat4 uProj, uView, uModel;
    varying vec3 vNorm;
    varying vec3 vPos;
    void main() {
      vNorm = mat3(uModel) * aNorm;
      vPos = aPos; 
      gl_Position = uProj * uView * uModel * vec4(aPos, 1.0);
    }
  `;

  const FS = `
    precision highp float;
    varying vec3 vNorm;
    varying vec3 vPos;
    uniform vec4 uColor; 
    uniform int uSkinType; 

    void main() {
      vec3 n = normalize(vNorm);
      vec3 l = normalize(vec3(0.45, 0.85, 0.75));
      float d = dot(n, l);
      float shade = 1.0;
      if (d < 0.0) shade = 0.6;
      else if (d < 0.4) shade = 0.85;

      vec3 finalColor = uColor.rgb * shade;

      if (uSkinType == 1) { // Мех
        float fur = sin(vPos.x * 150.0) * sin(vPos.y * 150.0) * sin(vPos.z * 150.0);
        finalColor *= (0.9 + fur * 0.15);
      } else if (uSkinType == 2) { // Чешуя
        float scaleX = fract(vPos.x * 20.0);
        float scaleY = fract(vPos.y * 20.0);
        if (scaleX < 0.1 || scaleY < 0.1) finalColor *= 0.6;
      } else if (uSkinType == 3) { // Перья
        float feather = sin(vPos.y * 50.0 + vPos.x * 10.0);
        finalColor *= (0.8 + feather * 0.2);
      }

      gl_FragColor = vec4(finalColor, 1.0);
    }
  `;

  let prog, loc = {}, sphere, cone, cylinder;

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
  loc.uSkinType = gl.getUniformLocation(prog, "uSkinType");
  
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);

  const M4 = {
    ident() { return [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]; },
    persp(fov, asp, n, f) { const t = 1/Math.tan(fov/2), nf = 1/(n-f); return [t/asp,0,0,0, 0,t,0,0, 0,0,(f+n)*nf,-1, 0,0,2*f*n*nf,0]; },
    mul(a,b) { const o=new Array(16); for(let i=0;i<4;i++) for(let j=0;j<4;j++) o[j*4+i]=a[i]*b[j*4]+a[4+i]*b[j*4+1]+a[8+i]*b[j*4+2]+a[12+i]*b[j*4+3]; return o; },
    trans(m,x,y,z) { return M4.mul(m,[1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1]); },
    scale(m,x,y,z) { return M4.mul(m,[x,0,0,0,0,y,0,0,0,0,z,0,0,0,0,1]); },
    rotX(m,a) { const c=Math.cos(a),s=Math.sin(a); return M4.mul(m,[1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]); },
    rotY(m,a) { const c=Math.cos(a),s=Math.sin(a); return M4.mul(m,[c,0,-s,0,0,1,0,0,s,0,c,0,0,0,0,1]); },
    rotZ(m,a) { const c=Math.cos(a),s=Math.sin(a); return M4.mul(m,[c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1]); }
  };

  function hexToRgb(hex) { 
    const v = parseInt(hex.replace("#", ""), 16); 
    return [((v>>16)&255)/255, ((v>>8)&255)/255, (v&255)/255]; 
  }
  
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
  function createCylinder(seg) {
    const p=[], n=[], i=[];
    for(let y=0;y<=1;y++){ for(let k=0;k<=seg;k++){ const a=(k/seg)*Math.PI*2, x=Math.cos(a), z=Math.sin(a); p.push(x,y,z); n.push(x,0,z); } }
    for(let k=0;k<seg;k++){ const a=k, b=k+seg+1; i.push(a,b,a+1, b,b+1,a+1); }
    return uploadMesh(p,n,i);
  }

  sphere = createSphere(20, 26); 
  cone = createCone(18);
  cylinder = createCylinder(16);

  function drawPart(mesh, model, colorHex, skinType = 0) {
    const rgb = hexToRgb(colorHex);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vb); gl.enableVertexAttribArray(loc.aPos); gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.nb); gl.enableVertexAttribArray(loc.aNorm); gl.vertexAttribPointer(loc.aNorm, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ib);
    
    gl.uniformMatrix4fv(loc.uModel, false, model);
    gl.uniform4f(loc.uColor, rgb[0], rgb[1], rgb[2], 1.0); 
    gl.uniform1i(loc.uSkinType, skinType); 
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  }

  let rotY = 0, pointerDown = false, lastX = 0;
  canvas.addEventListener("pointerdown", e => { pointerDown = true; lastX = e.clientX; });
  canvas.addEventListener("pointermove", e => { if(!pointerDown) return; rotY += (e.clientX - lastX) * 0.015; lastX = e.clientX; });
  window.addEventListener("pointerup", () => pointerDown = false);

  let skinType = 0;
  if (cfg.skin === "fur") skinType = 1;
  if (cfg.skin === "scales") skinType = 2;
  if (cfg.skin === "feathers") skinType = 3;

  function renderMonster(base, cfg, t) {
    let root = M4.trans(base, 0, Math.sin(t*3)*0.05, 0); 
    
    // --- ТУЛОВИЩЕ ---
    drawPart(sphere, M4.scale(root, 1, 1, 0.92), cfg.color, skinType);

    // --- НОГИ (Бедро -> Колено -> Голень -> Ступня) ---
    [-0.45, 0.45].forEach(side => {
      // Бедро (свисает вниз)
      let thigh = M4.trans(root, side, -0.6, 0);
      drawPart(cylinder, M4.scale(thigh, 0.15, 0.3, 0.15), cfg.color, skinType);
      
      // Колено
      let knee = M4.trans(root, side, -0.9, 0);
      drawPart(sphere, M4.scale(knee, 0.16, 0.16, 0.16), cfg.color, skinType);
      
      // Голень (свисает вниз)
      let shin = M4.trans(root, side, -1.1, 0);
      drawPart(cylinder, M4.scale(shin, 0.1, 0.2, 0.1), cfg.color, skinType);
      
      // Ступня
      let foot = M4.trans(root, side, -1.3, 0.1);
      drawPart(sphere, M4.scale(foot, 0.15, 0.1, 0.25), cfg.color, skinType);
    });

    // --- РУКИ (Плечо -> Локоть -> Предплечье -> Кисть) ---
    [-1, 1].forEach(side => {
      // Плечо (выпирает вбок)
      let shoulder = M4.trans(root, side * 0.95, 0.2, 0);
      drawPart(sphere, M4.scale(shoulder, 0.2, 0.2, 0.2), cfg.color, skinType);

      // Рука (свисает вниз, чуть согнута)
      let arm = M4.trans(root, side * 1.1, -0.1, 0);
      arm = M4.rotZ(arm, side * 0.2);
      drawPart(cylinder, M4.scale(arm, 0.12, 0.3, 0.12), cfg.color, skinType);

      // Локоть
      let elbow = M4.trans(root, side * 1.15, -0.4, 0);
      drawPart(sphere, M4.scale(elbow, 0.13, 0.13, 0.13), cfg.color, skinType);

      // Предплечье
      let forearm = M4.trans(root, side * 1.15, -0.6, 0.05);
      forearm = M4.rotX(forearm, -0.3);
      drawPart(cylinder, M4.scale(forearm, 0.1, 0.2, 0.1), cfg.color, skinType);

      // Кисть / Кулак
      let hand = M4.trans(root, side * 1.15, -0.8, 0.1);
      drawPart(sphere, M4.scale(hand, 0.14, 0.14, 0.14), cfg.color, skinType);
    });

    // --- ЛИЦО (Глаза, Рот, Усы, Борода) ---
    let faceZ = 0.85; // Выносим лицо вперед

    // Глаза
    if (cfg.eyes === "human") {
      [-0.25, 0.25].forEach(ex => {
        drawPart(sphere, M4.scale(M4.trans(root, ex, 0.3, faceZ), 0.15, 0.15, 0.1), cfg.eyeColor);
        drawPart(sphere, M4.scale(M4.trans(root, ex, 0.3, faceZ + 0.05), 0.07, 0.07, 0.05), "#000");
      });
    } else if (cfg.eyes === "vampire") {
      [-0.25, 0.25].forEach(ex => {
        drawPart(sphere, M4.scale(M4.trans(root, ex, 0.3, faceZ), 0.12, 0.2, 0.1), "#ff0000");
        drawPart(sphere, M4.scale(M4.trans(root, ex, 0.3, faceZ + 0.05), 0.05, 0.12, 0.05), "#000");
      });
    } else if (cfg.eyes === "five") {
      [[-0.4, 0.4], [0.4, 0.4], [-0.2, 0.1], [0.2, 0.1], [0, 0.5]].forEach(([ex, ey]) => {
        drawPart(sphere, M4.scale(M4.trans(root, ex, ey, faceZ), 0.08, 0.08, 0.05), cfg.eyeColor);
      });
    }

    // Рот
    drawPart(sphere, M4.scale(M4.trans(root, 0, -0.1, faceZ + 0.05), 0.2, 0.05, 0.05), "#000000");

    // Усы
    if (cfg.beard === "mustache") {
      let mx = M4.trans(root, 0, -0.05, faceZ + 0.1);
      drawPart(cylinder, M4.mul(M4.scale(mx, 0.2, 0.02, 0.02), M4.rotZ(M4.ident(), Math.PI/2)), "#fff");
    }

    // Борода (свисает с подбородка)
    if (cfg.beard === "long") {
      let beard = M4.trans(root, 0, -0.4, faceZ - 0.05);
      drawPart(cone, M4.mul(M4.scale(beard, 0.25, 0.4, 0.15), M4.rotX(M4.ident(), 0.2)), "#fff");
    }

    // --- РОГА ---
    if (cfg.horns === "imp") {
      [-0.4, 0.4].forEach(hx => {
        let hm = M4.trans(root, hx, 0.85, 0.1);
        hm = M4.rotZ(hm, -hx * 0.5);
        drawPart(cone, M4.scale(hm, 0.12, 0.3, 0.12), "#fde047");
      });
    }

    // --- ПРИЧЕСКА ---
    if (cfg.hair === "mohawk") {
      for (let i = -0.2; i <= 0.2; i += 0.15) {
        let spike = M4.trans(root, 0, 1.0, i);
        drawPart(cone, M4.scale(spike, 0.08, 0.15, 0.08), cfg.color);
      }
    }
  }

  let last = performance.now();
  function loop(now) {
    gl.clearColor(0.05, 0.07, 0.18, 1); 
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    
    const aspect = canvas.width / canvas.height;
    gl.uniformMatrix4fv(loc.uProj, false, M4.persp(1.05, aspect, 0.1, 100));
    gl.uniformMatrix4fv(loc.uView, false, M4.mul(M4.trans(M4.ident(),0,0,-4.5), M4.rotY(M4.ident(), rotY)));
    
    renderMonster(M4.ident(), cfg, now/1000);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
