console.log("RED SCREEN TEST");
(function () {
  "use strict";
  const canvas = document.getElementById("gl-canvas");
  const gl = canvas.getContext("webgl", { antialias: true });
  
  if (!gl) {
    document.body.style.backgroundColor = "red";
    alert("WebGL вообще не работает!");
    return;
  }

  function draw() {
    // Просто закрашиваем весь экран красным цветом
    gl.clearColor(1.0, 0.0, 0.0, 1.0); 
    gl.clear(gl.COLOR_BUFFER_BIT);
    requestAnimationFrame(draw);
  }
  draw();
})();
