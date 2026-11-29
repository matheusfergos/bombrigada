(() => {
    'use strict';
    const W = 400, H = 240, N = 44, SIDE = 10;
    const cv = document.getElementById('c'), ctx = cv.getContext('2d');
    cv.width = W; cv.height = H; ctx.imageSmoothingEnabled = false;
    const stage = document.getElementById('stage');
    function resize() {
        const s = Math.min(innerWidth / W, innerHeight / H);
        const k = s >= 2 ? Math.floor(s) : s;
        stage.style.width = W * k + 'px'; stage.style.height = H * k + 'px';
    }
    addEventListener('resize', resize); resize();
    try { document.fonts.load('8px "Press Start 2P"'); } catch (e) { }

    /* ---------- utilidades ---------- */

    function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    const R = Math.random;
    const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255];
    function sprite(w, h, fn) {
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const g = c.getContext('2d'), id = g.createImageData(w, h), d = id.data;
        const put = (x, y, col) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 4; d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = col[3] === undefined ? 255 : col[3]; };
        fn(put); g.putImageData(id, 0, 0); return c;
    }
    
    const ins = (x, y, m = 0.82) => Math.abs(x + 0.5 - 16) / 16 + Math.abs(y + 0.5 - 8) / 8 <= m;

    /* ---------- sprites de terreno ---------- */
    const GRASS = 0, WATER = 1, SAND = 2, PAD = 3, ASH = 4;
    function diamond(pal, seed, extra) {
        const P = pal.map(hex);
        return sprite(32, 16, put => {
            const r = rng(seed);
            for (let y = 0; y < 16; y++) {
                const half = y < 8 ? (y + 1) * 2 : (16 - y) * 2;
                for (let x = 16 - half; x < 16 + half; x++) {
                    let c = P[0]; const v = r();
                    if (v < .16) c = P[1]; else if (v < .24) c = P[2];
                    if (y < 8 && x <= 16 - half + 1) c = P[2];
                    else if (y >= 8 && x >= 16 + half - 2) c = P[1];
                    put(x, y, c);
                }
            }
            extra && extra(put, r);
        });
    }
    const tiles = {};
    tiles[GRASS] = [0, 1, 2, 3].map(v => diamond(['#4a8c3c', '#3b7232', '#63a84a'], 10 + v, (put, r) => {
        const D = hex('#2f5e28'), L = hex('#7cc05a');
        for (let k = 0; k < 7; k++) { const x = 4 + (r() * 24 | 0), y = 2 + (r() * 12 | 0); if (ins(x, y) && ins(x + 1, y - 1)) { put(x, y, D); put(x + 1, y - 1, L); } }
        if (v === 3) { const F = [hex('#f4e05a'), hex('#ffffff'), hex('#e070c0')]; for (let k = 0; k < 5; k++) { const x = 6 + (r() * 20 | 0), y = 3 + (r() * 10 | 0); if (ins(x, y)) put(x, y, F[k % 3]); } }
    }));
    tiles[SAND] = [0, 1, 2, 3].map(v => diamond(['#cdb574', '#ad955a', '#e3d092'], 30 + v));
    tiles[ASH] = [0, 1, 2, 3].map(v => diamond(['#4a4238', '#38312a', '#5e5446'], 50 + v, (put, r) => {
        const E = hex('#9a3a1a'); for (let k = 0; k < 2; k++) { const x = 8 + (r() * 16 | 0), y = 4 + (r() * 8 | 0); if (ins(x, y)) put(x, y, E); }
    }));
    tiles[PAD] = [diamond(['#70707a', '#5a5a64', '#8a8a94'], 70, put => {
        const Y = hex('#f2c43a');
        for (let y = 4; y <= 11; y++) { put(11, y, Y); put(12, y, Y); put(19, y, Y); put(20, y, Y); }
        for (let x = 11; x <= 20; x++) { put(x, 7, Y); put(x, 8, Y); }
    })];
    const waterFrames = [0, 1, 2].map(f => diamond(['#2c5cae', '#244c94', '#3a70c4'], 100 + f, put => {
        const L = hex('#9ccaf6'), M = hex('#5a96dc');
        for (let k = 0; k < 5; k++) { const y = 2 + ((k * 3 + f * 2) % 12), x = 5 + ((k * 7 + f * 5) % 20); if (ins(x, y) && ins(x + 2, y)) { put(x, y, M); put(x + 1, y, L); put(x + 2, y, M); } }
    }));
    const wetImg = sprite(32, 16, put => { for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) if (ins(x, y, .95) && (x + y) % 2 === 0) put(x, y, [40, 90, 190, 120]); });
    function sideSprite(left, top, a, b) {
        const T = hex(top), A = hex(a), B = hex(b);
        return sprite(32, 16 + SIDE, put => {
            const r = rng(left ? 5 : 6);
            const x0 = left ? 0 : 16, x1 = left ? 16 : 32;
            for (let x = x0; x < x1; x++) {
                const ye = left ? 8 + (x >> 1) : Math.floor((47 - x) / 2);
                for (let k = 1; k <= SIDE; k++) { let c = k <= 2 ? T : (r() < .18 ? B : A); if (!left && k > 2) c = r() < .18 ? A : B; put(x, ye + k, c); }
            }
        });
    }
    const sideL = sideSprite(true, '#3b7232', '#7a5430', '#5a3c22'), sideR = sideSprite(false, '#2f5e28', '#7a5430', '#5a3c22');
    const sideLW = sideSprite(true, '#3a70c4', '#1e4486', '#163466'), sideRW = sideSprite(false, '#244c94', '#1e4486', '#163466');

    /* ---------- árvores ---------- */
    function pine(seed) {
        const L = hex('#3c9a48'), M = hex('#2a7a3a'), D = hex('#1c5a2e'), O = hex('#0e2e1a'), T = hex('#6a4224'), TD = hex('#4a2c18');
        return sprite(16, 28, put => {
            const r = rng(seed);
            for (let y = 22; y < 28; y++) { put(7, y, T); put(8, y, TD); }
            const layers = [[0, 8, 4], [5, 15, 6], [10, 23, 7 + (seed % 2)]];
            for (let y = 0; y < 24; y++) {
                let half = 0;
                for (const [a, b, m] of layers) if (y >= a && y <= b) half = Math.max(half, Math.round(1 + (y - a) / (b - a) * (m - 1)));
                for (let x = 8 - half; x < 8 + half; x++) {
                    let c;
                    if (x === 8 - half || x === 8 + half - 1 || y === 0) c = O;
                    else { const dx = x - 7.5; c = dx < -1 ? L : dx < 1.5 ? M : D; if (r() < .15) c = c === L ? M : D; }
                    put(x, y, c);
                }
            }
        });
    }
    function round(seed) {
        const L = hex('#329000'), M = hex('#4a9a30'), D = hex('#2e6c22'), O = hex('#143012'), T = hex('#6a4224'), TD = hex('#4a2c18');
        return sprite(16, 28, put => {
            const r = rng(seed);
            for (let y = 16; y < 28; y++) { put(7, y, T); put(8, y, TD); }
            for (let y = 0; y < 20; y++) for (let x = 0; x < 16; x++) {
                const dx = x - 7.5, dy = y - 9.5, d = Math.hypot(dx, dy * 1.05);
                if (d > 7.6) continue;
                let c; const s = (dx + dy) / 8 + (r() - .5) * .5;
                c = d > 6.7 ? O : s < -.35 ? L : s < .35 ? M : D;
                put(x, y, c);
            }
        });
    }
    function burnt(seed) {
        const A = hex('#2a2420'), B = hex('#14100e'), E = hex('#c04818');
        return sprite(16, 28, put => {
            const r = rng(seed);
            for (let y = 9; y < 28; y++) { put(7, y, A); put(8, y, B); }
            [[6, 14], [5, 13], [4, 12], [9, 11], [10, 10], [11, 9], [6, 18], [5, 17], [9, 16], [10, 15]].forEach(([x, y]) => put(x, y, r() < .5 ? A : B));
            if (seed % 2) put(8, 20, E);
        });
    }
    const treeImgs = [[0, 1, 2].map(s => pine(200 + s)), [0, 1, 2].map(s => round(300 + s))];
    const burntImgs = [burnt(1), burnt(2)];
    const glow = sprite(40, 20, put => {
        for (let y = 0; y < 20; y++) for (let x = 0; x < 40; x++) {
            const d = ((x - 19.5) / 20) ** 2 + ((y - 9.5) / 10) ** 2;
            if (d < 1 && ((x + y) % 2 === 0 || d < .5)) put(x, y, [255, 120, 30, d < .3 ? 120 : d < .6 ? 70 : 40]);
        }
    });

    /* ---------- helicóptero: modelo voxel 3D pré-renderizado em 16 direções ---------- */
    const LIVERIES = {
        bombeiro: { name: 'BOMBEIRO', body: ['#4a1010', '#8c2020', '#c8382a', '#f06a4a'], body2: ['#4a1010', '#8c2020', '#c8382a', '#f06a4a'], low: ['#4e4e5e', '#8e8ea0', '#c8c8d8', '#f4f4ff'], stripe: ['#7a5a10', '#b8901a', '#f2c43a', '#ffe68a'] },
        deserto: { name: 'DESERTO', body: ['#4a3a20', '#7a6034', '#b08c50', '#dcbc80'], body2: ['#3a3018', '#5e4c28', '#86703e', '#ac9060'], low: ['#4a3a20', '#6e5630', '#9c7e46', '#c8a86c'], stripe: ['#2e2414', '#4a3c22', '#6a5634', '#8a7448'] },
        floresta: { name: 'FLORESTA', body: ['#1e2a16', '#34482a', '#566c3c', '#7c9058'], body2: ['#16160e', '#2c2a1c', '#4a4430', '#6a6046'], low: ['#2a2e22', '#464c3a', '#6a7056', '#8e9478'], stripe: ['#6a1a10', '#a0281a', '#d84a2a', '#f07a4a'] },
    };
    const LIV_KEYS = Object.keys(LIVERIES); let livIdx = 0;
    const COMMON = { glass: ['#0e2440', '#2a5a9a', '#5aa8e0', '#c8f0ff'], metal: ['#16161e', '#30303a', '#565662', '#8a8a96'], dark: ['#0c0a0e', '#1e1a1e', '#342e32', '#524a4e'] };
    // materiais: 1 corpo, 2 parte baixa, 3 faixa, 4 vidro, 5 metal, 6 escuro
    function heliMat(x, y, z) {
        const ay = Math.abs(y);
        if (Math.abs(z + 2.5) <= .6 && Math.abs(ay - 4) <= .6 && x >= -5 && x <= 10) return 5;            // esquis
        if (x > 10 && x <= 11.6 && Math.abs(ay - 4) <= .6 && Math.abs(z - (-2.5 + (x - 10) * .7)) <= .6) return 5;
        if ((Math.abs(x - 6) <= .5 || Math.abs(x + 2) <= .5) && z >= -2.5 && z <= 1.2 && Math.abs(ay - (4 - (z + 2.5) * .45)) <= .55) return 5;
        if (Math.abs(x - 3) <= .7 && ay <= .7 && z >= 7 && z <= 10.2) return 5;                           // mastro
        if (Math.abs(x - 3) <= 1.3 && ay <= 1.3 && z >= 9.8 && z <= 10.9) return 6;                       // cubo do rotor
        if (x >= -5 && x <= 14.5) {                                                                        // fuselagem
            let w, h, zc;
            if (x <= 9) { w = 3.7; h = 3.6; zc = 3.6; if (x < -2) { const t = (x + 5) / 3; w = 2 + 1.2 * t; h = 2.2 + 1.2 * t; zc = 4.4 - .8 * t; } }
            else { const t = (x - 9) / 5.5; w = 3.7 * (1 - t * .78); h = 3.4 * (1 - t * .62); zc = 3.6 - t * .9; }
            if ((y / w) ** 2 + ((z - zc) / h) ** 2 <= 1) {
                if (x >= 3.5 && x <= 12.8 && z > zc + .5 && ay < w * .9) return (Math.abs(x - 8) < .35) ? 5 : 4; // cabine em tandem
                if (z < zc - 1.3) return 2;
                if (z < zc - .5) return 3;
                return 1;
            }
        }
        if (x >= -3.5 && x <= 4 && ay <= 2.3 && z >= 6 && z <= 7.8 - Math.max(0, x - 2) * .6) return (x < -2.6 && ay < 1.3) ? 6 : 1; // motor
        if (x >= 0 && x <= 4 && ay >= 3 && ay <= 7.6 && z >= 3.4 && z <= 4.3) return 1;                  // asas curtas
        if (x >= -1.5 && x <= 5.5 && Math.hypot(ay - 7, z - 2.5) <= 1.15) return x > 4.8 ? 6 : 5;        // tanques/casulos
        if (x >= -24 && x < -5) { const t = (x + 24) / 19, w = .9 + 1.3 * t, zc = 5.4 - .9 * t; if ((y / w) ** 2 + ((z - zc) / w) ** 2 <= 1) return (z < zc - w * .4) ? 2 : 1; } // cauda
        if (z >= 4 && z <= 11.5 && ay <= .6 && x <= -20 - (z - 4) * .25 && x >= -24.6 - (z - 4) * .4) return z > 10.3 ? 3 : 1; // deriva
        if (x >= -22.5 && x <= -19.8 && ay <= 4.6 && Math.abs(z - 4.8) <= .4) return 1;                  // estabilizador
        return 0;
    }
    const HSC = 1.05, HW = 100, HHt = 72, HOX = 50, HOY = 44, VS = .5;
    const HVOX = (() => {
        const X0 = -26, Y0 = -9, Z0 = -4, nx = 85, ny = 37, nz = 33, g = new Uint8Array(nx * ny * nz);
        const id = (i, j, k) => (k * ny + j) * nx + i;
        for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) g[id(i, j, k)] = heliMat(X0 + i * VS, Y0 + j * VS, Z0 + k * VS);
        const occ = (i, j, k) => i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz && g[id(i, j, k)] > 0;
        const camo = makeNoise(4242), out = [];
        for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
            const m = g[id(i, j, k)]; if (!m) continue;
            if (occ(i - 1, j, k) && occ(i + 1, j, k) && occ(i, j - 1, k) && occ(i, j + 1, k) && occ(i, j, k - 1) && occ(i, j, k + 1)) continue;
            let gx = 0, gy = 0, gz = 0;
            for (let c = -2; c <= 2; c++) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (occ(i + a, j + b, k + c)) { gx -= a; gy -= b; gz -= c; }
            const l = Math.hypot(gx, gy, gz) || 1;
            const x = X0 + i * VS, y = Y0 + j * VS, z = Z0 + k * VS;
            out.push({ x, y, z, m, nx: gx / l, ny: gy / l, nz: gz / l, cam: camo(x * .28 + 3, (y + z) * .28 + 7) > .55 });
        }
        return out;
    })();
    const BAYER = [[0, .5], [.75, .25]];
    let heliDirs = [], heliShadows = [];
    function buildHeli() {
        const L = LIVERIES[LIV_KEYS[livIdx]];
        const pal = { 1: L.body, 2: L.low, 3: L.stripe, 4: COMMON.glass, 5: COMMON.metal, 6: COMMON.dark };
        const P = {}; for (const k in pal) P[k] = pal[k].map(hex); const P2 = L.body2.map(hex);
        let lx = -.55, ly = .15, lz = 1; const ll = Math.hypot(lx, ly, lz); lx /= ll; ly /= ll; lz /= ll;
        heliDirs = []; heliShadows = [];
        for (let d = 0; d < 16; d++) {
            const a = d / 16 * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
            const zb = new Float32Array(HW * HHt).fill(-1e9), col = new Array(HW * HHt), sh = new Uint8Array(HW * HHt);
            for (const v of HVOX) {
                const X = (v.x * ca - v.y * sa) * HSC, Y = (v.x * sa + v.y * ca) * HSC, Z = v.z * HSC;
                const px = Math.round(HOX + X - Y), py = Math.round(HOY + (X + Y) / 2 - Z);
                const qx = Math.round(HOX + X - Y), qy = Math.round(HOY + (X + Y) / 2 + 2);
                if (qx >= 0 && qy >= 0 && qx < HW && qy < HHt) sh[qy * HW + qx] = 1;
                if (px < 0 || py < 0 || px >= HW || py >= HHt) continue;
                const dep = X + Y + Z * .9, pi = py * HW + px; if (dep <= zb[pi]) continue; zb[pi] = dep;
                const nX = v.nx * ca - v.ny * sa, nY = v.nx * sa + v.ny * ca;
                let s = Math.max(0, nX * lx + nY * ly + v.nz * lz) * .9 + .12;
                if (v.m === 4 && nX + nY > .3) s += .25;                               // brilho no vidro
                let t = Math.floor(s * 3 + BAYER[py & 1][px & 1] - .25); t = Math.max(0, Math.min(3, t));
                col[pi] = (v.m === 1 && v.cam ? P2 : P[v.m])[t];
            }
            heliDirs.push(sprite(HW, HHt, put => {
                const O = hex('#0a060c');
                for (let y = 0; y < HHt; y++) for (let x = 0; x < HW; x++) {
                    const i = y * HW + x; if (col[i]) { put(x, y, col[i]); continue; }
                    if ((x > 0 && col[i - 1]) || (x < HW - 1 && col[i + 1]) || (y > 0 && col[i - HW]) || (y < HHt - 1 && col[i + HW])) put(x, y, O);
                }
            }));
            heliShadows.push(sprite(HW, HHt, put => { for (let i = 0; i < HW * HHt; i++) if (sh[i]) put(i % HW, i / HW | 0, [0, 0, 0, 95]); }));
        }
    }
    buildHeli();
    function pixLine(x0, y0, x1, y1) {
        const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
        for (let s = 0; s <= n; s++) ctx.fillRect(Math.round(x0 + (x1 - x0) * s / n), Math.round(y0 + (y1 - y0) * s / n), 1, 1);
    }
    const isoP = (X, Y, Z) => [(X - Y) * HSC, ((X + Y) / 2 - Z) * HSC];
    function drawHeli(hsx, hyy, hgy) {
        const hd = heli.hd, d = ((Math.round(hd / (Math.PI * 2) * 16) % 16) + 16) % 16;
        const a = d / 16 * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        ctx.drawImage(heliShadows[d], hsx - HOX, hgy - HOY - 2 + Math.round(heli.z * 0));
        // corda + balde
        const rope = Math.round(heli.rope), ry = hyy + 2;
        ctx.fillStyle = '#2a2024'; ctx.fillRect(hsx, ry, 1, rope);
        ctx.fillStyle = '#0a060c'; ctx.fillRect(hsx - 3, ry + rope, 7, 6);
        ctx.fillStyle = '#e07020'; ctx.fillRect(hsx - 2, ry + rope, 5, 1);
        ctx.fillStyle = '#a04a18'; ctx.fillRect(hsx - 2, ry + rope + 1, 5, 4);
        ctx.fillStyle = '#c86020'; ctx.fillRect(hsx - 2, ry + rope + 1, 1, 4);
        if (heli.tank > 0) { ctx.fillStyle = '#5aa0e8'; ctx.fillRect(hsx - 2, ry + rope + 1, 5, 1); }
        ctx.drawImage(heliDirs[d], hsx - HOX, hyy - HOY);
        // rotor principal
        const hub = isoP(3 * ca, 3 * sa, 10.6), hx = hsx + hub[0], hy = hyy + hub[1], Rr = 19;
        ctx.globalAlpha = .16; ctx.fillStyle = '#d8d8e8';
        const rx = Rr * Math.SQRT2 * HSC, ryy = Rr / Math.SQRT2 * HSC;
        for (let r = -Math.floor(ryy); r <= ryy; r++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (r / ryy) ** 2))); if ((r & 1) === 0) ctx.fillRect(Math.round(hx - w), Math.round(hy + r), w * 2, 1); }
        ctx.globalAlpha = 1;
        const th = Math.floor(T * 22) * 1.17;
        for (let k = 0; k < 4; k++) {
            const b = th + k * Math.PI / 2, e = isoP(Math.cos(b) * Rr, Math.sin(b) * Rr, 0), m = isoP(Math.cos(b) * Rr * .5, Math.sin(b) * Rr * .5, 0);
            ctx.fillStyle = '#1a1a22'; pixLine(hx, hy, hx + e[0], hy + e[1]);
            ctx.fillStyle = '#9a9aa8'; pixLine(hx + m[0], hy + m[1] - 1, hx + e[0], hy + e[1] - 1);
        }
        ctx.fillStyle = '#0a060c'; ctx.fillRect(Math.round(hx) - 1, Math.round(hy) - 1, 3, 2);
        // rotor de cauda
        const tc = isoP(-22.8 * ca - 1.2 * sa, -22.8 * sa + 1.2 * ca, 8), tx = hsx + tc[0], ty = hyy + tc[1];
        const ph = T * 40;
        for (let k = 0; k < 2; k++) {
            const b = ph + k * Math.PI / 2, u = Math.cos(b) * 3.6, w = Math.sin(b) * 3.6, e = isoP(u * ca, u * sa, w);
            ctx.fillStyle = '#c8c8d4'; pixLine(tx - e[0], ty - e[1], tx + e[0], ty + e[1]);
        }
    }

    /* ---------- áudio (WebAudio, chiptune-ish) ---------- */
    const S = { ac: null, muted: false };
    function audioInit() {
        if (S.ac) { if (S.ac.state === 'suspended') S.ac.resume(); return; }
        try {
            const ac = new (window.AudioContext || window.webkitAudioContext)(); S.ac = ac;
            const m = ac.createGain(); m.gain.value = .45; m.connect(ac.destination); S.m = m;
            const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
            for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; S.buf = buf;
            const mk = (type, freq, q) => { const src = ac.createBufferSource(); src.buffer = buf; src.loop = true; const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; if (q) f.Q.value = q; const g = ac.createGain(); g.gain.value = 0; src.connect(f); f.connect(g); g.connect(m); src.start(); return g; };
            S.rotor = mk('lowpass', 260); S.water = mk('bandpass', 900, .8); S.fire = mk('highpass', 2500);
            const lfo = ac.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 14;
            const lg = ac.createGain(); lg.gain.value = .16; lfo.connect(lg); lg.connect(S.rotor.gain); lfo.start(); S.lfo = lfo;
            S.rotor.gain.value = .2;
        } catch (e) { S.ac = null; }
    }
    function thunder() {
        if (!S.ac) return; const ac = S.ac, t = ac.currentTime;
        const src = ac.createBufferSource(); 
        src.buffer = S.buf;
        const f = ac.createBiquadFilter(); 
        f.type = 'lowpass'; f.frequency.value = 220;
        const g = ac.createGain(); 
        g.gain.setValueAtTime(.9, t); 
        g.gain.exponentialRampToValueAtTime(.001, t + 2.2);
        src.connect(f); 
        f.connect(g);
        g.connect(S.m);
        src.start(t); 
        src.stop(t + 2.3);
    }
    function blip(freqs, dur = .09, type = 'square', vol = .12) {
        if (!S.ac) return; const ac = S.ac; let t = ac.currentTime;
        freqs.forEach(fr => { const o = ac.createOscillator(); o.type = type; o.frequency.value = fr; const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(S.m); o.start(t); o.stop(t + dur); t += dur; });
    }
    function audioFrame(filling, dropping, near) {
        if (!S.ac) return; const t = S.ac.currentTime;
        S.m.gain.setTargetAtTime(S.muted ? 0 : .45, t, .05);
        S.water.gain.setTargetAtTime(filling ? .3 : dropping ? .2 : 0, t, .05);
        S.fire.gain.setValueAtTime(Math.min(.18, near * .012) * (R() < .25 ? 1 : .15), t);
        S.lfo.frequency.setTargetAtTime(13 + Math.hypot(heli.vx, heli.vy) / 25, t, .1);
    }

    /* ---------- estado do mundo ---------- */
    const ground = new Uint8Array(N * N), gvar = new Uint8Array(N * N), tree = new Uint8Array(N * N),
        tkind = new Uint8Array(N * N), tvar = new Uint8Array(N * N), tox = new Int8Array(N * N),
        fire = new Float32Array(N * N), fuel = new Float32Array(N * N), wet = new Float32Array(N * N);
    let pad = { x: 0, y: 0 }, initTrees = 0, aliveTrees = 0, burnList = [];
    let heli, P = [], state = 'title', wave = 0, waveTime = 0, score = 0, T = 0, tickAcc = 0, dropAcc = 0;
    let lightningT = 20, flash = 0, bolt = null, banner = null, clearT = 0, extTotal = 0;
    let wind = { x: 1, y: 0, s: .5 }, windT = 30, filling = false, dropping = false, nearFire = 0, paused = false;
    const cam = { x: 0, y: 0 };

    function makeNoise(seed) {
        const r = rng(seed), g = new Float32Array(64 * 64); for (let i = 0; i < g.length; i++) g[i] = r();
        const v = (a, b) => g[(a & 63) + (b & 63) * 64], s = t => t * t * (3 - 2 * t);
        return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), u = s(x - xi), w = s(y - yi); const a = v(xi, yi), b = v(xi + 1, yi), c = v(xi, yi + 1), d = v(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w; };
    }
    function genMap(seed) {
        const n1 = makeNoise(seed), n2 = makeNoise(seed + 99), r = rng(seed + 7);
        const fbm = (n, x, y) => n(x / 9, y / 9) * .6 + n(x / 4.5, y / 4.5) * .28 + n(x / 2, y / 2) * .12;
        const E = new Float32Array(N * N); let mn = 9, mx = -9;
        for (let i = 0; i < N * N; i++) { const x = i % N, y = i / N | 0; E[i] = fbm(n1, x, y); mn = Math.min(mn, E[i]); mx = Math.max(mx, E[i]); }
        initTrees = 0;
        for (let i = 0; i < N * N; i++) {
            const x = i % N, y = i / N | 0, e = (E[i] - mn) / (mx - mn), f = fbm(n2, x + 50, y + 50);
            ground[i] = e < .26 ? WATER : e < .31 ? SAND : GRASS;
            gvar[i] = r() * 4 | 0; tox[i] = (r() * 7 | 0) - 3;
            tree[i] = ground[i] === GRASS && (f > .47 ? r() < .88 : r() < .14) ? 1 : 0;
            tkind[i] = f > .56 ? 0 : (r() < .5 ? 0 : 1); tvar[i] = r() * 3 | 0;
            fire[i] = 0; wet[i] = 0; fuel[i] = 1;
        }
        // heliponto: grama perto de água, o mais central possível
        let best = null, bd = 1e9;
        for (let y = 3; y < N - 3; y++) for (let x = 3; x < N - 3; x++) {
            if (ground[y * N + x] !== GRASS) continue;
            let w = false;
            for (let dy = -4; dy <= 4 && !w; dy++) for (let dx = -4; dx <= 4; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < N && yy < N && ground[yy * N + xx] === WATER && Math.hypot(dx, dy) > 2) { w = true; break; } }
            if (!w) continue;
            const d = Math.hypot(x - N / 2, y - N / 2); if (d < bd) { bd = d; best = { x, y }; }
        }
        pad = best || { x: N / 2 | 0, y: N / 2 | 0 };
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const i = (pad.y + dy) * N + pad.x + dx; tree[i] = 0; if (ground[i] !== WATER) ground[i] = GRASS; }
        ground[pad.y * N + pad.x] = PAD; gvar[pad.y * N + pad.x] = 0;
        for (let i = 0; i < N * N; i++) if (tree[i]) initTrees++;
        aliveTrees = initTrees;
    }

    function newGame() {
        genMap((Date.now() & 0xffffff) ^ (R() * 1e6 | 0));
        heli = { wx: pad.x + .5, wy: pad.y + .5, z: 0, vx: 0, vy: 0, hd: -Math.PI / 4, tank: 100, rope: 6 };
        cam.x = (heli.wx - heli.wy) * 16; cam.y = (heli.wx + heli.wy) * 8;
        P = []; wave = 0; score = 0; extTotal = 0; burnList = []; banner = null; flash = 0; bolt = null;
        newWind();
    }
    function newWind() { const a = R() * Math.PI * 2; wind = { x: Math.cos(a), y: Math.sin(a), s: .3 + R() * .7 }; windT = 25 + R() * 20; }
    function treeTilesFar(minD) { const out = []; for (let i = 0; i < N * N; i++) if (tree[i] === 1 && fire[i] === 0 && Math.hypot(i % N - heli.wx, (i / N | 0) - heli.wy) > minD) out.push(i); return out; }
    function startWave() {
        wave++; waveTime = 0;
        const cands = treeTilesFar(9), n = Math.min(8, wave + 1);
        for (let k = 0; k < n && cands.length; k++) {
            const i = cands.splice(R() * cands.length | 0, 1)[0]; fire[i] = .35;
            const x = i % N, y = i / N | 0;
            for (let j = 0; j < 2; j++) { const xx = x + (R() * 3 | 0) - 1, yy = y + (R() * 3 | 0) - 1; if (xx >= 0 && yy >= 0 && xx < N && yy < N && tree[yy * N + xx] === 1) fire[yy * N + xx] = .2; }
        }
        lightningT = (16 + R() * 14) / (1 + wave * .15);
        banner = { text: 'ONDA ' + wave, sub: n + ' FOCOS DE INCÊNDIO', t: 2.5 };
        blip([392, 523, 659], .1);
        fireTick(true);
    }
    function startGame() { newGame(); state = 'play'; startWave(); }

    /* ---------- simulação do fogo ---------- */
    function fireTick(countOnly) {
        const ign = []; burnList = [];
        const mul = .0062 * (1 + (wave - 1) * .15);
        for (let i = 0; i < N * N; i++) {
            if (!countOnly && wet[i] > 0) wet[i] = Math.max(0, wet[i] - .2);
            if (fire[i] <= 0) continue;
            if (countOnly) { burnList.push(i); continue; }
            fire[i] = Math.min(1, fire[i] + (wet[i] > 0 ? .015 : .06));
            fuel[i] -= .028 * fire[i];
            if (fuel[i] <= 0) { fire[i] = 0; tree[i] = 2; ground[i] = ASH; aliveTrees--; continue; }
            burnList.push(i);
            const x = i % N, y = i / N | 0;
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                if (!dx && !dy) continue; const xx = x + dx, yy = y + dy;
                if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue;
                const j = yy * N + xx; if (tree[j] !== 1 || fire[j] > 0 || wet[j] > 0) continue;
                const l = Math.hypot(dx, dy), wf = 1 + (dx / l * wind.x + dy / l * wind.y) * wind.s * 1.4;
                if (R() < mul * fire[i] * Math.max(.15, wf) / l) ign.push(j);
            }
        }
        for (const j of ign) if (fire[j] === 0) { fire[j] = .12; burnList.push(j); }
    }
    function land(wx, wy) {
        const x0 = Math.floor(wx), y0 = Math.floor(wy); let hit = false;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            const x = x0 + dx, y = y0 + dy; if (x < 0 || y < 0 || x >= N || y >= N) continue;
            const i = y * N + x, d = Math.hypot(x + .5 - wx, y + .5 - wy); if (d > 1.15) continue;
            if (fire[i] > 0) {
                hit = true; fire[i] -= .07 * (1.3 - d);
                if (fire[i] <= 0) { fire[i] = 0; score += 10; extTotal++; for (let k = 0; k < 6; k++) P.push({ t: 4, wx: x + .5 + (R() - .5) * .5, wy: y + .5 + (R() - .5) * .5, z: 4 + R() * 6, vz: 14 + R() * 10, life: 1 + R(), max: 2 }); }
            }
            if (ground[i] !== WATER) wet[i] = Math.max(wet[i], 7);
        }
        if (R() < .5) P.push({ t: 3, wx, wy, z: 0, vz: 25 + R() * 25, vwx: (R() - .5) * .8, vwy: (R() - .5) * .8, life: .5, max: .5 });
        if (hit && R() < .4) P.push({ t: 4, wx, wy, z: 3, vz: 16, life: 1.2, max: 1.2 });
    }

    /* ---------- entrada ---------- */
    const K = {}, joy = { x: 0, y: 0 };
    addEventListener('keydown', e => {
        const k = e.key.toLowerCase(); if (K[k]) return; K[k] = true;
        if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
        audioInit();
        if ((k === 'enter' || k === ' ') && (state === 'title' || state === 'over')) startGame();
        if (k === 'm') S.muted = !S.muted;
        if (k === 'c') { livIdx = (livIdx + 1) % LIV_KEYS.length; buildHeli(); banner = { text: 'PINTURA', sub: LIVERIES[LIV_KEYS[livIdx]].name, t: 1.2 }; }
        if (k === 'p' && (state === 'play' || state === 'clear')) paused = !paused;
    });
    addEventListener('keyup', e => { K[e.key.toLowerCase()] = false; });
    addEventListener('blur', () => { for (const k in K) K[k] = false; });
    cv.addEventListener('pointerdown', () => { audioInit(); if (state === 'title' || state === 'over') startGame(); });
    const jEl = document.getElementById('joy'), knob = document.getElementById('knob'), actEl = document.getElementById('act'); let jid = null;
    function jm(e) { const r = jEl.getBoundingClientRect(); let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2); const m = Math.hypot(dx, dy), mx = r.width / 2 - 12; if (m > mx) { dx *= mx / m; dy *= mx / m; } joy.x = dx / mx; joy.y = dy / mx; knob.style.transform = `translate(${dx}px,${dy}px)`; }
    jEl.addEventListener('pointerdown', e => { jid = e.pointerId; jEl.setPointerCapture(jid); jm(e); audioInit(); });
    jEl.addEventListener('pointermove', e => { if (e.pointerId === jid) jm(e); });
    const jend = e => { if (e.pointerId === jid) { jid = null; joy.x = joy.y = 0; knob.style.transform = ''; } };
    jEl.addEventListener('pointerup', jend); jEl.addEventListener('pointercancel', jend);
    actEl.addEventListener('pointerdown', e => { e.preventDefault(); audioInit(); if (state === 'title' || state === 'over') startGame(); K.act = true; });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => actEl.addEventListener(ev, () => { K.act = false; }));

    /* ---------- atualização ---------- */
    function update(dt) {
        if (banner) { banner.t -= dt; if (banner.t <= 0) banner = null; }
        flash = Math.max(0, flash - dt * 3); if (bolt) { bolt.t -= dt; if (bolt.t <= 0) bolt = null; }
        if (state === 'play' || state === 'clear') updatePlay(dt);
        updateParticles(dt);
        audioFrame(filling, dropping, nearFire);
    }
    function updatePlay(dt) {
        waveTime += dt;
        let ix = (K.arrowright || K.d ? 1 : 0) - (K.arrowleft || K.a ? 1 : 0) + joy.x;
        let iy = (K.arrowdown || K.s ? 1 : 0) - (K.arrowup || K.w ? 1 : 0) + joy.y;
        const m = Math.hypot(ix, iy); if (m > 1) { ix /= m; iy /= m; }
        const air = heli.z > 20 ? 1 : .35;
        heli.vx += ix * 330 * air * dt; heli.vy += iy * 330 * air * dt;
        const dr = Math.pow(.08, dt); heli.vx *= dr; heli.vy *= dr;
        const sp = Math.hypot(heli.vx, heli.vy); if (sp > 100) { heli.vx *= 100 / sp; heli.vy *= 100 / sp; }
        const wvx = (heli.vx / 16 + heli.vy / 8) / 2, wvy = (heli.vy / 8 - heli.vx / 16) / 2;
        heli.wx = Math.max(.5, Math.min(N - .5, heli.wx + wvx * dt));
        heli.wy = Math.max(.5, Math.min(N - .5, heli.wy + wvy * dt));
        if (sp > 18) { let dd = Math.atan2(wvy, wvx) - heli.hd; dd = Math.atan2(Math.sin(dd), Math.cos(dd)); heli.hd += dd * Math.min(1, dt * 5); }

        const gi = (heli.wy | 0) * N + (heli.wx | 0), overWater = ground[gi] === WATER;
        const act = K[' '] || K.act;
        filling = act && overWater && heli.tank < 100;
        dropping = act && !overWater && heli.tank > 0;
        heli.z += ((filling ? 16 : 46) - heli.z) * Math.min(1, dt * 2.5);
        heli.rope += ((filling ? heli.z - 1 : 8) - heli.rope) * Math.min(1, dt * 4);
        if (filling && heli.z - heli.rope < 4) {
            const before = heli.tank; heli.tank = Math.min(100, heli.tank + 40 * dt);
            if (before < 100 && heli.tank >= 100) blip([660, 880], .07);
            if (R() < dt * 25) P.push({ t: 3, wx: heli.wx + (R() - .5) * .4, wy: heli.wy + (R() - .5) * .4, z: 0, vz: 20 + R() * 25, vwx: (R() - .5), vwy: (R() - .5), life: .5, max: .5 });
        }
        if (dropping) {
            heli.tank = Math.max(0, heli.tank - 32 * dt); dropAcc += dt;
            while (dropAcc > .014) { dropAcc -= .014; P.push({ t: 2, wx: heli.wx + (R() - .5) * .14, wy: heli.wy + (R() - .5) * .14, z: heli.z - heli.rope - 2, vz: -20 - R() * 20, vwx: wvx * .7, vwy: wvy * .7, life: 4, max: 4 }); }
        }

        // vento
        windT -= dt; if (windT <= 0) newWind();

        // fogo
        tickAcc += dt;
        while (tickAcc > .2) { tickAcc -= .2; fireTick(false); }
        nearFire = 0;
        for (const i of burnList) {
            const x = i % N, y = i / N | 0, d = Math.abs(x - heli.wx) + Math.abs(y - heli.wy);
            if (d < 7) nearFire += fire[i];
            if (d > 26 || P.length > 1800) continue;
            const f = fire[i];
            if (R() < f * dt * 24) P.push({ t: 0, wx: x + .5 + (R() - .5) * .6, wy: y + .5 + (R() - .5) * .6, z: 2 + R() * 12, vz: 18 + R() * 22, vwx: wind.x * wind.s * .4, vwy: wind.y * wind.s * .4, life: .5 + R() * .4, max: .9 });
            if (R() < f * dt * 5) P.push({ t: 1, wx: x + .5, wy: y + .5, z: 18 + R() * 6, vz: 10 + R() * 8, vwx: wind.x * wind.s * .9, vwy: wind.y * wind.s * .9, life: 2 + R() * 1.5, max: 3.5 });
        }

        if (state === 'play') {
            // raios
            lightningT -= dt;
            if (lightningT <= 0) {
                lightningT = (18 + R() * 16) / (1 + wave * .15);
                const c = treeTilesFar(0);
                if (c.length) {
                    const i = c[R() * c.length | 0]; fire[i] = .5; burnList.push(i);
                    const x = i % N + .5, y = (i / N | 0) + .5, pts = []; let px = 0;
                    for (let k = 0; k <= 10; k++) { pts.push(px); px += (R() - .5) * 14; }
                    bolt = { wx: x, wy: y, pts, t: .25 }; flash = 1; thunder();
                    banner = banner || { text: 'RAIO!', sub: 'NOVO FOCO NO MAPA', t: 1.6 };
                }
            }
            if (aliveTrees / initTrees < .5) {
                state = 'over'; filling = dropping = false; blip([392, 330, 262, 196], .18, 'triangle', .18);
            } else if (burnList.length === 0 && waveTime > 2) {
                state = 'clear'; clearT = 3.5;
                const bonus = wave * 100 + Math.round(aliveTrees / initTrees * 100) * 5; score += bonus;
                banner = { text: 'FOGO CONTROLADO!', sub: 'BÔNUS +' + bonus, t: 3.2 };
                blip([523, 659, 784, 1046], .12);
            }
        } else if (state === 'clear') {
            clearT -= dt; if (clearT <= 0) { state = 'play'; startWave(); }
        }
    }
    function updateParticles(dt) {
        for (let k = P.length - 1; k >= 0; k--) {
            const p = P[k]; p.life -= dt;
            if (p.t === 2) { p.vz -= 260 * dt; p.z += p.vz * dt; p.wx += p.vwx * dt; p.wy += p.vwy * dt; if (p.z <= 0) { land(p.wx, p.wy); p.life = 0; } }
            else { p.z += p.vz * dt; p.wx += (p.vwx || 0) * dt; p.wy += (p.vwy || 0) * dt; if (p.t === 3) { p.vz -= 140 * dt; if (p.z < 0) p.life = 0; } }
            if (p.life <= 0) { P[k] = P[P.length - 1]; P.pop(); }
        }
    }

    /* ---------- renderização ---------- */
    function txt(s, x, y, col = '#fff', align = 'left', size = 8) {
        ctx.font = size + 'px "Press Start 2P", monospace'; ctx.textAlign = align; ctx.textBaseline = 'top';
        ctx.fillStyle = '#000'; ctx.fillText(s, x + 1, y + 1); ctx.fillStyle = col; ctx.fillText(s, x, y);
    }
    function forTiles(ox, oy, fn) {
        for (let s = 0; s < 2 * N - 1; s++) {
            const x0 = Math.max(0, s - N + 1), x1 = Math.min(N - 1, s);
            for (let x = x0; x <= x1; x++) {
                const y = s - x, sx = (x - y) * 16 + ox, sy = (x + y) * 8 + oy;
                if (sx < -40 || sx > W + 40 || sy < -16 || sy > H + 34) continue;
                fn(x, y, y * N + x, sx, sy);
            }
        }
    }
    function render() {
        const hx = (heli.wx - heli.wy) * 16, hy = (heli.wx + heli.wy) * 8 - heli.z * .5;
        cam.x += (hx - cam.x) * .12; cam.y += (hy - cam.y) * .12;
        const ox = Math.round(W / 2 - cam.x), oy = Math.round(H / 2 + 8 - cam.y);
        ctx.fillStyle = '#10162a'; ctx.fillRect(0, 0, W, H);

        // chão
        const wf = Math.floor(T * 2);
        forTiles(ox, oy, (x, y, i, sx, sy) => {
            const g = ground[i];
            ctx.drawImage(g === WATER ? waterFrames[(wf + x * 3 + y) % 3] : tiles[g][g === PAD ? 0 : gvar[i]], sx - 16, sy);
            if (x === N - 1) ctx.drawImage(g === WATER ? sideRW : sideR, sx - 16, sy);
            if (y === N - 1) ctx.drawImage(g === WATER ? sideLW : sideL, sx - 16, sy);
            if (wet[i] > 0 && g !== WATER) { ctx.globalAlpha = Math.min(1, wet[i] / 3); ctx.drawImage(wetImg, sx - 16, sy); ctx.globalAlpha = 1; }
        });

        const hsx = Math.round(hx + ox), hgy = Math.round((heli.wx + heli.wy) * 8 + oy);

        // objetos (árvores + fogo), de trás para frente
        forTiles(ox, oy, (x, y, i, sx, sy) => {
            const t = tree[i]; if (!t) return;
            const bx = sx - 8 + tox[i], by = sy - 18;
            if (t === 2) { ctx.drawImage(burntImgs[tvar[i] & 1], bx, by); return; }
            const f = fire[i];
            ctx.drawImage(f > 0 && fuel[i] < .45 ? burntImgs[tvar[i] & 1] : treeImgs[tkind[i]][tvar[i]], bx, by);
            if (f > 0) {
                ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, f + .2);
                ctx.drawImage(glow, sx - 20, sy - 2); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
                for (let k = 0; k < 3; k++) {
                    const fx = sx - 6 + k * 5 + ((i * 7 + k * 3) % 3), base = sy + 7 - (k === 1 ? 6 : 0);
                    const h = Math.max(1, Math.round((f * 10 + 2) * (.55 + .45 * Math.sin(T * 14 + i + k * 2.1))));
                    ctx.fillStyle = '#c8281c'; ctx.fillRect(fx - 1, base - h, 4, h);
                    ctx.fillStyle = '#ff8c1e'; ctx.fillRect(fx, base - Math.round(h * .8), 2, Math.round(h * .8));
                    ctx.fillStyle = '#ffe678'; ctx.fillRect(fx, base - Math.round(h * .4), 2, Math.round(h * .4));
                }
            }
        });

        // partículas
        for (const p of P) {
            const sx = Math.round((p.wx - p.wy) * 16 + ox), sy = Math.round((p.wx + p.wy) * 8 + oy - p.z);
            if (sx < -8 || sx > W + 8 || sy < -8 || sy > H + 8) continue;
            const a = p.life / p.max;
            if (p.t === 0) { ctx.fillStyle = a > .7 ? '#fff2a0' : a > .45 ? '#ffb030' : a > .2 ? '#f05a1e' : '#a82418'; ctx.fillRect(sx, sy, 2, 2); }
            else if (p.t === 1) { const s = Math.round(2 + (1 - a) * 4); ctx.globalAlpha = .45 * a; ctx.fillStyle = a > .6 ? '#4a4650' : '#7a7680'; ctx.fillRect(sx - (s >> 1), sy - (s >> 1), s, s); ctx.globalAlpha = 1; }
            else if (p.t === 2) { ctx.fillStyle = '#5aa0e8'; ctx.fillRect(sx, sy, 1, 3); ctx.fillStyle = '#d8f0ff'; ctx.fillRect(sx, sy + 2, 1, 1); }
            else if (p.t === 3) { ctx.fillStyle = '#e8f6ff'; ctx.fillRect(sx, sy, 1, 1); }
            else { const s = Math.round(2 + (1 - a) * 3); ctx.globalAlpha = .6 * a; ctx.fillStyle = '#e4e8f0'; ctx.fillRect(sx - (s >> 1), sy - (s >> 1), s, s); ctx.globalAlpha = 1; }
        }

        // helicóptero
        const bob = heli.z > 5 ? Math.round(Math.sin(T * 4)) : 0, hyy = hgy - Math.round(heli.z) + bob;
        drawHeli(hsx, hyy, hgy);

        // raio
        if (bolt) {
            const bx = Math.round((bolt.wx - bolt.wy) * 16 + ox), by = Math.round((bolt.wx + bolt.wy) * 8 + oy);
            ctx.fillStyle = '#ffffe0';
            const n = bolt.pts.length - 1;
            for (let k = 0; k < n; k++) {
                const y0 = by * k / n, y1 = by * (k + 1) / n, x0 = bx + bolt.pts[n - k], x1 = bx + bolt.pts[n - k - 1];
                const steps = Math.max(1, Math.ceil(y1 - y0));
                for (let s = 0; s < steps; s++) ctx.fillRect(Math.round(x0 + (x1 - x0) * s / steps), Math.round(y0 + s), 2, 1);
            }
        }
        if (flash > 0) { ctx.fillStyle = `rgba(255,255,230,${flash * .45})`; ctx.fillRect(0, 0, W, H); }

        // seta para o foco mais próximo fora da tela
        if (state === 'play' && burnList.length) {
            let bi = -1, bd = 1e9;
            for (const i of burnList) { const d = Math.hypot(i % N + .5 - heli.wx, (i / N | 0) + .5 - heli.wy); if (d < bd) { bd = d; bi = i; } }
            const fx = (bi % N - (bi / N | 0)) * 16 + ox, fy = (bi % N + (bi / N | 0) + 1) * 8 + oy;
            if ((fx < 8 || fx > W - 8 || fy < 22 || fy > H - 8) && Math.floor(T * 4) % 2) {
                const ang = Math.atan2(fy - H / 2, fx - W / 2), cx = W / 2 + Math.cos(ang) * (W / 2 - 18), cy = H / 2 + Math.sin(ang) * (H / 2 - 24);
                ctx.save(); ctx.translate(Math.round(cx), Math.round(cy)); ctx.rotate(ang);
                ctx.fillStyle = '#000'; ctx.beginPath(); ctx.moveTo(8, 1); ctx.lineTo(-5, -6); ctx.lineTo(-5, 8); ctx.fill();
                ctx.fillStyle = '#ff5a2a'; ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(-6, -7); ctx.lineTo(-6, 7); ctx.fill();
                ctx.restore();
            }
        }

        drawHUD(hsx, hyy);
    }

    const mm = document.createElement('canvas'); mm.width = N * 2; mm.height = N; const mmc = mm.getContext('2d'), mmd = mmc.createImageData(N * 2, N);
    function drawMini(x0, y0) {
        const d = mmd.data; d.fill(0); const blink = Math.floor(T * 6) % 2;
        for (let i = 0; i < N * N; i++) {
            const x = i % N, y = i / N | 0; let c;
            if (fire[i] > 0) c = blink ? [255, 220, 60] : [255, 60, 30];
            else if (ground[i] === WATER) c = [50, 100, 200];
            else if (tree[i] === 1) c = [30, 100, 45];
            else if (tree[i] === 2 || ground[i] === ASH) c = [64, 54, 46];
            else if (ground[i] === PAD) c = [220, 220, 220];
            else if (ground[i] === SAND) c = [190, 170, 110];
            else c = [80, 150, 60];
            const px = x - y + N - 1, py = (x + y) >> 1;
            for (const q of [px, px + 1]) { const k = (py * N * 2 + q) * 4; d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255; }
        }
        mmc.putImageData(mmd, 0, 0);
        ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(x0 - 3, y0 - 3, N * 2 + 6, N + 6);
        ctx.drawImage(mm, x0, y0);
        if (Math.floor(T * 3) % 2) { ctx.fillStyle = '#fff'; ctx.fillRect(Math.round(x0 + heli.wx - heli.wy + N - 1), Math.round(y0 + (heli.wx + heli.wy) / 2) - 1, 2, 2); }
    }
    function bar(x, y, w, h, v, col, back = '#1a1a2a') {
        ctx.fillStyle = '#000'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
        ctx.fillStyle = back; ctx.fillRect(x, y, w, h);
        ctx.fillStyle = col; ctx.fillRect(x, y, Math.round(w * Math.max(0, Math.min(1, v))), h);
        ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x, y, Math.round(w * Math.max(0, Math.min(1, v))), 1);
    }
    function drawHUD(hsx, hyy) {
        if (state === 'title') { drawTitle(); return; }
        ctx.fillStyle = 'rgba(8,10,24,.75)'; ctx.fillRect(0, 0, W, 14);
        txt('ÁGUA', 4, 3, '#9ccaf6');
        const low = heli.tank < 20 && Math.floor(T * 4) % 2;
        bar(40, 3, 60, 7, heli.tank / 100, low ? '#e04030' : '#3a86e0');
        txt('PTS ' + String(score).padStart(6, '0'), 110, 3, '#ffe678');
        txt('ONDA ' + wave, 222, 3, '#fff');
        const health = aliveTrees / initTrees;
        txt('MATA', 292, 3, '#8ad870');
        bar(328, 3, 66, 7, health, health < .6 ? '#e0a030' : '#4ab040');
        ctx.fillStyle = '#fff'; ctx.fillRect(328 + Math.round(66 * .5), 1, 1, 11);

        // vento + focos
        ctx.fillStyle = 'rgba(8,10,24,.6)'; ctx.fillRect(2, H - 34, 92, 32);
        txt('VENTO', 6, H - 30, '#c8d0e0');
        const vx = (wind.x - wind.y) * 16, vy = (wind.x + wind.y) * 8, vl = Math.hypot(vx, vy) || 1;
        const cx = 74, cy = H - 26, L = 4 + wind.s * 6;
        ctx.fillStyle = '#c8d0e0';
        for (let s = -L; s <= L; s++) ctx.fillRect(Math.round(cx + vx / vl * s), Math.round(cy + vy / vl * s), 1, 1);
        ctx.fillStyle = '#ffe678'; ctx.fillRect(Math.round(cx + vx / vl * L) - 1, Math.round(cy + vy / vl * L) - 1, 3, 3);
        txt('FOCOS ' + burnList.length, 6, H - 15, burnList.length ? '#ff7a4a' : '#8ad870');

        drawMini(W - N * 2 - 5, H - N - 5);

        // dicas contextuais
        if (state === 'play' || state === 'clear') {
            const gi = (heli.wy | 0) * N + (heli.wx | 0), overWater = ground[gi] === WATER, act = K[' '] || K.act;
            let hint = null;
            if (overWater && heli.tank >= 100) hint = ['TANQUE CHEIO!', '#9ccaf6'];
            else if (overWater && !act) hint = ['SEGURE ESPAÇO P/ ENCHER', '#9ccaf6'];
            else if (!overWater && heli.tank <= 0) hint = ['SEM ÁGUA! VÁ AO LAGO', '#ff7a4a'];
            if (hint && Math.floor(T * 3) % 3) txt(hint[0], hsx, hyy - 48, hint[1], 'center');
        }
        if (banner) {
            const yb = 52;
            ctx.fillStyle = 'rgba(8,10,24,.7)'; ctx.fillRect(0, yb - 6, W, 38);
            txt(banner.text, W / 2, yb, '#ffb030', 'center', 16);
            if (banner.sub) txt(banner.sub, W / 2, yb + 20, '#fff', 'center');
        }
        if (paused) { ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(0, 0, W, H); txt('PAUSA', W / 2, H / 2 - 8, '#fff', 'center', 16); }
        if (state === 'over') {
            ctx.fillStyle = 'rgba(10,4,4,.72)'; ctx.fillRect(0, 0, W, H);
            txt('FLORESTA PERDIDA', W / 2, 70, '#ff5a2a', 'center', 16);
            txt('MAIS DA METADE DA MATA QUEIMOU', W / 2, 96, '#e0c0b0', 'center');
            txt('PONTOS: ' + score, W / 2, 120, '#ffe678', 'center');
            txt('ONDAS: ' + wave + '   FOCOS APAGADOS: ' + extTotal, W / 2, 136, '#fff', 'center');
            if (Math.floor(T * 2) % 2) txt('ENTER / TOQUE P/ RECOMEÇAR', W / 2, 168, '#9ccaf6', 'center');
        }
    }
    function drawTitle() {
        ctx.fillStyle = 'rgba(6,8,20,.55)'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = 'rgba(6,8,20,.75)'; ctx.fillRect(0, 22, W, 52);
        txt('HELI-BRIGADA', W / 2 + 2, 30, '#8c2020', 'center', 24);
        txt('HELI-BRIGADA', W / 2, 28, '#ffb030', 'center', 24);
        txt('PROTÓTIPO ISOMÉTRICO 16-BIT', W / 2, 58, '#c8d0e0', 'center');
        const lines = [
            ['SETAS / WASD', 'VOAR'],
            ['ESPAÇO NO LAGO', 'ENCHER O BALDE'],
            ['ESPAÇO NO FOGO', 'SOLTAR ÁGUA'],
            ['C', 'TROCAR PINTURA'],
            ['P / M', 'PAUSA / SOM'],
        ];
        lines.forEach(([a, b], k) => { txt(a, W / 2 - 8, 86 + k * 13, '#ffe678', 'right'); txt(b, W / 2 + 8, 86 + k * 13, '#fff'); });
        txt('NÃO DEIXE MAIS DA METADE DA MATA QUEIMAR', W / 2, 160, '#8ad870', 'center');
        if (Math.floor(T * 2) % 2) txt('PRESSIONE ENTER OU TOQUE', W / 2, 186, '#9ccaf6', 'center');
    }

    /* ---------- loop ---------- */
    newGame();
    let last = performance.now();
    function loop(now) {
        const dt = Math.min(.05, (now - last) / 1000); last = now;
        if (!paused) { T += dt; update(dt); } else audioFrame(false, false, 0);
        render();
        requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
})();
