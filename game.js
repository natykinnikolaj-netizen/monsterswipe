const tg = window.Telegram?.WebApp;
if (tg) { tg.expand(); tg.ready(); }

const CATALOG = [
    { id: 'free_boots', name: 'Рваные кеды', slot: 'feet', price: 0, type: 'free', color: 0x8d6e63, icon: '👟' },
    { id: 'free_glasses', name: 'Бумажные очки', slot: 'head', price: 0, type: 'free', color: 0x4fc3f7, icon: '👓' },
    { id: 'free_bag', name: 'Старый рюкзак', slot: 'back', price: 0, type: 'free', color: 0x81c784, icon: '🎒' },
    { id: 'free_hat', name: 'Кепка новичка', slot: 'head', price: 0, type: 'free', color: 0xffb74d, icon: '🧢' },
    { id: 'free_wings', name: 'Картонные крылья', slot: 'back', price: 0, type: 'free', color: 0xe0e0e0, icon: '🪽' },
    { id: 'star_boots', name: 'Сапоги-скороходы', slot: 'feet', price: 10, type: 'star', color: 0xff5252, icon: '👢' },
    { id: 'star_greaves', name: 'Титановые поножи', slot: 'feet', price: 25, type: 'star', color: 0x90a4ae, icon: '🦿' },
    { id: 'star_armor', name: 'Кибер-броня', slot: 'body', price: 50, type: 'star', color: 0x00e5ff, icon: '🦺' },
    { id: 'star_wings', name: 'Огненные крылья', slot: 'back', price: 75, type: 'star', color: 0xff6d00, icon: '🔥' },
    { id: 'star_crown', name: 'Корона Чемпиона', slot: 'head', price: 100, type: 'star', color: 0xffd600, icon: '👑' },
    { id: 'set_knight', name: 'Сет: Золотой Рыцарь', slot: 'set', price: 200, type: 'set', color: 0xffd700, icon: '🛡️' },
    { id: 'set_cyber', name: 'Сет: Кибер-Демон', slot: 'set', price: 200, type: 'set', color: 0xd500f9, icon: '🤖' }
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

const COLORS = [0xff4081, 0x00e5ff, 0x76ff03, 0xffea00, 0xd500f9, 0xff6e40, 0x8d6e63];
const EYE_COLORS = [0x00e5ff, 0xff1744, 0x76ff03, 0xffea00, 0xd500f9, 0x111111];

let state = JSON.parse(localStorage.getItem('monsterswipe_3d_v5')) || {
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
    localStorage.setItem('monsterswipe_3d_v5', JSON.stringify(state));
}

function getRequiredXp(lvl) {
    return 100 + (lvl - 1) * 50;
}

const scenes = {};

function init3DView(containerId, parts, equipped, interactive = true) {
    const container = document.getElementById(containerId);
    if (!container || typeof THREE === 'undefined') return;

    if (scenes[containerId]) {
        scenes[containerId].dispose();
    }

    const w = Math.max(container.clientWidth || 220, 120);
    const h = Math.max(container.clientHeight || 220, 120);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
    camera.position.set(0, 0.4, 5.2);
    camera.lookAt(0, 0.1, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(0xffffff, 0.65);
    scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.9);
    dirLight.position.set(3, 5, 4);
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(0x88ccff, 0.45);
    rimLight.position.set(-4, 2, -3);
    scene.add(rimLight);

    const root = new THREE.Group();
    scene.add(root);

    const floorGeo = new THREE.CylinderGeometry(1.35, 1.45, 0.12, 32);
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x110826, roughness: 0.7 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.y = -1.45;
    root.add(floor);

    const monsterData = build3DMonster(parts, equipped);
    root.add(monsterData.group);

    let rotY = 0;
    let rotX = 0;
    let isDragging = false;
    let prevX = 0;
    let prevY = 0;

    if (interactive) {
        const dom = renderer.domElement;
        dom.style.touchAction = 'none';
        dom.addEventListener('pointerdown', (e) => {
            isDragging = true;
            prevX = e.clientX;
            prevY = e.clientY;
        });
        window.addEventListener('pointermove', (e) => {
            if (!isDragging) return;
            const dx = e.clientX - prevX;
            const dy = e.clientY - prevY;
            rotY += dx * 0.015;
            rotX = Math.max(-0.5, Math.min(0.6, rotX + dy * 0.01));
            prevX = e.clientX;
            prevY = e.clientY;
        });
        window.addEventListener('pointerup', () => {
            isDragging = false;
        });
    }

    let animState = {
        emote: null,
        emoteTime: 0,
        nextAutoTime: performance.now() + 2800
    };

    const viewObj = {
        trigger(type) {
            animState.emote = type;
            animState.emoteTime = performance.now();
        },
        updateParts(newParts, newEq) {
            root.remove(monsterData.group);
            const rebuilt = build3DMonster(newParts, newEq);
            Object.assign(monsterData, rebuilt);
            root.add(monsterData.group);
        },
        active: true,
        dispose() {
            this.active = false;
            renderer.dispose();
        }
    };

    scenes[containerId] = viewObj;

    function animate(now) {
        if (!viewObj.active) return;
        requestAnimationFrame(animate);

        const cw = container.clientWidth;
        const ch = container.clientHeight;
        if (cw > 0 && ch > 0 && (renderer.domElement.width !== Math.floor(cw * renderer.getPixelRatio()) || renderer.domElement.height !== Math.floor(ch * renderer.getPixelRatio()))) {
            camera.aspect = cw / ch;
            camera.updateProjectionMatrix();
            renderer.setSize(cw, ch);
        }

        const t = now * 0.003;
        const m = monsterData;

        // Автоматические случайные движения
        if (interactive && !animState.emote && now > animState.nextAutoTime) {
            const tricks = ['flip', '67', 'dab', 'dance', 'jump'];
            animState.emote = tricks[Math.floor(Math.random() * tricks.length)];
            animState.emoteTime = now;
            animState.nextAutoTime = now + 3800 + Math.random() * 2500;
        }

        // Базовое дыхание и покачивание
        m.bodyMesh.scale.set(1 + Math.sin(t * 2) * 0.03, 1 + Math.cos(t * 2) * 0.03, 1 + Math.sin(t * 2) * 0.03);
        m.group.position.y = Math.abs(Math.sin(t)) * 0.06;
        m.group.rotation.set(0, 0, 0);
        m.leftArm.rotation.set(0, 0, 0.25 + Math.sin(t) * 0.1);
        m.rightArm.rotation.set(0, 0, -0.25 - Math.sin(t) * 0.1);
        m.leftArm.position.y = 0.25;
        m.rightArm.position.y = 0.25;

        if (animState.emote) {
            const dt = (now - animState.emoteTime) / 1000;
            if (dt > 1.3) {
                animState.emote = null;
            } else if (animState.emote === 'flip') {
                const p = dt / 1.3;
                m.group.position.y = Math.sin(p * Math.PI) * 1.1;
                m.group.rotation.x = -p * Math.PI * 2;
            } else if (animState.emote === '67') {
                // Жест 6-7 (поочередное взвешивание ладонями вверх-вниз)
                const wave = Math.sin(dt * 14);
                m.leftArm.rotation.z = 1.2;
                m.rightArm.rotation.z = -1.2;
                m.leftArm.position.y = 0.35 + wave * 0.22;
                m.rightArm.position.y = 0.35 - wave * 0.22;
                m.group.rotation.z = wave * 0.08;
            } else if (animState.emote === 'dab') {
                m.leftArm.rotation.z = 2.4;
                m.rightArm.rotation.z = -2.2;
                m.rightArm.rotation.x = -0.8;
                m.group.rotation.y = -0.35;
                m.group.rotation.x = 0.2;
            } else if (animState.emote === 'dance') {
                m.group.rotation.y = Math.sin(dt * 10) * 0.5;
                m.group.position.y = Math.abs(Math.sin(dt * 12)) * 0.25;
                m.leftArm.rotation.z = 1.8 + Math.sin(dt * 12) * 0.5;
                m.rightArm.rotation.z = -1.8 + Math.cos(dt * 12) * 0.5;
            } else if (animState.emote === 'jump') {
                m.group.position.y = Math.sin((dt / 1.3) * Math.PI) * 0.7;
            }
        }

        root.rotation.y = rotY;
        root.rotation.x = rotX;

        renderer.render(scene, camera);
    }

    requestAnimationFrame(animate);
}

function build3DMonster(parts, equipped) {
    const group = new THREE.Group();
    const mainColor = COLORS[parts.color] || 0xff4081;
    const eyeCol = EYE_COLORS[parts.eyeColor] || 0x00e5ff;

    const matMain = new THREE.MeshStandardMaterial({
        color: mainColor,
        roughness: parts.fur === 1 ? 0.9 : 0.45,
        metalness: 0.1
    });
    const matDark = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.5 });
    const matWhite = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
    const matHorn = new THREE.MeshStandardMaterial({ color: 0xffe082, roughness: 0.35 });
    const matGold = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.75, roughness: 0.2 });

    // Туловище
    let bodyGeo;
    if (parts.body === 0) bodyGeo = new THREE.BoxGeometry(1.35, 1.45, 1.15);
    else if (parts.body === 1) bodyGeo = new THREE.SphereGeometry(0.85, 24, 24);
    else if (parts.body === 2) bodyGeo = new THREE.CylinderGeometry(0.55, 0.92, 1.5, 20);
    else bodyGeo = new THREE.CylinderGeometry(0.85, 0.6, 1.5, 16);

    const bodyMesh = new THREE.Mesh(bodyGeo, matMain);
    bodyMesh.position.y = 0.15;
    group.add(bodyMesh);

    // Покров (медведь/овца/лиса/перья)
    if (parts.fur === 1) { // Овца (кудри)
        for (let i = 0; i < 14; i++) {
            const puff = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), matWhite);
            const ang = (i / 14) * Math.PI * 2;
            puff.position.set(Math.cos(ang) * 0.68, 0.15 + Math.sin(i * 2) * 0.45, Math.sin(ang) * 0.58);
            bodyMesh.add(puff);
        }
    } else if (parts.fur === 2) { // Лиса (пышный хвост с белым кончиком)
        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.1, 14), matMain);
        tail.position.set(0, -0.25, -0.8);
        tail.rotation.x = -0.9;
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.45, 14), matWhite);
        tip.position.y = 0.4;
        tail.add(tip);
        bodyMesh.add(tail);
    } else if (parts.fur === 3) { // Птица (перья на груди и спине)
        for (let i = -2; i <= 2; i++) {
            const feather = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.5, 8), matMain);
            feather.position.set(i * 0.22, -0.5, 0.55);
            feather.rotation.x = 2.7;
            bodyMesh.add(feather);
        }
    }

    // Броня на грудь
    if (equipped?.body || equipped?.set) {
        const armorMat = equipped.set === 'set_knight' ? matGold : new THREE.MeshStandardMaterial({ color: 0x00e5ff, metalness: 0.6, roughness: 0.25 });
        const armor = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.9, 1.24), armorMat);
        armor.position.y = 0.05;
        bodyMesh.add(armor);
    }

    // Крылья / Рюкзак
    if (equipped?.back || equipped?.set) {
        const wingMat = equipped.set === 'set_knight' ? matGold : new THREE.MeshStandardMaterial({ color: 0xff6d00, emissive: 0x441100 });
        const wL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.12), wingMat);
        wL.position.set(-0.9, 0.3, -0.55);
        wL.rotation.y = 0.4;
        const wR = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.12), wingMat);
        wR.position.set(0.9, 0.3, -0.55);
        wR.rotation.y = -0.4;
        bodyMesh.add(wL, wR);
    }

    // Рога (5 видов)
    const hornType = parts.horns;
    [-1, 1].forEach(side => {
        const hGroup = new THREE.Group();
        hGroup.position.set(side * 0.42, 0.85, 0);
        if (hornType === 0) { // Демон
            const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.65, 12), matHorn);
            c1.rotation.z = -side * 0.45;
            hGroup.add(c1);
        } else if (hornType === 1) { // Козлиные
            const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 0.8, 10), matHorn);
            c1.rotation.x = -0.5;
            c1.rotation.z = -side * 0.2;
            hGroup.add(c1);
        } else if (hornType === 2) { // Оленьи ветвистые
            const main = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.9, 8), matHorn);
            main.rotation.z = -side * 0.35;
            const br1 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.4, 8), matHorn);
            br1.position.set(side * 0.15, 0.15, 0);
            br1.rotation.z = -side * 0.9;
            hGroup.add(main, br1);
        } else if (hornType === 3) { // Бараньи
            const torus = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.08, 10, 18, Math.PI * 1.4), matHorn);
            torus.rotation.y = Math.PI / 2;
            hGroup.add(torus);
        } else { // Бычьи
            const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.7, 12), matHorn);
            c1.rotation.z = -side * 1.25;
            c1.position.x = side * 0.2;
            hGroup.add(c1);
        }
        bodyMesh.add(hGroup);
    });

    // Уши
    [-1, 1].forEach(side => {
        let earGeo;
        if (parts.ears === 0) earGeo = new THREE.ConeGeometry(0.15, 0.45, 8);
        else if (parts.ears === 1) earGeo = new THREE.CylinderGeometry(0.08, 0.12, 0.75, 10);
        else if (parts.ears === 2) earGeo = new THREE.SphereGeometry(0.22, 12, 12);
        else earGeo = new THREE.BoxGeometry(0.35, 0.2, 0.08);
        const ear = new THREE.Mesh(earGeo, matMain);
        ear.position.set(side * 0.68, 0.65, 0);
        ear.rotation.z = -side * 0.4;
        bodyMesh.add(ear);
    });

    // Глаза (включая 5 глаз по телу)
    const matIris = new THREE.MeshStandardMaterial({ color: eyeCol, roughness: 0.2 });
    function makeEye(scale = 1) {
        const eg = new THREE.Group();
        const white = new THREE.Mesh(new THREE.SphereGeometry(0.18 * scale, 14, 14), matWhite);
        const iris = new THREE.Mesh(new THREE.SphereGeometry(0.11 * scale, 12, 12), matIris);
        iris.position.z = 0.11 * scale;
        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.06 * scale, 10, 10), matDark);
        pupil.position.z = 0.16 * scale;
        eg.add(white, iris, pupil);
        return eg;
    }

    if (parts.eyes === 0) { // Обычные 2
        const e1 = makeEye(1); e1.position.set(-0.28, 0.42, 0.56);
        const e2 = makeEye(1); e2.position.set(0.28, 0.42, 0.56);
        bodyMesh.add(e1, e2);
    } else if (parts.eyes === 1) { // Циклоп
        const e1 = makeEye(1.45); e1.position.set(0, 0.45, 0.58);
        bodyMesh.add(e1);
    } else if (parts.eyes === 2) { // Злые
        const e1 = makeEye(0.95); e1.position.set(-0.28, 0.4, 0.56);
        const e2 = makeEye(0.95); e2.position.set(0.28, 0.4, 0.56);
        const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.07, 0.1), matDark);
        b1.position.set(-0.28, 0.56, 0.65); b1.rotation.z = -0.3;
        const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.07, 0.1), matDark);
        b2.position.set(0.28, 0.56, 0.65); b2.rotation.z = 0.3;
        bodyMesh.add(e1, e2, b1, b2);
    } else { // 5 глаз раскиданных по телу
        const coords = [
            [-0.32, 0.52, 0.56, 0.85],
            [0.34, 0.45, 0.56, 0.95],
            [0, 0.18, 0.6, 0.75],
            [-0.42, -0.15, 0.56, 0.8],
            [0.38, -0.25, 0.56, 0.7]
        ];
        coords.forEach(c => {
            const e = makeEye(c[3]);
            e.position.set(c[0], c[1], c[2]);
            bodyMesh.add(e);
        });
    }

    // Рот с клыками
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.12), matDark);
    mouth.position.set(0, 0.02, 0.58);
    const fang1 = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 6), matWhite);
    fang1.position.set(-0.16, 0.04, 0.04); fang1.rotation.x = Math.PI;
    const fang2 = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 6), matWhite);
    fang2.position.set(0.16, 0.04, 0.04); fang2.rotation.x = Math.PI;
    mouth.add(fang1, fang2);
    bodyMesh.add(mouth);

    // Корона / Шапка
    if (equipped?.head || equipped?.set) {
        const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.35, 0.32, 8), matGold);
        crown.position.set(0, 0.92, 0);
        bodyMesh.add(crown);
    }

    // Руки и лапы с 5 пальцами
    function buildArm(side) {
        const armGroup = new THREE.Group();
        armGroup.position.set(side * 0.85, 0.25, 0);
        const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.13, 0.75, 12), matMain);
        limb.position.y = -0.3;
        armGroup.add(limb);

        const palm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.16), matMain);
        palm.position.y = -0.7;
        armGroup.add(palm);

        // 5 пальцев (или когтей)
        const fingerMat = parts.arms === 1 ? matDark : matMain;
        for (let f = -2; f <= 2; f++) {
            const finger = new THREE.Mesh(
                parts.arms === 1 ? new THREE.ConeGeometry(0.035, 0.2, 6) : new THREE.CylinderGeometry(0.025, 0.03, 0.18, 8),
                fingerMat
            );
            finger.position.set(f * 0.055, -0.86, 0);
            if (parts.arms === 1) finger.rotation.x = Math.PI;
            armGroup.add(finger);
        }
        return armGroup;
    }

    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);
    group.add(leftArm, rightArm);

    // Ноги (Копыта, Кентавр, Кенгуру, Куриные)
    const legType = parts.legs;
    const footMat = (equipped?.feet || equipped?.set) ? matGold : matDark;

    if (legType === 1) { // Кентавр (4 ноги и вытянутый круп)
        const horseBody = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 1.4), matMain);
        horseBody.position.set(0, -0.55, -0.35);
        group.add(horseBody);
        [[-0.38, 0.15], [0.38, 0.15], [-0.38, -0.85], [0.38, -0.85]].forEach(pos => {
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.75, 10), matMain);
            leg.position.set(pos[0], -1.05, pos[1]);
            const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.16, 10), footMat);
            hoof.position.y = -0.38;
            leg.add(hoof);
            group.add(leg);
        });
    } else if (legType === 2) { // Кенгуру (мощные ступни и хвост-опора)
        [-0.36, 0.36].forEach(x => {
            const thigh = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 12), matMain);
            thigh.position.set(x, -0.75, 0);
            const longFoot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.65), footMat);
            longFoot.position.set(x, -1.32, 0.18);
            group.add(thigh, longFoot);
        });
    } else if (legType === 3) { // Куриные лапки
        const matBeak = new THREE.MeshStandardMaterial({ color: 0xff9800, roughness: 0.4 });
        [-0.34, 0.34].forEach(x => {
            const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 8), matBeak);
            stick.position.set(x, -1.0, 0);
            [-0.3, 0, 0.3].forEach(ang => {
                const toe = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.35, 6), matBeak);
                toe.position.set(0, -0.4, 0.12);
                toe.rotation.x = Math.PI / 2;
                toe.rotation.z = ang;
                stick.add(toe);
            });
            group.add(stick);
        });
    } else { // Копыта (2 ноги)
        [-0.36, 0.36].forEach(x => {
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.8, 12), matMain);
            leg.position.set(x, -0.95, 0);
            const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.22, 12), footMat);
            hoof.position.y = -0.42;
            leg.add(hoof);
            group.add(leg);
        });
    }

    return { group, bodyMesh, leftArm, rightArm };
}

function triggerEmote(type) {
    Object.values(scenes).forEach(s => {
        if (s && s.active) s.trigger(type);
    });
}

function openScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');
    if (id === 'screen-creator') {
        updateCreatorLabels();
        setTimeout(() => init3DView('creator-3d', state.parts, state.equipped, true), 50);
    }
    if (id === 'screen-lobby') {
        updateLobby();
    }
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
    const maxMap = { body: 4, fur: 4, color: COLORS.length, horns: 5, eyes: 4, eyeColor: EYE_COLORS.length, arms: 4, legs: 4, ears: 4 };
    state.parts[part] = (state.parts[part] + 1) % maxMap[part];
    updateCreatorLabels();
    if (scenes['creator-3d']) {
        scenes['creator-3d'].updateParts(state.parts, state.equipped);
    }
}

function randomizeMonster() {
    state.parts = {
        body: Math.floor(Math.random() * 4),
        fur: Math.floor(Math.random() * 4),
        color: Math.floor(Math.random() * COLORS.length),
        horns: Math.floor(Math.random() * 5),
        eyes: Math.floor(Math.random() * 4),
        eyeColor: Math.floor(Math.random() * EYE_COLORS.length),
        arms: Math.floor(Math.random() * 4),
        legs: Math.floor(Math.random() * 4),
        ears: Math.floor(Math.random() * 4)
    };
    updateCreatorLabels();
    if (scenes['creator-3d']) {
        scenes['creator-3d'].updateParts(state.parts, state.equipped);
    }
}

function updateCreatorLabels() {
    document.getElementById('val-body').innerText = LABELS.body[state.parts.body];
    document.getElementById('val-fur').innerText = LABELS.fur[state.parts.fur];
    document.getElementById('val-color').innerText = `${state.parts.color + 1}/${COLORS.length}`;
    document.getElementById('val-horns').innerText = LABELS.horns[state.parts.horns];
    document.getElementById('val-eyes').innerText = LABELS.eyes[state.parts.eyes];
    document.getElementById('val-eyeColor').innerText = `${state.parts.eyeColor + 1}/${EYE_COLORS.length}`;
    document.getElementById('val-arms').innerText = LABELS.arms[state.parts.arms];
    document.getElementById('val-legs').innerText = LABELS.legs[state.parts.legs];
    document.getElementById('val-ears').innerText = LABELS.ears[state.parts.ears];
}

function finishCreation() {
    state.created = true;
    saveState();
    openScreen('screen-lobby');
}

function updateLobby() {
    document.getElementById('lobby-name').innerText = state.name;
    document.getElementById('lobby-lvl').innerText = state.level;
    document.getElementById('lobby-stars').innerText = state.stars;
    document.getElementById('inv-count').innerText = state.inventory.length;
    const reqXp = getRequiredXp(state.level);
    const pct = Math.min(100, Math.floor((state.xp / reqXp) * 100));
    document.getElementById('lobby-xp-fill').style.width = pct + '%';
    document.getElementById('lobby-xp-text').innerText = `${state.xp} / ${reqXp}`;
    setTimeout(() => init3DView('lobby-3d', state.parts, state.equipped, true), 50);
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
    const enemyParts = {
        body: Math.floor(Math.random() * 4),
        fur: Math.floor(Math.random() * 4),
        color: Math.floor(Math.random() * COLORS.length),
        horns: Math.floor(Math.random() * 5),
        eyes: Math.floor(Math.random() * 4),
        eyeColor: Math.floor(Math.random() * EYE_COLORS.length),
        arms: Math.floor(Math.random() * 4),
        legs: Math.floor(Math.random() * 4),
        ears: Math.floor(Math.random() * 4)
    };
    const enemyEq = { head: null, body: null, back: null, feet: null, set: null };
    if (enemyBetItem) enemyEq[enemyBetItem.slot] = enemyBetItem.id;

    document.getElementById('p1-name').innerText = state.name;
    document.getElementById('p2-name').innerText = enemyNames[Math.floor(Math.random() * enemyNames.length)];

    p1Errors = 0;
    p2Errors = 0;
    updateHearts();

    openScreen('screen-battle');
    setTimeout(() => {
        init3DView('p1-3d', state.parts, state.equipped, false);
        init3DView('p2-3d', enemyParts, enemyEq, false);
    }, 50);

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
        if (scenes['p1-3d']) scenes['p1-3d'].trigger('jump');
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
