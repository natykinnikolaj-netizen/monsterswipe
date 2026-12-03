onst tg = window.Telegram?.WebApp;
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
    arms: ['5 пальцев', 'Лапы когти', 'Клешни', 'Крылья'],
    legs: ['Копыта', 'Кентавр', 'Кенгуру', 'Куриные'],
    ears: ['Острые', 'Зайца', 'Медведя', 'Крылышки']
};

const COLORS = ['#ff3d7f', '#00d2ff', '#76ff03', '#ffea00', '#d500f9', '#ff6e40', '#8d6e63'];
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

function saveState() {
    localStorage.setItem('monsterswipe_3d_v2', JSON.stringify(state));
}

function getRequiredXp(lvl) {
    return 100 + (lvl - 1) * 50;
}

let activeEmote = { type: null, start: 0, duration: 1400 };
let enemyEmote = { type: null, start: 0, duration: 1400 };
let enemyData = null;

function triggerEmote(type) {
    activeEmote = { type: type, start: performance.now(), duration: type === 'dance' ? 2200 : 1300 };
}

function openScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');
    if (id === 'screen-lobby') updateLobby();
    if (id === 'screen-creator') updateCreatorLabels();
}

function goToCreator() {
    const val = document.getElementById('monster-name-input').value.trim();
    if (!val) { alert('Введи имя своего монстра!'); return; }
    state.name = val;
    document.getElementById('creator-name-label').innerText = state.name;
    openScreen('screen-creator');
}

function cyclePart(part) {
    const maxMap = { body: 4, fur: 4, color: 7, horns: 5, eyes: 4, eyeColor: 6, arms: 4, legs: 4, ears: 4 };
    state.parts[part] = (state.parts[part] + 1) % maxMap[part];
    updateCreatorLabels();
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
    const num = parseInt(hex.replace('#', ''), 16);
    const amt = Math.round(2.55 * percent);
    const R = Math.min(255, Math.max(0, (num >> 16) + amt));
    const G = Math.min(255, Math.max(0, (num >> 8 & 0x00FF) + amt));
    const B = Math.min(255, Math.max(0, (num & 0x0000FF) + amt));
    return '#' + (0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1);
}

function make3DGrad(ctx, x, y, r, baseColor) {
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.08, x, y, r * 1.15);
    g.addColorStop(0, shadeColor(baseColor, 48));
    g.addColorStop(0.55, baseColor);
    g.addColorStop(1, shadeColor(baseColor, -42));
    return g;
}

function drawEyeBall(ctx, x, y, r, irisColor, blink, angry) {
    ctx.save();
    ctx.translate(x, y);
    if (blink) {
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(-r, 0); ctx.lineTo(r, 0);
        ctx.stroke();
        ctx.restore();
        return;
    }
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.75, '#e8eef5');
    g.addColorStop(1, '#9aa8b8');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.stroke();

    ctx.fillStyle = irisColor;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-r * 0.28, -r * 0.28, r * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(r * 0.22, r * 0.22, r * 0.1, 0, Math.PI * 2); ctx.fill();

    if (angry) {
        ctx.fillStyle = '#111';
        ctx.beginPath();
        ctx.moveTo(-r * 1.1, -r * 0.9);
        ctx.lineTo(r * 1.1, -r * 0.3);
        ctx.lineTo(r * 1.1, -r * 0.8);
        ctx.lineTo(-r * 1.1, -r * 1.3);
        ctx.closePath();
        ctx.fill();
    }
    ctx.restore();
}

function drawHandWithFingers(ctx, x, y, angle, baseColor, isClaw, mirror) {
    ctx.save();
    ctx.translate(x, y);
    if (mirror) ctx.scale(-1, 1);
    ctx.rotate(angle);
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = '#000';

    ctx.fillStyle = make3DGrad(ctx, 0, 15, 22, baseColor);
    ctx.beginPath();
    ctx.roundRect(-11, 0, 22, 34, 11);
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = make3DGrad(ctx, 0, 38, 16, baseColor);
    ctx.beginPath();
    ctx.arc(0, 38, 13, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    for (let i = -2; i <= 2; i++) {
        const fx = i * 4.5;
        const fy = 47 - Math.abs(i) * 1.5;
        ctx.fillStyle = shadeColor(baseColor, 15);
        ctx.beginPath();
        ctx.roundRect(fx - 2.5, fy, 5, 11, 2.5);
        ctx.fill(); ctx.stroke();
        if (isClaw) {
            ctx.fillStyle = '#fff9c4';
            ctx.beginPath();
            ctx.moveTo(fx - 2, fy + 10);
            ctx.lineTo(fx, fy + 16);
            ctx.lineTo(fx + 2, fy + 10);
            ctx.fill();
        }
    }
    ctx.restore();
}

function drawHorns(ctx, type) {
    ctx.save();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#000';
    for (let s of [-1, 1]) {
        ctx.save();
        ctx.scale(s, 1);
        if (type === 0) {
            const g = ctx.createLinearGradient(20, -45, 42, -85);
            g.addColorStop(0, '#4a0000'); g.addColorStop(1, '#ff1744');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.moveTo(22, -46); ctx.quadraticCurveTo(46, -65, 34, -88); ctx.quadraticCurveTo(22, -68, 12, -50);
            ctx.closePath(); ctx.fill(); ctx.stroke();
        } else if (type === 1) {
            ctx.fillStyle = '#d7ccc8';
            ctx.beginPath();
            ctx.moveTo(16, -48); ctx.lineTo(28, -92); ctx.lineTo(8, -52);
            ctx.closePath(); ctx.fill(); ctx.stroke();
        } else if (type === 2) {
            ctx.fillStyle = '#8d6e63';
            ctx.beginPath();
            ctx.moveTo(20, -48); ctx.lineTo(44, -86); ctx.lineTo(38, -88); ctx.lineTo(30, -72);
            ctx.lineTo(22, -84); ctx.lineTo(18, -80); ctx.lineTo(24, -64); ctx.lineTo(12, -52);
            ctx.closePath(); ctx.fill(); ctx.stroke();
        } else if (type === 3) {
            ctx.fillStyle = '#ffe082';
            ctx.beginPath();
            ctx.arc(38, -50, 18, Math.PI * 0.8, Math.PI * 2.4);
            ctx.lineWidth = 10; ctx.strokeStyle = '#000'; ctx.stroke();
            ctx.lineWidth = 5; ctx.strokeStyle = '#ffe082'; ctx.stroke();
        } else {
            ctx.fillStyle = '#f5f5f5';
            ctx.beginPath();
            ctx.moveTo(26, -44); ctx.quadraticCurveTo(64, -44, 58, -74); ctx.quadraticCurveTo(46, -54, 24, -54);
            ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        ctx.restore();
    }
    ctx.restore();
}

function drawLegs(ctx, type, baseColor, hasBoots, isSet, walkOffset) {
    ctx.save();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#000';
    if (type === 1) {
        ctx.fillStyle = make3DGrad(ctx, 0, 52, 48, shadeColor(baseColor, -15));
        ctx.beginPath();
        ctx.roundRect(-48, 34, 96, 32, 16);
        ctx.fill(); ctx.stroke();
        const xs = [-36, -14, 14, 36];
        xs.forEach((lx, idx) => {
            const dy = (idx % 2 === 0 ? walkOffset : -walkOffset) * 3;
            ctx.fillStyle = shadeColor(baseColor, -20);
            ctx.fillRect(lx - 6, 58 + dy, 12, 24);
            ctx.strokeRect(lx - 6, 58 + dy, 12, 24);
            ctx.fillStyle = isSet ? '#ffd700' : '#263238';
            ctx.fillRect(lx - 7, 78 + dy, 14, 8);
            ctx.strokeRect(lx - 7, 78 + dy, 14, 8);
        });
    } else {
        for (let s of [-1, 1]) {
            const dy = (s === -1 ? walkOffset : -walkOffset) * 4;
            ctx.save();
            ctx.translate(s * 22, 44 + dy);
            if (type === 0) {
                ctx.fillStyle = make3DGrad(ctx, 0, 15, 20, baseColor);
                ctx.fillRect(-10, 0, 20, 28); ctx.strokeRect(-10, 0, 20, 28);
                ctx.fillStyle = (hasBoots || isSet) ? '#ffd700' : '#37474f';
                ctx.beginPath(); ctx.moveTo(-12, 26); ctx.lineTo(12, 26); ctx.lineTo(14, 38); ctx.lineTo(-14, 38); ctx.closePath();
                ctx.fill(); ctx.stroke();
            } else if (type === 2) {
                ctx.fillStyle = make3DGrad(ctx, 0, 14, 24, baseColor);
                ctx.beginPath(); ctx.ellipse(0, 14, 14, 20, s * 0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                ctx.fillStyle = (hasBoots || isSet) ? '#ff5252' : shadeColor(baseColor, 20);
                ctx.beginPath(); ctx.roundRect(-8, 28, s * 28, 11, 5); ctx.fill(); ctx.stroke();
            } else {
                ctx.strokeStyle = '#ff9800'; ctx.lineWidth = 6;
                ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 32); ctx.stroke();
                ctx.lineWidth = 4;
                ctx.beginPath();
                ctx.moveTo(0, 32); ctx.lineTo(-12, 40);
                ctx.moveTo(0, 32); ctx.lineTo(0, 42);
                ctx.moveTo(0, 32); ctx.lineTo(12, 40);
                ctx.stroke();
            }
            ctx.restore();
        }
    }
    ctx.restore();
}

function drawFurTexture(ctx, furType, baseColor) {
    ctx.save();
    if (furType === 0) {
        ctx.strokeStyle = shadeColor(baseColor, -35);
        ctx.lineWidth = 2.5;
        for (let i = -24; i <= 24; i += 16) {
            ctx.beginPath(); ctx.moveTo(i - 4, -8); ctx.lineTo(i, 2); ctx.lineTo(i + 4, -8); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(i - 4, 16); ctx.lineTo(i, 26); ctx.lineTo(i + 4, 16); ctx.stroke();
        }
    } else if (furType === 1) {
        ctx.fillStyle = shadeColor(baseColor, 35);
        ctx.strokeStyle = shadeColor(baseColor, -25);
        ctx.lineWidth = 2;
        const puffs = [[-36, -34], [36, -34], [-42, 0], [42, 0], [-34, 34], [34, 34]];
        puffs.forEach(([px, py]) => {
            ctx.beginPath(); ctx.arc(px, py, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        });
    } else if (furType === 2) {
        ctx.fillStyle = '#fff8e1';
        ctx.beginPath();
        ctx.moveTo(-26, 2); ctx.quadraticCurveTo(0, 48, 26, 2); ctx.quadraticCurveTo(0, 14, -26, 2);
        ctx.fill();
    } else if (furType === 3) {
        ctx.fillStyle = shadeColor(baseColor, 30);
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        for (let i = -20; i <= 20; i += 10) {
            ctx.beginPath(); ctx.ellipse(i, 18, 5, 13, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
    }
    ctx.restore();
}

function drawMonsterFrame(canvasId, parts, equipped, emoteObj, now) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const t = now / 1000;
    const breath = Math.sin(t * 3.5) * 0.035;
    const blink = (Math.floor(t * 0.8) !== Math.floor((t - 0.05) * 0.8)) && (Math.sin(t * 2.1) > 0.7);

    let jumpY = 0;
    let rotAngle = 0;
    let leftArmAngle = 0.25 + Math.sin(t * 3.5) * 0.1;
    let rightArmAngle = -0.25 - Math.sin(t * 3.5) * 0.1;
    let isSixSeven = false;

    if (emoteObj && emoteObj.type) {
        const elapsed = now - emoteObj.start;
        if (elapsed < emoteObj.duration) {
            const p = elapsed / emoteObj.duration;
            if (emoteObj.type === 'flip') {
                jumpY = -Math.sin(p * Math.PI) * 55;
                rotAngle = p * Math.PI * 2;
            } else if (emoteObj.type === '67') {
                isSixSeven = true;
                const wave = Math.sin(p * Math.PI * 8);
                leftArmAngle = 2.3 + wave * 0.35;
                rightArmAngle = -2.3 + wave * 0.35;
                jumpY = -Math.abs(wave) * 8;
            } else if (emoteObj.type === 'dab') {
                leftArmAngle = 2.4;
                rightArmAngle = 1.9;
                rotAngle = -0.18;
            } else if (emoteObj.type === 'dance') {
                rotAngle = Math.sin(p * Math.PI * 6) * 0.22;
                jumpY = -Math.abs(Math.sin(p * Math.PI * 6)) * 14;
                leftArmAngle = 1.8 + Math.sin(p * Math.PI * 6) * 0.6;
                rightArmAngle = -1.8 + Math.sin(p * Math.PI * 6) * 0.6;
            }
        } else {
            emoteObj.type = null;
        }
    }

    ctx.save();
    ctx.translate(w / 2, h / 2 + 8);
    const baseScale = w / 235;
    ctx.scale(baseScale, baseScale);

    const shadowScale = Math.max(0.4, 1 + jumpY / 90);
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 84, 52 * shadowScale, 12 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, jumpY);
    ctx.rotate(rotAngle);
    ctx.scale(1 + breath, 1 - breath);

    const baseColor = COLORS[parts.color] || '#ff3d7f';
    const eyeCol = EYE_COLORS[parts.eyeColor] || '#00e5ff';

    if (equipped?.back || equipped?.set) {
        ctx.fillStyle = equipped.set === 'set_knight' ? '#ffd700' : (equipped.back === 'star_wings' ? '#ff6d00' : '#81c784');
        ctx.lineWidth = 3.5; ctx.strokeStyle = '#000';
        ctx.beginPath();
        ctx.ellipse(-56, -8, 30, 17, -0.45, 0, Math.PI * 2);
        ctx.ellipse(56, -8, 30, 17, 0.45, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
    }

    drawLegs(ctx, parts.legs, baseColor, !!equipped?.feet, !!equipped?.set, Math.sin(t * 4));

    if (parts.arms === 2) {
        for (let s of [-1, 1]) {
            ctx.save(); ctx.translate(s * 50, -10); ctx.rotate(s === -1 ? leftArmAngle : rightArmAngle);
            ctx.fillStyle = '#ff3d00'; ctx.lineWidth = 3; ctx.strokeStyle = '#000';
            ctx.beginPath(); ctx.arc(0, 26, 17, 0.3, Math.PI * 1.7); ctx.lineTo(0, 26); ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.restore();
        }
    } else if (parts.arms === 3) {
        for (let s of [-1, 1]) {
            ctx.save(); ctx.translate(s * 48, -14); ctx.rotate(s === -1 ? leftArmAngle : rightArmAngle);
            ctx.fillStyle = make3DGrad(ctx, 0, 20, 26, shadeColor(baseColor, 20));
            ctx.lineWidth = 3; ctx.strokeStyle = '#000';
            ctx.beginPath(); ctx.ellipse(0, 22, 13, 30, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.restore();
        }
    } else {
        drawHandWithFingers(ctx, -48, -12, leftArmAngle, baseColor, parts.arms === 1, false);
        drawHandWithFingers(ctx, 48, -12, rightArmAngle, baseColor, parts.arms === 1, true);
    }

    ctx.fillStyle = make3DGrad(ctx, 0, -40, 22, baseColor);
    ctx.lineWidth = 3.5; ctx.strokeStyle = '#000';
    if (parts.ears === 0) {
        ctx.beginPath();
        ctx.moveTo(-38, -32); ctx.lineTo(-56, -54); ctx.lineTo(-28, -46);
        ctx.moveTo(38, -32); ctx.lineTo(56, -54); ctx.lineTo(28, -46);
        ctx.fill(); ctx.stroke();
    } else if (parts.ears === 1) {
        ctx.beginPath();
        ctx.ellipse(-34, -64, 9, 28, -0.25, 0, Math.PI * 2);
        ctx.ellipse(34, -64, 9, 28, 0.25, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
    } else if (parts.ears === 2) {
        ctx.beginPath();
        ctx.arc(-42, -42, 15, 0, Math.PI * 2);
        ctx.arc(42, -42, 15, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
    } else {
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.ellipse(-52, -32, 18, 10, -0.3, 0, Math.PI * 2);
        ctx.ellipse(52, -32, 18, 10, 0.3, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
    }

    ctx.fillStyle = make3DGrad(ctx, 0, 0, 56, baseColor);
    ctx.lineWidth = 4; ctx.strokeStyle = '#000';
    ctx.beginPath();
    if (parts.body === 0) ctx.roundRect(-48, -48, 96, 96, 26);
    else if (parts.body === 1) ctx.arc(0, 0, 50, 0, Math.PI * 2);
    else if (parts.body === 2) {
        ctx.moveTo(0, -54);
        ctx.bezierCurveTo(36, -54, 58, 10, 48, 46);
        ctx.quadraticCurveTo(0, 56, -48, 46);
        ctx.bezierCurveTo(-58, 10, -36, -54, 0, -54);
    } else {
        ctx.moveTo(-54, -44); ctx.lineTo(54, -44); ctx.lineTo(38, 48); ctx.lineTo(-38, 48); ctx.closePath();
    }
    ctx.fill(); ctx.stroke();

    drawFurTexture(ctx, parts.fur, baseColor);

    if (equipped?.body || equipped?.set) {
        const armorCol = equipped.set === 'set_knight' ? '#ffd700' : (equipped.set === 'set_cyber' ? '#d500f9' : '#00e5ff');
        ctx.fillStyle = make3DGrad(ctx, 0, 18, 42, armorCol);
        ctx.beginPath(); ctx.roundRect(-38, -2, 76, 46, 12); ctx.fill(); ctx.stroke();
    }

    drawHorns(ctx, parts.horns);

    if (parts.eyes === 0) {
        drawEyeBall(ctx, -18, -20, 13, eyeCol, blink, false);
        drawEyeBall(ctx, 18, -20, 13, eyeCol, blink, false);
    } else if (parts.eyes === 1) {
        drawEyeBall(ctx, 0, -20, 19, eyeCol, blink, false);
    } else if (parts.eyes === 2) {
        drawEyeBall(ctx, -18, -18, 12, eyeCol, blink, true);
        drawEyeBall(ctx, 18, -18, 12, eyeCol, blink, true);
    } else {
        drawEyeBall(ctx, -20, -24, 10, eyeCol, blink, false);
        drawEyeBall(ctx, 20, -24, 10, eyeCol, blink, false);
        drawEyeBall(ctx, 0, -34, 8, eyeCol, blink, false);
        drawEyeBall(ctx, -24, 24, 9, eyeCol, blink, false);
        drawEyeBall(ctx, 24, 22, 9, eyeCol, blink, false);
    }

    ctx.fillStyle = '#21000b';
    ctx.beginPath(); ctx.roundRect(-18, 4, 36, 15, 7); ctx.fill(); ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#ff5252';
    ctx.beginPath(); ctx.ellipse(0, 14, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(-12, 4); ctx.lineTo(-9, 11); ctx.lineTo(-6, 4);
    ctx.moveTo(6, 4); ctx.lineTo(9, 11); ctx.lineTo(12, 4);
    ctx.fill();

    if (equipped?.head || equipped?.set) {
        ctx.fillStyle = make3DGrad(ctx, 0, -60, 28, '#ffd600');
        ctx.lineWidth = 3.5; ctx.strokeStyle = '#000';
        ctx.beginPath();
        ctx.moveTo(-30, -46); ctx.lineTo(-22, -74); ctx.lineTo(-8, -56);
        ctx.lineTo(0, -78); ctx.lineTo(8, -56); ctx.lineTo(22, -74); ctx.lineTo(30, -46);
        ctx.closePath(); ctx.fill(); ctx.stroke();
    }

    if (isSixSeven) {
        ctx.save();
        ctx.fillStyle = '#ffcc00';
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 4;
        ctx.font = '900 28px Rubik, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeText('6 - 7!', 0, -82);
        ctx.fillText('6 - 7!', 0, -82);
        ctx.restore();
    }

    ctx.restore();
}

function renderLoop(now) {
    if (document.getElementById('screen-creator').classList.contains('active')) {
        drawMonsterFrame('creator-canvas', state.parts, state.equipped, activeEmote, now);
    }
    if (document.getElementById('screen-lobby').classList.contains('active')) {
        drawMonsterFrame('lobby-canvas', state.parts, state.equipped, activeEmote, now);
    }
    if (document.getElementById('screen-battle').classList.contains('active') && enemyData) {
        drawMonsterFrame('p1-canvas', state.parts, state.equipped, activeEmote, now);
        drawMonsterFrame('p2-canvas', enemyData.parts, enemyData.equipped, enemyEmote, now);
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
    if (state.stars < item.price) { alert('Недостаточно Stars! Пополни баланс.'); return; }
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
    enemyData = {
        parts: {
            body: Math.floor(Math.random() * 4),
            fur: Math.floor(Math.random() * 4),
            color: Math.floor(Math.random() * 7),
            horns: Math.floor(Math.random() * 5),
            eyes: Math.floor(Math.random() * 4),
            eyeColor: Math.floor(Math.random() * 6),
            arms: Math.floor(Math.random() * 4),
            legs: Math.floor(Math.random() * 4),
            ears: Math.floor(Math.random() * 4)
        },
        equipped: { head: null, body: null, back: null, feet: null, set: null }
    };
    if (enemyBetItem) enemyData.equipped[enemyBetItem.slot] = enemyBetItem.id;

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
    setTimeout(() => { if(el) el.style.transform = 'scale(1)'; }, 90);
    arrowDeadline = performance.now() + arrowDuration;
}

function battleLoop(now) {
    if (!battleActive) return;
    const remaining = arrowDeadline - now;
    const pct = Math.max(0, (remaining / arrowDuration) * 100);
    document.getElementById('timer-fill').style.width = pct + '%';
    if (remaining <= 0) { registerPlayerMistake(); }
    else { animFrame = requestAnimationFrame(battleLoop); }
}

function registerPlayerMistake() {
    p1Errors++;
    updateHearts();
    if (p1Errors >= 3) { endBattle(false); }
    else { nextArrow(); animFrame = requestAnimationFrame(battleLoop); }
}

function handleSwipe(dir) {
    if (!battleActive) return;
    if (dir === currentDir) {
        triggerEmote('flip');
        const elapsedSec = (performance.now() - battleStartTime) / 1000;
        const enemyFailChance = Math.min(0.45, 0.12 + Math.floor(elapsedSec / 10) * 0.08);
        if (Math.random() < enemyFailChance) {
            p2Errors++;
            updateHearts();
            if (p2Errors >= 3) { endBattle(true); return; }
        } else {
            enemyEmote = { type: '67', start: performance.now(), duration: 600 };
        }
        nextArrow();
    } else { registerPlayerMistake(); }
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
            if (state.equipped[currentBet.item.slot] === currentBet.item.id) { state.equipped[currentBet.item.slot] = null; }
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
    if (Math.abs(dx) > Math.abs(dy)) { handleSwipe(dx > 0 ? 'RIGHT' : 'LEFT'); }
    else { handleSwipe(dy > 0 ? 'DOWN' : 'UP'); }
}, { passive: true });
document.addEventListener('keydown', e => {
    if (e.key === 'ArrowUp') handleSwipe('UP');
    if (e.key === 'ArrowDown') handleSwipe('DOWN');
    if (e.key === 'ArrowLeft') handleSwipe('LEFT');
    if (e.key === 'ArrowRight') handleSwipe('RIGHT');
});

if (state.created) { openScreen('screen-lobby'); }
