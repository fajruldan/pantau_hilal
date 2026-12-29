/*
 * Bola bumi 3D untuk Pantau Hilal.
 * Dimuat belakangan (lazy) supaya panel data tampil lebih dulu.
 */
import * as T from './three.min.js';

const R_EARTH = 10;
const R_MOON_ORBIT = 22;
const ISS_SCALE = 1.05;
const FOV = 45;
const HALF_TAN = Math.tan((FOV / 2) * Math.PI / 180);

const COUNTRIES = [
    ['Indonesia', -0.789, 113.921], ['Jepang', 36.204, 138.252], ['Australia', -25.274, 133.775],
    ['USA', 37.09, -95.712], ['Inggris', 55.378, -3.435], ['Rusia', 61.524, 105.318],
    ['Cina', 35.861, 104.195], ['India', 20.593, 78.962], ['Arab Saudi', 23.885, 45.079],
    ['Mesir', 26.82, 30.802], ['Brasil', -14.235, -51.925], ['Afsel', -30.559, 22.937]
];

const latLonToVec = (lat, lon, radius) => {
    const phi = (90 - lat) * Math.PI / 180, theta = lon * Math.PI / 180;
    return new T.Vector3(radius * Math.sin(phi) * Math.cos(theta), radius * Math.cos(phi), -radius * Math.sin(phi) * Math.sin(theta));
};

function glowTexture(r, g, b) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, `rgba(${r},${g},${b},1)`);
    grad.addColorStop(0.3, `rgba(${r},${g},${b},0.5)`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(c);
}

const glowSprite = (r, g, b, size) => {
    const s = new T.Sprite(new T.SpriteMaterial({ map: glowTexture(r, g, b), blending: T.AdditiveBlending, depthWrite: false }));
    s.scale.set(size, size, 1);
    return s;
};

/** Membuat adegan 3D. Melempar error bila WebGL tidak tersedia. */
export async function buatBumi(container, { ringan }) {
    // Renderer dibuat paling awal: kalau WebGL tidak ada, tekstur tidak perlu diunduh.
    const renderer = new T.WebGLRenderer({ antialias: !ringan, powerPreference: ringan ? 'low-power' : 'default' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, ringan ? 1.5 : 2));
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(FOV, 1, 0.1, 1000);
    const labelRenderer = new T.CSS2DRenderer();
    labelRenderer.domElement.className = 'label-layer';

    const loader = new T.TextureLoader();
    const tekstur = (nama, warna = true) => loader.loadAsync('assets/' + nama).then(t => {
        if (warna) t.colorSpace = T.SRGBColorSpace;
        return t;
    });

    // Hanya peta bumi yang ditunggu. Kalau gagal, bola biru polos tetap tampil.
    const petaBumi = await tekstur(ringan ? 'bumi-1k.webp' : 'bumi-2k.webp').catch(() => null);
    if (petaBumi) petaBumi.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());

    // --- Cahaya & matahari ---
    scene.add(new T.AmbientLight(0x9fb4d8, 0.7));
    const sunLight = new T.DirectionalLight(0xffffff, 4.2);
    const sunGlow = glowSprite(255, 240, 220, 60);
    scene.add(sunLight, sunGlow);

    // --- Bumi ---
    const seg = ringan ? 40 : 56;
    const earthMat = new T.MeshStandardMaterial({ map: petaBumi, color: petaBumi ? 0xffffff : 0x1d4e89, roughness: 0.85, metalness: 0.05 });
    const earth = new T.Mesh(new T.SphereGeometry(R_EARTH, seg, seg), earthMat);
    earth.add(new T.Mesh(
        new T.SphereGeometry(R_EARTH + 0.3, 32, 32),
        new T.MeshBasicMaterial({ color: 0x00aaff, transparent: true, opacity: 0.15, blending: T.AdditiveBlending, side: T.BackSide })
    ));
    scene.add(earth);

    // --- Bulan ---
    const moonMat = new T.MeshStandardMaterial({ color: 0xb8b8b8, roughness: 1, metalness: 0 });
    const moon = new T.Mesh(new T.SphereGeometry(R_EARTH * 0.27, 28, 28), moonMat);
    scene.add(moon);

    // --- Awan ---
    let clouds = null;

    // Tekstur pelengkap menyusul tanpa menahan tampilan awal.
    tekstur('awan.webp').then(map => {
        clouds = new T.Mesh(
            new T.SphereGeometry(R_EARTH + 0.15, seg, seg),
            new T.MeshStandardMaterial({ map, transparent: true, opacity: 0.6, blending: T.AdditiveBlending, depthWrite: false })
        );
        earth.add(clouds);
    }).catch(() => {});
    tekstur('bulan.webp').then(map => { moonMat.map = map; moonMat.color.set(0xffffff); moonMat.needsUpdate = true; }).catch(() => {});
    tekstur('bumi-kasar.webp', false).then(map => { earthMat.roughnessMap = map; earthMat.roughness = 1; earthMat.needsUpdate = true; }).catch(() => {});

    // --- Bintang ---
    const n = ringan ? 700 : 1500, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
        const v = latLonToVec(Math.asin(2 * Math.random() - 1) * 180 / Math.PI, Math.random() * 360, 140 + Math.random() * 140);
        v.toArray(pos, i * 3);
    }
    const starGeo = new T.BufferGeometry();
    starGeo.setAttribute('position', new T.BufferAttribute(pos, 3));
    scene.add(new T.Points(starGeo, new T.PointsMaterial({ color: 0xffffff, size: 0.45, transparent: true, opacity: 0.7 })));

    // --- Label negara ---
    const labels = COUNTRIES.map(([nama, lat, lon]) => {
        const div = document.createElement('div');
        div.className = 'country-label';
        div.textContent = nama;
        const obj = new T.CSS2DObject(div);
        obj.position.copy(latLonToVec(lat, lon, R_EARTH + 0.2));
        earth.add(obj);
        return { el: div, dir: obj.position.clone().normalize(), tampak: null };
    });

    // --- Penanda lokasi pengamat ---
    const pin = new T.Group();
    pin.add(new T.Mesh(new T.SphereGeometry(0.11, 12, 12), new T.MeshBasicMaterial({ color: 0xffb300 })), glowSprite(255, 179, 0, 1.1));
    earth.add(pin);

    // --- ISS & jejaknya ---
    const iss = new T.Group();
    const panelMat = new T.MeshStandardMaterial({ color: 0x3a5fa8, metalness: 0.4, roughness: 0.4 });
    const p1 = new T.Mesh(new T.BoxGeometry(0.8, 0.02, 0.3), panelMat), p2 = p1.clone();
    p1.position.x = 0.6; p2.position.x = -0.6;
    iss.add(new T.Mesh(new T.BoxGeometry(0.3, 0.1, 0.1), new T.MeshStandardMaterial({ color: 0xffffff })), p1, p2, glowSprite(0, 229, 255, 1.5));
    iss.visible = false;
    scene.add(iss);

    const MAX_JEJAK = 120;
    const trailAttr = new T.BufferAttribute(new Float32Array(MAX_JEJAK * 3), 3).setUsage(T.DynamicDrawUsage);
    const trailGeo = new T.BufferGeometry();
    trailGeo.setAttribute('position', trailAttr);
    trailGeo.setDrawRange(0, 0);
    const trail = new T.Line(trailGeo, new T.LineBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.5 }));
    trail.frustumCulled = false;
    scene.add(trail);
    let jejak = 0;
    const issTarget = new T.Vector3();

    // --- Kamera & kontrol ---
    container.append(renderer.domElement, labelRenderer.domElement);
    const controls = new T.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.rotateSpeed = 0.6;
    controls.minDistance = R_EARTH + 1.5;
    controls.maxDistance = 120;
    controls.enablePan = false;

    let jarakPas = 0, terbang = null, sibukSampai = 0;
    camera.position.copy(latLonToVec(8, 116, 40));
    controls.addEventListener('start', () => { terbang = null; });
    controls.addEventListener('change', () => { sibukSampai = performance.now() + 400; });

    /** Menaruh bola bumi di tengah area layar yang tidak tertutup panel. */
    function atur({ kiri, atas, kanan, bawah, isi }) {
        const w = container.clientWidth, h = container.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h);
        labelRenderer.setSize(w, h);
        camera.aspect = w / h;
        camera.setViewOffset(w, h, w / 2 - (kiri + kanan) / 2, h / 2 - (atas + bawah) / 2, w, h);
        const rPx = Math.max(60, Math.min(kanan - kiri, bawah - atas) / 2 * isi);
        const jarakBaru = Math.min(118, (R_EARTH + 0.3) / Math.sin(Math.atan(rPx * HALF_TAN / (h / 2))));
        // Jarak hanya disetel ulang kalau pengguna belum memperbesar/memperkecil sendiri.
        if (!jarakPas || Math.abs(camera.position.length() - jarakPas) < 0.5) camera.position.setLength(jarakBaru);
        jarakPas = jarakBaru;
    }

    const arah = new T.Vector3();
    let akhir = 0, jalan = true;
    function gambar(t) {
        if (!jalan) return;
        requestAnimationFrame(gambar);
        // Hemat baterai: 30 fps saat diam, penuh saat bumi diputar.
        const sibuk = terbang || t < sibukSampai;
        if (!sibuk && t - akhir < 31) return;
        const dt = Math.min(0.1, (t - akhir) / 1000);
        akhir = t;

        if (clouds) clouds.rotation.y += 0.02 * dt;
        if (iss.visible) {
            if (iss.position.distanceTo(issTarget) > 4) iss.position.copy(issTarget);
            else iss.position.lerp(issTarget, 1 - Math.exp(-0.8 * dt));
            iss.position.setLength(R_EARTH * ISS_SCALE);
            iss.lookAt(0, 0, 0);
        }
        if (terbang) {
            terbang.p = Math.min(1, terbang.p + dt / 1.1);
            const e = 1 - Math.pow(1 - terbang.p, 3), len = camera.position.length();
            camera.position.lerpVectors(terbang.dari, terbang.ke, e).setLength(len);
            if (terbang.p === 1) terbang = null;
        }
        controls.update();

        // Bulan disembunyikan bila kamera masuk terlalu dekat dengannya.
        moon.visible = camera.position.distanceTo(moon.position) > 6;
        const jarak = camera.position.length(), batas = R_EARTH / jarak + 0.22;
        arah.copy(camera.position).divideScalar(jarak);
        for (const l of labels) {
            const tampak = arah.dot(l.dir) > batas;
            if (tampak !== l.tampak) { l.tampak = tampak; l.el.style.opacity = tampak ? '1' : '0'; }
        }
        renderer.render(scene, camera);
        labelRenderer.render(scene, camera);
    }

    renderer.domElement.addEventListener('webglcontextlost', e => e.preventDefault());

    return {
        atur,
        mulai() { requestAnimationFrame(gambar); },
        setMatahari(lat, lon) {
            const p = latLonToVec(lat, lon, 250);
            sunLight.position.copy(p);
            sunGlow.position.copy(p);
        },
        setBulan(lat, lon) {
            moon.position.copy(latLonToVec(lat, lon, R_MOON_ORBIT));
            moon.lookAt(0, 0, 0);
        },
        setISS(lat, lon) {
            issTarget.copy(latLonToVec(lat, lon, R_EARTH * ISS_SCALE));
            if (!iss.visible) { iss.position.copy(issTarget); iss.visible = true; }
            if (jejak === MAX_JEJAK) { trailAttr.array.copyWithin(0, 3); jejak--; }
            issTarget.toArray(trailAttr.array, jejak * 3);
            jejak++;
            trailGeo.setDrawRange(0, jejak);
            trailAttr.needsUpdate = true;
        },
        setLokasi(lat, lon, langsung) {
            pin.position.copy(latLonToVec(lat, lon, R_EARTH + 0.05));
            const ke = latLonToVec(Math.max(-60, Math.min(60, lat + 10)), lon, camera.position.length());
            if (langsung) camera.position.copy(ke);
            else terbang = { dari: camera.position.clone(), ke, p: 0 };
        }
    };
}
