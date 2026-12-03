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

const BODY_NAMES = ['Медведь', 'Человек', 'Эльф', 'Гоблин', 'Гном', 'Орк', 'Лис'];
const FUR_NAMES = ['Мех', 'Кудри', 'Лисий', 'Перья'];
const HORN_NAMES = ['Демон', 'Козёл', 'Олень', 'Баран', 'Бык', 'Нет'];
const EYE_NAMES = ['Обычные', 'Хищные', 'Циклоп', '5 Глаз'];
const MOUTH_NAMES = ['Человек', 'Вампир', 'Пасть', 'Клюв'];
const ARM_NAMES = ['5 Пальцев', 'Когти', 'Клешни', 'Крылья'];
const LEG_NAMES = ['Обычные', 'Копыта', 'Кентавр', 'Кенгуру', 'Куриные'];
const EAR_NAMES = ['Острые', 'Круглые', 'Длинные', 'Нет'];

const BODY_COLORS = [0xff4081, 0x00b0ff, 0x76ff03, 0xff9100, 0xd500f9, 0x8d6e63, 0x00bfa5];
const EYE_COLORS = [0x00e5ff, 0xff1744, 0xffea00, 0x76ff03, 0xd500f9, 0x111111];

let state = JSON.parse(localStorage.getItem('monsterswipe_3d_v8')) || {
    created: false,
    name: 'Монстр',
    level: 1,
    xp: 0,
    stars: 250,
    parts: { body: 0, fur: 0, color: 0, horns: 0, eyes: 0, eyeColor: 0, mouth: 0, arms: 0, legs: 0, ears: 0 },
    inventory: [ { uid: 1, itemId: 'free_hat' }, { uid: 2, itemId: 'free_boots' } ],
    equipped: { head: null, body: null, back: null, feet: null, set: null }
};

function saveState() { localStorage.setItem('monsterswipe_3d_v8', JSON.stringify(state)); }
function getRequiredXp(lvl) { return 100 + (lvl - 1) * 50; }

function createToonGradient() {
    const data = new Uint8Array([90, 175, 255]);
    const tex = new THREE.DataTexture(data, 3, 1, THREE.LuminanceFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    return tex;
}
const TOON_GRADIENT = createToonGradient();

function createBumpTexture(furType) {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 180; i++) {
        const x = Math.random() * 64;
        const y = Math.random() * 64;
        ctx.fillStyle = Math.random() > 0.5 ? '#b5b5b5' : '#4a4a4a';
        if (furType === 1) { ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill(); }
        else if (furType === 3) { ctx.fillRect(x, y, 3, 9); }
        else { ctx.fillRect(x, y, 2, 5); }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    return tex;
}

function buildMonsterRig(parts, equipped) {
    const root = new THREE.Group();
    const baseColor = BODY_COLORS[parts.color] || 0xff4081;
    const eyeHex = EYE_COLORS[parts.eyeColor] || 0x00e5ff;

    const skinMat = new THREE.MeshToonMaterial({
        color: baseColor,
        gradientMap: TOON_GRADIENT,
        bumpMap: createBumpTexture(parts.fur),
        bumpScale: 0.04
    });
    const darkSkinMat = new THREE.MeshToonMaterial({
        color: new THREE.Color(baseColor).multiplyScalar(0.75),
        gradientMap: TOON_GRADIENT
    });
    const outlineMat = new THREE.MeshBasicMaterial({ color: 0x0b061a, side: THREE.BackSide });

    function addToonMesh(parent, geo, mat, pos, rot, scale, addOutline = true) {
        const m = new THREE.Mesh(geo, mat);
        if (pos) m.position.set(pos[0], pos[1], pos[2]);
        if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
        if (scale) m.scale.set(scale[0], scale[1], scale[2]);
        m.castShadow = true;
        m.receiveShadow = true;
        if (addOutline) {
            const out = new THREE.Mesh(geo, outlineMat);
            out.scale.set(1.06, 1.06, 1.06);
            m.add(out);
        }
        parent.add(m);
        return m;
    }

    const profiles = [
        { tw: 0.92, th: 0.95, headS: 0.62, armLen: 0.45, legLen: 0.42 },
        { tw: 0.68, th: 0.92, headS: 0.56, armLen: 0.48, legLen: 0.50 },
        { tw: 0.60, th: 0.98, headS: 0.54, armLen: 0.50, legLen: 0.54 },
        { tw: 0.56, th: 0.72, headS: 0.66, armLen: 0.48, legLen: 0.38 },
        { tw: 0.82, th: 0.72, headS: 0.64, armLen: 0.40, legLen: 0.34 },
        { tw: 0.98, th: 0.96, headS: 0.58, armLen: 0.52, legLen: 0.46 },
        { tw: 0.64, th: 0.88, headS: 0.56, armLen: 0.46, legLen: 0.48 }
    ];
    const p = profiles[parts.body] || profiles[0];

    const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(1.15, 1.25, 0.14, 28),
        new THREE.MeshToonMaterial({ color: 0x1a103d, gradientMap: TOON_GRADIENT })
    );
    pad.position.y = -1.25;
    pad.receiveShadow = true;
    root.add(pad);

    const bodyPivot = new THREE.Group();
    bodyPivot.position.y = -0.15;
    root.add(bodyPivot);

    addToonMesh(bodyPivot, new THREE.SphereGeometry(0.65, 24, 20), skinMat, [0, 0.15, 0], [0, 0, 0], [p.tw, p.th, p.tw * 0.82]);
    addToonMesh(bodyPivot, new THREE.SphereGeometry(0.54, 20, 16), skinMat, [0, -0.32, 0], [0, 0, 0], [p.tw * 0.92, 0.55, p.tw * 0.78]);
    addToonMesh(bodyPivot, new THREE.CylinderGeometry(0.28, 0.38, 0.35, 16), skinMat, [0, 0.68, 0]);

    if (equipped?.body || equipped?.set) {
        const armorCol = equipped.set === 'set_knight' ? 0xffd700 : (equipped.set === 'set_cyber' ? 0xd500f9 : 0x00e5ff);
        const armorMat = new THREE.MeshStandardMaterial({ color: armorCol, metalness: 0.65, roughness: 0.25 });
        addToonMesh(bodyPivot, new THREE.CylinderGeometry(p.tw * 0.64, p.tw * 0.54, 0.78, 18), armorMat, [0, 0.1, 0], [0, 0, 0], [1, 1, 0.85]);
    }

    if (equipped?.back || equipped?.set) {
        const backMat = new THREE.MeshToonMaterial({ color: equipped.set ? 0xffd700 : 0xff6d00, gradientMap: TOON_GRADIENT });
        addToonMesh(bodyPivot, new THREE.BoxGeometry(0.85, 0.55, 0.22), backMat, [0, 0.2, -p.tw * 0.55]);
    }

    if (parts.body === 6) {
        const tailGroup = new THREE.Group();
        tailGroup.position.set(0, -0.35, -p.tw * 0.45);
        addToonMesh(tailGroup, new THREE.SphereGeometry(0.32, 16, 14), skinMat, [0, 0.15, -0.35], [0.5, 0, 0], [0.85, 0.85, 1.7]);
        const whiteMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: TOON_GRADIENT });
        addToonMesh(tailGroup, new THREE.SphereGeometry(0.22, 14, 12), whiteMat, [0, 0.28, -0.68], [0.5, 0, 0], [0.8, 0.8, 1.2]);
        bodyPivot.add(tailGroup);
    }

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.02, 0);
    bodyPivot.add(headGroup);
    addToonMesh(headGroup, new THREE.SphereGeometry(p.headS, 24, 20), skinMat, [0, 0, 0], [0, 0, 0], [1.05, 0.96, 0.98]);

    if (parts.body === 0 || parts.body === 6) {
        addToonMesh(headGroup, new THREE.SphereGeometry(p.headS * 0.48, 16, 14), darkSkinMat, [0, -0.08, p.headS * 0.82], [0, 0, 0], [1.0, 0.78, 1.15]);
        const noseMat = new THREE.MeshToonMaterial({ color: 0x111111, gradientMap: TOON_GRADIENT });
        addToonMesh(headGroup, new THREE.SphereGeometry(0.08, 12, 10), noseMat, [0, -0.02, p.headS * 1.32], [0, 0, 0], [1.2, 0.85, 1]);
    }

    const earGeo = parts.ears === 1 ? new THREE.SphereGeometry(0.18, 14, 12) : new THREE.ConeGeometry(0.15, parts.ears === 2 ? 0.55 : 0.34, 14);
    if (parts.ears !== 3) {
        addToonMesh(headGroup, earGeo, skinMat, [-p.headS * 0.88, p.headS * 0.58, 0], [0, 0, 0.48]);
        addToonMesh(headGroup, earGeo, skinMat, [p.headS * 0.88, p.headS * 0.58, 0], [0, 0, -0.48]);
    }

    const hornMat = new THREE.MeshToonMaterial({ color: 0xfff3c4, gradientMap: TOON_GRADIENT });
    if (parts.horns !== 5) {
        [-1, 1].forEach(side => {
            const hBase = new THREE.Group();
            hBase.position.set(side * p.headS * 0.52, p.headS * 0.75, 0.05);
            if (parts.horns === 0) {
                addToonMesh(hBase, new THREE.ConeGeometry(0.11, 0.48, 14), hornMat, [side * 0.06, 0.2, 0.05], [0.25, 0, -side * 0.35]);
            } else if (parts.horns === 1) {
                addToonMesh(hBase, new THREE.ConeGeometry(0.08, 0.56, 12), hornMat, [side * 0.04, 0.25, -0.1], [-0.45, 0, -side * 0.15]);
            } else if (parts.horns === 2) {
                addToonMesh(hBase, new THREE.CylinderGeometry(0.04, 0.06, 0.58, 10), hornMat, [side * 0.12, 0.26, 0], [0, 0, -side * 0.35]);
                addToonMesh(hBase, new THREE.CylinderGeometry(0.03, 0.04, 0.26, 8), hornMat, [side * 0.22, 0.32, 0.08], [0.4, 0, -side * 0.8]);
            } else if (parts.horns === 3) {
                addToonMesh(hBase, new THREE.TorusGeometry(0.18, 0.07, 10, 18, Math.PI * 1.4), hornMat, [side * 0.16, 0.05, 0], [0, side * 1.3, 0]);
            } else if (parts.horns === 4) {
addToonMesh(hBase, new THREE.ConeGeometry(0.1, 0.46, 14), hornMat, [side * 0.22, 0.12, 0.1], [0.3, 0, -side * 1.1]);
}
headGroup.add(hBase);
});
}
const scleraMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: TOON_GRADIENT });
const irisMat = new THREE.MeshBasicMaterial({ color: eyeHex });
const pupilMat = new THREE.MeshBasicMaterial({ color: 0x050505 });
function makeEye(parent, x, y, z, r) {
const eg = new THREE.Group();
eg.position.set(x, y, z);
addToonMesh(eg, new THREE.SphereGeometry(r, 16, 14), scleraMat, [0, 0, 0]);
const iris = new THREE.Mesh(new THREE.SphereGeometry(r * 0.62, 12, 10), irisMat);
iris.position.z = r * 0.55;
eg.add(iris);
const pupil = new THREE.Mesh(new THREE.SphereGeometry(r * 0.34, 10, 8), pupilMat);
pupil.position.z = r * 0.82;
eg.add(pupil);
parent.add(eg);
}
const fZ = p.headS * 0.88;
if (parts.eyes === 2) {
makeEye(headGroup, 0, 0.12, fZ + 0.04, 0.18);
} else {
makeEye(headGroup, -0.2, 0.12, fZ, 0.13);
makeEye(headGroup, 0.2, 0.12, fZ, 0.13);
if (parts.eyes === 1) {
const browMat = new THREE.MeshToonMaterial({ color: 0x111111, gradientMap: TOON_GRADIENT });
addToonMesh(headGroup, new THREE.BoxGeometry(0.24, 0.05, 0.08), browMat, [-0.2, 0.26, fZ + 0.08], [0, 0, -0.32]);
addToonMesh(headGroup, new THREE.BoxGeometry(0.24, 0.05, 0.08), browMat, [0.2, 0.26, fZ + 0.08], [0, 0, 0.32]);
}
if (parts.eyes === 3) {
makeEye(headGroup, 0, 0.34, fZ - 0.04, 0.10);
makeEye(bodyPivot, -0.22, 0.24, p.tw * 0.52, 0.11);
makeEye(bodyPivot, 0.22, -0.05, p.tw * 0.52, 0.11);
}
}
const mZ = (parts.body === 0 || parts.body === 6) ? p.headS * 1.24 : p.headS * 0.92;
const mY = -0.16;
const lipMat = new THREE.MeshToonMaterial({ color: 0x880e4f, gradientMap: TOON_GRADIENT });
const toothMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const beakMat = new THREE.MeshToonMaterial({ color: 0xffb300, gradientMap: TOON_GRADIENT });
if (parts.mouth === 0) {
addToonMesh(headGroup, new THREE.BoxGeometry(0.26, 0.08, 0.08), lipMat, [0, mY, mZ]);
addToonMesh(headGroup, new THREE.BoxGeometry(0.20, 0.03, 0.09), toothMat, [0, mY, mZ + 0.01], [0, 0, 0], [1, 1, 1], false);
} else if (parts.mouth === 1) {
addToonMesh(headGroup, new THREE.BoxGeometry(0.28, 0.09, 0.08), lipMat, [0, mY, mZ]);
addToonMesh(headGroup, new THREE.ConeGeometry(0.032, 0.12, 8), toothMat, [-0.08, mY - 0.06, mZ + 0.03], [Math.PI, 0, 0], [1, 1, 1], false);
addToonMesh(headGroup, new THREE.ConeGeometry(0.032, 0.12, 8), toothMat, [0.08, mY - 0.06, mZ + 0.03], [Math.PI, 0, 0], [1, 1, 1], false);
} else if (parts.mouth === 2) {
const cavityMat = new THREE.MeshBasicMaterial({ color: 0x3e0014 });
addToonMesh(headGroup, new THREE.SphereGeometry(0.16, 14, 12), cavityMat, [0, mY - 0.02, mZ - 0.02], [0, 0, 0], [1.2, 0.95, 0.8]);
const tongueMat = new THREE.MeshToonMaterial({ color: 0xff5252, gradientMap: TOON_GRADIENT });
addToonMesh(headGroup, new THREE.SphereGeometry(0.09, 10, 8), tongueMat, [0, mY - 0.08, mZ + 0.03], [0, 0, 0], [1.1, 0.5, 1.1], false);
addToonMesh(headGroup, new THREE.ConeGeometry(0.03, 0.09, 8), toothMat, [-0.09, mY + 0.04, mZ + 0.05], [Math.PI, 0, 0], [1, 1, 1], false);
addToonMesh(headGroup, new THREE.ConeGeometry(0.03, 0.09, 8), toothMat, [0.09, mY + 0.04, mZ + 0.05], [Math.PI, 0, 0], [1, 1, 1], false);
} else if (parts.mouth === 3) {
addToonMesh(headGroup, new THREE.ConeGeometry(0.14, 0.34, 14), beakMat, [0, mY + 0.03, mZ + 0.12], [Math.PI / 2, 0, 0]);
addToonMesh(headGroup, new THREE.ConeGeometry(0.10, 0.24, 12), beakMat, [0, mY - 0.05, mZ + 0.08], [Math.PI / 2 + 0.15, 0, 0]);
}
if (parts.body === 4) {
const beardMat = new THREE.MeshToonMaterial({ color: 0xf5f5f5, gradientMap: TOON_GRADIENT });
addToonMesh(headGroup, new THREE.SphereGeometry(0.12, 12, 10), beardMat, [-0.14, mY + 0.10, mZ + 0.02], [0, 0, 0.35], [1.4, 0.55, 0.7]);
addToonMesh(headGroup, new THREE.SphereGeometry(0.12, 12, 10), beardMat, [0.14, mY + 0.10, mZ + 0.02], [0, 0, -0.35], [1.4, 0.55, 0.7]);
addToonMesh(headGroup, new THREE.ConeGeometry(0.32, 0.62, 16), beardMat, [0, mY - 0.38, mZ - 0.06], [Math.PI, 0, 0], [1.1, 1, 0.65]);
}
        if (equipped?.head || equipped?.set) {
        const hatMat = new THREE.MeshStandardMaterial({ color: 0xffd600, metalness: 0.7, roughness: 0.2 });
        addToonMesh(headGroup, new THREE.CylinderGeometry(0.28, 0.22, 0.22, 12), hatMat, [0, p.headS * 0.96, 0]);
    }

    const arms = [];
    [-1, 1].forEach(side => {
        const shoulder = new THREE.Group();
        shoulder.position.set(side * (p.tw * 0.62), 0.44, 0);
        bodyPivot.add(shoulder);

        addToonMesh(shoulder, new THREE.SphereGeometry(0.21, 16, 14), skinMat, [0, 0, 0]);
        addToonMesh(shoulder, new THREE.CylinderGeometry(0.15, 0.13, p.armLen, 14), skinMat, [0, -p.armLen * 0.5, 0]);

        const elbow = new THREE.Group();
        elbow.position.set(0, -p.armLen, 0);
        shoulder.add(elbow);

        addToonMesh(elbow, new THREE.SphereGeometry(0.14, 14, 12), skinMat, [0, 0, 0]);
        addToonMesh(elbow, new THREE.CylinderGeometry(0.13, 0.11, p.armLen * 0.9, 14), skinMat, [0, -p.armLen * 0.45, 0]);

        const handGroup = new THREE.Group();
        handGroup.position.set(0, -p.armLen * 0.92, 0);
        elbow.add(handGroup);

        if (parts.arms === 2) {
            const clawMat = new THREE.MeshToonMaterial({ color: 0xff3d00, gradientMap: TOON_GRADIENT });
            addToonMesh(handGroup, new THREE.SphereGeometry(0.18, 12, 10), clawMat, [0, -0.08, 0], [0, 0, 0], [0.8, 1.3, 1.2]);
        } else if (parts.arms === 3) {
            addToonMesh(handGroup, new THREE.BoxGeometry(0.08, 0.42, 0.28), darkSkinMat, [side * 0.05, -0.15, -0.05]);
        } else {
            addToonMesh(handGroup, new THREE.SphereGeometry(0.14, 14, 12), skinMat, [0, -0.06, 0], [0, 0, 0], [1.1, 0.9, 0.8]);
            const fingerMat = parts.arms === 1 ? new THREE.MeshBasicMaterial({ color: 0x111111 }) : skinMat;
            for (let f = -2; f <= 2; f++) {
                addToonMesh(handGroup, new THREE.CylinderGeometry(0.02, 0.016, 0.13, 8), fingerMat, [f * 0.045, -0.16, 0.03], [0.2, 0, f * 0.12], [1, 1, 1], false);
            }
        }
        arms.push({ side, shoulder, elbow });
    });

    const legs = [];
    const isCentaur = parts.legs === 2;
    if (isCentaur) {
        addToonMesh(bodyPivot, new THREE.SphereGeometry(0.55, 18, 14), darkSkinMat, [0, -0.45, -0.42], [0, 0, 0], [0.95, 0.72, 1.65]);
    }
    const zOffsets = isCentaur ? [0.22, -0.85] :;
    zOffsets.forEach(zPos => {
        [-1, 1].forEach(side => {
            const hip = new THREE.Group();
            hip.position.set(side * (p.tw * 0.34), -0.42, zPos);
            bodyPivot.add(hip);

            addToonMesh(hip, new THREE.SphereGeometry(0.19, 14, 12), skinMat, [0, 0, 0]);
            addToonMesh(hip, new THREE.CylinderGeometry(0.16, 0.13, p.legLen, 14), skinMat, [0, -p.legLen * 0.5, 0]);

            const knee = new THREE.Group();
            knee.position.set(0, -p.legLen, 0);
            hip.add(knee);

            addToonMesh(knee, new THREE.SphereGeometry(0.14, 14, 12), skinMat, [0, 0, 0]);
            addToonMesh(knee, new THREE.CylinderGeometry(0.13, 0.11, p.legLen * 0.9, 14), skinMat, [0, -p.legLen * 0.45, 0]);

            const footY = -p.legLen * 0.92;
            if (equipped?.feet || equipped?.set) {
                const bootMat = new THREE.MeshStandardMaterial({ color: equipped.set ? 0xffd700 : 0xff5252, metalness: 0.5, roughness: 0.3 });
                addToonMesh(knee, new THREE.BoxGeometry(0.24, 0.18, 0.36), bootMat, [0, footY - 0.05, 0.06]);
            } else if (parts.legs === 1 || isCentaur) {
                const hoofMat = new THREE.MeshToonMaterial({ color: 0x212121, gradientMap: TOON_GRADIENT });
                addToonMesh(knee, new THREE.CylinderGeometry(0.12, 0.15, 0.16, 12), hoofMat, [0, footY - 0.05, 0.02]);
            } else {
                addToonMesh(knee, new THREE.SphereGeometry(0.15, 14, 12), skinMat, [0, footY - 0.04, 0.08], [0, 0, 0], [1.0, 0.65, 1.5]);
            }
            legs.push({ side, hip, knee });
        });
    });

    return { root, bodyPivot, headGroup, arms, legs };
}

const scenes = {};
let activeEmote = null;
let emoteTimer = 0;

function triggerEmote(name) {
    activeEmote = name;
    emoteTimer = 2.6;
}

function init3DStage(containerId, isBattle = false) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const oldCanvas = container.querySelector('canvas');
    if (oldCanvas) oldCanvas.remove();

    const w = container.clientWidth || 260;
    const h = container.clientHeight || 220;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
    camera.position.set(0, 0.25, isBattle ? 4.3 : 3.9);
    camera.lookAt(0, 0.05, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    container.appendChild(renderer.domElement);

    const hemi = new THREE.HemisphereLight(0xffffff, 0x2b1d5e, 0.85);
    scene.add(hemi);
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.9);
    dirLight.position.set(3, 5, 4);
    dirLight.castShadow = true;
    scene.add(dirLight);
    const rimLight = new THREE.DirectionalLight(0x00e5ff, 0.55);
    rimLight.position.set(-3, 2, -4);
    scene.add(rimLight);

    const stateObj = {
        container, scene, camera, renderer,
        rig: null, rotY: 0, rotX: 0, isDragging: false, prevX: 0, prevY: 0,
        nextAutoEmote: performance.now() + 3000
    };

    if (!isBattle) {
        const dom = renderer.domElement;
        dom.addEventListener('pointerdown', e => {
            stateObj.isDragging = true;
            stateObj.prevX = e.clientX;
            stateObj.prevY = e.clientY;
        });
        window.addEventListener('pointermove', e => {
            if (!stateObj.isDragging) return;
            stateObj.rotY += (e.clientX - stateObj.prevX) * 0.015;
            stateObj.rotX = Math.max(-0.4, Math.min(0.4, stateObj.rotX + (e.clientY - stateObj.prevY) * 0.01));
            stateObj.prevX = e.clientX;
            stateObj.prevY = e.clientY;
        });
        window.addEventListener('pointerup', () => { stateObj.isDragging = false; });
    }

    scenes[containerId] = stateObj;
    return stateObj;
}

function setStageMonster(containerId, parts, equipped, isBattle = false) {
    let st = scenes[containerId];
    if (!st) st = init3DStage(containerId, isBattle);
    if (!st) return;

    const w = st.container.clientWidth || 260;
    const h = st.container.clientHeight || 220;
    st.camera.aspect = w / h;
    st.camera.updateProjectionMatrix();
    st.renderer.setSize(w, h);

    if (st.rig) st.scene.remove(st.rig.root);
    st.rig = buildMonsterRig(parts, equipped);
    st.scene.add(st.rig.root);
}

let lastFrameTime = performance.now();
function animate3D(now) {
    requestAnimationFrame(animate3D);
    const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
    lastFrameTime = now;
    const t = now * 0.001;

    if (emoteTimer > 0) {
        emoteTimer -= dt;
        if (emoteTimer <= 0) activeEmote = null;
    }

    Object.entries(scenes).forEach(([id, st]) => {
        if (!st.rig || st.container.offsetParent === null) return;

        if (!id.includes('p1') && !id.includes('p2') && now > st.nextAutoEmote && !activeEmote) {
            const list = ['67', 'flip', 'dab', 'dance'];
            triggerEmote(list[Math.floor(Math.random() * list.length)]);
            st.nextAutoEmote = now + 4500 + Math.random() * 2500;
        }

        const r = st.rig;
        r.root.rotation.y = st.rotY;
        r.root.rotation.x = st.rotX;

        r.bodyPivot.position.y = -0.15 + Math.sin(t * 3.2) * 0.035;
        r.bodyPivot.rotation.set(0, 0, 0);
        r.headGroup.rotation.set(Math.sin(t * 2) * 0.06, Math.cos(t * 1.5) * 0.1, 0);

        r.arms.forEach(a => {
            a.shoulder.rotation.set(0, 0, a.side * 0.22 + Math.sin(t * 3.2) * 0.05);
            a.elbow.rotation.set(-0.25, 0, 0);
        });
        r.legs.forEach(l => {
            l.hip.rotation.set(0, 0, 0);
            l.knee.rotation.set(0, 0, 0);
        });

        if (activeEmote === '67') {
            const bounce = Math.abs(Math.sin(t * 8));
            r.bodyPivot.position.y = -0.18 - bounce * 0.08;
            r.legs.forEach(l => {
                l.hip.rotation.x = -0.25 * bounce;
                l.knee.rotation.x = 0.5 * bounce;
            });
            r.arms.forEach(a => {
                const phase = a.side === -1 ? Math.sin(t * 9) : -Math.sin(t * 9);
                a.shoulder.rotation.set(-0.35 + phase * 0.28, -a.side * 0.25, a.side * 0.28);
                a.elbow.rotation.set(-1.35 + phase * 0.22, 0, 0);
            });
        } else if (activeEmote === 'flip') {
            const prog = 1 - (emoteTimer / 2.6);
            r.bodyPivot.position.y = -0.15 + Math.sin(prog * Math.PI) * 1.15;
            r.bodyPivot.rotation.x = -prog * Math.PI * 2;
        } else if (activeEmote === 'dab') {
            r.headGroup.rotation.set(0.35, 0.4, -0.2);
            r.arms.forEach(a => {
                if (a.side === -1) {
                    a.shoulder.rotation.set(-1.2, 0.8, -0.5);
                    a.elbow.rotation.set(-1.4, 0, 0);
                } else {
                    a.shoulder.rotation.set(0, 0, 2.3);
                    a.elbow.rotation.set(0, 0, 0);
                }
            });
        } else if (activeEmote === 'dance') {
            r.bodyPivot.rotation.z = Math.sin(t * 8) * 0.16;
            r.arms.forEach(a => {
                a.shoulder.rotation.set(0, 0, a.side * (1.8 + Math.sin(t * 10 + a.side) * 0.5));
                a.elbow.rotation.set(-0.7, 0, 0);
            });
            r.legs.forEach(l => {
                l.hip.rotation.x = Math.sin(t * 8 + l.side) * 0.35;
                l.knee.rotation.x = Math.max(0, Math.sin(t * 8 + l.side) * 0.6);
            });
        }

st.renderer.render(st.scene, st.camera);
});
}
requestAnimationFrame(animate3D);
function openScreen(id) {
document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
document.getElementById(id).classList.add('active');
if (id === 'screen-lobby') updateLobby();
if (id === 'screen-creator') {
updateCreatorLabels();
setTimeout(() => setStageMonster('creator-3d', state.parts, state.equipped), 30);
}
}
function goToCreator() {
const val = document.getElementById('monster-name-input').value.trim();
if (!val) { alert('Введи имя своего монстра!'); return; }
state.name = val;
document.getElementById('creator-name-label').innerText = state.name;
openScreen('screen-creator');
}
function cyclePart(part) {
const limits = {
body: BODY_NAMES.length, fur: FUR_NAMES.length, color: BODY_COLORS.length,
horns: HORN_NAMES.length, eyes: EYE_NAMES.length, eyeColor: EYE_COLORS.length,
mouth: MOUTH_NAMES.length, arms: ARM_NAMES.length, legs: LEG_NAMES.length, ears: EAR_NAMES.length
};
state.parts[part] = ((state.parts[part] || 0) + 1) % limits[part];
updateCreatorLabels();
setStageMonster('creator-3d', state.parts, state.equipped);
}
function randomizeMonster() {
state.parts = {
body: Math.floor(Math.random() * BODY_NAMES.length),
fur: Math.floor(Math.random() * FUR_NAMES.length),
color: Math.floor(Math.random() * BODY_COLORS.length),
horns: Math.floor(Math.random() * HORN_NAMES.length),
eyes: Math.floor(Math.random() * EYE_NAMES.length),
eyeColor: Math.floor(Math.random() * EYE_COLORS.length),
mouth: Math.floor(Math.random() * MOUTH_NAMES.length),
arms: Math.floor(Math.random() * ARM_NAMES.length),
legs: Math.floor(Math.random() * LEG_NAMES.length),
ears: Math.floor(Math.random() * EAR_NAMES.length)
};
updateCreatorLabels();
setStageMonster('creator-3d', state.parts, state.equipped);
triggerEmote('flip');
}
function updateCreatorLabels() {
document.getElementById('val-body').innerText = BODY_NAMES[state.parts.body] || 'Медведь';
document.getElementById('val-fur').innerText = FUR_NAMES[state.parts.fur] || 'Мех';
document.getElementById('val-color').innerText = ${(state.parts.color || 0) + 1}/${BODY_COLORS.length};
document.getElementById('val-horns').innerText = HORN_NAMES[state.parts.horns] || 'Демон';
document.getElementById('val-eyes').innerText = EYE_NAMES[state.parts.eyes] || 'Обычные';
document.getElementById('val-eyeColor').innerText = ${(state.parts.eyeColor || 0) + 1}/${EYE_COLORS.length};
document.getElementById('val-mouth').innerText = MOUTH_NAMES[state.parts.mouth || 0];
document.getElementById('val-arms').innerText = ARM_NAMES[state.parts.arms] || '5 Пальцев';
document.getElementById('val-legs').innerText = LEG_NAMES[state.parts.legs] || 'Обычные';
document.getElementById('val-ears').innerText = EAR_NAMES[state.parts.ears] || 'Острые';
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
document.getElementById('lobby-xp-fill').style.width = Math.min(100, Math.floor((state.xp / reqXp) * 100)) + '%';
document.getElementById('lobby-xp-text').innerText = ${state.xp} / ${reqXp};
setTimeout(() => setStageMonster('lobby-3d', state.parts, state.equipped), 30);
}
function openInventory() {
const list = document.getElementById('inventory-list');
list.innerHTML = '';
if (state.inventory.length === 0) {
list.innerHTML = 'У тебя пока нет вещей. Выиграй бой на опыт, чтобы выбить трофей!';
} else {
state.inventory.forEach(inv => {
const item = CATALOG.find(c => c.id === inv.itemId);
if (!item) return;
const isEq = state.equipped[item.slot] === item.id;
const row = document.createElement('div');
row.className = 'item-row';
row.innerHTML = <div><div style="font-weight:900; font-size:15px;">${item.icon} ${item.name}</div><div style="font-size:12px; color:#ccc; margin-top:4px;">${item.price === 0 ? '<span class="badge badge-free">Бесплатная</span>' : ⭐ ${item.price}}</div></div><button class="btn ${isEq ? 'btn-red' : 'btn-green'}" style="width:auto; padding:8px 14px; font-size:13px;" onclick="toggleEquip('${item.id}', '${item.slot}')">${isEq ? 'СНЯТЬ' : 'НАДЕТЬ'}</button>;
list.appendChild(row);
});
}
openScreen('screen-inventory');
}
function toggleEquip(itemId, slot) {
if (state.equipped[slot] === itemId) state.equipped[slot] = null;
else if (slot === 'set') state.equipped = { head: null, body: null, back: null, feet: null, set: itemId };
else { state.equipped.set = null; state.equipped[slot] = itemId; }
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
row.innerHTML = <div><div style="font-weight:900; font-size:15px;">${item.icon} ${item.name}</div><div style="font-size:12px; color:#ccc; margin-top:4px;">${item.type === 'set' ? '<span class="badge badge-set">КОСТЮМ</span>' : 'Легендарная часть'}</div></div><button class="btn btn-yellow" style="width:auto; padding:8px 14px; font-size:14px;" onclick="buyItem('${item.id}')">⭐ ${item.price}</button>;
list.appendChild(row);
});
openScreen('screen-shop');
}
function buyItem(itemId) {
const item = CATALOG.find(c => c.id === itemId);
if (!item || state.stars < item.price) { alert('Недостаточно Stars!'); return; }
state.stars -= item.price;
state.inventory.push({ uid: Date.now(), itemId: item.id });
saveState();
document.getElementById('shop-stars').innerText = state.stars;
alert(Куплено: ${item.name}!);
}
let currentBet = null, enemyBetItem = null;
function openStakeModal() {
const list = document.getElementById('stake-list');
list.innerHTML = '';
const xpRow = document.createElement('div');
xpRow.className = 'item-row';
xpRow.innerHTML = <div><div style="font-weight:900; font-size:15px;">⚡ Бой на опыт (+10 XP)</div><div style="font-size:12px; color:#ccc;">Шанс выбить бесплатную вещь после победы</div></div><button class="btn btn-green" style="width:auto; padding:8px 14px; font-size:13px;" onclick="startBattle(null)">В БОЙ</button>;
list.appendChild(xpRow);
state.inventory.forEach(inv => {
const item = CATALOG.find(c => c.id === inv.itemId);
if (!item) return;
const row = document.createElement('div');
row.className = 'item-row';
row.innerHTML = <div><div style="font-weight:900; font-size:15px;">${item.icon} ${item.name}</div><div style="font-size:12px; color:#ccc;">${item.price === 0 ? 'Бесплатная vs Бесплатная' : ⭐ ${item.price} vs ⭐ ${item.price}}</div></div><button class="btn btn-red" style="width:auto; padding:8px 14px; font-size:13px;" onclick="startBattle(${inv.uid})">ПОСТАВИТЬ</button>;
list.appendChild(row);
});
openScreen('screen-stake');
}
let p1Errors = 0, p2Errors = 0, battleActive = false, currentDir = 'UP';
let battleStartTime = 0, arrowDeadline = 0, arrowDuration = 1800, animFrame = null;
const DIRS = [
{ code: 'UP', symbol: '⬆️' }, { code: 'DOWN', symbol: '⬇️' },
{ code: 'LEFT', symbol: '⬅️' }, { code: 'RIGHT', symbol: '➡️' }
];
function startBattle(betUid) {
currentBet = null; enemyBetItem = null;
if (betUid !== null) {
const invObj = state.inventory.find(i => i.uid === betUid);
const itemObj = CATALOG.find(c => c.id === invObj.itemId);
currentBet = { uid: betUid, item: itemObj };
const matching = CATALOG.filter(c => c.price === itemObj.price);
enemyBetItem = matching[Math.floor(Math.random() * matching.length)];
document.getElementById('battle-stake-name').innerText = ${itemObj.icon} ${itemObj.name};
} else {
document.getElementById('battle-stake-name').innerText = '⚡ Опыт + Дроп';
}
const enemyNames = ['Зубастик', 'Крабстер', 'Роблоксер', 'Спайк', 'МегаМонстр', 'Тень'];
const enemyParts = {
body: Math.floor(Math.random() * BODY_NAMES.length),
fur: Math.floor(Math.random() * FUR_NAMES.length),
color: Math.floor(Math.random() * BODY_COLORS.length),
horns: Math.floor(Math.random() * HORN_NAMES.length),
eyes: Math.floor(Math.random() * EYE_NAMES.length),
eyeColor: Math.floor(Math.random() * EYE_COLORS.length),
mouth: Math.floor(Math.random() * MOUTH_NAMES.length),
arms: Math.floor(Math.random() * ARM_NAMES.length),
legs: Math.floor(Math.random() * LEG_NAMES.length),
ears: Math.floor(Math.random() * EAR_NAMES.length)
};
const enemyEq = { head: null, body: null, back: null, feet: null, set: null };
if (enemyBetItem) enemyEq[enemyBetItem.slot] = enemyBetItem.id;
document.getElementById('p1-name').innerText = state.name;
document.getElementById('p2-name').innerText = enemyNames[Math.floor(Math.random() * enemyNames.length)];
p1Errors = 0; p2Errors = 0;
updateHearts();
openScreen('screen-battle');
setTimeout(() => {
setStageMonster('p1-3d', state.parts, state.equipped, true);
setStageMonster('p2-3d', enemyParts, enemyEq, true);
}, 30);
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
triggerEmote('dance');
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
lvlUpText = <br>🎉 <b>Новый уровень: ${state.level}!</b>;
}
let lootText = '';
if (currentBet && enemyBetItem) {
state.inventory.push({ uid: Date.now(), itemId: enemyBetItem.id });
lootText = <br>🎁 Ты забрал ставку соперника: <b>${enemyBetItem.icon} ${enemyBetItem.name}</b>!;
} else {
const freePool = CATALOG.filter(c => c.type === 'free');
const drop = freePool[Math.floor(Math.random() * freePool.length)];
state.inventory.push({ uid: Date.now(), itemId: drop.id });
lootText = <br>📦 Выпал трофей: <b>${drop.icon} ${drop.name}</b>!;
}
desc.innerHTML = Соперник совершил 3 ошибки.<br>Получено: <b>+10 XP</b>${lvlUpText}${lootText};
} else {
title.innerText = '💀 ПОРАЖЕНИЕ';
title.style.color = 'var(--red)';
let lossText = surrendered ? 'Ты сдался в бою.' : 'Ты допустил 3 ошибки.';
if (currentBet) {
state.inventory = state.inventory.filter(i => i.uid !== currentBet.uid);
if (state.equipped[currentBet.item.slot] === currentBet.item.id) state.equipped[currentBet.item.slot] = null;
lossText += <br>❌ Соперник забрал твою ставку: <b>${currentBet.item.icon} ${currentBet.item.name}</b>.;
}
desc.innerHTML = lossText;
}
saveState();
openScreen('screen-result');
}
let touchStartX = 0, touchStartY = 0;
const swipeZone = document.getElementById('swipe-zone');
swipeZone.addEventListener('touchstart', e => { touchStartX = e.changedTouches[0].screenX; touchStartY = e.changedTouches[0].screenY; }, { passive: true });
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
