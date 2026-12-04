console.log("GAME 2D - ANIMATED MONSTER");
(function () {
  "use strict";

  const state = window.currentMonsterState || {
    monster: { color: "#d9886c", eyeColor: "#ffcc00" }
  };
  
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  
  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener("resize", resize);
  resize();

  // --- ПЕРЕМЕННЫЕ АНИМАЦИИ ---
  let time = 0;
  let currentAction = "idle"; // idle, dance, flip, 67
  let actionTimer = 0;
  
  // --- РИСОВАНИЕ МОНСТРА ---
  function drawMonster(x, y, scale, action) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Дыхание (базовое покачивание)
    let breathe = Math.sin(time * 2) * 5;
    let armSwing = 0;
    let legSwing = 0;
    let rotation = 0;
    let faceExpression = "normal";
    let showFlowers = false;

    // Логика действий
    if (action === "dance") {
      breathe = Math.abs(Math.sin(time * 10)) * 15;
      armSwing = Math.sin(time * 10) * 0.5;
      legSwing = Math.cos(time * 10) * 0.2;
      faceExpression = "smile";
    } else if (action === "flip") {
      rotation = time * 5; // Вращение
      breathe = Math.abs(Math.sin(time * 5)) * 50;
    } else if (action === "67") {
      armSwing = -1.5; // Поднятые руки
      breathe = Math.sin(time * 20) * 10; // Тряска
      faceExpression = "smile";
    } else if (action === "flowers") {
      breathe = Math.sin(time * 2) * 5;
      showFlowers = true;
      faceExpression = "smile";
    }

    // Применяем вращение для сальто
    if (action === "flip") {
      ctx.rotate(rotation);
    }

    // Тень
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.beginPath();
    ctx.ellipse(0, 150, 80, 20, 0, 0, Math.PI * 2);
    ctx.fill();

    // 1. НОГИ (с когтями)
    ctx.fillStyle = state.monster.color;
    ctx.strokeStyle = "#3d2014";
    ctx.lineWidth = 4;

    // Левая нога
    ctx.save();
    ctx.translate(-30, 50 + breathe);
    ctx.rotate(legSwing);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-10, 50, -20, 90);
    ctx.quadraticCurveTo(-30, 100, -40, 95); // Коготь
    ctx.quadraticCurveTo(-20, 100, -10, 90);
    ctx.quadraticCurveTo(0, 50, 10, 0);
    ctx.fill(); ctx.stroke();
    ctx.restore();

    // Правая нога
    ctx.save();
    ctx.translate(30, 50 + breathe);
    ctx.rotate(-legSwing);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(10, 50, 20, 90);
    ctx.quadraticCurveTo(30, 100, 40, 95);
    ctx.quadraticCurveTo(20, 100, 10, 90);
    ctx.quadraticCurveTo(0, 50, -10, 0);
    ctx.fill(); ctx.stroke();
    ctx.restore();

    // 2. ТУЛОВИЩЕ (Волосатое)
    ctx.beginPath();
    ctx.moveTo(-50, -50 + breathe);
    ctx.quadraticCurveTo(-80, 50, -40, 80 + breathe);
    ctx.quadraticCurveTo(0, 100 + breathe, 40, 80 + breathe);
    ctx.quadraticCurveTo(80, 50, 50, -50 + breathe);
    ctx.fill(); ctx.stroke();

    // Шерсть (зигзаги)
    ctx.beginPath();
    ctx.moveTo(-50, -50 + breathe);
    for(let i = 0; i < 10; i++) {
      ctx.lineTo(-40 + i*10, -40 + breathe + Math.sin(i)*10);
    }
    ctx.stroke();

    // 3. РУКИ (с когтями)
    // Левая рука
    ctx.save();
    ctx.translate(-60, -20 + breathe);
    ctx.rotate(armSwing);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-30, 40, -20, 80);
    ctx.quadraticCurveTo(-40, 90, -30, 85); // Коготь
    ctx.quadraticCurveTo(-10, 90, -10, 80);
    ctx.quadraticCurveTo(-10, 40, 10, 0);
    ctx.fill(); ctx.stroke();
    ctx.restore();

    // Правая рука
    ctx.save();
    ctx.translate(60, -20 + breathe);
    ctx.rotate(-armSwing);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(30, 40, 20, 80);
    ctx.quadraticCurveTo(40, 90, 30, 85); // Коготь
    ctx.quadraticCurveTo(10, 90, 10, 80);
    ctx.quadraticCurveTo(10, 40, -10, 0);
    ctx.fill(); ctx.stroke();
    ctx.restore();

    // 4. ГОЛОВА
    ctx.beginPath();
    ctx.arc(0, -90 + breathe, 55, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Уши
    ctx.beginPath();
    ctx.moveTo(-50, -100 + breathe);
    ctx.lineTo(-70, -130 + breathe);
    ctx.lineTo(-40, -120 + breathe);
    ctx.fill(); ctx.stroke();
    
    ctx.beginPath();
    ctx.moveTo(50, -100 + breathe);
    ctx.lineTo(70, -130 + breathe);
    ctx.lineTo(40, -120 + breathe);
    ctx.fill(); ctx.stroke();

    // 5. ЛИЦО
    // Глаза
    ctx.fillStyle = state.monster.eyeColor;
    ctx.beginPath();
    ctx.ellipse(-20, -100 + breathe, 12, 8, -0.2, 0, Math.PI * 2);
    ctx.ellipse(20, -100 + breathe, 12, 8, 0.2, 0, Math.PI * 2);
    ctx.fill();
    
    // Зрачки
    ctx.fillStyle = "#000";
    ctx.beginPath();
    ctx.arc(-20, -100 + breathe, 4, 0, Math.PI * 2);
    ctx.arc(20, -100 + breathe, 4, 0, Math.PI * 2);
    ctx.fill();

    // Рот
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (faceExpression === "smile") {
      ctx.arc(0, -70 + breathe, 20, 0, Math.PI, false); // Улыбка
    } else {
      ctx.moveTo(-15, -70 + breathe);
      ctx.lineTo(15, -70 + breathe); // Прямая линия
    }
    ctx.stroke();

    // 6. ЦВЕТЫ
    if (showFlowers) {
      // Рисуем стебли
      ctx.strokeStyle = "#2e8b57";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(60, -20 + breathe);
      ctx.lineTo(90, -80 + breathe);
      ctx.moveTo(60, -20 + breathe);
      ctx.lineTo(100, -60 + breathe);
      ctx.moveTo(60, -20 + breathe);
      ctx.lineTo(70, -90 + breathe);
      ctx.stroke();
      
      // Бутоны
      ctx.fillStyle = "#ff007f";
      [[90,-80], [100,-60], [70,-90]].forEach(([fx, fy]) => {
        ctx.beginPath();
        ctx.arc(fx, fy + breathe, 8, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    ctx.restore();
  }

  // --- ЦИКЛ ОТРИСОВКИ ---
  let lastTime = performance.now();
  function loop(now) {
    const dt = (now - lastTime) / 1000;
    lastTime = now;
    time += dt;

    if (actionTimer > 0) {
      actionTimer -= dt;
      if (actionTimer <= 0) currentAction = "idle"; // Возврат в покой
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Центрируем монстра
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const scale = Math.min(canvas.width, canvas.height) / 600; // Адаптивный масштаб

    drawMonster(cx, cy, scale, currentAction);

    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // --- ОБРАБОТКА КНОПОК ---
  window.triggerAction = function(action) {
    currentAction = action;
    actionTimer = 3; // Длительность анимации
    // Для сальто сделаем 2 секунды
    if (action === "flip") actionTimer = 1.5; 
  };

  // Привязка к кнопкам
  document.getElementById("btn-action-67").addEventListener("click", () => window.triggerAction("67"));
  document.getElementById("btn-action-flip").addEventListener("click", () => window.triggerAction("flip"));
  document.getElementById("btn-action-dance").addEventListener("click", () => window.triggerAction("dance"));
  
  // Добавим кнопку цветов на время (или можно сделать для редактора)
  // По умолчанию пусть будет салют из цветов при клике на монстра
  canvas.addEventListener("pointerdown", () => window.triggerAction("flowers"));

})();
