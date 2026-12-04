console.log("GAME 2D - BRAWL STARS STYLE");
(function () {
  "use strict";

  const state = window.currentMonsterState || {
    monster: { color: "#c47a5e", eyeColor: "#ffcc00" }
  };
  
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  
  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener("resize", resize);
  resize();

  let time = 0;
  let currentAction = "idle"; 
  let actionTimer = 0;

  // Функция для рисования объемных частей (свет + тень)
  function drawLimb(x, y, w, h, angle, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    
    // Тень
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.beginPath();
    ctx.roundRect(-w/2 + 3, -h/2 + 3, w, h, 10);
    ctx.fill();

    // Основа
    ctx.fillStyle = color;
    ctx.strokeStyle = "#2a150f"; // Темная обводка
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(-w/2, -h/2, w, h, 10);
    ctx.fill();
    ctx.stroke();

    // Блик (для объема)
    ctx.fillStyle = "rgba(255,255,255,0.15)";
    ctx.beginPath();
    ctx.roundRect(-w/2 + 4, -h/2 + 4, w/2, h-8, 8);
    ctx.fill();

    ctx.restore();
  }

  function drawMonster(x, y, scale, action) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Переменные для анимации
    let breathe = Math.sin(time * 2.5) * 6;
    let armSwing = 0.2;
    let legSwing = 0.1;
    let rotation = 0;
    let faceExpression = "angry"; // angry, smile
    let showFlowers = false;
    let bodyColor = state.monster.color;
    let eyeColor = state.monster.eyeColor;

    if (action === "dance") {
      breathe = Math.abs(Math.sin(time * 12)) * 20;
      armSwing = Math.sin(time * 12) * 0.8;
      legSwing = Math.cos(time * 12) * 0.4;
      faceExpression = "smile";
    } else if (action === "flip") {
      rotation = time * 8;
      breathe = Math.abs(Math.sin(time * 4)) * 80;
    } else if (action === "67") {
      armSwing = -2.5; 
      breathe = Math.sin(time * 25) * 10; 
      faceExpression = "smile";
    } else if (action === "flowers") {
      breathe = Math.sin(time * 2) * 5;
      showFlowers = true;
      faceExpression = "smile";
    }

    if (action === "flip") ctx.rotate(rotation);

    // ТЕНЬ
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.beginPath();
    ctx.ellipse(0, 140 + (breathe > 0 ? 0 : breathe), 100, 25, 0, 0, Math.PI * 2);
    ctx.fill();

    // --- НОГИ ---
    drawLimb(-35, 80 + breathe, 40, 100, legSwing, bodyColor);
    drawLimb(35, 80 + breathe, 40, 100, -legSwing, bodyColor);

    // --- ТУЛОВИЩЕ (Мощное) ---
    ctx.fillStyle = "rgba(0,0,0,0.3)"; // Тень
    ctx.beginPath(); ctx.ellipse(5, 30 + breathe, 85, 110, 0, 0, Math.PI * 2); ctx.fill();
    
    ctx.fillStyle = bodyColor; // Основа
    ctx.strokeStyle = "#2a150f";
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.ellipse(0, 20 + breathe, 85, 110, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Блик на груди
    ctx.fillStyle = "rgba(255,255,255,0.1)";
    ctx.beginPath(); ctx.ellipse(-30, -10 + breathe, 40, 60, -0.2, 0, Math.PI * 2); ctx.fill();

    // Шерсть (зигзаги на плечах)
    ctx.fillStyle = bodyColor;
    for(let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 30, -60 + breathe);
      ctx.lineTo(i * 30 - 15, -90 + breathe);
      ctx.lineTo(i * 30 + 15, -90 + breathe);
      ctx.fill(); ctx.stroke();
    }

    // --- РУКИ ---
    drawLimb(-85, 0 + breathe, 40, 100, armSwing, bodyColor);
    drawLimb(85, 0 + breathe, 40, 100, -armSwing, bodyColor);

    // --- ГОЛОВА ---
    ctx.fillStyle = "rgba(0,0,0,0.3)"; // Тень
    ctx.beginPath(); ctx.arc(5, -95 + breathe, 65, 0, Math.PI * 2); ctx.fill();
    
    ctx.fillStyle = bodyColor; // Основа
    ctx.beginPath(); ctx.arc(0, -100 + breathe, 65, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Блик на голове
    ctx.fillStyle = "rgba(255,255,255,0.1)";
    ctx.beginPath(); ctx.arc(-20, -120 + breathe, 30, 0, Math.PI * 2); ctx.fill();

    // Уши
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.moveTo(-55, -130 + breathe); ctx.lineTo(-90, -160 + breathe); ctx.lineTo(-50, -150 + breathe); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(55, -130 + breathe); ctx.lineTo(90, -160 + breathe); ctx.lineTo(50, -150 + breathe); ctx.fill(); ctx.stroke();

    // --- ЛИЦО ---
    // Глаза
    ctx.fillStyle = eyeColor;
    ctx.beginPath(); ctx.ellipse(-25, -110 + breathe, 18, 12, -0.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(25, -110 + breathe, 18, 12, 0.1, 0, Math.PI * 2); ctx.fill();
    
    // Зрачки (смотрят в центр/вниз)
    ctx.fillStyle = "#000";
    ctx.beginPath(); ctx.arc(-20, -105 + breathe, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(20, -105 + breathe, 6, 0, Math.PI * 2); ctx.fill();

    // Рот
    ctx.strokeStyle = "#2a150f";
    ctx.lineWidth = 5;
    ctx.beginPath();
    if (faceExpression === "smile") {
      ctx.arc(0, -70 + breathe, 30, 0, Math.PI, false); // Улыбка
    } else {
      ctx.moveTo(-20, -70 + breathe); ctx.lineTo(20, -70 + breathe); // Злой рот
    }
    ctx.stroke();

    // Зубы
    ctx.fillStyle = "#fff";
    if (faceExpression === "smile") {
      ctx.beginPath(); ctx.moveTo(-15, -70 + breathe); ctx.lineTo(-10, -50 + breathe); ctx.lineTo(-5, -70 + breathe); ctx.fill();
      ctx.beginPath(); ctx.moveTo(15, -70 + breathe); ctx.lineTo(10, -50 + breathe); ctx.lineTo(5, -70 + breathe); ctx.fill();
    } else {
      // Клыки
      ctx.beginPath(); ctx.moveTo(-15, -70 + breathe); ctx.lineTo(-12, -50 + breathe); ctx.lineTo(-9, -70 + breathe); ctx.fill();
      ctx.beginPath(); ctx.moveTo(15, -70 + breathe); ctx.lineTo(12, -50 + breathe); ctx.lineTo(9, -70 + breathe); ctx.fill();
    }

    // --- БУКЕТ ---
    if (showFlowers) {
      ctx.strokeStyle = "#2e8b57";
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(80, 40 + breathe); ctx.lineTo(130, -60 + breathe); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(80, 40 + breathe); ctx.lineTo(150, -20 + breathe); ctx.stroke();
      
      ctx.fillStyle = "#ff007f"; // Розы
      ctx.beginPath(); ctx.arc(130, -60 + breathe, 15, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(150, -20 + breathe, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#00ff7f"; // Листья
      ctx.beginPath(); ctx.ellipse(110, 0 + breathe, 15, 5, 0.5, 0, Math.PI * 2); ctx.fill();
    }

    ctx.restore();
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = (now - lastTime) / 1000;
    lastTime = now;
    time += dt;

    if (actionTimer > 0) {
      actionTimer -= dt;
      if (actionTimer <= 0) currentAction = "idle";
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    const cx = canvas.width / 2;
    const cy = canvas.height / 2 + 50; // Сдвигаем вниз, т.к. ноги длинные
    const scale = Math.min(canvas.width, canvas.height) / 700;

    drawMonster(cx, cy, scale, currentAction);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  window.triggerAction = function(action) {
    currentAction = action;
    actionTimer = 3;
    if (action === "flip") actionTimer = 1.2; 
  };

  document.getElementById("btn-action-67").addEventListener("click", () => window.triggerAction("67"));
  document.getElementById("btn-action-flip").addEventListener("click", () => window.triggerAction("flip"));
  document.getElementById("btn-action-dance").addEventListener("click", () => window.triggerAction("dance"));
  canvas.addEventListener("pointerdown", () => window.triggerAction("flowers"));

})();
