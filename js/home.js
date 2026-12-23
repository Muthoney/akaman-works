// Home page: a small 3D model that visitors design themselves.
import {
    ACESFilmicToneMapping, BoxGeometry, BufferGeometry, CanvasTexture, Color,
    CylinderGeometry, DirectionalLight, Float32BufferAttribute, Group,
    HemisphereLight, IcosahedronGeometry, Mesh, MeshStandardMaterial,
    PCFSoftShadowMap, PerspectiveCamera, PointLight, RepeatWrapping, Scene,
    SRGBColorSpace, WebGLRenderer
} from './vendor/three-lite.min.js';

const designer = document.getElementById('designer');
const canvas = document.getElementById('model');
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

const choice = { floors: '2', roof: 'hip', walls: 'white', pool: false, pergola: true, time: 'day' };

// ----- The visitor's design in words, used on the page and in the inquiry -----
const describe = () => {
    const floors = { 1: 'a single-storey house', 2: 'a two-storey house', 3: 'a three-storey house' }[choice.floors];
    const roof = { flat: 'a flat roof', hip: 'a hipped roof', gable: 'a gable roof' }[choice.roof];
    const walls = { white: 'white walls', stone: 'stone walls', brick: 'brick walls' }[choice.walls];
    const parts = [roof, walls];
    if (choice.pool) parts.push('a pool');
    if (choice.pergola) parts.push('a pergola');
    return `${floors} with ${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
};

let modelChanged = () => {};

const refresh = () => {
    designer.querySelectorAll('[data-set]').forEach(button => {
        const [key, value] = button.dataset.set.split(':');
        const on = value === undefined ? choice[key] : choice[key] === value;
        button.setAttribute('aria-pressed', String(on));
    });
    const words = describe();
    document.getElementById('designWords').textContent = `You've designed ${words}.`;
    document.getElementById('sendDesign').href =
        `contact.html?idea=${encodeURIComponent(`I designed this on your website: ${words}.`)}#project-form`;
    designer.classList.toggle('is-night', choice.time === 'night');
    modelChanged();
};

designer.addEventListener('click', event => {
    const button = event.target.closest('[data-set]');
    if (!button) return;
    const [key, value] = button.dataset.set.split(':');
    choice[key] = value === undefined ? !choice[key] : value;
    refresh();
});

// ----- The model -----
const startModel = () => {
    const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFSoftShadowMap;
    renderer.toneMapping = ACESFilmicToneMapping;

    const scene = new Scene();
    const camera = new PerspectiveCamera(30, 1, 1, 200);

    // Small repeatable random numbers keep textures and planting the same on each visit
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

    const texture = paint => {
        const picture = document.createElement('canvas');
        picture.width = picture.height = 256;
        paint(picture.getContext('2d'));
        const result = new CanvasTexture(picture);
        result.wrapS = result.wrapT = RepeatWrapping;
        result.colorSpace = SRGBColorSpace;
        result.anisotropy = 8;
        return result;
    };
    const fill = (pen, colour, ...box) => { pen.fillStyle = colour; pen.fillRect(...box); };
    const pick = list => list[Math.floor(random() * list.length)];

    const surface = (options, paint) => new MeshStandardMaterial({
        roughness: 0.9, ...options, ...(paint && { map: texture(paint) })
    });

    // One texture tile covers 2 x 2 metres
    const walls = {
        white: surface({}, pen => {
            fill(pen, '#efe9df', 0, 0, 256, 256);
            for (let y = 0; y < 256; y += 64) fill(pen, '#cfc6b8', 0, y, 256, 3);
        }),
        stone: surface({}, pen => {
            fill(pen, '#6f675d', 0, 0, 256, 256);
            for (let row = 0; row < 8; row++) {
                for (let x = row % 2 ? -26 : 0; x < 256;) {
                    const width = 30 + Math.floor(random() * 38);
                    const end = Math.min(x + width, row % 2 ? 230 : 256);
                    fill(pen, pick(['#a89c8b', '#94897b', '#b7a993', '#857d73', '#a08d76']), x + 2, row * 32 + 2, end - x - 3, 29);
                    x = end;
                    if (row % 2 && x >= 230) break;
                }
            }
        }),
        brick: surface({}, pen => {
            fill(pen, '#b7a08c', 0, 0, 256, 256);
            for (let row = 0; row < 16; row++) {
                for (let i = -1; i < 5; i++) {
                    seed = 100 + row * 17 + ((i + 4) % 4) * 5;
                    random();
                    fill(pen, pick(['#96503a', '#8a4632', '#a35a41', '#7f3f2e']), i * 64 + (row % 2) * 32 + 1, row * 16 + 1, 61, 13);
                }
            }
        })
    };
    seed = 41;

    const timber = surface({}, pen => {
        for (let i = 0; i < 16; i++) {
            fill(pen, pick(['#a8683c', '#9b5d34', '#b47444']), i * 16, 0, 16, 256);
            fill(pen, '#6d3f22', i * 16, 0, 2, 256);
        }
    });
    const tiles = surface({ roughness: 0.7 }, pen => {
        fill(pen, '#4a4643', 0, 0, 256, 256);
        for (let y = 0; y < 256; y += 32) {
            fill(pen, '#2f2c2a', 0, y, 256, 5);
            for (let x = 0; x < 256; x += 32) fill(pen, '#3a3634', x + (y % 64 ? 16 : 0), y, 3, 32);
        }
    });
    const paving = surface({}, pen => {
        fill(pen, '#8f8574', 0, 0, 256, 256);
        for (const [x, y] of [[0, 0], [128, 0], [0, 128], [128, 128]]) fill(pen, pick(['#d3c7b2', '#c8bba5', '#dbd0bd']), x + 3, y + 3, 122, 122);
    });
    const dark = surface({ color: '#2a2523', roughness: 0.6 });
    const trim = surface({ color: '#d9cfbf' });
    const plinth = surface({ color: '#6b4a34', roughness: 0.6 });
    const grass = surface({ color: '#7f9a4e' });
    const leaves = ['#4f7238', '#628843', '#3f5f31'].map(color => surface({ color, flatShading: true }));
    const bark = surface({ color: '#5b4030' });
    const glass = surface({ color: '#6d8796', roughness: 0.12, metalness: 0.3, emissive: '#ffb45a', emissiveIntensity: 0 });
    const rail = surface({ color: '#bcd0d6', transparent: true, opacity: 0.35, roughness: 0.1 });
    const water = surface({ color: '#3fa3b5', roughness: 0.08, metalness: 0.1, emissive: '#1fa6c4', emissiveIntensity: 0.05 });
    const cushion = surface({ color: '#c4572c' });

    const add = (parent, geometry, material, x, y, z) => {
        const mesh = new Mesh(geometry, material);
        mesh.position.set(x, y, z);
        mesh.castShadow = material !== rail;
        mesh.receiveShadow = true;
        parent.add(mesh);
        return mesh;
    };

    // A box standing on height y, with its texture scaled in metres
    const box = (parent, w, h, d, material, x = 0, y = 0, z = 0) => {
        const geometry = new BoxGeometry(w, h, d);
        const uv = geometry.attributes.uv;
        [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]].forEach(([u, v], face) => {
            for (let i = face * 4; i < face * 4 + 4; i++) uv.setXY(i, uv.getX(i) * u / 2, uv.getY(i) * v / 2);
        });
        return add(parent, geometry, material, x, y + h / 2, z);
    };

    // Flat faces from corner lists; texture runs along the bottom edge
    const faces = (parent, polygons, material) => {
        const points = [];
        const uvs = [];
        for (const polygon of polygons) {
            const [a, b] = polygon;
            const along = Math.hypot(b[0] - a[0], b[2] - a[2]);
            const direction = [(b[0] - a[0]) / along, (b[2] - a[2]) / along];
            const place = p => {
                const u = (p[0] - a[0]) * direction[0] + (p[2] - a[2]) * direction[1];
                const out = (p[0] - a[0]) * direction[1] - (p[2] - a[2]) * direction[0];
                return [u / 2, Math.hypot(out, p[1] - a[1]) / 2];
            };
            for (let i = 1; i < polygon.length - 1; i++) {
                for (const p of [a, polygon[i], polygon[i + 1]]) {
                    points.push(...p);
                    uvs.push(...place(p));
                }
            }
        }
        const geometry = new BufferGeometry();
        geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
        geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
        geometry.computeVertexNormals();
        return add(parent, geometry, material, 0, 0, 0);
    };

    // A window built facing forwards, then turned to its wall
    const window3d = (parent, w, h, x, y, z, turn = 0) => {
        const group = new Group();
        box(group, w + 0.24, h + 0.24, 0.1, trim, 0, -0.12, 0);
        box(group, w, h, 0.14, dark);
        const panes = Math.max(2, Math.round(w / 0.95));
        const width = (w - 0.09 * (panes + 1)) / panes;
        for (let i = 0; i < panes; i++) {
            const left = -w / 2 + 0.09 + width / 2 + i * (width + 0.09);
            box(group, width, h * 0.62, 0.18, glass, left, 0.08, 0);
            box(group, width, h * 0.38 - 0.25, 0.18, glass, left, h * 0.62 + 0.17, 0);
        }
        group.position.set(x, y, z);
        group.rotation.y = turn;
        parent.add(group);
    };

    const roof = (parent, type, w, d, y, wall) => {
        const W = w / 2 + 0.75;
        const D = d / 2 + 0.75;
        box(parent, W * 2 - 0.1, 0.07, D * 2 - 0.1, timber, 0, y, 0);
        box(parent, W * 2, 0.26, D * 2, dark, 0, y + 0.07, 0);
        const base = y + 0.33;

        if (type === 'flat') {
            box(parent, W * 2 - 0.5, 0.05, D * 2 - 0.5, trim, 0, base, 0);
            return;
        }
        const height = D * (type === 'hip' ? 0.52 : 0.62);
        const ridge = type === 'hip' ? Math.max(0.05, W - D) : W;
        const top = base + height;
        const a = [-W, base, D], b = [W, base, D], c = [W, base, -D], e = [-W, base, -D];
        const l = [-ridge, top, 0], r = [ridge, top, 0];
        faces(parent, [[a, b, r, l], [c, e, l, r]], tiles);
        if (type === 'hip') {
            faces(parent, [[b, c, r], [e, a, l]], tiles);
        } else {
            faces(parent, [[b, c, r], [e, a, l]], wall);
        }
        box(parent, ridge * 2, 0.12, 0.22, dark, 0, top - 0.05, 0);
    };

    // ----- The site the house stands on -----
    const site = new Group();
    add(site, new CylinderGeometry(12.6, 12.6, 0.5, 96), plinth, 0, -0.3, 0);
    add(site, new CylinderGeometry(12.4, 12.4, 0.1, 96), grass, 0, -0.03, 0);
    for (let i = 0; i < 4; i++) box(site, 2.2, 0.06, 1.7, paving, 1.1, 0.02, 5.2 + i * 1.9);

    const bush = (x, z, size) => {
        const ball = add(site, new IcosahedronGeometry(size, 1), pick(leaves), x, size * 0.55, z);
        ball.rotation.set(random() * 3, random() * 3, 0);
    };
    const tree = (x, z, size) => {
        add(site, new CylinderGeometry(0.1 * size, 0.16 * size, 1.8 * size, 7), bark, x, 0.9 * size, z);
        for (const [dx, y, dz, r] of [[0, 2.7, 0, 1.15], [0.6, 2.2, 0.3, 0.8], [-0.55, 2.3, -0.3, 0.85]]) {
            const crown = add(site, new IcosahedronGeometry(r * size, 1), pick(leaves), x + dx * size, y * size, z + dz * size);
            crown.rotation.set(random() * 3, random() * 3, 0);
        }
    };
    [[-9, -5.6, 1.25], [-4.6, -9, 1.45], [2.4, -9.8, 1.15], [8.4, -7, 1.35], [10.4, 4.6, 0.95], [-10.8, 2.8, 0.9]].forEach(t => tree(...t));
    for (let x = -3.4; x <= 5; x += 0.95) if (Math.abs(x - 1.1) > 1.6) bush(x, 4.3 + random() * 0.2, 0.42 + random() * 0.16);
    for (let i = 0; i < 9; i++) bush(-7.6 + i * 1.9, -5.2 - random() * 0.4, 0.5 + random() * 0.25);
    [[3, 9.6, 0.6], [3.9, 9, 0.45], [-0.9, 10.6, 0.5], [8.6, 7.2, 0.6], [9.3, 6.4, 0.45]].forEach(b => bush(...b));
    scene.add(site);

    // ----- House parts. Each has a signature, so only what changed is rebuilt -----
    const storeys = [
        { w: 8, d: 6.4, x: 0, z: 0 },
        { w: 7.4, d: 6.2, x: 0.7, z: 0.45 },
        { w: 5.2, d: 5, x: -0.2, z: 0.1 }
    ];
    const RISE = 3.05;

    const storey = (index, wallName) => {
        const { w, d } = storeys[index];
        const group = new Group();
        const wall = walls[wallName];
        const front = d / 2 + 0.03;
        const side = w / 2 + 0.03;
        box(group, w, 2.8, d, wall);

        if (index === 0) {
            box(group, 2.7, 2.72, 0.12, timber, 1.1, 0, front);
            box(group, 1.1, 2.25, 0.2, dark, 1.1, 0.08, front);
            box(group, 0.7, 1.85, 0.24, glass, 1.1, 0.26, front);
            box(group, 3, 0.14, 1.3, paving, 1.1, 0, front + 0.65);
            window3d(group, 2.3, 1.8, -1.9, 0.6, front);
            window3d(group, 0.95, 1.8, 3.2, 0.6, front);
        } else {
            window3d(group, w * 0.36, 1.85, -w * 0.24, 0.5, front);
            window3d(group, w * 0.24, 1.85, w * 0.25, 0.5, front);
        }
        for (const [z, size] of [[-d * 0.24, 1.3], [d * 0.22, 1.7]]) {
            window3d(group, size, 1.6, side, 0.65, z, Math.PI / 2);
            if (index > 0) window3d(group, size, 1.6, -side, 0.65, z, -Math.PI / 2);
        }
        window3d(group, 2, 1.5, -w * 0.22, 0.75, -front, Math.PI);
        window3d(group, 1.5, 1.5, w * 0.24, 0.75, -front, Math.PI);
        return group;
    };

    // Terrace slab and railing over a storey that has another one above
    const terrace = index => {
        const { w, d } = storeys[index];
        const above = storeys[index + 1];
        const group = new Group();
        const W = Math.max(w, above.w) + 1;
        const D = Math.max(d, above.d) + 1;
        box(group, W, 0.06, D, timber);
        box(group, W + 0.06, 0.2, D + 0.06, dark, 0, 0.05, 0);
        if (index === 1) {
            for (const z of [D / 2 - 0.1, -D / 2 + 0.1]) box(group, W - 0.2, 0.85, 0.04, rail, 0, 0.24, z);
            for (const x of [W / 2 - 0.1, -W / 2 + 0.1]) box(group, 0.04, 0.85, D - 0.2, rail, x, 0.24, 0);
        }
        return group;
    };

    const plan = () => {
        const floors = Number(choice.floors);
        const parts = [];
        for (let i = 0; i < floors; i++) {
            const { x, z, w, d } = storeys[i];
            parts.push({ key: `floor${i}`, sign: choice.walls, at: [x, i * RISE, z], build: () => storey(i, choice.walls) });
            if (i < floors - 1) {
                const next = storeys[i + 1];
                parts.push({ key: `slab${i}`, sign: '', at: [(x + next.x) / 2, i * RISE + 2.8, (z + next.z) / 2], build: () => terrace(i) });
            } else {
                parts.push({
                    key: 'roof', sign: choice.roof + floors + (choice.roof === 'gable' ? choice.walls : ''),
                    at: [x, i * RISE + 2.8, z],
                    build: () => { const g = new Group(); roof(g, choice.roof, w, d, 0, walls[choice.walls]); return g; }
                });
            }
        }
        parts.push({
            key: 'wing', sign: choice.walls + choice.roof, at: [-6, 0, 0.3],
            build: () => {
                const g = new Group();
                box(g, 4, 2.45, 4.6, walls[choice.walls === 'stone' ? 'white' : 'stone']);
                window3d(g, 2.3, 1.5, 0, 0.55, 2.33);
                window3d(g, 1.8, 1.5, -2.03, 0.55, 0, -Math.PI / 2);
                roof(g, choice.roof, 4, 4.6, 2.45, walls[choice.walls === 'stone' ? 'white' : 'stone']);
                return g;
            }
        });
        if (choice.pergola) parts.push({
            key: 'pergola', sign: '', at: [6.9, 0, 0.2],
            build: () => {
                const g = new Group();
                box(g, 4.4, 0.12, 5, timber);
                for (const x of [-2, 2]) for (const z of [-2.3, 2.3]) box(g, 0.18, 2.5, 0.18, timber, x, 0.12, z);
                for (const x of [-2, 2]) box(g, 0.16, 0.24, 5.2, timber, x, 2.5, 0);
                for (let z = -2.4; z <= 2.45; z += 0.48) box(g, 4.9, 0.14, 0.1, timber, 0, 2.74, z);
                for (const z of [-0.9, 0.9]) {
                    box(g, 1.7, 0.2, 0.7, cushion, 0.3, 0.32, z);
                    box(g, 1.7, 0.1, 0.78, dark, 0.3, 0.22, z);
                    box(g, 0.2, 0.6, 0.7, cushion, -0.6, 0.4, z);
                }
                return g;
            }
        });
        if (choice.pool) parts.push({
            key: 'pool', sign: '', at: [-4.5, 0, 6.6],
            build: () => {
                const g = new Group();
                box(g, 6.4, 0.1, 3.6, paving);
                box(g, 5.3, 0.05, 2.5, water, 0, 0.08, 0).castShadow = false;
                return g;
            }
        });
        return parts;
    };

    // ----- Building it, piece by piece -----
    const house = new Group();
    scene.add(house);
    const built = new Map();
    let falling = [];

    const assemble = now => {
        const wanted = plan();
        const keys = new Set(wanted.map(part => part.key));

        for (const [key, part] of built) {
            const match = wanted.find(item => item.key === key);
            if (!keys.has(key) || match.sign !== part.sign) {
                house.remove(part.group);
                part.group.traverse(item => item.geometry?.dispose());
                built.delete(key);
                falling = falling.filter(item => item.group !== part.group);
            }
        }

        let order = 0;
        for (const { key, sign, at, build } of wanted) {
            const kept = built.get(key);
            if (kept) {
                kept.group.position.set(...at);
                continue;
            }
            const group = build();
            group.position.set(...at);
            house.add(group);
            built.set(key, { sign, group });
            if (!calm.matches) {
                group.visible = false;
                falling.push({ group, y: at[1], start: now + order++ * 110 });
            }
        }
        falling.forEach(item => {
            const entry = [...built.values()].find(part => part.group === item.group);
            const match = wanted.find(part => built.get(part.key) === entry);
            if (match) item.y = match.at[1];
        });
    };

    // Drops in and settles with one small bounce
    const settle = t => {
        if (t < 0.62) return 1 - (t / 0.62) ** 2;
        const bounce = (t - 0.62) / 0.38;
        return 0.07 * Math.sin(bounce * Math.PI);
    };

    // ----- Light -----
    const sky = new HemisphereLight('#fff4e2', '#8a7a5c', 1.5);
    const sun = new DirectionalLight('#ffe9c8', 3.2);
    sun.position.set(13, 21, 15);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 5, far: 60 });
    sun.shadow.normalBias = 0.04;
    const porch = new PointLight('#ffb25e', 0, 13, 1.6);
    porch.position.set(1.1, 2.4, 5);
    const lounge = new PointLight('#ffb25e', 0, 11, 1.6);
    lounge.position.set(7, 2.2, 0.6);
    const wingLamp = new PointLight('#ffb25e', 0, 10, 1.6);
    wingLamp.position.set(-6, 2, 4.4);
    scene.add(sky, sun, porch, lounge, wingLamp);

    const skyColours = [new Color('#fff4e2'), new Color('#5a70b0')];
    const sunColours = [new Color('#ffe9c8'), new Color('#8ea6e6')];
    const mix = (a, b, t) => a + (b - a) * t;
    let night = 0;

    const relight = () => {
        sky.color.lerpColors(skyColours[0], skyColours[1], night);
        sky.intensity = mix(1.5, 0.55, night);
        sun.color.lerpColors(sunColours[0], sunColours[1], night);
        sun.intensity = mix(3.2, 0.75, night);
        glass.emissiveIntensity = night * 1.5;
        water.emissiveIntensity = mix(0.05, 0.9, night);
        porch.intensity = night * 38;
        lounge.intensity = choice.pergola ? night * 26 : 0;
        wingLamp.intensity = night * 20;
    };

    // ----- Camera -----
    let angle = -0.55;
    let tilt = 0.36;
    let goalAngle = angle;
    let goalTilt = tilt;
    let touched = false;
    let distance = 42;

    const resize = () => {
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        // On wide screens the model sits in the space right of the text
        const wide = window.innerWidth > 980;
        const room = wide ? w * 0.6 : w;
        const viewTall = 2 * Math.tan(Math.PI / 12);
        distance = Math.max(27.5 / (viewTall * room / h), wide ? 33 : 30);
        if (wide) camera.setViewOffset(w, h, -(w * 0.69 - w / 2), 0, w, h);
        else camera.clearViewOffset();
        camera.updateProjectionMatrix();
    };

    // ----- Drawing, only while something moves and the model is on screen -----
    let frame = 0;
    let last = 0;
    let seen = true;
    let dirty = true;

    const tick = now => {
        frame = 0;
        const delta = Math.min(0.05, (now - last) / 1000);
        last = now;

        if (dirty) {
            assemble(now);
            dirty = false;
        }

        falling = falling.filter(({ group, y, start }) => {
            const t = (now - start) / 620;
            if (t < 0) return true;
            group.visible = true;
            group.position.y = t >= 1 ? y : y + settle(t) * 7;
            return t < 1;
        });

        const goalNight = choice.time === 'night' ? 1 : 0;
        const pace = calm.matches ? 1 : 1 - Math.exp(-delta * 4);
        night = Math.abs(goalNight - night) < 0.004 ? goalNight : mix(night, goalNight, pace);
        relight();

        const turning = !touched && !calm.matches;
        if (turning) goalAngle += delta * 0.13;
        const follow = calm.matches ? 1 : 1 - Math.exp(-delta * 9);
        angle = mix(angle, goalAngle, follow);
        tilt = mix(tilt, goalTilt, follow);
        const centre = 1.6 + Number(choice.floors) * 0.5;
        camera.position.set(
            Math.sin(angle) * Math.cos(tilt) * distance,
            Math.sin(tilt) * distance + centre,
            Math.cos(angle) * Math.cos(tilt) * distance
        );
        camera.lookAt(0, centre, 0);
        renderer.render(scene, camera);

        const moving = turning || falling.length || night !== goalNight ||
            Math.abs(goalAngle - angle) + Math.abs(goalTilt - tilt) > 0.0005;
        if (moving) wake();
    };
    const wake = () => {
        if (seen && !frame) {
            last = performance.now();
            frame = requestAnimationFrame(tick);
        }
    };

    modelChanged = () => {
        dirty = true;
        wake();
    };

    let drag = null;
    canvas.addEventListener('pointerdown', event => {
        touched = true;
        drag = { x: event.clientX, y: event.clientY, angle: goalAngle, tilt: goalTilt };
        canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', event => {
        if (!drag) return;
        goalAngle = drag.angle - (event.clientX - drag.x) * 0.008;
        goalTilt = Math.min(1.1, Math.max(0.12, drag.tilt + (event.clientY - drag.y) * 0.004));
        wake();
    });
    for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => { drag = null; });
    canvas.addEventListener('keydown', event => {
        const turn = { ArrowLeft: -0.35, ArrowRight: 0.35 }[event.key];
        if (!turn) return;
        touched = true;
        goalAngle += turn;
        event.preventDefault();
        wake();
    });

    new ResizeObserver(() => { resize(); wake(); }).observe(canvas);
    new IntersectionObserver(([entry]) => {
        seen = entry.isIntersecting;
        wake();
    }).observe(canvas);
    resize();
};

if (designer && canvas) {
    try {
        startModel();
        designer.classList.add('has-model');
    } catch (error) {
        // No 3D on this device: the page keeps its still picture instead
        console.warn('3D model unavailable:', error.message);
    }
    refresh();
}
