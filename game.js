const tg = window.Telegram?.WebApp;
if (tg) { tg.expand(); tg.ready(); }

const CATALOG = [
    { id: 'free_boots', name: 'Рваные кеды', slot: 'feet', price: 0, type: 'free', color: 0x8d6e63, icon: '👟' },
    { id: 'free_glasses', name: 'Бумажные очки', slot: 'head', price: 0, type: 'free', color: 0x4fc3f7, icon: '👓' },
    { id: 'free_bag', name: 'Старый рюкзак', slot: 'back', price: 0, type: 'free', color: 0x81c784, icon: '🎒' },
    { id: 'free_hat', name: 'Кепка новичка', slot: 'head', price: 0, type: 'free', color: 0xffb74d, icon: '🧢' },
    { id: 'free_wings', name: 'Картонные крылья', slot: 'back', price: 0, type: 'free', color: 0xe0e0e0, icon: '🪽' },
    { id: 'star_boots', name: 'Сапоги-скороходы', slot: 'feet', price: 10, type: 'star', color: 0xff5252, icon: '👢' },
    { id: 'star_greaves', name: 'Титановые поножи', slot: 'feet', price: 20, type: 'star', color: 0x90a4ae, icon: '🦿' },
    { id: 'star_armor', name: 'Кибер-броня', slot: 'body', price: 45, type: 'star', color: 0x00e5ff, icon: '🦺' },
    { id: 'star_wings', name: 'Огненные крылья', slot: 'back', price: 70, type: 'star', color: 0xff6d00, icon: '🔥' },
    { id: 'star_crown', name: 'Корона Чемпиона', slot: 'head', price: 100, type: 'star', color: 0xffd600, icon: '👑' },
    { id: 'set_knight', name: 'Сет: Золотой Рыцарь', slot: 'set', price: 200, type: 'set', color: 0xffd700, icon: '🛡️' },
    { id: 'set_cyber', name: 'Сет: Кибер-Демон', slot: 'set', price: 200, type: 'set', color: 0xd500f9, icon: '🤖' }
];

const LABELS = {
    body: ['Куб', 'Шар', 'Груша', 'Атлет'],
    fur: ['Медведь', 'Овца', 'Лиса', 'Птица (Перья)'],
    horns: ['Демон', 'Козлиные', 'Оленьи', 'Бараньи', 'Бычьи'],
    eyes: ['Обычные', 'Циклоп', 'Злые', '5 по телу'],
    arms: ['5 Пальцев', 'Лапа когти', 'Клешни', 'Крылья'],
    legs: ['Копыта', 'Кентавр', 'Кенгуру', 'Куриные'],
    ears: ['Острые', 'Зайца', 'Медведя', 'Крылышки']
};

const COLORS = [0xff4081, 0x00e5ff, 0x76ff03, 0xffea00, 0xd500f9, 0xff6e40, 0x8d6e63];
const EYE_COLORS = [0x00e5ff, 0xff1744, 0x76ff03, 0xffea00, 0xd500f9, 0x111111];

let state = JSON.parse(localStorage.getItem('monsterswipe_3d_v3')) || {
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
    localStorage.setItem('monsterswipe_3d_v3', JSON.stringify(state));
}

function getRequiredXp(lvl) {
    return 100 + (lvl - 1) * 50;
}

// --- 3D СЦЕНЫ (THREE.JS) ---
const scenes = {};

function init3DScene(containerId) {
    const container = document.getElementById(containerId);
    if (!container || typeof THREE === 'undefined') return null;
    if (scenes[containerId]) return scenes[containerId];

    const w = container.clientWidth || 240;
    const h = container.clientHeight || 240;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
    camera.position.set(0, 1.3, 4.6);
    camera.lookAt(0, 1.0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    container.appendChild(renderer.domElement);

    const amb = new THREE.AmbientLight(0xffffff, 0.75);
    scene.add(amb);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.9);
    dirLight.position.set(3, 6, 4);
    scene.add(dirLight);

    const backLight = new THREE.DirectionalLight(0x88aaff, 0.4);
    backLight.position.set(-3, 2, -4);
    scene.add(backLight);

    // Платформа под ногами
    const platGeo = new THREE.CylinderGeometry(1.15, 1.25, 0.14, 24);
    const platMat = new THREE.MeshStandardMaterial({ color: 0x1a0f3d, roughness: 0.4, metalness: 0.3 });
    const platform = new THREE.Mesh(platGeo, platMat);
    platform.position.y = -0.07;
    scene.add(platform);

    const ringGeo = new THREE.TorusGeometry(1.18, 0.04, 12, 32);
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xffcc00, emissive: 0x664400 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.01;
    scene.add(ring);

    const root = new THREE.Group();
    scene.add(root);

    const ctxObj = {
        containerId, scene, camera, renderer, root,
        rotY: 0, rotX: 0,
        isDragging: false, lastX: 0, lastY: 0,
        emote: null, emoteStart: 0,
        nextAutoEmote: performance.now() + 2500 + Math.random() * 2500,
        rig: {}
    };

    // Вращение пальцем / мышью на 360 градусов
    const dom = renderer.domElement;
    const onDown = (x, y) => { ctxObj.isDragging = true; ctxObj.lastX = x; ctxObj.lastY = y; };
    const onMove = (x, y) => {
        if (!ctxObj.isDragging) return;
        ctxObj.rotY += (x - ctxObj.lastX) * 0.015;
        ctxObj.rotX = Math.max(-0.4, Math.min(0.4, ctxObj.rotX + (y - ctxObj.lastY) * 0.01));
        ctxObj.lastX = x; ctxObj.lastY = y;
    };
    const onUp = () => { ctxObj.isDragging = false; };

    dom.addEventListener('mousedown', e => onDown(e.clientX, e.clientY));
    window.addEventListener('mousemove', e => onMove(e.clientX, e.clientY));
    window.addEventListener('mouseup', onUp);

    dom.addEventListener('touchstart', e => {
        if (e.touches.length === 1) onDown(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    dom.addEventListener('touchmove', e => {
        if (e.touches.length === 1) onMove(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    dom.addEventListener('touchend', onUp);

    scenes[containerId] = ctxObj;
    return ctxObj;
}

function build3DMonster(containerId, parts, equipped) {
    const ctxObj = init3DScene(containerId);
    if (!ctxObj) return;

    while (ctxObj.root.children.length > 0) {
        ctxObj.root.remove(ctxObj.root.children[0]);
    }

    const mainColor = COLORS[parts.color] || 0xff4081;
    const eyeHex = EYE_COLORS[parts.eyeColor] || 0x00e5ff;

    // Материал покрова (Медведь, Овца, Лиса, Птица)
    const roughMap = [0.75, 0.95, 0.5, 0.3];
    const bodyMat = new THREE.MeshStandardMaterial({
        color: mainColor,
        roughness: roughMap[parts.fur] || 0.7,
        metalness: parts.fur === 3 ? 0.25 : 0.05
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.4 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
    const hornMat = new THREE.MeshStandardMaterial({ color: 0xfff3b0, roughness: 0.35 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: eyeHex, emissive: eyeHex, emissiveIntensity: 0.35, roughness: 0.1 });

    const monsterPivot = new THREE.Group();
    ctxObj.root.add(monsterPivot);

    // 1. НОГИ (Копыта, Кентавр, Кенгуру, Куриные)
    const legsGroup = new THREE.Group();
    monsterPivot.add(legsGroup);

    const makeLeg = (x, z, type) => {
        const g = new THREE.Group();
        g.position.set(x, 0.55, z);
        if (type === 0 || type === 1) { // Копыта / Кентавр
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.45, 12), bodyMat);
            leg.position.y = -0.22;
            const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.14, 12), darkMat);
            hoof.position.y = -0.48;
            g.add(leg, hoof);
        } else if (type === 2) { // Кенгуру
            const thigh = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), bodyMat);
            thigh.scale.set(0.8, 1.4, 1.1);
            thigh.position.y = -0.2;
            const foot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.42), bodyMat);
            foot.position.set(0, -0.5, 0.12);
            g.add(thigh, foot);
        } else { // Куриные лапы
            const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.48, 8), new THREE.MeshStandardMaterial({ color: 0xffaa00 }));
            stick.position.y = -0.24;
            g.add(stick);
            [-0.25, 0, 0.25].forEach(ang => {
                const toe = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.22), new THREE.MeshStandardMaterial({ color: 0xffaa00 }));
                toe.position.set(Math.sin(ang) * 0.08, -0.5, 0.08);
                toe.rotation.y = ang;
                g.add(toe);
            });
        }
        if (equipped?.feet || equipped?.set) {
            const bootMat = new THREE.MeshStandardMaterial({ color: equipped.set ? 0xffd700 : 0xff3b5c, metalness: 0.6, roughness: 0.2 });
            const boot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.32), bootMat);
            boot.position.set(0, -0.46, 0.04);
            g.add(boot);
        }
        return g;
    };

    if (parts.legs === 1) { // Кентавр (4 ноги + круп)
        const croup = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.75), bodyMat);
        croup.position.set(0, 0.62, -0.25);
        legsGroup.add(croup);
        legsGroup.add(makeLeg(-0.22, 0.12, 1), makeLeg(0.22, 0.12, 1), makeLeg(-0.22, -0.52, 1), makeLeg(0.22, -0.52, 1));
    } else {
        legsGroup.add(makeLeg(-0.24, 0, parts.legs), makeLeg(0.24, 0, parts.legs));
    }

    // 2. ТУЛОВИЩЕ
    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, 1.08, parts.legs === 1 ? 0.12 : 0);
    monsterPivot.add(torsoGroup);

    let torsoGeo;
    if (parts.body === 0) torsoGeo = new THREE.BoxGeometry(0.95, 0.98, 0.85);
    else if (parts.body === 1) torsoGeo = new THREE.SphereGeometry(0.56, 20, 20);
    else if (parts.body === 2) torsoGeo = new THREE.ConeGeometry(0.62, 1.1, 18);
    else torsoGeo = new THREE.CylinderGeometry(0.56, 0.42, 1.05, 16);

    const torsoMesh = new THREE.Mesh(torsoGeo, bodyMat);
    torsoGroup.add(torsoMesh);

    // Детали покрова (кудри овцы / хвост лисы / перья птицы)
    if (parts.fur === 1) { // Овца (пушистые сферы)
        for (let i = 0; i < 14; i++) {
            const puff = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), whiteMat);
            const a = (i / 14) * Math.PI * 2;
            puff.position.set(Math.cos(a) * 0.46, (i % 3 - 1) * 0.25, Math.sin(a) * 0.42);
            torsoGroup.add(puff);
        }
    } else if (parts.fur === 2) { // Лиса (пышный хвост сзади)
        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.75, 12), bodyMat);
        tail.position.set(0, -0.2, -0.55);
        tail.rotation.x = -0.8;
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 12), whiteMat);
        tip.position.set(0, -0.38, -0.78);
        tip.rotation.x = -0.8;
        torsoGroup.add(tail, tip);
    } else if (parts.fur === 3) { // Птица (хохолок перьев)
        [-0.12, 0, 0.12].forEach((ox, idx) => {
            const f = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.32, 8), bodyMat);
            f.position.set(ox, 0.62, 0);
            f.rotation.z = -ox * 2;
            torsoGroup.add(f);
        });
    }

    // Броня на туловище
    if (equipped?.body || equipped?.set) {
        const armMat = new THREE.MeshStandardMaterial({
            color: equipped.set === 'set_knight' ? 0xffd700 : (equipped.set === 'set_cyber' ? 0xd500f9 : 0x00e5ff),
            metalness: 0.7, roughness: 0.2
        });
        const chest = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.55, 0.92), armMat);
        chest.position.y = -0.05;
        torsoGroup.add(chest);
    }

    // Крылья / Рюкзак на спине
    if (equipped?.back || equipped?.set) {
        const wingMat = new THREE.MeshStandardMaterial({
            color: equipped.set ? 0xffd700 : (equipped.back === 'star_wings' ? 0xff6d00 : 0x81c784),
            emissive: equipped.back === 'star_wings' ? 0xaa2200 : 0x000000
        });
        const wL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.32, 0.08), wingMat);
        wL.position.set(-0.55, 0.1, -0.45);
        wL.rotation.y = 0.4;
        const wR = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.32, 0.08), wingMat);
        wR.position.set(0.55, 0.1, -0.45);
        wR.rotation.y = -0.4;
        torsoGroup.add(wL, wR);
    }

    // 3. РОГА (Демон, Козлиные, Оленьи, Бараньи, Бычьи)
    const addHornSide = (side) => {
        const hg = new THREE.Group();
        hg.position.set(side * 0.32, 0.48, 0);
        if (parts.horns === 0) { // Демон
            const h = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.45, 10), hornMat);
            h.position.set(side * 0.08, 0.18, 0);
            h.rotation.z = -side * 0.35;
            hg.add(h);
        } else if (parts.horns === 1) { // Козлиные (назад)
            const h = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 0.52, 10), hornMat);
            h.position.set(side * 0.05, 0.2, -0.15);
            h.rotation.x = -0.65;
            hg.add(h);
        } else if (parts.horns === 2) { // Оленьи ветвистые
            const main = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.55, 8), hornMat);
            main.position.set(side * 0.1, 0.24, 0);
            main.rotation.z = -side * 0.3;
            const br1 = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.25, 8), hornMat);
            br1.position.set(side * 0.16, 0.32, 0.08);
            br1.rotation.x = 0.6;
            hg.add(main, br1);
        } else if (parts.horns === 3) { // Бараньи закрученные
            const torus = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.06, 10, 20, Math.PI * 1.4), hornMat);
            torus.position.set(side * 0.12, 0.05, 0);
            torus.rotation.y = Math.PI / 2;
            hg.add(torus);
        } else { // Бычьи в стороны
            const base = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.32, 10), hornMat);
            base.position.set(side * 0.16, 0.05, 0);
            base.rotation.z = -side * 1.2;
            const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.28, 10), hornMat);
            tip.position.set(side * 0.32, 0.18, 0.05);
            tip.rotation.z = -side * 0.2;
            hg.add(base, tip);
        }
        torsoGroup.add(hg);
    };
    addHornSide(-1);
    addHornSide(1);

    // 4. УШИ
    [-1, 1].forEach(side => {
        let ear;
        if (parts.ears === 0) ear = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.32, 8), bodyMat);
        else if (parts.ears === 1) ear = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.48, 10), bodyMat);
        else if (parts.ears === 2) ear = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), bodyMat);
        else ear = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.05), whiteMat);
        ear.position.set(side * 0.54, 0.32, 0);
        ear.rotation.z = -side * 0.5;
        torsoGroup.add(ear);
    });

    // 5. ГЛАЗА (Обычные, Циклоп, Злые, 5 по телу)
    const addEye = (x, y, z, r = 0.13) => {
        const eg = new THREE.Group();
        eg.position.set(x, y, z);
        const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 14), whiteMat);
        const iris = new THREE.Mesh(new THREE.SphereGeometry(r * 0.58, 12, 12), eyeMat);
        iris.position.z = r * 0.72;
        const pupil = new THREE.Mesh(new THREE.SphereGeometry(r * 0.3, 10, 10), darkMat);
        pupil.position.z = r * 0.92;
        eg.add(ball, iris, pupil);
        torsoGroup.add(eg);
        return eg;
    };

    if (parts.eyes === 0) {
        addEye(-0.2, 0.22, 0.44, 0.14);
        addEye(0.2, 0.22, 0.44, 0.14);
    } else if (parts.eyes === 1) {
        addEye(0, 0.24, 0.46, 0.21);
    } else if (parts.eyes === 2) {
        addEye(-0.2, 0.2, 0.44, 0.13);
        addEye(0.2, 0.2, 0.44, 0.13);
        const browL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.08), darkMat);
        browL.position.set(-0.2, 0.33, 0.48); browL.rotation.z = -0.35;
        const browR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.08), darkMat);
        browR.position.set(0.2, 0.33, 0.48); browR.rotation.z = 0.35;
        torsoGroup.add(browL, browR);
    } else { // 5 глаз по телу
        addEye(-0.24, 0.28, 0.43, 0.11);
        addEye(0.24, 0.28, 0.43, 0.11);
        addEye(0, 0.05, 0.48, 0.13);
        addEye(-0.28, -0.22, 0.42, 0.1);
        addEye(0.26, -0.25, 0.42, 0.1);
    }

    // Рот и клыки
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.08), darkMat);
    mouth.position.set(0, -0.08, 0.45);
    torsoGroup.add(mouth);
    [-0.11, 0.11].forEach(fx => {
        const fang = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.09, 6), whiteMat);
        fang.position.set(fx, -0.05, 0.48);
        fang.rotation.x = Math.PI;
        torsoGroup.add(fang);
    });

    // Корона / Шлем
    if (equipped?.head || equipped?.set) {
        const crownMat = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.8, roughness: 0.15 });
        const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.24, 8), crownMat);
        crown.position.set(0, 0.58, 0);
        torsoGroup.add(crown);
    }

    // 6. РУКИ / ЛАПЫ С 5 ПАЛЬЦАМИ
    const buildArm = (side) => {
        const armPivot = new THREE.Group();
        armPivot.position.set(side * 0.58, 0.22, 0);

        const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.48, 10), bodyMat);
        limb.position.y = -0.22;
        armPivot.add(limb);

        const handGroup = new THREE.Group();
        handGroup.position.set(0, -0.48, 0);
        armPivot.add(handGroup);

        if (parts.arms === 0 || parts.arms === 1) { // 5 пальцев или когтистая лапа
            const palm = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 12), bodyMat);
            handGroup.add(palm);
            for (let f = 0; f < 5; f++) {
                const ang = (f - 2) * 0.32;
                const finger = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.02, 0.14, 6), bodyMat);
                finger.position.set(Math.sin(ang) * 0.11, -0.11, Math.cos(ang) * 0.04);
                finger.rotation.z = -ang;
                handGroup.add(finger);
                if (parts.arms === 1) { // Когти
                    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.07, 6), whiteMat);
                    claw.position.set(Math.sin(ang) * 0.13, -0.19, Math.cos(ang) * 0.04);
                    claw.rotation.x = Math.PI;
                    handGroup.add(claw);
                }
            }
        } else if (parts.arms === 2) { // Клешни
            const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.12), bodyMat);
            c1.position.set(-0.07, -0.1, 0); c1.rotation.z = -0.3;
            const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.12), bodyMat);
            c2.position.set(0.07, -0.1, 0); c2.rotation.z = 0.3;
            handGroup.add(c1, c2);
        } else { // Крылья-руки
            const wing = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.32), bodyMat);
            wing.position.set(side * 0.08, -0.18, 0);
            wing.rotation.z = side * 0.35;
            handGroup.add(wing);
        }

        torsoGroup.add(armPivot);
        return armPivot;
    };

    const armL = buildArm(-1);
    const armR = buildArm(1);

    ctxObj.rig = { monsterPivot, torsoGroup, armL, armR, legsGroup };
}

function triggerEmote(type) {
    const now = performance.now();
    Object.values(scenes).forEach(ctxObj => {
        ctxObj.emote = type;
        ctxObj.emoteStart = now;
    });
}

function animate3DAll(now) {
    requestAnimationFrame(animate3DAll);
    const t = now * 0.001;

    Object.values(scenes).forEach(ctxObj => {
        if (!ctxObj.rig.monsterPivot) return;
        const { monsterPivot, torsoGroup, armL, armR } = ctxObj.rig;

        // Автоматический запуск случайного движения
        if (!ctxObj.emote && now >= ctxObj.nextAutoEmote) {
            const list = ['flip', '67', 'dab', 'dance', 'jump'];
            ctxObj.emote = list[Math.floor(Math.random() * list.length)];
            ctxObj.emoteStart = now;
            ctxObj.nextAutoEmote = now + 3500 + Math.random() * 3000;
        }

        // Базовое дыхание
        const breath = Math.sin(t * 3.2) * 0.04;
        torsoGroup.scale.set(1 + breath, 1 - breath * 0.8, 1 + breath);
        monsterPivot.position.set(0, 0, 0);
        monsterPivot.rotation.set(0, 0, 0);
        armL.rotation.set(0, 0, -0.15 + Math.sin(t * 2.5) * 0.08);
        armR.rotation.set(0, 0, 0.15 - Math.sin(t * 2.5) * 0.08);

        // Выполнение активного жеста / трюка
        if (ctxObj.emote) {
            const dt = (now - ctxObj.emoteStart) / 1000;
            if (ctxObj.emote === 'flip') { // Сальто
                if (dt < 0.85) {
                    const p = dt / 0.85;
                    monsterPivot.position.y = Math.sin(p * Math.PI) * 1.1;
                    monsterPivot.rotation.x = -p * Math.PI * 2;
                } else ctxObj.emote = null;
            } else if (ctxObj.emote === '67') { // Жест Сикс Севен (качели руками вверх-вниз)
                if (dt < 1.6) {
                    const wave = Math.sin(dt * 12);
                    armL.rotation.x = -1.4 + wave * 0.45;
                    armR.rotation.x = -1.4 - wave * 0.45;
                    monsterPivot.rotation.z = wave * 0.12;
                } else ctxObj.emote = null;
            } else if (ctxObj.emote === 'dab') { // Дэб
                if (dt < 1.2) {
                    armL.rotation.z = -2.2;
                    armR.rotation.x = -1.5;
                    armR.rotation.z = -0.8;
                    torsoGroup.rotation.y = 0.35;
                } else {
                    torsoGroup.rotation.y = 0;
                    ctxObj.emote = null;
                }
            } else if (ctxObj.emote === 'dance') { // Танец
                if (dt < 1.8) {
                    monsterPivot.position.y = Math.abs(Math.sin(dt * 10)) * 0.25;
                    monsterPivot.rotation.z = Math.sin(dt * 8) * 0.22;
                    armL.rotation.z = -2.4 + Math.sin(dt * 10) * 0.5;
                    armR.rotation.z = 2.4 - Math.sin(dt * 10) * 0.5;
                } else ctxObj.emote = null;
            } else if (ctxObj.emote === 'jump') { // Прыжок
                if (dt < 0.6) {
                    monsterPivot.position.y = Math.sin((dt / 0.6) * Math.PI) * 0.65;
                } else ctxObj.emote = null;
            }
        }

        ctxObj.root.rotation.y = ctxObj.rotY;
        ctxObj.root.rotation.x = ctxObj.rotX;
        ctxObj.renderer.render(ctxObj.scene, ctxObj.camera);
    });
}
requestAnimationFrame(animate3DAll);

// --- НАВИГАЦИЯ И UI ---
function openScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');
    if (id === 'screen-lobby') updateLobby();
    if (id === 'screen-creator') {
        setTimeout(() => build3DMonster('creator-3d', state.parts, state.equipped), 50);
    }
}

function goToCreator() {
    const val = document.getElementById('monster-name-input').value.trim();
    if (!val) { alert('Введи имя своего монстра!'); return; }
    state.name = val;
    document.getElementById('creator-name-label').innerText = state.name;
    openScreen('screen-creator');
    updateCreatorLabels();
}

function cyclePart(part) {
    const limits = { body: 4, fur: 4, color: 7, horns: 5, eyes: 4, eyeColor: 6, arms: 4, legs: 4, ears: 4 };
    state.parts[part] = (state.parts[part] + 1) % limits[part];
    updateCreatorLabels();
    build3DMonster('creator-3d', state.parts, state.equipped);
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
    build3DMonster('creator-3d', state.parts, state.equipped);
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

function updateLobby() {
    document.getElementById('lobby-name').innerText = state.name;
    document.getElementById('lobby-lvl').innerText = state.level;
    document.getElementById('lobby-stars').innerText = state.stars;
    document.getElementById('inv-count').innerText = state.inventory.length;
    const reqXp = getRequiredXp(state.level);
    const pct = Math.min(100, Math.floor((state.xp / reqXp) * 100));
    document.getElementById('lobby-xp-fill').style.width = pct + '%';
    document.getElementById('lobby-xp-text').innerText = `${state.xp} / ${reqXp}`;
    setTimeout(() => build3DMonster('lobby-3d', state.parts, state.equipped), 50);
}

// --- ИНВЕНТАРЬ И МАГАЗИН ---
function openInventory() {
    const list = document.getElementById('inventory-list');
    list.innerHTML = '';
    if (state.inventory.length === 0) {
        list.innerHTML = '<div style="text-align:center; color:#ccc; margin-top:30px;">Вещей пока нет. Выиграй бой на опыт!</div>';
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
    if (state.equipped[slot] === itemId) state.equipped[slot] = null;
    else {
        if (slot === 'set') state.equipped = { head: null, body: null, back: null, feet: null, set: itemId };
        else { state.equipped.set = null; state.equipped[slot] = itemId; }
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
    if (state.stars < item.price) { alert('Недостаточно Stars!'); return; }
    state.stars -= item.price;
    state.inventory.push({ uid: Date.now(), itemId: item.id });
    saveState();
    document.getElementById('shop-stars').innerText = state.stars;
    alert(`Куплено: ${item.name}!`);
}

// --- СТАВКИ И PvP-БИТВА ---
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

let p1Errors = 0, p2Errors = 0, battleActive = false, currentDir = 'UP';
let battleStartTime = 0, arrowDeadline = 0, arrowDuration = 1800, animFrame = null;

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
        color: Math.floor(Math.random() * 7),
        horns: Math.floor(Math.random() * 5),
        eyes: Math.floor(Math.random() * 4),
        eyeColor: Math.floor(Math.random() * 6),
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
        build3DMonster('p1-3d', state.parts, state.equipped);
        build3DMonster('p2-3d', enemyParts, enemyEq);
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
    document.getElementById('battle-speed').innerText = (1 + speedTier * 0.25).toFixed(2) + 'x';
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
    document.getElementById('timer-fill').style.width = Math.max(0, (remaining / arrowDuration) * 100) + '%';
    if (remaining <= 0) registerPlayerMistake();
    else animFrame = requestAnimationFrame(battleLoop);
}

function registerPlayerMistake() {
    p1Errors++;
    updateHearts();
    if (p1Errors >= 3) endBattle(false);
    else { nextArrow(); animFrame = requestAnimationFrame(battleLoop); }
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
            if (p2Errors >= 3) { endBattle(true); return; }
        }
        nextArrow();
    } else registerPlayerMistake();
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
            if (state.equipped[currentBet.item.slot] === currentBet.item.id) state.equipped[currentBet.item.slot] = null;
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
    if (Math.abs(dx) > Math.abs(dy)) handleSwipe(dx > 0 ? 'RIGHT' : 'LEFT');
    else handleSwipe(dy > 0 ? 'DOWN' : 'UP');
}, { passive: true });

document.addEventListener('keydown', e => {
    if (e.key === 'ArrowUp') handleSwipe('UP');
    if (e.key === 'ArrowDown') handleSwipe('DOWN');
    if (e.key === 'ArrowLeft') handleSwipe('LEFT');
    if (e.key === 'ArrowRight') handleSwipe('RIGHT');
});

if (state.created) openScreen('screen-lobby');
