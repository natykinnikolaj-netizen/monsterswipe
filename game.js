const tg = window.Telegram?.WebApp;
if (tg) { tg.expand(); tg.ready(); }

const BODY_TYPES = ['Медведь', 'Человек', 'Эльф', 'Гоблин', 'Гном', 'Орк', 'Лис'];
const FUR_TYPES = ['Мех', 'Кудри (Овца)', 'Пух (Лис)', 'Перья (Птица)'];
const COLORS = [0xff4081, 0x00e5ff, 0x76ff03, 0xffea00, 0xd500f9, 0xff6e40, 0x8d6e63];
const HORN_TYPES = ['Демон', 'Козел', 'Олень', 'Баран', 'Бык', 'Нет'];
const EYE_TYPES = ['Обычные', 'Циклоп', 'Злые', '5 Глаз по телу'];
const EYE_COLORS = [0x00e676, 0x00b0ff, 0xff1744, 0xffea00, 0xd500f9, 0xffffff];
const ARM_TYPES = ['5 Пальцев', 'Когти (5 п.)', 'Клешни', 'Крылья-руки'];
const LEG_TYPES = ['Обычные', 'Копыта', 'Кентавр (4 ноги)', 'Кенгуру', 'Куриные'];
const EAR_TYPES = ['Острые', 'Медвежьи', 'Длинные (Эльф)', 'Лисьи', 'Нет'];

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

let state = JSON.parse(localStorage.getItem('monsterswipe_v7')) || {
    created: false,
    name: 'Монстр',
    level: 1,
    xp: 0,
    stars: 250,
    parts: { body: 0, fur: 0, color: 0, horns: 0, eyes: 0, eyeColor: 0, arms: 0, legs: 0, ears: 0 },
    inventory: [ { uid: 1, itemId: 'free_hat' }, { uid: 2, itemId: 'free_boots' } ],
    equipped: { head: null, body: null, back: null, feet: null, set: null }
};

function saveState() { localStorage.setItem('monsterswipe_v7', JSON.stringify(state)); }
function getRequiredXp(lvl) { return 100 + (lvl - 1) * 50; }

const scenes = {};
let currentEmote = { name: 'idle', time: 0, duration: 0 };
let nextAutoEmote = performance.now() + 3500;

function triggerEmote(name) {
    currentEmote = { name, time: 0, duration: name === 'flip' ? 0.9 : 2.2 };
}

function buildMonsterMesh(parts, equipped) {
    const root = new THREE.Group();
    const bodyCol = COLORS[parts.color] || 0xff4081;
    const eyeCol = EYE_COLORS[parts.eyeColor] || 0x00e676;
    const rough = parts.fur === 1 ? 0.95 : (parts.fur === 3 ? 0.35 : 0.65);

    const matMain = new THREE.MeshStandardMaterial({ color: bodyCol, roughness: rough, metalness: 0.08 });
    const matDark = new THREE.MeshStandardMaterial({ color: bodyCol, roughness: 0.85, metalness: 0.05 });
    matDark.color.multiplyScalar(0.75);
    const matHorn = new THREE.MeshStandardMaterial({ color: 0xf5e6c8, roughness: 0.4 });
    const matWhite = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
    const matPupil = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.1 });
    const matIris = new THREE.MeshStandardMaterial({ color: eyeCol, emissive: eyeCol, emissiveIntensity: 0.25 });

    const b = parts.body;
    let torsoW = 0.72, torsoH = 0.95, torsoD = 0.52, headScale = 1.0, hipY = -0.35;
    if (b === 0) { torsoW = 0.92; torsoH = 1.05; torsoD = 0.68; headScale = 0.95; }
    else if (b === 1) { torsoW = 0.68; torsoH = 1.0; torsoD = 0.44; headScale = 0.92; }
    else if (b === 2) { torsoW = 0.58; torsoH = 1.05; torsoD = 0.38; headScale = 0.9; }
    else if (b === 3) { torsoW = 0.64; torsoH = 0.82; torsoD = 0.46; headScale = 1.15; }
    else if (b === 4) { torsoW = 0.84; torsoH = 0.78; torsoD = 0.58; headScale = 1.05; hipY = -0.25; }
    else if (b === 5) { torsoW = 0.98; torsoH = 1.08; torsoD = 0.62; headScale = 0.95; }
    else if (b === 6) { torsoW = 0.62; torsoH = 0.96; torsoD = 0.44; headScale = 0.98; }

    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const chest = new THREE.Mesh(new THREE.CylinderGeometry(torsoW * 0.58, torsoW * 0.44, torsoH * 0.65, 20), matMain);
    chest.scale.set(1, 1, torsoD / torsoW);
    chest.position.y = 0.18;
    bodyGroup.add(chest);

    const pelvis = new THREE.Mesh(new THREE.SphereGeometry(torsoW * 0.46, 18, 14), matMain);
    pelvis.scale.set(1.05, 0.75, (torsoD / torsoW) * 1.05);
    pelvis.position.y = hipY + 0.12;
    bodyGroup.add(pelvis);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(torsoW * 0.28, torsoW * 0.36, 0.28, 16), matMain);
    neck.position.y = 0.56;
    bodyGroup.add(neck);

    if (parts.fur === 1) {
        for (let i = 0; i < 14; i++) {
            const puff = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), matMain);
            const a = (i / 14) * Math.PI * 2;
            puff.position.set(Math.cos(a) * torsoW * 0.46, 0.05 + (i % 3) * 0.18 - 0.15, Math.sin(a) * torsoD * 0.46);
            bodyGroup.add(puff);
        }
    } else if (parts.fur === 3) {
        for (let i = 0; i < 8; i++) {
            const f = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.25, 6), matDark);
            f.rotation.x = Math.PI;
            f.position.set((i % 2 === 0 ? 1 : -1) * torsoW * 0.42, 0.35 - i * 0.07, 0);
            bodyGroup.add(f);
        }
    }

    if (b === 6) {
        const tail = new THREE.Group();
        tail.position.set(0, hipY + 0.08, -torsoD * 0.45);
        const t1 = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), matMain);
        t1.scale.set(0.8, 0.8, 1.8);
        t1.position.set(0, 0.1, -0.25);
        t1.rotation.x = 0.4;
        const tTip = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), matWhite);
        tTip.position.set(0, 0.22, -0.52);
        tail.add(t1, tTip);
        bodyGroup.add(tail);
    }

    if (equipped?.body || equipped?.set) {
        const armorCol = equipped.set === 'set_knight' ? 0xffd700 : (equipped.set === 'set_cyber' ? 0xd500f9 : 0x00e5ff);
        const matArmor = new THREE.MeshStandardMaterial({ color: armorCol, metalness: 0.75, roughness: 0.2 });
        const plate = new THREE.Mesh(new THREE.CylinderGeometry(torsoW * 0.62, torsoW * 0.48, torsoH * 0.62, 20), matArmor);
        plate.scale.set(1, 1, (torsoD / torsoW) * 1.08);
        plate.position.y = 0.18;
        bodyGroup.add(plate);
    }

    if (equipped?.back || equipped?.set) {
        const wCol = equipped.set ? 0xffd700 : (equipped.back === 'star_wings' ? 0xff6d00 : 0x81c784);
        const matW = new THREE.MeshStandardMaterial({ color: wCol, roughness: 0.3, metalness: 0.4 });
        [-1, 1].forEach(side => {
            const wing = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.35, 0.06), matW);
            wing.position.set(side * (torsoW * 0.5 + 0.25), 0.25, -torsoD * 0.48);
            wing.rotation.y = -side * 0.35;
            wing.rotation.z = side * 0.2;
            bodyGroup.add(wing);
        });
    }

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.84, 0.02);
    headGroup.scale.setScalar(headScale);
    bodyGroup.add(headGroup);

    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.36, 22, 18), matMain);
    cranium.scale.set(1.02, 1.05, 0.98);
    headGroup.add(cranium);

    const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 14), matMain);
    jaw.position.set(0, -0.14, 0.08);
    jaw.scale.set(b === 5 ? 1.25 : 0.95, 0.75, b === 6 ? 1.35 : 0.95);
    headGroup.add(jaw);

    if (b === 6 || b === 0) {
        const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), matPupil);
        nose.position.set(0, -0.06, b === 6 ? 0.44 : 0.34);
        headGroup.add(nose);
    }

    if (b === 4) {
        const beard = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.55, 12), matWhite);
        beard.rotation.x = Math.PI - 0.15;
        beard.position.set(0, -0.35, 0.22);
        headGroup.add(beard);
    }

    if (b === 5) {
        [-0.14, 0.14].forEach(x => {
            const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.16, 8), matHorn);
            tusk.position.set(x, -0.12, 0.33);
            tusk.rotation.x = 0.25;
            headGroup.add(tusk);
        });
    }

    const addEye = (x, y, z, s = 1) => {
        const eg = new THREE.Group();
        eg.position.set(x, y, z);
        eg.scale.setScalar(s);
        const white = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 14), matWhite);
        const iris = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 12), matIris);
        iris.position.z = 0.055;
        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), matPupil);
        pupil.position.z = 0.082;
        eg.add(white, iris, pupil);
        return eg;
    };

    if (parts.eyes === 1) {
        headGroup.add(addEye(0, 0.05, 0.32, 1.65));
    } else {
        headGroup.add(addEye(-0.13, 0.05, 0.31, 1.0));
        headGroup.add(addEye(0.13, 0.05, 0.31, 1.0));
        if (parts.eyes === 2) {
            [-1, 1].forEach(side => {
                const brow = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.05), matDark);
                brow.position.set(side * 0.13, 0.15, 0.34);
                brow.rotation.z = -side * 0.35;
                headGroup.add(brow);
            });
        }
        if (parts.eyes === 3) {
            bodyGroup.add(addEye(-0.18, 0.25, torsoD * 0.5, 0.85));
            bodyGroup.add(addEye(0.18, 0.12, torsoD * 0.5, 0.85));
            bodyGroup.add(addEye(0, -0.05, torsoD * 0.52, 0.9));
        }
    }

    [-1, 1].forEach(side => {
        if (parts.horns === 0) {
            const h = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.34, 10), matHorn);
            h.position.set(side * 0.2, 0.36, 0);
            h.rotation.z = -side * 0.3;
            headGroup.add(h);
        } else if (parts.horns === 1) {
            const h = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.055, 0.42, 8), matHorn);
            h.position.set(side * 0.14, 0.42, -0.05);
            h.rotation.x = -0.35;
            h.rotation.z = -side * 0.12;
            headGroup.add(h);
        } else if (parts.horns === 2) {
            const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.48, 8), matHorn);
            stem.position.set(side * 0.2, 0.44, 0);
            stem.rotation.z = -side * 0.35;
            const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.028, 0.24, 6), matHorn);
            branch.position.set(side * 0.28, 0.48, 0.05);
            branch.rotation.z = side * 0.4;
            headGroup.add(stem, branch);
        } else if (parts.horns === 3) {
            const ram = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.045, 8, 16, Math.PI * 1.4), matHorn);
            ram.position.set(side * 0.32, 0.14, -0.02);
            ram.rotation.y = side * Math.PI * 0.5;
            headGroup.add(ram);
        } else if (parts.horns === 4) {
            const bull = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 8, 14, Math.PI * 0.75), matHorn);
            bull.position.set(side * 0.26, 0.28, 0.04);
            bull.rotation.z = side === 1 ? -0.4 : Math.PI + 0.4;
            headGroup.add(bull);
        }
    });

    [-1, 1].forEach(side => {
        if (parts.ears === 0) {
            const ear = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 8), matMain);
            ear.position.set(side * 0.36, 0.08, 0);
            ear.rotation.z = -side * 1.1;
            headGroup.add(ear);
        } else if (parts.ears === 1) {
            const ear = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), matDark);
            ear.position.set(side * 0.28, 0.28, 0);
            headGroup.add(ear);
        } else if (parts.ears === 2) {
            const ear = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.38, 8), matMain);
            ear.position.set(side * 0.42, 0.06, -0.04);
            ear.rotation.z = -side * 1.3;
            headGroup.add(ear);
        } else if (parts.ears === 3) {
            const ear = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.28, 8), matDark);
            ear.position.set(side * 0.22, 0.36, 0);
            ear.rotation.z = -side * 0.25;
            headGroup.add(ear);
        }
    });

    if (equipped?.head || equipped?.set) {
        const hCol = equipped.set ? 0xffd700 : 0xffd600;
        const matH = new THREE.MeshStandardMaterial({ color: hCol, metalness: 0.8, roughness: 0.2 });
        const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.18, 12), matH);
        crown.position.set(0, 0.38, 0);
        headGroup.add(crown);
    }

    const arms = [];
    [-1, 1].forEach(side => {
        const shoulderPivot = new THREE.Group();
        shoulderPivot.position.set(side * (torsoW * 0.56), 0.36, 0);
        bodyGroup.add(shoulderPivot);

        const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 14), matMain);
        shoulderPivot.add(deltoid);

        const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.38, 12), matMain);
        upperArm.position.y = -0.19;
        shoulderPivot.add(upperArm);

        const elbowPivot = new THREE.Group();
        elbowPivot.position.set(0, -0.38, 0);
        shoulderPivot.add(elbowPivot);

        const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 12), matMain);
        elbowPivot.add(elbowJoint);

        const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.36, 12), matMain);
        forearm.position.y = -0.18;
        elbowPivot.add(forearm);

        const handGroup = new THREE.Group();
        handGroup.position.set(0, -0.38, 0);
        elbowPivot.add(handGroup);

        if (parts.arms === 2) {
            const claw = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), matDark);
            claw.scale.set(1.2, 1.3, 0.6);
            handGroup.add(claw);
        } else if (parts.arms === 3) {
            const wingArm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 0.28), matDark);
            wingArm.position.y = -0.1;
            handGroup.add(wingArm);
        } else {
            const palm = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), matMain);
            palm.scale.set(1.0, 0.9, 0.65);
            handGroup.add(palm);
            for (let f = 0; f < 5; f++) {
                const finger = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.11, 6), parts.arms === 1 ? matHorn : matMain);
                const ang = (f - 2) * 0.24;
                finger.position.set(Math.sin(ang) * 0.08, -0.09, Math.cos(ang) * 0.03);
                finger.rotation.z = -ang;
                handGroup.add(finger);
            }
        }
        arms.push({ side, shoulder: shoulderPivot, elbow: elbowPivot, hand: handGroup });
    });

    const legs = [];
    const buildLeg = (x, z) => {
        const hipPivot = new THREE.Group();
        hipPivot.position.set(x, hipY, z);
        root.add(hipPivot);

        const hipCap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), matMain);
        hipPivot.add(hipCap);

        const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.11, 0.38, 12), matMain);
        thigh.position.y = -0.19;
        hipPivot.add(thigh);

        const kneePivot = new THREE.Group();
        kneePivot.position.set(0, -0.38, 0);
        hipPivot.add(kneePivot);

        const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), matMain);
        kneePivot.add(kneeCap);

        const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.09, 0.36, 12), matMain);
        shin.position.y = -0.18;
        kneePivot.add(shin);

        const footGroup = new THREE.Group();
        footGroup.position.set(0, -0.36, 0);
        kneePivot.add(footGroup);

        if (parts.legs === 1) {
            const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.12, 10), matPupil);
            hoof.position.y = -0.05;
            footGroup.add(hoof);
        } else if (parts.legs === 4) {
            for (let t = -1; t <= 1; t++) {
                const toe = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.16, 6), matHorn);
                toe.rotation.x = Math.PI / 2;
                toe.rotation.y = t * 0.35;
                toe.position.set(t * 0.04, -0.02, 0.07);
                footGroup.add(toe);
            }
        } else {
            const fCol = (equipped?.feet || equipped?.set) ? 0xffd700 : bodyCol;
            const matF = (equipped?.feet || equipped?.set) ? new THREE.MeshStandardMaterial({ color: fCol, metalness: 0.7, roughness: 0.25 }) : matMain;
            const footLen = parts.legs === 3 ? 0.36 : 0.24;
            const foot = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.11, footLen), matF);
            foot.position.set(0, -0.05, footLen * 0.25);
            footGroup.add(foot);
        }
        return { hip: hipPivot, knee: kneePivot };
    };

    const legX = torsoW * 0.28;
    if (parts.legs === 2) {
        const horseBody = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.85, 16), matMain);
        horseBody.rotation.x = Math.PI / 2;
        horseBody.position.set(0, hipY - 0.05, -0.25);
        root.add(horseBody);
        legs.push(buildLeg(-0.2, 0.12), buildLeg(0.2, 0.12), buildLeg(-0.2, -0.58), buildLeg(0.2, -0.58));
    } else {
        legs.push(buildLeg(-legX, 0), buildLeg(legX, 0));
    }

    root.userData = { bodyGroup, headGroup, arms, legs, baseHipY: hipY };
    return root;
}

function init3DStage(containerId, interactive = true) {
    const container = document.getElementById(containerId);
    if (!container) return null;
    const old = container.querySelector('canvas');
    if (old) old.remove();

    const w = container.clientWidth || 260;
    const h = container.clientHeight || 220;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
    camera.position.set(0, 0.15, 3.6);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 0.65));
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.95);
    dirLight.position.set(2.5, 4, 3.5);
    scene.add(dirLight);
    const rimLight = new THREE.DirectionalLight(0x88ccff, 0.45);
    rimLight.position.set(-3, 2, -3);
    scene.add(rimLight);

    const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(0.85, 0.95, 0.08, 28),
        new THREE.MeshStandardMaterial({ color: 0x120a2a, roughness: 0.8 })
    );
    ped.position.y = -1.18;
    scene.add(ped);

    let rotY = 0, rotX = 0, dragging = false, prevX = 0, prevY = 0;
    if (interactive) {
        const dom = renderer.domElement;
        dom.addEventListener('pointerdown', e => { dragging = true; prevX = e.clientX; prevY = e.clientY; });
        window.addEventListener('pointerup', () => dragging = false);
        window.addEventListener('pointermove', e => {
            if (!dragging) return;
            rotY += (e.clientX - prevX) * 0.015;
            rotX = Math.max(-0.45, Math.min(0.45, rotX + (e.clientY - prevY) * 0.01));
            prevX = e.clientX; prevY = e.clientY;
        });
    }

    const obj = { scene, camera, renderer, container, monster: null, getRot: () => ({ rotX, rotY }) };
    scenes[containerId] = obj;
    return obj;
}

function setStageMonster(containerId, parts, equipped) {
    let st = scenes[containerId];
    if (!st) st = init3DStage(containerId, containerId === 'creator-3d' || containerId === 'lobby-3d');
    if (!st) return;
    if (st.monster) st.scene.remove(st.monster);
    st.monster = buildMonsterMesh(parts, equipped);
    st.scene.add(st.monster);
}

let lastTime = performance.now();
function animate3D(now) {
    requestAnimationFrame(animate3D);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (now > nextAutoEmote && currentEmote.name === 'idle') {
        const pool = ['67', 'flip', 'dab', 'dance', 'look'];
        triggerEmote(pool[Math.floor(Math.random() * pool.length)]);
        nextAutoEmote = now + 4200 + Math.random() * 2500;
    }

    if (currentEmote.name !== 'idle') {
        currentEmote.time += dt;
        if (currentEmote.time >= currentEmote.duration) currentEmote = { name: 'idle', time: 0, duration: 0 };
    }

    Object.keys(scenes).forEach(id => {
        const st = scenes[id];
        if (!st || !st.monster || st.container.offsetParent === null) return;

        const w = st.container.clientWidth;
        const h = st.container.clientHeight;
        if (w > 0 && h > 0 && (st.renderer.domElement.width !== Math.floor(w * st.renderer.getPixelRatio()))) {
            st.camera.aspect = w / h;
            st.camera.updateProjectionMatrix();
            st.renderer.setSize(w, h);
        }

        const m = st.monster;
        const u = m.userData;
        const { rotX, rotY } = st.getRot();
        const t = now * 0.003;

        m.rotation.set(rotX, rotY, 0);
        m.position.set(0, 0, 0);
        u.bodyGroup.position.y = Math.sin(t) * 0.025;
        u.bodyGroup.rotation.set(0, 0, 0);
        u.headGroup.rotation.set(0, 0, 0);

        u.arms.forEach(a => {
            a.shoulder.rotation.set(0, 0, a.side * 0.18 + Math.sin(t) * 0.04);
            a.elbow.rotation.set(-0.22, 0, 0);
            a.hand.rotation.set(0, 0, 0);
        });
        u.legs.forEach(l => {
            l.hip.rotation.set(0, 0, 0);
            l.knee.rotation.set(0, 0, 0);
        });

        const em = currentEmote.name;
        const et = currentEmote.time;
        if (em === '67') {
            const wave = Math.sin(et * 9.5);
            const squat = Math.abs(Math.sin(et * 4.75)) * 0.25;
            u.bodyGroup.position.y = -squat * 0.35;
            u.bodyGroup.rotation.z = wave * 0.06;
            u.legs.forEach(l => {
                l.hip.rotation.x = -squat;
                l.knee.rotation.x = squat * 2.0;
            });
            u.arms.forEach(a => {
                const phase = a.side === -1 ? wave : -wave;
                a.shoulder.rotation.x = -0.35 + phase * 0.32;
                a.shoulder.rotation.z = a.side * 0.28;
                a.elbow.rotation.x = -1.45 - phase * 0.25;
                a.hand.rotation.x = 0.35;
            });
        } else if (em === 'flip') {
            const p = et / currentEmote.duration;
            m.position.y = Math.sin(p * Math.PI) * 0.85;
            m.rotation.x = rotX - p * Math.PI * 2;
            u.legs.forEach(l => { l.hip.rotation.x = -0.9; l.knee.rotation.x = 1.6; });
            u.arms.forEach(a => { a.shoulder.rotation.x = -2.2; a.elbow.rotation.x = -0.8; });
        } else if (em === 'dab') {
            u.headGroup.rotation.set(0.35, -0.45, 0);
            u.arms.forEach(a => {
                if (a.side === -1) {
                    a.shoulder.rotation.set(-1.3, 0.4, -0.6);
                    a.elbow.rotation.set(-1.4, 0, 0);
                } else {
                    a.shoulder.rotation.set(-0.2, 0, 2.3);
                    a.elbow.rotation.set(0, 0, 0);
                }
            });
        } else if (em === 'dance') {
            const beat = Math.sin(et * 8);
            u.bodyGroup.rotation.z = beat * 0.14;
            u.bodyGroup.position.y = Math.abs(beat) * 0.08;
            u.arms.forEach(a => {
                a.shoulder.rotation.z = a.side * (1.2 + beat * 0.5);
                a.elbow.rotation.x = -0.9;
            });
            u.legs.forEach((l, idx) => {
                const s = idx % 2 === 0 ? 1 : -1;
                l.hip.rotation.x = Math.max(0, beat * s * 0.45) * -1;
                l.knee.rotation.x = Math.max(0, beat * s * 0.8);
            });
        } else if (em === 'look') {
            u.headGroup.rotation.y = Math.sin(et * 3) * 0.55;
        }

        st.renderer.render(st.scene, st.camera);
    });
}
requestAnimationFrame(animate3D);

function openScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');
    if (id === 'screen-creator') {
        setTimeout(() => setStageMonster('creator-3d', state.parts, state.equipped), 30);
    }
    if (id === 'screen-lobby') updateLobby();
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
    const limits = { body: BODY_TYPES.length, fur: FUR_TYPES.length, color: COLORS.length, horns: HORN_TYPES.length, eyes: EYE_TYPES.length, eyeColor: EYE_COLORS.length, arms: ARM_TYPES.length, legs: LEG_TYPES.length, ears: EAR_TYPES.length };
    state.parts[part] = (state.parts[part] + 1) % limits[part];
    updateCreatorLabels();
    setStageMonster('creator-3d', state.parts, state.equipped);
}

function randomizeMonster() {
    state.parts = {
        body: Math.floor(Math.random() * BODY_TYPES.length),
        fur: Math.floor(Math.random() * FUR_TYPES.length),
        color: Math.floor(Math.random() * COLORS.length),
        horns: Math.floor(Math.random() * HORN_TYPES.length),
        eyes: Math.floor(Math.random() * EYE_TYPES.length),
        eyeColor: Math.floor(Math.random() * EYE_COLORS.length),
        arms: Math.floor(Math.random() * ARM_TYPES.length),
        legs: Math.floor(Math.random() * LEG_TYPES.length),
        ears: Math.floor(Math.random() * EAR_TYPES.length)
    };
    updateCreatorLabels();
    setStageMonster('creator-3d', state.parts, state.equipped);
}

function updateCreatorLabels() {
    document.getElementById('val-body').innerText = BODY_TYPES[state.parts.body];
    document.getElementById('val-fur').innerText = FUR_TYPES[state.parts.fur];
    document.getElementById('val-color').innerText = `${state.parts.color + 1}/${COLORS.length}`;
    document.getElementById('val-horns').innerText = HORN_TYPES[state.parts.horns];
    document.getElementById('val-eyes').innerText = EYE_TYPES[state.parts.eyes];
    document.getElementById('val-eyeColor').innerText = `${state.parts.eyeColor + 1}/${EYE_COLORS.length}`;
    document.getElementById('val-arms').innerText = ARM_TYPES[state.parts.arms];
    document.getElementById('val-legs').innerText = LEG_TYPES[state.parts.legs];
    document.getElementById('val-ears').innerText = EAR_TYPES[state.parts.ears];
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
    document.getElementById('lobby-xp-text').innerText = `${state.xp} / ${reqXp}`;
    setTimeout(() => setStageMonster('lobby-3d', state.parts, state.equipped), 30);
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
            const isEq = state.equipped[item.slot] === item.id;
            const row = document.createElement('div');
            row.className = 'item-row';
            row.innerHTML = `<div><div style="font-weight:900; font-size:15px;">${item.icon} ${item.name}</div><div style="font-size:12px; color:#ccc; margin-top:4px;">${item.price === 0 ? '<span class="badge badge-free">Бесплатная</span>' : `<span class="badge badge-star">⭐ ${item.price}</span>`}</div></div><button class="btn ${isEq ? 'btn-red' : 'btn-green'}" style="width:auto; padding:8px 14px; font-size:13px;" onclick="toggleEquip('${item.id}', '${item.slot}')">${isEq ? 'СНЯТЬ' : 'НАДЕТЬ'}</button>`;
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
        row.innerHTML = `<div><div style="font-weight:900; font-size:15px;">${item.icon} ${item.name}</div><div style="font-size:12px; color:#ccc; margin-top:4px;">${item.type === 'set' ? '<span class="badge badge-set">КОСТЮМ</span>' : 'Легендарная часть'}</div></div><button class="btn btn-yellow" style="width:auto; padding:8px 14px; font-size:14px;" onclick="buyItem('${item.id}')">⭐ ${item.price}</button>`;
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
    alert(`Куплено: ${item.name}!`);
}

let currentBet = null, enemyBetItem = null;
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

let p1Errors = 0, p2Errors = 0, battleActive = false, currentDir = 'UP', battleStartTime = 0, arrowDeadline = 0, arrowDuration = 1800, animFrame = null;
const DIRS = [ { code: 'UP', symbol: '⬆️' }, { code: 'DOWN', symbol: '⬇️' }, { code: 'LEFT', symbol: '⬅️' }, { code: 'RIGHT', symbol: '➡️' } ];

function startBattle(betUid) {
    currentBet = null; enemyBetItem = null;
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
        body: Math.floor(Math.random() * BODY_TYPES.length),
        fur: Math.floor(Math.random() * FUR_TYPES.length),
        color: Math.floor(Math.random() * COLORS.length),
        horns: Math.floor(Math.random() * HORN_TYPES.length),
        eyes: Math.floor(Math.random() * EYE_TYPES.length),
        eyeColor: Math.floor(Math.random() * EYE_COLORS.length),
        arms: Math.floor(Math.random() * ARM_TYPES.length),
        legs: Math.floor(Math.random() * LEG_TYPES.length),
        ears: Math.floor(Math.random() * EAR_TYPES.length)
    };
    const enemyEq = { head: null, body: null, back: null, feet: null, set: null };
    if (enemyBetItem) enemyEq[enemyBetItem.slot] = enemyBetItem.id;
    document.getElementById('p1-name').innerText = state.name;
    document.getElementById('p2-name').innerText = enemyNames[Math.floor(Math.random() * enemyNames.length)];
    p1Errors = 0; p2Errors = 0;
    updateHearts();
    openScreen('screen-battle');
    setTimeout(() => {
        setStageMonster('p1-3d', state.parts, state.equipped);
        setStageMonster('p2-3d', enemyParts, enemyEq);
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
    document.getElementById('arrow-display').innerText = pick.symbol;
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
    p1Errors++; updateHearts();
    if (p1Errors >= 3) endBattle(false);
    else { nextArrow(); animFrame = requestAnimationFrame(battleLoop); }
}

function handleSwipe(dir) {
    if (!battleActive) return;
    if (dir === currentDir) {
        const elapsedSec = (performance.now() - battleStartTime) / 1000;
        if (Math.random() < Math.min(0.45, 0.12 + Math.floor(elapsedSec / 10) * 0.08)) {
            p2Errors++; updateHearts();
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
        title.innerText = '🏆 ПОБЕДА!'; title.style.color = 'var(--yellow)';
        state.xp += 10;
        let lvlUpText = '';
        while (state.level < 5000 && state.xp >= getRequiredXp(state.level)) {
            state.xp -= getRequiredXp(state.level); state.level++;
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
        title.innerText = '💀 ПОРАЖЕНИЕ'; title.style.color = 'var(--red)';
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
swipeZone.addEventListener('touchstart', e => { touchStartX = e.changedTouches[0].screenX; touchStartY = e.changedTouches[0].screenY; }, { passive: true });
swipeZone.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].screenX - touchStartX, dy = e.changedTouches[0].screenY - touchStartY;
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
