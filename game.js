const tg = window.Telegram?.WebApp;
if (tg) { tg.expand(); tg.ready(); }

const CATALOG = [
    { id: 'free_boots', name: 'Рваные кеды', slot: 'feet', price: 0, type: 'free', icon: '👟' },
    { id: 'free_glasses', name: 'Бумажные очки', slot: 'head', price: 0, type: 'free', icon: '👓' },
    { id: 'free_bag', name: 'Старый рюкзак', slot: 'back', price: 0, type: 'free', icon: '🎒' },
    { id: 'free_hat', name: 'Кепка новичка', slot: 'head', price: 0, type: 'free', icon: '🧢' },
    { id: 'free_wings', name: 'Картонные крылья', slot: 'back', price: 0, type: 'free', icon: '🪽' },
    { id: 'star_boots', name: 'Сапоги-скороходы', slot: 'feet', price: 10, type: 'star', icon: '👢' },
    { id: 'star_greaves', name: 'Титановые поножи', slot: 'feet', price: 25, type: 'star', icon: '🦿' },
    { id: 'star_armor', name: 'Кибер-броня', slot: 'body', price: 50, type: 'star', icon: '🦺' },
    { id: 'star_wings', name: 'Огненные крылья', slot: 'back', price: 75, type: 'star', icon: '🔥' },
    { id: 'star_crown', name: 'Корона Чемпиона', slot: 'head', price: 100, type: 'star', icon: '👑' },
    { id: 'set_knight', name: 'Сет: Золотой Рыцарь', slot: 'set', price: 200, type: 'set', icon: '🛡️' },
    { id: 'set_cyber', name: 'Сет: Кибер-Демон', slot: 'set', price: 200, type: 'set', icon: '🤖' }
];

const LABELS = {
    body: ['Куб', 'Шар', 'Груша', 'Атлет'],
    fur: ['Медведь', 'Овца', 'Лиса', 'Птица (Перья)'],
    horns: ['Демон', 'Козлиные', 'Оленьи', 'Бараньи', 'Бычьи'],
    eyes: ['Обычные', 'Циклоп', 'Злые', '5 по телу'],
    arms: ['5 Пальцев', 'Лапы когти', 'Клешни', 'Крылья'],
    legs: ['Копыта', 'Кентавр', 'Кенгуру', 'Куриные'],
    ears: ['Острые', 'Зайца', 'Медведя', 'Крылышки']
};

const COLORS = ['#ff3d7f', '#00b8ff', '#00e676', '#ffaa00', '#b84dff', '#ff6e40', '#8d6e63'];
const EYE_COLORS = ['#00e5ff', '#ff1744', '#76ff03', '#ffea00', '#d500f9', '#111111'];

let state = JSON.parse(localStorage.getItem('monsterswipe_3d_v2')) || {
    created: false,
    name: 'Монстр',
    level: 1,
    xp: 0,
    stars: 250,
    parts: { body: 0, fur: 0, color: 0, horns: 0, eyes: 0, eyeColor: 0, arms: 0, legs: 0, ears: 0 },
    inventory: [
        { uid: 1, itemId: 'free_hat' },
        { uid: 2, itemId: 'free_boots' }
    ],
    equipped: { head: null, body: null, back: null, feet: null, set: null }
};

let activeEmote = null;
let emoteEndTime = 0;

function saveState() {
    localStorage.setItem('monsterswipe_3d_v2', JSON.stringify(state));
}

function getRequiredXp(lvl) {
    return 100 + (lvl - 1) * 50;
}

function triggerEmote(name) {
    activeEmote = name;
    emoteEndTime = performance.now() + 1800;
}

function openScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');
    if (id === 'screen-lobby') updateLobby();
    if (id === 'screen-creator') updateCreatorLabels();
}

function goToCreator() {
    const val = document.getElementById('monster-name-input').value.trim();
    if (!val) {
        alert('Введи имя своего монстра!');
        return;
    }
    state.name = val;
    document.getElementById('creator-name-label').innerText = state.name;
    openScreen('screen-creator');
}

function cyclePart(part) {
    const limits = { body: 4, fur: 4, color: 7, horns: 5, eyes: 4, eyeColor: 6, arms: 4, legs: 4, ears: 4 };
    state.parts[part] = (state.parts[part] + 1) % limits[part];
    updateCreatorLabels();
    triggerEmote('jump');
}

function randomizeMonster() {
    state.parts = {
        body: Math.floor(Math.random() * 4),
        fur: Math.floor(Math.random() * 4),
        color: Math.floor(Math.random() * 7),
        horns: Math.floor(Math.random() * 5),
        eyes: Math.floor(Math.random() * 4),
        eyeColor: Math.floor(Math.random() * 6),
        arms: Math.floor(Math.random() * 4),
        legs: Math.floor(Math.random() * 4),
        ears: Math.floor(Math.random() * 4)
    };
    updateCreatorLabels();
    triggerEmote('flip');
}

function updateCreatorLabels() {
    document.getElementById('val-body').innerText = LABELS.body[state.parts.body];
    document.getElementById('val-fur').innerText = LABELS.fur[state.parts.fur];
    document.getElementById('val-color').innerText = `${state.parts.color + 1}/7`;
    document.getElementById('val-horns').innerText = LABELS.horns[state.parts.horns];
    document.getElementById('val-eyes').innerText = LABELS.eyes[state.parts.eyes];
    document.getElementById('val-eyeColor').innerText = `${state.parts.eyeColor + 1}/6`;
    document.getElementById('val-arms').innerText = LABELS.arms[state.parts.arms];
    document.getElementById('val-legs').innerText = LABELS.legs[state.parts.legs];
    document.getElementById('val-ears').innerText = LABELS.ears[state.parts.ears];
}

function finishCreation() {
    state.created = true;
    saveState();
    openScreen('screen-lobby');
}

function shadeColor(hex, percent) {
    let num = parseInt(hex.replace('#', ''), 16);
    let r = Math.min(255, Math.max(0, (num >> 16) + percent));
    let g = Math.min(255, Math.max(0, ((num >> 8) & 0x00FF) + percent));
    let b = Math.min(255, Math.max(0, (num & 0x0000FF) + percent));
    return '#' + (1 << 24 | r << 16 | g << 8 | b).toString(16).slice(1);
}

function make3DGrad(ctx, x, y, r, baseColor) {
    const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r * 1.15);
    grad.addColorStop(0, shadeColor(baseColor, 65));
    grad.addColorStop(0.55, baseColor);
    grad.addColorStop(1, shadeColor(baseColor, -65));
    return grad;
}

function drawEyeBall(ctx, x, y, r, irisColor, blink) {
    if (blink) {
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(x - r * 0.8, y);
        ctx.lineTo(x + r * 0.8, y);
        ctx.stroke();
        return;
    }
    const g = ctx.createRadialGradient(x - r * 0.25, y - r * 0.25, 1, x, y, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.8, '#e0e0e0');
    g.addColorStop(1, '#9e9e9e');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#000';
    ctx.stroke();

    ctx.fillStyle = irisColor;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.52, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x - r * 0.25, y - r * 0.25, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
}

function drawHandWithFingers(ctx, x, y, angle, color, isClaw) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = make3DGrad(ctx, 0, 0, 18, color);
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.roundRect(-11, -10, 22, 20, 8);
    ctx.fill();
    ctx.stroke();

    for (let i = -2; i <= 2; i++) {
        ctx.save();
        ctx.translate(i * 4.5, 9);
        ctx.rotate(i * 0.18);
        ctx.fillStyle = isClaw ? '#fff9c4' : shadeColor(color, 15);
        ctx.beginPath();
        if (isClaw) {
            ctx.moveTo(-2.5, 0);
            ctx.lineTo(0, 12);
            ctx.lineTo(2.5, 0);
            ctx.closePath();
        } else {
            ctx.roundRect(-2.5, 0, 5, 10, 2.5);
        }
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }
    ctx.restore();
}

function drawHorns(ctx, type) {
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#000';
    const hornGrad = ctx.createLinearGradient(0, -85, 0, -40);
    hornGrad.addColorStop(0, '#ffffff');
    hornGrad.addColorStop(0.5, '#ffe082');
    hornGrad.addColorStop(1, '#8d6e63');
    ctx.fillStyle = hornGrad;

    [-1, 1].forEach(side => {
        ctx.save();
        ctx.scale(side, 1);
        ctx.beginPath();
        if (type === 0) {
            ctx.moveTo(22, -45);
            ctx.quadraticCurveTo(48, -75, 32, -88);
            ctx.quadraticCurveTo(28, -68, 12, -48);
        } else if (type === 1) {
            ctx.moveTo(16, -48);
            ctx.lineTo(26, -86);
            ctx.lineTo(8, -50);
        } else if (type === 2) {
            ctx.moveTo(20, -46);
            ctx.lineTo(36, -82);
            ctx.lineTo(46, -74);
            ctx.lineTo(33, -68);
            ctx.lineTo(38, -56);
            ctx.lineTo(26, -58);
            ctx.lineTo(12, -48);
        } else if (type === 3) {
            ctx.arc(36, -45, 16, Math.PI, Math.PI * 2.6, false);
            ctx.arc(36, -45, 7, Math.PI * 2.6, Math.PI, true);
        } else {
            ctx.moveTo(24, -42);
            ctx.quadraticCurveTo(62, -42, 54, -72);
            ctx.quadraticCurveTo(44, -52, 20, -50);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    });
}

function drawLegs(ctx, type, color, equipped) {
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#000';
    const legGrad = make3DGrad(ctx, 0, 55, 35, color);

    if (type === 1) {
        ctx.fillStyle = legGrad;
        ctx.beginPath();
        ctx.roundRect(-45, 28, 90, 26, 13);
        ctx.fill();
        ctx.stroke();
        [-36, -14, 14, 36].forEach(lx => {
            ctx.fillStyle = legGrad;
            ctx.fillRect(lx - 6, 48, 12, 28);
            ctx.strokeRect(lx - 6, 48, 12, 28);
            ctx.fillStyle = equipped?.feet || equipped?.set ? '#ffd700' : '#3e2723';
            ctx.fillRect(lx - 7, 70, 14, 8);
            ctx.strokeRect(lx - 7, 70, 14, 8);
        });
        return;
    }

    [-1, 1].forEach(side => {
        ctx.save();
        ctx.scale(side, 1);
        ctx.fillStyle = legGrad;
        if (type === 0) {
            ctx.beginPath();
            ctx.roundRect(10, 38, 20, 34, 6);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = equipped?.feet || equipped?.set ? '#ffd700' : '#3e2723';
            ctx.beginPath();
            ctx.roundRect(8, 66, 24, 12, 4);
            ctx.fill();
            ctx.stroke();
        } else if (type === 2) {
            ctx.beginPath();
            ctx.ellipse(22, 48, 14, 22, -0.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = equipped?.feet || equipped?.set ? '#ff5252' : color;
            ctx.beginPath();
            ctx.roundRect(12, 68, 32, 11, 5);
            ctx.fill();
            ctx.stroke();
        } else {
            ctx.strokeStyle = '#ffb300';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(18, 42);
            ctx.lineTo(22, 72);
            ctx.moveTo(22, 72);
            ctx.lineTo(34, 76);
            ctx.moveTo(22, 72);
            ctx.lineTo(14, 77);
            ctx.stroke();
        }
        ctx.restore();
    });
}

function drawFurTexture(ctx, furType, color) {
    ctx.save();
    ctx.strokeStyle = shadeColor(color, -45);
    ctx.fillStyle = shadeColor(color, 35);
    ctx.lineWidth = 2;

    if (furType === 0) {
        for (let y = -28; y <= 24; y += 16) {
            for (let x = -24; x <= 24; x += 16) {
                ctx.beginPath();
                ctx.moveTo(x - 4, y);
                ctx.lineTo(x, y + 6);
                ctx.lineTo(x + 4, y);
                ctx.stroke();
            }
        }
    } else if (furType === 1) {
        [[-22, -25], [22, -25], [-26, 5], [26, 5], [0, 22]].forEach(([cx, cy]) => {
            ctx.beginPath();
            ctx.arc(cx, cy, 11, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        });
    } else if (furType === 2) {
        ctx.fillStyle = '#fff8e1';
        ctx.beginPath();
        ctx.ellipse(0, 14, 26, 28, 0, 0, Math.PI * 2);
        ctx.fill();
    } else {
        for (let y = -25; y <= 25; y += 16) {
            for (let x = -22; x <= 22; x += 15) {
                ctx.beginPath();
                ctx.arc(x, y, 7, 0, Math.PI);
                ctx.stroke();
            }
        }
    }
    ctx.restore();
}

function drawMonsterFrame(canvasId, parts, equipped, now) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const t = now / 1000;
    const breath = Math.sin(t * 3.5) * 3;
    const blink = (Math.floor(t * 0.8) % 4 === 0) && (t % 1 < 0.14);

    let emoteProgress = 0;
    let currentEmote = null;
    if (activeEmote && now < emoteEndTime) {
        currentEmote = activeEmote;
        emoteProgress = 1 - (emoteEndTime - now) / 1800;
    }

    ctx.save();
    ctx.translate(w / 2, h / 2 + 8);
    const baseScale = w / 225;
    ctx.scale(baseScale, baseScale);

    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath();
    ctx.ellipse(0, 82, 54 - breath, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    if (currentEmote === 'flip') {
        const jumpY = -Math.sin(emoteProgress * Math.PI) * 55;
        ctx.translate(0, jumpY);
        ctx.rotate(emoteProgress * Math.PI * 2);
    } else if (currentEmote === 'jump') {
        ctx.translate(0, -Math.sin(emoteProgress * Math.PI) * 24);
    } else if (currentEmote === 'dance') {
        ctx.rotate(Math.sin(emoteProgress * Math.PI * 6) * 0.18);
    }

    const color = COLORS[parts.color] || '#ff3d7f';
    const eyeColor = EYE_COLORS[parts.eyeColor] || '#00e5ff';

    if (equipped?.back || equipped?.set) {
        ctx.fillStyle = equipped.set === 'set_knight' ? '#ffd700' : (equipped.back === 'star_wings' ? '#ff6d00' : '#81c784');
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 3;
        const flap = Math.sin(t * 6) * 0.15;
        [-1, 1].forEach(s => {
            ctx.save();
            ctx.scale(s, 1);
            ctx.rotate(flap);
            ctx.beginPath();
            ctx.ellipse(54, -10, 30, 16, 0.35, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        });
    }

    drawLegs(ctx, parts.legs, color, equipped);

    let leftArmAngle = 0.25 + Math.sin(t * 3.5) * 0.08;
    let rightArmAngle = -0.25 - Math.sin(t * 3.5) * 0.08;
    let leftArmY = -5 + breath * 0.5;
    let rightArmY = -5 + breath * 0.5;

    if (currentEmote === '67') {
        const wave = Math.sin(emoteProgress * Math.PI * 6) * 14;
        leftArmY = -12 + wave;
        rightArmY = -12 - wave;
        leftArmAngle = 1.1;
        rightArmAngle = -1.1;
    } else if (currentEmote === 'dab') {
        leftArmAngle = 2.2;
        rightArmAngle = -2.4;
        leftArmY = -28;
        rightArmY = -25;
    }

    [-1, 1].forEach(side => {
        const isLeft = side === -1;
        const ay = isLeft ? leftArmY : rightArmY;
        const ang = isLeft ? leftArmAngle : rightArmAngle;
        ctx.save();
        ctx.translate(side * 52, ay);
        ctx.rotate(ang);
        ctx.fillStyle = make3DGrad(ctx, 0, 15, 25, color);
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 3;

        if (parts.arms === 3) {
            ctx.beginPath();
            ctx.ellipse(side * 12, 12, 22, 12, side * 0.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        } else {
            ctx.beginPath();
            ctx.roundRect(-9, 0, 18, 34, 9);
            ctx.fill();
            ctx.stroke();
            if (parts.arms === 0) drawHandWithFingers(ctx, 0, 36, 0, color, false);
            else if (parts.arms === 1) drawHandWithFingers(ctx, 0, 36, 0, color, true);
            else {
                ctx.fillStyle = '#ff5252';
                ctx.beginPath();
                ctx.arc(0, 38, 13, 0.2 * Math.PI, 1.8 * Math.PI);
                ctx.lineTo(0, 38);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
            }
        }
        ctx.restore();
    });

    ctx.save();
    ctx.translate(0, breath * 0.4);
    ctx.fillStyle = make3DGrad(ctx, -35, -38, 22, color);
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 3;
    [-1, 1].forEach(s => {
        ctx.save();
        ctx.scale(s, 1);
        ctx.beginPath();
        if (parts.ears === 0) {
            ctx.moveTo(36, -34);
            ctx.lineTo(58, -54);
            ctx.lineTo(44, -20);
        } else if (parts.ears === 1) {
            ctx.ellipse(36, -54, 9, 26, 0.25, 0, Math.PI * 2);
        } else if (parts.ears === 2) {
            ctx.arc(40, -40, 14, 0, Math.PI * 2);
        } else {
            ctx.ellipse(50, -34, 18, 9, -0.3, 0, Math.PI * 2);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    });

    ctx.fillStyle = make3DGrad(ctx, 0, 0, 56, color);
    ctx.beginPath();
    if (parts.body === 0) ctx.roundRect(-46, -48, 92, 94, 24);
    else if (parts.body === 1) ctx.arc(0, -2, 50, 0, Math.PI * 2);
    else if (parts.body === 2) {
        ctx.moveTo(0, -56);
        ctx.quadraticCurveTo(56, 10, 48, 46);
        ctx.lineTo(-48, 46);
        ctx.quadraticCurveTo(-56, 10, 0, -56);
    } else {
        ctx.moveTo(-52, -46);
        ctx.lineTo(52, -46);
        ctx.lineTo(36, 46);
        ctx.lineTo(-36, 46);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    drawFurTexture(ctx, parts.fur, color);

    if (equipped?.body || equipped?.set) {
        const armorGrad = ctx.createLinearGradient(-35, -5, 35, 42);
        armorGrad.addColorStop(0, equipped.set === 'set_knight' ? '#fff59d' : '#80d8ff');
        armorGrad.addColorStop(0.5, equipped.set === 'set_knight' ? '#ffd600' : '#00b0ff');
        armorGrad.addColorStop(1, equipped.set === 'set_knight' ? '#ff8f00' : '#006064');
        ctx.fillStyle = armorGrad;
        ctx.beginPath();
        ctx.roundRect(-36, -4, 72, 44, 10);
        ctx.fill();
        ctx.stroke();
    }

    drawHorns(ctx, parts.horns);

    if (parts.eyes === 0) {
        drawEyeBall(ctx, -17, -20, 13, eyeColor, blink);
        drawEyeBall(ctx, 17, -20, 13, eyeColor, blink);
    } else if (parts.eyes === 1) {
        drawEyeBall(ctx, 0, -22, 18, eyeColor, blink);
    } else if (parts.eyes === 2) {
        drawEyeBall(ctx, -17, -18, 12, eyeColor, blink);
        drawEyeBall(ctx, 17, -18, 12, eyeColor, blink);
        ctx.fillStyle = '#000';
        ctx.fillRect(-30, -31, 24, 6);
        ctx.fillRect(6, -31, 24, 6);
    } else {
        drawEyeBall(ctx, -18, -26, 9, eyeColor, blink);
        drawEyeBall(ctx, 18, -26, 9, eyeColor, blink);
        drawEyeBall(ctx, 0, -8, 11, eyeColor, blink);
        drawEyeBall(ctx, -22, 18, 8, eyeColor, blink);
        drawEyeBall(ctx, 22, 18, 8, eyeColor, blink);
    }

    const mouthY = parts.eyes === 3 ? 28 : 8;
    ctx.fillStyle = '#2b0008';
    ctx.beginPath();
    ctx.roundRect(-18, mouthY, 36, 14, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff5252';
    ctx.beginPath();
    ctx.arc(0, mouthY + 11, 8, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(-12, mouthY, 5, 5);
    ctx.fillRect(7, mouthY, 5, 5);

    if (equipped?.head || equipped?.set) {
        ctx.fillStyle = equipped.set ? '#ffd700' : '#ffd600';
        ctx.beginPath();
        ctx.moveTo(-28, -46);
        ctx.lineTo(-20, -72);
        ctx.lineTo(-7, -54);
        ctx.lineTo(0, -76);
        ctx.lineTo(7, -54);
        ctx.lineTo(20, -72);
        ctx.lineTo(28, -46);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    }

    if (currentEmote === '67') {
        ctx.fillStyle = '#ffcc00';
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 4;
        ctx.font = '900 26px Rubik, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeText('6 - 7!', 0, -82);
        ctx.fillText('6 - 7!', 0, -82);
    }

    ctx.restore();
    ctx.restore();
}

let currentEnemyParts = null;
let currentEnemyEq = null;

function renderLoop(now) {
    if (document.getElementById('screen-creator').classList.contains('active')) {
        drawMonsterFrame('creator-canvas', state.parts, state.equipped, now);
    }
    if (document.getElementById('screen-lobby').classList.contains('active')) {
        drawMonsterFrame('lobby-canvas', state.parts, state.equipped, now);
    }
    if (document.getElementById('screen-battle').classList.contains('active') && currentEnemyParts) {
        drawMonsterFrame('p1-canvas', state.parts, state.equipped, now);
        drawMonsterFrame('p2-canvas', currentEnemyParts, currentEnemyEq, now + 400);
    }
    requestAnimationFrame(renderLoop);
}
requestAnimationFrame(renderLoop);

function updateLobby() {
    document.getElementById('lobby-name').innerText = state.name;
    document.getElementById('lobby-lvl').innerText = state.level;
    document.getElementById('lobby-stars').innerText = state.stars;
    document.getElementById('inv-count').innerText = state.inventory.length;
    const reqXp = getRequiredXp(state.level);
    const pct = Math.min(100, Math.floor((state.xp / reqXp) * 100));
    document.getElementById('lobby-xp-fill').style.width = pct + '%';
    document.getElementById('lobby-xp-text').innerText = `${state.xp} / ${reqXp}`;
}

function openInventory() {
    const list = document.getElementById('inventory-list');
    list.innerHTML = '';
    if (state.inventory.length === 0) {
        list.innerHTML = '<div style="text-align:center; color:#ccc; margin-top:30px;">У тебя пока нет вещей. Выиграй бой на опыт, чтобы выбить трофей!</div>';
    } else {
        state.inventory.forEach(inv => {
            const item = CATALOG.find(c => c.id === inv.itemId);
            if (!item) return;
            const isEquipped = state.equipped[item.slot] === item.id;
            const row = document.createElement('div');
            row.className = 'item-row';
            row.innerHTML = `<div><div style="font-weight:900; font-size:15px;">${item.icon} ${item.name}</div><div style="font-size:12px; color:#ccc; margin-top:4px;">${item.price === 0 ? '<span class="badge badge-free">Бесплатная</span>' : `<span class="badge badge-star">⭐ ${item.price}</span>`}</div></div><button class="btn ${isEquipped ? 'btn-red' : 'btn-green'}" style="width:auto; padding:8px 14px; font-size:13px;" onclick="toggleEquip('${item.id}', '${item.slot}')">${isEquipped ? 'СНЯТЬ' : 'НАДЕТЬ'}</button>`;
            list.appendChild(row);
        });
    }
    openScreen('screen-inventory');
}

function toggleEquip(itemId, slot) {
    if (state.equipped[slot] === itemId) {
        state.equipped[slot] = null;
    } else {
        if (slot === 'set') {
            state.equipped = { head: null, body: null, back: null, feet: null, set: itemId };
        } else {
            state.equipped.set = null;
            state.equipped[slot] = itemId;
        }
    }
    saveState();
    openInventory();
}

function openShop() {
    document.getElementById('shop-stars').innerText = state.stars;
    const list = document.getElementById('shop-list');
    list.innerHTML = '';
    CATALOG.filter(i => i.price > 0).forEach(item => {
        const row = document.createElement('div');
        row.className = 'item-row';
        row.innerHTML = `<div><div style="font-weight:900; font-size:15px;">${item.icon} ${item.name}</div><div style="font-size:12px; color:#ccc; margin-top:4px;">${item.type === 'set' ? '<span class="badge badge-set">КОСТЮМ</span>' : 'Легендарная часть'}</div></div><button class="btn btn-yellow" style="width:auto; padding:8px 14px; font-size:14px;" onclick="buyItem('${item.id}')">⭐ ${item.price}</button>`;
        list.appendChild(row);
    });
    openScreen('screen-shop');
}

function buyItem(itemId) {
    const item = CATALOG.find(c => c.id === itemId);
    if (!item) return;
    if (state.stars < item.price) {
        alert('Недостаточно Stars! Пополни баланс.');
        return;
    }
    state.stars -= item.price;
    state.inventory.push({ uid: Date.now(), itemId: item.id });
    saveState();
    document.getElementById('shop-stars').innerText = state.stars;
    alert(`Куплено: ${item.name}!`);
}

let currentBet = null;
let enemyBetItem = null;

function openStakeModal() {
    const list = document.getElementById('stake-list');
    list.innerHTML = '';
    const xpRow = document.createElement('div');
    xpRow.className = 'item-row';
    xpRow.innerHTML = `<div><div style="font-weight:900; font-size:15px;">⚡ Бой на опыт (+10 XP)</div><div style="font-size:12px; color:#ccc;">Шанс выбить бесплатную вещь после победы</div></div><button class="btn btn-green" style="width:auto; padding:8px 14px; font-size:13px;" onclick="startBattle(null)">В БОЙ</button>`;
    list.appendChild(xpRow);

    state.inventory.forEach(inv => {
        const item = CATALOG.find(c => c.id === inv.itemId);
        if (!item) return;
        const row = document.createElement('div');
        row.className = 'item-row';
        row.innerHTML = `<div><div style="font-weight:900; font-size:15px;">${item.icon} ${item.name}</div><div style="font-size:12px; color:#ccc;">${item.price === 0 ? 'Ставка: Бесплатная vs Бесплатная' : `Ставка: ⭐ ${item.price} vs ⭐ ${item.price}`}</div></div><button class="btn btn-red" style="width:auto; padding:8px 14px; font-size:13px;" onclick="startBattle(${inv.uid})">ПОСТАВИТЬ</button>`;
        list.appendChild(row);
    });
    openScreen('screen-stake');
}

let p1Errors = 0;
let p2Errors = 0;
let battleActive = false;
let currentDir = 'UP';
let battleStartTime = 0;
let arrowDeadline = 0;
let arrowDuration = 1800;
let animFrame = null;

const DIRS = [
    { code: 'UP', symbol: '⬆️' },
    { code: 'DOWN', symbol: '⬇️' },
    { code: 'LEFT', symbol: '⬅️' },
    { code: 'RIGHT', symbol: '➡️' }
];

function startBattle(betUid) {
    currentBet = null;
    enemyBetItem = null;
    if (betUid !== null) {
        const invObj = state.inventory.find(i => i.uid === betUid);
        const itemObj = CATALOG.find(c => c.id === invObj.itemId);
        currentBet = { uid: betUid, item: itemObj };
        const matching = CATALOG.filter(c => c.price === itemObj.price);
        enemyBetItem = matching[Math.floor(Math.random() * matching.length)];
        document.getElementById('battle-stake-name').innerText = `${itemObj.icon} ${itemObj.name}`;
    } else {
        document.getElementById('battle-stake-name').innerText = '⚡ Опыт + Дроп';
    }

    const enemyNames = ['Зубастик', 'Крабстер', 'Роблоксер', 'Спайк', 'МегаМонстр', 'Тень'];
    currentEnemyParts = {
        body: Math.floor(Math.random() * 4),
        fur: Math.floor(Math.random() * 4),
        color: Math.floor(Math.random() * 7),
        horns: Math.floor(Math.random() * 5),
        eyes: Math.floor(Math.random() * 4),
        eyeColor: Math.floor(Math.random() * 6),
        arms: Math.floor(Math.random() * 4),
        legs: Math.floor(Math.random() * 4),
        ears: Math.floor(Math.random() * 4)
    };
    currentEnemyEq = { head: null, body: null, back: null, feet: null, set: null };
    if (enemyBetItem) currentEnemyEq[enemyBetItem.slot] = enemyBetItem.id;

    document.getElementById('p1-name').innerText = state.name;
    document.getElementById('p2-name').innerText = enemyNames[Math.floor(Math.random() * enemyNames.length)];
    p1Errors = 0;
    p2Errors = 0;
    updateHearts();
    openScreen('screen-battle');

    battleActive = true;
    battleStartTime = performance.now();
    nextArrow();
    animFrame = requestAnimationFrame(battleLoop);
}

function updateHearts() {
    document.getElementById('p1-hearts').innerText = '❤️'.repeat(3 - p1Errors) + '🖤'.repeat(p1Errors);
    document.getElementById('p2-hearts').innerText = '❤️'.repeat(3 - p2Errors) + '🖤'.repeat(p2Errors);
}

function nextArrow() {
    const elapsedSec = (performance.now() - battleStartTime) / 1000;
    const speedTier = Math.floor(elapsedSec / 10);
    const speedMult = (1 + speedTier * 0.25).toFixed(2);
    document.getElementById('battle-speed').innerText = speedMult + 'x';
    arrowDuration = Math.max(550, 1800 - speedTier * 250);
    const pick = DIRS[Math.floor(Math.random() * DIRS.length)];
    currentDir = pick.code;
    const el = document.getElementById('arrow-display');
    el.innerText = pick.symbol;
    el.style.transform = 'scale(1.2)';
    setTimeout(() => { if (el) el.style.transform = 'scale(1)'; }, 90);
    arrowDeadline = performance.now() + arrowDuration;
}

function battleLoop(now) {
    if (!battleActive) return;
    const remaining = arrowDeadline - now;
    const pct = Math.max(0, (remaining / arrowDuration) * 100);
    document.getElementById('timer-fill').style.width = pct + '%';
    if (remaining <= 0) {
        registerPlayerMistake();
    } else {
        animFrame = requestAnimationFrame(battleLoop);
    }
}

function registerPlayerMistake() {
    p1Errors++;
    updateHearts();
    if (p1Errors >= 3) {
        endBattle(false);
    } else {
        nextArrow();
        animFrame = requestAnimationFrame(battleLoop);
    }
}

function handleSwipe(dir) {
    if (!battleActive) return;
    if (dir === currentDir) {
        triggerEmote('jump');
        const elapsedSec = (performance.now() - battleStartTime) / 1000;
        const enemyFailChance = Math.min(0.45, 0.12 + Math.floor(elapsedSec / 10) * 0.08);
        if (Math.random() < enemyFailChance) {
            p2Errors++;
            updateHearts();
            if (p2Errors >= 3) {
                endBattle(true);
                return;
            }
        }
        nextArrow();
    } else {
        registerPlayerMistake();
    }
}

function endBattle(playerWon, surrendered = false) {
    battleActive = false;
    cancelAnimationFrame(animFrame);
    const title = document.getElementById('result-title');
    const desc = document.getElementById('result-desc');
    if (playerWon) {
        title.innerText = '🏆 ПОБЕДА!';
        title.style.color = 'var(--yellow)';
        state.xp += 10;
        let lvlUpText = '';
        while (state.level < 5000 && state.xp >= getRequiredXp(state.level)) {
            state.xp -= getRequiredXp(state.level);
            state.level++;
            lvlUpText = `<br>🎉 <b>Новый уровень: ${state.level}!</b>`;
        }
        let lootText = '';
        if (currentBet && enemyBetItem) {
            state.inventory.push({ uid: Date.now(), itemId: enemyBetItem.id });
            lootText = `<br>🎁 Ты забрал ставку соперника: <b>${enemyBetItem.icon} ${enemyBetItem.name}</b>!`;
        } else {
            const freePool = CATALOG.filter(c => c.type === 'free');
            const drop = freePool[Math.floor(Math.random() * freePool.length)];
            state.inventory.push({ uid: Date.now(), itemId: drop.id });
            lootText = `<br>📦 Выпал трофей: <b>${drop.icon} ${drop.name}</b>!`;
        }
        desc.innerHTML = `Соперник совершил 3 ошибки.<br>Получено: <b>+10 XP</b>${lvlUpText}${lootText}`;
    } else {
        title.innerText = '💀 ПОРАЖЕНИЕ';
        title.style.color = 'var(--red)';
        let lossText = surrendered ? 'Ты сдался в бою.' : 'Ты допустил 3 ошибки.';
        if (currentBet) {
            state.inventory = state.inventory.filter(i => i.uid !== currentBet.uid);
            if (state.equipped[currentBet.item.slot] === currentBet.item.id) {
                state.equipped[currentBet.item.slot] = null;
            }
            lossText += `<br>❌ Соперник забрал твою ставку: <b>${currentBet.item.icon} ${currentBet.item.name}</b>.`;
        }
        desc.innerHTML = lossText;
    }
    saveState();
    openScreen('screen-result');
}

let touchStartX = 0, touchStartY = 0;
const swipeZone = document.getElementById('swipe-zone');
swipeZone.addEventListener('touchstart', e => {
    touchStartX = e.changedTouches[0].screenX;
    touchStartY = e.changedTouches[0].screenY;
}, { passive: true });
swipeZone.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].screenX - touchStartX;
    const dy = e.changedTouches[0].screenY - touchStartY;
    if (Math.abs(dx) < 25 && Math.abs(dy) < 25) return;
    if (Math.abs(dx) > Math.abs(dy)) {
        handleSwipe(dx > 0 ? 'RIGHT' : 'LEFT');
    } else {
        handleSwipe(dy > 0 ? 'DOWN' : 'UP');
    }
}, { passive: true });

document.addEventListener('keydown', e => {
    if (e.key === 'ArrowUp') handleSwipe('UP');
    if (e.key === 'ArrowDown') handleSwipe('DOWN');
    if (e.key === 'ArrowLeft') handleSwipe('LEFT');
    if (e.key === 'ArrowRight') handleSwipe('RIGHT');
});

if (state.created) {
    openScreen('screen-lobby');
}
