console.log("FINAL FIX - Vertex Colors");
(function () {
  "use strict";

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
    attribute vec3 aColor; // Передаем цвет через атрибут вершины!
    uniform mat4 uProj, uView, uModel;
    varying vec3 vColor;
    void main() {
      vColor = aColor;
      gl_Position = uProj * uView * uModel * vec4(aPos, 1.0);
    }
  `;

  const FS = `
    precision highp float;
    varying vec3 vColor;
    void main() {
      gl_FragColor = vec4(vColor, 1.0);
    }
  `;

  let prog, loc = {}, sphere;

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
  loc.aColor = gl.getAttribLocation(prog, "aColor");
  loc.uProj = gl.getUniformLocation(prog, "uProj");
  loc.uView = gl.getUniformLocation(prog, "uView");
  loc.uModel = gl.getUniformLocation(prog, "uModel");
  
  gl.enable(gl.DEPTH_TEST);

  const M4 = {
    ident() { return [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]; },
    persp(fov, asp, n, f) { const t = 1/Math.tan(fov/2), nf = 1/(n-f); return [t/asp,0,0,0, 0,t,0,0, 0,0,(f+n)*nf,-1, 0,0,2*f*n*nf,0]; },
    mul(a,b) { const o=new Array(16); for(let i=0;i<4;i++) for(let j=0;j<4;j++) o[j*4+i]=a[i]*b[j*4]+a[4+i]*b[j*4+1]+a[8+i]*b[j*4+2]+a[12+i]*b[j*4+3]; return o; },
    trans(m,x,y,z) { return M4.mul(m,[1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1]); },
    scale(m,x,y,z) { return M4.mul(m,[x,0,0,0,0,y,0,0,0,0,z,0,0,0,0,1]); },
    rotY(m,a) { const c=Math.cos(a),s=Math.sin(a); return M4.mul(m,[c,0,-s,0,0,1,0,0,s,0,c,0,0,0,0,1]); }
  };

  function createSphere(lat, lon) {
    const p=[], c=[], i=[];
    // Зашиваем ЗЕЛЕНЫЙ цвет прямо в вершины
    for(let y=0;y<=lat;y++){ 
      const phi=(y/lat)*Math.PI; 
      for(let x=0;x<=lon;x++){ 
        const theta=(x/lon)*Math.PI*2; 
        p.push(Math.cos(theta)*Math.sin(phi), Math.cos(phi), Math.sin(theta)*Math.sin(phi)); 
        c.push(0.0, 1.0, 0.0); // Ярко-зеленый RGB
      } 
    }
    for(let y=0;y<lat;y++) for(let x=0;x<lon;x++){ const a=y*(lon+1)+x, b=a+lon+1; i.push(a,b,a+1, b,b+1,a+1); }
    
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(p), gl.STATIC_DRAW);
    const cb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, cb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(c), gl.STATIC_DRAW);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(i), gl.STATIC_DRAW);
    
    return { vb, cb, ib, count: i.length };
  }
  sphere = createSphere(20, 26);

  function draw(mesh, model) {
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vb); gl.enableVertexAttribArray(loc.aPos); gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.cb); gl.enableVertexAttribArray(loc.aColor); gl.vertexAttribPointer(loc.aColor, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ib);
    
    gl.uniformMatrix4fv(loc.uModel, false, model);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  }

  let rotY = 0, pointerDown = false, lastX = 0;
  canvas.addEventListener("pointerdown", e => { pointerDown = true; lastX = e.clientX; });
  canvas.addEventListener("pointermove", e => { if(!pointerDown) return; rotY += (e.clientX - lastX) * 0.015; lastX = e.clientX; });
  window.addEventListener("pointerup", () => pointerDown = false);

  let last = performance.now();
  function loop(now) {
    gl.clearColor(0.05, 0.07, 0.18, 1); 
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    
    const aspect = canvas.width / canvas.height;
    gl.uniformMatrix4fv(loc.uProj, false, M4.persp(1.05, aspect, 0.1, 100));
    gl.uniformMatrix4fv(loc.uView, false, M4.mul(M4.trans(M4.ident(),0,0,-4.2), M4.rotY(M4.ident(), rotY)));

    let root = M4.trans(M4.ident(), 0, Math.sin(now/1000*3)*0.05, 0); 
    draw(sphere, M4.scale(root, 1, 1, 0.92)); 

    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
