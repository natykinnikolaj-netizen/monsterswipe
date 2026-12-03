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
    body: ['Медведь', 'Человек', 'Эльф', 'Гоблин', 'Гном', 'Орк', 'Лис'],
    fur: ['Мех', 'Овца', 'Пушистый', 'Перья'],
    horns: ['Демон', 'Козлиные', 'Оленьи', 'Бараньи', 'Бычьи'],
    eyes: ['Обычные', 'Циклоп', 'Злые', '5 по телу'],
    arms: ['5 Пальцев', 'Лапа когти', 'Клешни', 'Крылья'],
    legs: ['Обычные', 'Копыта', 'Кентавр', 'Кенгуру', 'Куриные'],
    ears: ['Острые', 'Зайца', 'Медведя', 'Крылышки']
};

const COLORS = [0xff4081, 0x00e5ff, 0x76ff03, 0xffea00, 0xd500f9, 0xff6e40, 0x8d6e63];
const EYE_COLORS = [0x00e5ff, 0xff1744, 0x76ff03, 0xffea00, 0xd500f9, 0x111111];

let state = JSON.parse(localStorage.getItem('monsterswipe_3d_v6')) || {
    created: false,
    name: 'Монстр',
    level: 1,
    xp: 0,
    stars: 250,
    parts: { body: 0, fur: 0, color: 0, horns: 0, eyes: 0, eyeColor: 0, arms: 0, legs: 0, ears: 0 },
    inventory: [ { uid: 1, itemId: 'free_hat' }, { uid: 2, itemId: 'free_boots' } ],
    equipped: { head: null, body: null, back: null, feet: null, set: null }
};

function saveState() { localStorage.setItem('monsterswipe_3d_v6', JSON.stringify(state)); }
function getRequiredXp(lvl) { return 100 + (lvl - 1) * 50; }

const scenes = {};

function createMaterial(color, isFur, furType) {
    const mat = new THREE.MeshStandardMaterial({
        color: color,
        roughness: furType === 3 ? 0.35 : (isFur ? 0.85 : 0.45),
        metalness: furType === 3 ? 0.2 : 0.05
    });
    return mat;
}

function buildMonster3D(parts, equipped) {
    const root = new THREE.Group();
    const baseCol = COLORS[parts.color] || 0xff4081;
    const eyeCol = EYE_COLORS[parts.eyeColor] || 0x00e5ff;
    const bodyMat = createMaterial(baseCol, true, parts.fur);
    const darkMat = createMaterial(new THREE.Color(baseCol).multiplyScalar(0.75), true, parts.fur);
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.4 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
    const hornMat = new THREE.MeshStandardMaterial({ color: 0xfff59d, roughness: 0.3 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.7, roughness: 0.2 });

    // Пропорции по фигуре: 0-Медведь, 1-Человек, 2-Эльф, 3-Гоблин, 4-Гном, 5-Орк, 6-Лис
    const b = parts.body;
    let torsoW = 0.75, torsoH = 0.95, torsoD = 0.55;
    let headR = 0.42, legLen = 0.75, armLen = 0.72, yOffset = 0;

    if (b === 0) { torsoW = 0.95; torsoH = 1.05; torsoD = 0.75; headR = 0.44; legLen = 0.65; } // Медведь
    else if (b === 1) { torsoW = 0.68; torsoH = 0.95; torsoD = 0.44; headR = 0.38; legLen = 0.82; } // Человек
    else if (b === 2) { torsoW = 0.58; torsoH = 1.05; torsoD = 0.38; headR = 0.36; legLen = 0.95; yOffset = 0.12; } // Эльф
    else if (b === 3) { torsoW = 0.62; torsoH = 0.75; torsoD = 0.45; headR = 0.46; legLen = 0.62; yOffset = -0.15; } // Гоблин
    else if (b === 4) { torsoW = 0.85; torsoH = 0.75; torsoD = 0.65; headR = 0.44; legLen = 0.52; yOffset = -0.22; } // Гном
    else if (b === 5) { torsoW = 1.05; torsoH = 1.1; torsoD = 0.7; headR = 0.40; legLen = 0.72; armLen = 0.82; } // Орк
    else if (b === 6) { torsoW = 0.62; torsoH = 0.9; torsoD = 0.45; headR = 0.38; legLen = 0.8; } // Лис

    const pelvis = new THREE.Group();
    pelvis.position.y = yOffset;
    root.add(pelvis);

    // Торс
    const torsoGroup = new THREE.Group();
    torsoGroup.position.y = 0.2;
    pelvis.add(torsoGroup);

    const torsoGeo = new THREE.SphereGeometry(0.5, 20, 16);
    torsoGeo.scale(torsoW / 0.5 * 0.55, torsoH / 0.5 * 0.55, torsoD / 0.5 * 0.55);
    const torsoMesh = new THREE.Mesh(torsoGeo, bodyMat);
    torsoMesh.position.y = torsoH * 0.45;
    torsoGroup.add(torsoMesh);

    // Фактура покрова (кудри овцы / перья)
    if (parts.fur === 1) {
        for (let i = 0; i < 14; i++) {
            const puff = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), bodyMat);
            const ang = (i / 14) * Math.PI * 2;
            puff.position.set(Math.cos(ang) * torsoW * 0.48, torsoH * 0.45 + (i % 3 - 1) * 0.22, Math.sin(ang) * torsoD * 0.48);
            torsoGroup.add(puff);
        }
    } else if (parts.fur === 3) {
        for (let i = 0; i < 8; i++) {
            const feather = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.3, 6), darkMat);
            feather.position.set((i % 2 === 0 ? 1 : -1) * torsoW * 0.5, 0.2 + i * 0.1, -0.1);
            feather.rotation.z = (i % 2 === 0 ? -0.6 : 0.6);
            torsoGroup.add(feather);
        }
    }

    // Пушистый хвост лиса или медведя
    if (b === 6) {
        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.85, 12), bodyMat);
        tail.position.set(0, 0.25, -torsoD * 0.7);
        tail.rotation.x = -2.2;
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 12), whiteMat);
        tip.position.set(0, 0.35, 0);
        tail.add(tip);
        torsoGroup.add(tail);
    } else if (b === 0) {
        const bTail = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), darkMat);
        bTail.position.set(0, 0.15, -torsoD * 0.55);
        torsoGroup.add(bTail);
    }

    // Броня на грудь
    if (equipped?.body || equipped?.set) {
        const armorMat = equipped.set === 'set_knight' ? goldMat : (equipped.set === 'set_cyber' ? createMaterial(0xd500f9, false, 3) : createMaterial(0x00e5ff, false, 3));
        const armorGeo = new THREE.CylinderGeometry(torsoW * 0.56, torsoW * 0.48, torsoH * 0.75, 16);
        armorGeo.scale(1, 1, (torsoD / torsoW) * 1.1);
        const armor = new THREE.Mesh(armorGeo, armorMat);
        armor.position.y = torsoH * 0.48;
        torsoGroup.add(armor);
    }

    // Крылья / Рюкзак на спину
    if (equipped?.back || equipped?.set) {
        const wMat = equipped.set ? goldMat : (equipped.back === 'star_wings' ? createMaterial(0xff6d00, false, 3) : createMaterial(0x81c784, false, 0));
        [-1, 1].forEach(side => {
            const wing = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.35, 0.08), wMat);
            wing.position.set(side * (torsoW * 0.5 + 0.22), torsoH * 0.6, -torsoD * 0.5);
            wing.rotation.y = side * -0.4;
            wing.rotation.z = side * 0.25;
            torsoGroup.add(wing);
        });
    }

    // Голова
    const headGroup = new THREE.Group();
    headGroup.position.y = torsoH + headR * 0.72;
    torsoGroup.add(headGroup);

    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(headR, 20, 18), bodyMat);
    headGroup.add(headMesh);

    // Мордочка для Лиса / Медведя / Орка
    if (b === 6 || b === 0) {
        const snout = new THREE.Mesh(new THREE.ConeGeometry(headR * 0.45, headR * 0.7, 12), whiteMat);
        snout.rotation.x = Math.PI / 2;
        snout.position.set(0, -headR * 0.12, headR * 0.9);
        const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), blackMat);
        nose.position.set(0, headR * 0.35, 0);
        snout.add(nose);
        headGroup.add(snout);
    } else if (b === 5) {
        // Клыки орка
        [-1, 1].forEach(s => {
            const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.18, 8), hornMat);
            tusk.position.set(s * 0.14, -headR * 0.35, headR * 0.88);
            tusk.rotation.x = -0.3;
            headGroup.add(tusk);
        });
    }

    // Борода гнома
    if (b === 4) {
        const beard = new THREE.Mesh(new THREE.ConeGeometry(headR * 0.8, 0.55, 12), whiteMat);
        beard.rotation.x = Math.PI;
        beard.position.set(0, -headR * 0.8, headR * 0.4);
        headGroup.add(beard);
    }

    // Уши: 0-Острые (Эльф/Гоблин), 1-Зайца, 2-Медведя, 3-Крылышки
    [-1, 1].forEach(side => {
        if (parts.ears === 0 || b === 2 || b === 3 || b === 6) {
            const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.38, 8), darkMat);
            ear.position.set(side * (headR + 0.08), headR * 0.25, 0);
            ear.rotation.z = side * -0.85;
            headGroup.add(ear);
        } else if (parts.ears === 1) {
            const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.55, 10), darkMat);
            ear.position.set(side * headR * 0.45, headR + 0.2, 0);
            ear.rotation.z = side * -0.15;
            headGroup.add(ear);
        } else if (parts.ears === 2) {
            const ear = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), darkMat);
            ear.position.set(side * headR * 0.72, headR * 0.72, 0);
            headGroup.add(ear);
        } else {
            const ear = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.12, 0.04), whiteMat);
            ear.position.set(side * (headR + 0.1), headR * 0.2, 0);
            headGroup.add(ear);
        }
    });

    // Рога: 0-Демон, 1-Козлиные, 2-Оленьи, 3-Бараньи, 4-Бычьи
    [-1, 1].forEach(side => {
        if (parts.horns === 0) {
            const h1 = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 10), hornMat);
            h1.position.set(side * headR * 0.55, headR + 0.12, 0.05);
            h1.rotation.z = side * -0.35;
            headGroup.add(h1);
        } else if (parts.horns === 1) {
            const h1 = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.52, 8), hornMat);
            h1.position.set(side * headR * 0.35, headR + 0.18, -0.08);
            h1.rotation.x = -0.45;
            headGroup.add(h1);
        } else if (parts.horns === 2) {
            const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.55, 8), hornMat);
            stem.position.set(side * headR * 0.45, headR + 0.2, 0);
            stem.rotation.z = side * -0.4;
            const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.25, 8), hornMat);
            branch.position.set(side * 0.08, 0.05, 0);
            branch.rotation.z = side * 0.7;
            stem.add(branch);
            headGroup.add(stem);
        } else if (parts.horns === 3) {
            const torus = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.05, 8, 16, Math.PI * 1.4), hornMat);
            torus.position.set(side * (headR + 0.05), headR * 0.2, -0.05);
            torus.rotation.y = Math.PI / 2;
            headGroup.add(torus);
        } else if (parts.horns === 4) {
            const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 0.35, 10), hornMat);
            b1.position.set(side * (headR + 0.12), headR * 0.45, 0.05);
            b1.rotation.z = side * -1.3;
            const b2 = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.28, 10), hornMat);
            b2.position.set(0, 0.25, 0);
            b2.rotation.z = side * 0.9;
            b1.add(b2);
            headGroup.add(b1);
        }
    });

    // Глаза: 0-Обычные, 1-Циклоп, 2-Злые, 3-5 по телу
    function makeEye(r) {
        const eg = new THREE.Group();
        const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 14), whiteMat);
        const iris = new THREE.Mesh(new THREE.SphereGeometry(r * 0.55, 12, 12), new THREE.MeshStandardMaterial({ color: eyeCol }));
        iris.position.z = r * 0.65;
        const pupil = new THREE.Mesh(new THREE.SphereGeometry(r * 0.28, 10, 10), blackMat);
        pupil.position.z = r * 0.92;
        eg.add(ball, iris, pupil);
        return eg;
    }

    if (parts.eyes === 1) {
        const e = makeEye(headR * 0.36);
        e.position.set(0, 0.05, headR * 0.85);
        headGroup.add(e);
    } else {
        [-1, 1].forEach(side => {
            const e = makeEye(headR * 0.24);
            e.position.set(side * headR * 0.38, 0.06, headR * 0.84);
            headGroup.add(e);
            if (parts.eyes === 2) {
                const brow = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.05), blackMat);
                brow.position.set(side * headR * 0.38, 0.22, headR * 0.95);
                brow.rotation.z = side * -0.35;
                headGroup.add(brow);
            }
        });
        if (parts.eyes === 3) {
            // Ещё 3 глаза на теле!
            const spots = [[0, torsoH * 0.65, torsoD * 0.52], [-torsoW * 0.25, torsoH * 0.35, torsoD * 0.5], [torsoW * 0.25, torsoH * 0.42, torsoD * 0.5]];
            spots.forEach(p => {
                const te = makeEye(0.1);
                te.position.set(p[0], p[1], p[2]);
                torsoGroup.add(te);
            });
        }
    }

    // Шапка / Корона
    if (equipped?.head || equipped?.set) {
        const crown = new THREE.Mesh(new THREE.CylinderGeometry(headR * 0.75, headR * 0.65, 0.24, 8), goldMat);
        crown.position.y = headR + 0.08;
        headGroup.add(crown);
    }

    // РУКИ С СУСТАВАМИ (Плечо -> Локоть -> Кисть с 5 пальцами / Лапа / Клешня / Крыло)
    const arms = {};
    [-1, 1].forEach(side => {
        const shoulder = new THREE.Group();
        shoulder.position.set(side * (torsoW * 0.52 + 0.06), torsoH * 0.82, 0);
        torsoGroup.add(shoulder);

        const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, armLen * 0.5, 10), bodyMat);
        upperArm.position.y = -armLen * 0.25;
        shoulder.add(upperArm);

        const elbow = new THREE.Group();
        elbow.position.y = -armLen * 0.5;
        shoulder.add(elbow);

        const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), darkMat);
        elbow.add(elbowJoint);

        const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, armLen * 0.48, 10), bodyMat);
        forearm.position.y = -armLen * 0.24;
        elbow.add(forearm);

        const handGroup = new THREE.Group();
        handGroup.position.y = -armLen * 0.5;
        elbow.add(handGroup);

        if (parts.arms === 0 || parts.arms === 1) {
            // Ладонь и 5 пальцев (или когтистая лапа)
            const palm = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), darkMat);
            palm.scale.set(1.1, 0.8, 0.6);
            handGroup.add(palm);
            for (let f = 0; f < 5; f++) {
                const finger = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.13, 6), darkMat);
                const spread = (f - 2) * 0.28;
                finger.position.set(Math.sin(spread) * 0.09, -0.11, f === 0 ? 0.04 : 0);
                finger.rotation.z = -spread;
                if (parts.arms === 1) {
                    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.06, 6), hornMat);
                    claw.position.y = -0.08;
                    claw.rotation.x = Math.PI;
                    finger.add(claw);
                }
                handGroup.add(finger);
            }
        } else if (parts.arms === 2) {
            // Клешня
            [-1, 1].forEach(c => {
                const pincer = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 8), createMaterial(0xff3b5c, false, 3));
                pincer.position.set(c * 0.05, -0.1, 0);
                pincer.rotation.x = Math.PI;
                pincer.rotation.z = c * 0.25;
                handGroup.add(pincer);
            });
        } else {
            // Крыло-рука
            const wingArm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.35, 0.25), darkMat);
            wingArm.position.y = -0.15;
            handGroup.add(wingArm);
        }

        arms[side === -1 ? 'L' : 'R'] = { shoulder, elbow, hand: handGroup };
    });

    // НОГИ С КОЛЕНЯМИ (Бедро -> Колено -> Голень -> Ступня / Копыта / Кентавр / Кенгуру / Куриные)
    const legs = [];
    const isCentaur = parts.legs === 2;
    const legConfigs = isCentaur
        ? [[-0.22, 0.25], [0.22, 0.25], [-0.22, -0.35], [0.22, -0.35]]
        : [[-torsoW * 0.28, 0], [torsoW * 0.28, 0]];

    if (isCentaur) {
        const cBody = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 14), darkMat);
        cBody.scale.set(0.85, 0.75, 1.45);
        cBody.position.set(0, 0.15, -0.12);
        pelvis.add(cBody);
    }

    legConfigs.forEach(cfg => {
        const hip = new THREE.Group();
        hip.position.set(cfg[0], 0.15, cfg[1]);
        pelvis.add(hip);

        const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, legLen * 0.5, 10), bodyMat);
        thigh.position.y = -legLen * 0.25;
        hip.add(thigh);

        const knee = new THREE.Group();
        knee.position.y = -legLen * 0.5;
        hip.add(knee);

        const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 10), darkMat);
        knee.add(kneeCap);

        const shinW = parts.legs === 4 ? 0.04 : 0.09; // Куриные тонкие
        const shin = new THREE.Mesh(new THREE.CylinderGeometry(shinW, shinW * 0.85, legLen * 0.5, 10), parts.legs === 4 ? hornMat : bodyMat);
        shin.position.y = -legLen * 0.25;
        knee.add(shin);

        const footGroup = new THREE.Group();
        footGroup.position.y = -legLen * 0.5;
        knee.add(footGroup);

        if (parts.legs === 1 || isCentaur) {
            // Копыта
            const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.14, 10), blackMat);
            hoof.position.y = -0.05;
            footGroup.add(hoof);
        } else if (parts.legs === 3) {
            // Длинные лапы кенгуру
            const kFoot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.38), darkMat);
            kFoot.position.set(0, -0.04, 0.12);
            footGroup.add(kFoot);
        } else if (parts.legs === 4) {
            // Куриные лапки с 3 пальцами
            [-0.3, 0, 0.3].forEach(ang => {
                const toe = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.18, 6), hornMat);
                toe.rotation.x = Math.PI / 2;
                toe.rotation.z = ang;
                toe.position.set(Math.sin(ang) * 0.05, -0.02, 0.08);
                footGroup.add(toe);
            });
        } else {
            // Обычные ступни / Ботинки
            const fMat = (equipped?.feet || equipped?.set) ? goldMat : darkMat;
            const foot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.28), fMat);
            foot.position.set(0, -0.05, 0.06);
            footGroup.add(foot);
        }

        legs.push({ hip, knee, foot: footGroup });
    });

    root.userData = {
        pelvis, torsoGroup, headGroup, arms, legs,
        emote: 'idle',
        emoteTimer: 0,
        nextAutoEmote: 2.5 + Math.random() * 3
    };
    return root;
}

function init3DStage(containerId, parts, equipped, interactive) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (scenes[containerId]) {
        const old = scenes[containerId];
        old.scene.remove(old.monster);
        old.monster = buildMonster3D(parts, equipped);
        old.scene.add(old.monster);
        return;
    }

    const scene = new THREE.Scene();
    const w = container.clientWidth || 220;
    const h = container.clientHeight || 220;
    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
    camera.position.set(0, 0.85, 4.1);
    camera.lookAt(0, 0.65, 0);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    const amb = new THREE.AmbientLight(0xffffff, 0.75);
    const dir = new THREE.DirectionalLight(0xffffff, 0.95);
    dir.position.set(2, 4, 3);
    const rim = new THREE.DirectionalLight(0x00e5ff, 0.4);
    rim.position.set(-3, 2, -2);
    scene.add(amb, dir, rim);

    // Платформа-тень под ногами
    const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.85, 0.9, 0.08, 24),
        new THREE.MeshStandardMaterial({ color: 0x110826, roughness: 0.8 })
    );
    pad.position.y = -0.78;
    scene.add(pad);

    const monster = buildMonster3D(parts, equipped);
    scene.add(monster);

    const stageObj = { scene, camera, renderer, monster, container, rotY: 0, rotX: 0 };
    scenes[containerId] = stageObj;

    if (interactive) {
        let dragging = false, prevX = 0, prevY = 0;
        const onDown = (x, y) => { dragging = true; prevX = x; prevY = y; };
        const onMove = (x, y) => {
            if (!dragging) return;
            stageObj.rotY += (x - prevX) * 0.015;
            stageObj.rotX = Math.max(-0.5, Math.min(0.5, stageObj.rotX + (y - prevY) * 0.01));
            prevX = x; prevY = y;
        };
        const onUp = () => { dragging = false; };

        container.addEventListener('mousedown', e => onDown(e.clientX, e.clientY));
        window.addEventListener('mousemove', e => onMove(e.clientX, e.clientY));
        window.addEventListener('mouseup', onUp);

        container.addEventListener('touchstart', e => onDown(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
        container.addEventListener('touchmove', e => onMove(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
        container.addEventListener('touchend', onUp);
    }
}

function triggerEmote(name) {
    Object.values(scenes).forEach(st => {
        if (st.monster && st.monster.userData) {
            st.monster.userData.emote = name;
            st.monster.userData.emoteTimer = 0;
        }
    });
}

let lastFrameTime = performance.now();
function animateAll3D(now) {
    const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
    lastFrameTime = now;

    Object.values(scenes).forEach(st => {
        if (!st.container.offsetParent) return;
        const w = st.container.clientWidth;
        const h = st.container.clientHeight;
        if (w > 0 && h > 0 && (st.renderer.domElement.width !== w || st.renderer.domElement.height !== h)) {
            st.camera.aspect = w / h;
            st.camera.updateProjectionMatrix();
            st.renderer.setSize(w, h, false);
        }

        const m = st.monster;
        const ud = m.userData;
        m.rotation.y = st.rotY;
        m.rotation.x = st.rotX;

        // Автоматические случайные движения в лобби и редакторе
        if (st.container.id === 'creator-3d' || st.container.id === 'lobby-3d') {
            ud.nextAutoEmote -= dt;
            if (ud.nextAutoEmote <= 0 && ud.emote === 'idle') {
                const pool = ['flip', '67', 'dab', 'dance', 'look'];
                ud.emote = pool[Math.floor(Math.random() * pool.length)];
                ud.emoteTimer = 0;
                ud.nextAutoEmote = 3.5 + Math.random() * 3;
            }
        }

        // Базовое дыхание
        const breath = Math.sin(now * 0.004);
        ud.torsoGroup.scale.set(1 + breath * 0.025, 1 - breath * 0.02, 1 + breath * 0.025);
        ud.pelvis.position.y = 0;
        ud.pelvis.rotation.set(0, 0, 0);
        ud.headGroup.rotation.set(0, 0, 0);

        // Сброс суставов в позу покоя
        ud.arms.L.shoulder.rotation.set(0, 0, 0.25);
        ud.arms.R.shoulder.rotation.set(0, 0, -0.25);
        ud.arms.L.elbow.rotation.set(-0.2, 0, 0);
        ud.arms.R.elbow.rotation.set(-0.2, 0, 0);
        ud.legs.forEach(l => { l.hip.rotation.set(0, 0, 0); l.knee.rotation.set(0, 0, 0); });

        // Выполнение трюков и жестов
        if (ud.emote !== 'idle') {
            ud.emoteTimer += dt;
            const t = ud.emoteTimer;

            if (ud.emote === 'flip') {
                // Сальто с поджатыми коленями
                const dur = 0.85;
                if (t < dur) {
                    const p = t / dur;
                    ud.pelvis.position.y = Math.sin(p * Math.PI) * 1.3;
                    ud.pelvis.rotation.x = -p * Math.PI * 2;
                    ud.legs.forEach(l => { l.hip.rotation.x = -0.9; l.knee.rotation.x = 1.5; });
                    ud.arms.L.shoulder.rotation.x = -1.2;
                    ud.arms.R.shoulder.rotation.x = -1.2;
                } else ud.emote = 'idle';
            } else if (ud.emote === '67') {
                // Жест "6-7" (Сикс Севен): руки согнуты в локтях, ладони вверх, поочередное взвешивание вверх-вниз и пружина в коленях
                const dur = 1.8;
                if (t < dur) {
                    const wave = Math.sin(t * 11);
                    const squat = Math.abs(Math.cos(t * 5.5)) * 0.25;
                    ud.pelvis.position.y = -squat * 0.4;
                    ud.legs.forEach(l => { l.hip.rotation.x = -squat; l.knee.rotation.x = squat * 2; });

                    // Плечи разведены в стороны, локти согнуты под 90 градусов вперед!
                    ud.arms.L.shoulder.rotation.set(-0.35 + wave * 0.35, 0, 0.45);
                    ud.arms.L.elbow.rotation.set(-1.45 - wave * 0.25, 0, 0);

                    ud.arms.R.shoulder.rotation.set(-0.35 - wave * 0.35, 0, -0.45);
                    ud.arms.R.elbow.rotation.set(-1.45 + wave * 0.25, 0, 0);

                    ud.headGroup.rotation.z = wave * 0.15;
                } else ud.emote = 'idle';
            } else if (ud.emote === 'dab') {
                const dur = 1.3;
                if (t < dur) {
                    ud.arms.L.shoulder.rotation.set(-1.4, 0, 0.8);
                    ud.arms.L.elbow.rotation.set(-1.2, 0, 0);
                    ud.arms.R.shoulder.rotation.set(0, 0, -2.3);
                    ud.headGroup.rotation.set(0.35, 0.4, -0.2);
                } else ud.emote = 'idle';
            } else if (ud.emote === 'dance') {
                const dur = 2.0;
                if (t < dur) {
                    const sw = Math.sin(t * 9);
                    ud.pelvis.position.y = Math.abs(sw) * 0.25;
                    ud.pelvis.rotation.z = sw * 0.2;
                    ud.legs.forEach((l, idx) => {
                        const s = idx % 2 === 0 ? sw : -sw;
                        l.hip.rotation.x = s * 0.4;
                        l.knee.rotation.x = Math.max(0, -s * 0.7);
                    });
                    ud.arms.L.shoulder.rotation.z = 1.2 + sw * 0.6;
                    ud.arms.R.shoulder.rotation.z = -1.2 + sw * 0.6;
                } else ud.emote = 'idle';
            } else if (ud.emote === 'look') {
                const dur = 1.5;
                if (t < dur) {
                    ud.headGroup.rotation.y = Math.sin(t * 4.2) * 0.55;
                } else ud.emote = 'idle';
            }
        }

        st.renderer.render(st.scene, st.camera);
    });

    requestAnimationFrame(animateAll3D);
}
requestAnimationFrame(animateAll3D);

function openScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');
    if (id === 'screen-lobby') updateLobby();
    if (id === 'screen-creator') {
        updateCreatorLabels();
        setTimeout(() => init3DStage('creator-3d', state.parts, state.equipped, true), 30);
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
    const limits = { body: 7, fur: 4, color: 7, horns: 5, eyes: 4, eyeColor: 6, arms: 4, legs: 5, ears: 4 };
    state.parts[part] = (state.parts[part] + 1) % limits[part];
    updateCreatorLabels();
    init3DStage('creator-3d', state.parts, state.equipped, true);
}

function randomizeMonster() {
    state.parts = {
        body: Math.floor(Math.random() * 7),
        fur: Math.floor(Math.random() * 4),
        color: Math.floor(Math.random() * 7),
        horns: Math.floor(Math.random() * 5),
        eyes: Math.floor(Math.random() * 4),
        eyeColor: Math.floor(Math.random() * 6),
        arms: Math.floor(Math.random() * 4),
        legs: Math.floor(Math.random() * 5),
        ears: Math.floor(Math.random() * 4)
    };
    updateCreatorLabels();
    init3DStage('creator-3d', state.parts, state.equipped, true);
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
    setTimeout(() => init3DStage('lobby-3d', state.parts, state.equipped, true), 30);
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
    if (!item) return;
    if (state.stars < item.price) { alert('Недостаточно Stars! Пополни баланс.'); return; }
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
        body: Math.floor(Math.random() * 7), fur: Math.floor(Math.random() * 4), color: Math.floor(Math.random() * 7),
        horns: Math.floor(Math.random() * 5), eyes: Math.floor(Math.random() * 4), eyeColor: Math.floor(Math.random() * 6),
        arms: Math.floor(Math.random() * 4), legs: Math.floor(Math.random() * 5), ears: Math.floor(Math.random() * 4)
    };
    const enemyEq = { head: null, body: null, back: null, feet: null, set: null };
    if (enemyBetItem) enemyEq[enemyBetItem.slot] = enemyBetItem.id;

    document.getElementById('p1-name').innerText = state.name;
    document.getElementById('p2-name').innerText = enemyNames[Math.floor(Math.random() * enemyNames.length)];
    p1Errors = 0; p2Errors = 0;
    updateHearts();
    openScreen('screen-battle');

    setTimeout(() => {
        init3DStage('p1-3d', state.parts, state.equipped, false);
        init3DStage('p2-3d', enemyParts, enemyEq, false);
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
    setTimeout(() => { if(el) el.style.transform = 'scale(1)'; }, 90);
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
        triggerEmote('67');
        const elapsedSec = (performance.now() - battleStartTime) / 1000;
        const enemyFailChance = Math.min(0.45, 0.12 + Math.floor(elapsedSec / 10) * 0.08);
        if (Math.random() < enemyFailChance) {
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