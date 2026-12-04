(() => {
    'use strict';
    let W = 480, H = 360;
    const TW = 48, TH = 24, HW2 = 24, HH2 = 12, N = 44, SIDE = 18;
    const cv = document.getElementById('c'), ctx = cv.getContext('2d');
    const stage = document.getElementById('stage'), scan = document.getElementById('scan');
    function resize() {
        const dpr = window.devicePixelRatio || 1;
        const r = stage.getBoundingClientRect ? stage.getBoundingClientRect() : { width: innerWidth, height: innerHeight };
        const cw = Math.max(320, r.width || innerWidth), ch = Math.max(240, r.height || innerHeight);
        const pw = Math.floor(cw * dpr), ph = Math.floor(ch * dpr);
        // fator físico inteiro com câmera mais próxima para ver cada detalhe em alta nitidez
        const pk = Math.max(1, Math.round(ph / 340));
        W = Math.max(380, Math.round(pw / pk));
        H = Math.max(260, Math.round(ph / pk));
        cv.width = W; cv.height = H; ctx.imageSmoothingEnabled = false;
        scan.style.setProperty('--scan-step', (pk / dpr) + 'px');
        scan.style.setProperty('--scan-op', pk >= 3 ? '1' : '0');
    }
    addEventListener('resize', resize);
    if (typeof ResizeObserver !== 'undefined') { try { new ResizeObserver(resize).observe(stage); } catch (e) { } }
    resize();

    /* ---------- utilidades ---------- */

    function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    const R = Math.random;
    const hex = h => h.length === 4
        ? [parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16), parseInt(h[3] + h[3], 16), 255]
        : [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255];
    function sprite(w, h, fn) {
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const g = c.getContext('2d'), id = g.createImageData(w, h), d = id.data;
        const put = (x, y, col) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 4; d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = col[3] === undefined ? 255 : col[3]; };
        fn(put); g.putImageData(id, 0, 0); return c;
    }

    const ins = (x, y, m = 0.84) => Math.abs(x + 0.5 - HW2) / HW2 + Math.abs(y + 0.5 - HH2) / HH2 <= m;
    // matriz Bayer 4x4 ordenada (anti-banding) + sel-out (contorno seletivo iluminado)
    const BAYER4 = [
        [0, 8, 2, 10],
        [12, 4, 14, 6],
        [3, 11, 1, 9],
        [15, 7, 13, 5],
    ].map(row => row.map(v => (v + .5) / 16 - .5));
    const bayer = (x, y) => BAYER4[y & 3][x & 3];
    function selOut(col, lightSide) {
        const k = lightSide ? .44 : .20;
        return [
            Math.round(col[0] * k + 14 * (1 - k)),
            Math.round(col[1] * k + 16 * (1 - k)),
            Math.round(col[2] * k + 34 * (1 - k)),
            255
        ];
    }

    /* ---------- sprites de terreno 16-bit em alta definição (48x24) ---------- */
    const GRASS = 0, WATER = 1, SAND = 2, PAD = 3, ASH = 4, ROAD = 5;
    function diamond(pal, seed, extra, bevel = false) {
        const P = pal.map(hex);
        return sprite(TW, TH, put => {
            const r = rng(seed);
            for (let y = 0; y < TH; y++) {
                const half = y < HH2 ? (y + 1) * 2 : (TH - y) * 2;
                for (let x = HW2 - half; x < HW2 + half; x++) {
                    let c = P[0];
                    if (bevel) {
                        if (y < HH2 && x <= HW2 - half + 1) c = P[2];
                        else if (y >= HH2 && x >= HW2 + half - 2) c = P[1];
                    } else if (P.length > 2 && bayer(x + seed, y) > .37) {
                        c = (x + y + seed) & 1 ? P[1] : P[2];
                    }
                    put(x, y, c);
                }
            }
            extra && extra(put, r);
        });
    }
    const tiles = {};
    tiles[GRASS] = [0, 1, 2, 3].map(v => diamond(['#4b903c', '#3d7c38', '#62a842'], 10 + v, (put, r) => {
        const D = hex('#2f6636'), M = hex('#40823a'), L = hex('#84cc4c');
        for (let k = 0; k < 7; k++) {
            const x = 7 + (r() * 34 | 0), y = 4 + (r() * 16 | 0);
            if (ins(x, y, .78) && ins(x + 3, y - 2, .78)) {
                put(x, y, D); put(x + 1, y, M); put(x + 2, y, D);
                put(x + 1, y - 1, L); put(x + 2, y - 1, M);
                if (k % 2) put(x + 1, y - 2, L);
            }
        }
        if (v === 3) {
            const F = [hex('#ffe868'), hex('#fff8e6'), hex('#f48ec4')];
            for (let k = 0; k < 4; k++) {
                const x = 10 + (r() * 28 | 0), y = 5 + (r() * 14 | 0);
                if (ins(x, y, .72)) {
                    const fc = F[k % 3];
                    put(x, y + 1, D); put(x - 1, y + 1, M); put(x + 1, y + 1, M);
                    put(x, y, fc); put(x + 1, y, fc);
                }
            }
        }
    }));
    tiles[SAND] = [0, 1, 2, 3].map(v => diamond(['#d6ba78', '#b8985c', '#eddca2'], 30 + v, (put, r) => {
        const S = hex('#a68450'), H = hex('#f8ecc4');
        for (let k = 0; k < 5; k++) {
            const x = 8 + (r() * 32 | 0), y = 4 + (r() * 16 | 0);
            if (ins(x, y, .76) && ins(x + 4, y, .76)) {
                put(x, y, S); put(x + 1, y, S); put(x + 2, y - 1, H); put(x + 3, y - 1, H);
            }
        }
    }));
    tiles[ASH] = [0, 1, 2, 3].map(v => diamond(['#3e3634', '#2c2628', '#524844'], 50 + v, (put, r) => {
        const D = hex('#201c20'), E = hex('#cc4c1e'), B = hex('#ff982c');
        for (let k = 0; k < 5; k++) {
            const x = 8 + (r() * 32 | 0), y = 4 + (r() * 16 | 0);
            if (ins(x, y, .76)) { put(x, y, D); put(x + 1, y, D); put(x + 2, y, D); }
        }
        if (v % 2) { const x = 14 + (r() * 20 | 0), y = 7 + (r() * 10 | 0); if (ins(x, y, .7)) { put(x, y, E); put(x + 1, y, B); put(x + 2, y, E); } }
    }));
    tiles[PAD] = [diamond(['#6e7486', '#50566a', '#9ea6ba'], 70, put => {
        const O = hex('#262c3e'), Y = hex('#ffd03c'), YH = hex('#fff4a4'), LN = hex('#8a94aa'), BL = hex('#ff9432');
        // anel de pouso circular isométrico
        for (let y = 2; y < TH - 2; y++) for (let x = 4; x < TW - 4; x++) {
            const d = Math.hypot((x - HW2) / 14, (y - HH2) / 7);
            if (d >= .88 && d <= 1.04) put(x, y, d < .95 ? YH : Y);
            else if (d > 1.04 && d <= 1.12) put(x, y, O);
        }
        // letra H central sombreada
        for (let y = 7; y <= 16; y++) { put(17, y, O); put(18, y, YH); put(19, y, Y); put(28, y, YH); put(29, y, Y); put(30, y, O); }
        for (let x = 18; x <= 29; x++) { put(x, 11, YH); put(x, 12, Y); put(x, 13, O); }
        // 4 luzes de balizamento nos vértices
        [[24, 3], [24, 20], [6, 12], [41, 12]].forEach(([x, y]) => { put(x, y, O); put(x, y - 1, BL); put(x + 1, y - 1, YH); });
        // juntas de dilatação do concreto
        for (let x = 10; x < 38; x += 2) if (ins(x, 12, .92) && (x < 14 || x > 33)) put(x, 12, LN);
    }, true)];

    // água em 3 profundidades x 4 frames em 48x24
    const WATER_PALS = [
        { base: ['#3686ca', '#2c72b6', '#4ca0de'], lo: '#245ea2', mid: '#6ec4f2', hi: '#dcf6ff' },
        { base: ['#2460b2', '#1c4e98', '#3476c6'], lo: '#163e80', mid: '#4e96de', hi: '#b0e0ff' },
        { base: ['#1a4892', '#143a7c', '#245aa8'], lo: '#102e66', mid: '#3270bc', hi: '#7cb4e8' },
    ];
    const waterFrames = WATER_PALS.map((wp, dep) => [0, 1, 2, 3].map(f => diamond(wp.base, 100 + dep * 10 + f, put => {
        const L = hex(wp.hi), M = hex(wp.mid), D = hex(wp.lo);
        const count = dep === 2 ? 3 : 6;
        for (let k = 0; k < count; k++) {
            const y = 4 + ((k * 4 + f * 2 + dep) % 16), x = 7 + ((k * 11 + f * 4) % 30);
            if (ins(x, y, .78) && ins(x + 5, y, .78)) {
                put(x + 1, y + 1, D); put(x + 2, y + 1, D); put(x + 3, y + 1, D);
                put(x, y, M); put(x + 1, y, L); put(x + 2, y, L); put(x + 3, y, M); put(x + 4, y, M);
            }
        }
    })));

    // autotiling de costa em 48x24
    function edgeOverlay(edge, fn) {
        return sprite(TW, TH, put => {
            for (let y = 0; y < TH; y++) {
                const half = y < HH2 ? (y + 1) * 2 : (TH - y) * 2;
                const xl = HW2 - half, xr = HW2 + half - 1;
                if (edge === 0 && y < HH2) { for (let d = 0; d < 6; d++) fn(put, xl + d, y, d, y); }
                else if (edge === 1 && y < HH2) { for (let d = 0; d < 6; d++) fn(put, xr - d, y, d, y); }
                else if (edge === 2 && y >= HH2) { for (let d = 0; d < 6; d++) fn(put, xl + d, y, d, y); }
                else if (edge === 3 && y >= HH2) { for (let d = 0; d < 6; d++) fn(put, xr - d, y, d, y); }
            }
        });
    }
    const foamEdges = [0, 1, 2, 3].map(f => [0, 1, 2, 3].map(e => edgeOverlay(e, (put, x, y, d) => {
        const rim = e < 2 ? hex('#1a3868') : hex('#4492d8');
        const shallow = hex('#5cb8ec'), foam = hex('#e8faff');
        if (d === 0) put(x, y, rim);
        else if (d <= 2) put(x, y, ((x + y + f) & 3) < 2 ? foam : shallow);
        else if (d === 3 && ((x + y + f) & 3) === 0) put(x, y, foam);
        else if (d === 3) put(x, y, shallow);
    })));
    const grassSandEdges = [0, 1, 2, 3].map(e => edgeOverlay(e, (put, x, y, d) => {
        const s1 = hex('#cca868'), s2 = hex('#88a846');
        if (d <= 1 && bayer(x, y) < .15) put(x, y, s1);
        else if (d === 2 && bayer(x, y) < -.12) put(x, y, s2);
    }));

    const wetImg = sprite(TW, TH, put => { for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) if (ins(x, y, .92) && bayer(x, y) < .05) put(x, y, [36, 98, 210, 110]); });
    function sideSprite(left, top, topD, a, b, c2, isWater = false) {
        const T = hex(top), TD = hex(topD), A = hex(a), B = hex(b), C = hex(c2), FM = hex('#c4ecff');
        return sprite(TW, TH + SIDE, put => {
            const x0 = left ? 0 : HW2, x1 = left ? HW2 : TW;
            for (let x = x0; x < x1; x++) {
                const ye = left ? HH2 + (x >> 1) : Math.floor((TW + HH2 - 1 - x) / 2);
                const over = isWater ? 2 : (3 + ((x * 5) % 4 === 0 ? 2 : ((x * 3) % 2)));
                for (let k = 1; k <= SIDE; k++) {
                    const y = ye + k;
                    let c;
                    if (k <= over) c = (k === over && !isWater) ? TD : T;
                    else if (k >= SIDE - 1 && ((x + (left ? 0 : 1) + k) % 3 !== 0)) c = FM;
                    else {
                        const t = (k - over) / Math.max(1, SIDE - over) + bayer(x, y) * .35;
                        c = t < .38 ? A : t < .76 ? B : C;
                    }
                    put(x, y, c);
                }
            }
        });
    }
    const sideL = sideSprite(true, '#42843a', '#265430', '#845c3a', '#603e28', '#38221e');
    const sideR = sideSprite(false, '#306834', '#1e4228', '#6c482e', '#4c3022', '#281818');
    const sideLW = sideSprite(true, '#367ac8', '#245ea6', '#1e509a', '#163a76', '#102658', true);
    const sideRW = sideSprite(false, '#2258a4', '#184486', '#163a76', '#10285a', '#0c1c42', true);

    /* ---------- árvores 16-bit detalhadas (30x44, leaf-clusters, Bayer 4x4, sel-out) ---------- */
    const treeShadow = sprite(34, 18, put => {
        for (let y = 0; y < 18; y++) for (let x = 0; x < 34; x++) {
            const d = ((x - 16.5) / 16) ** 2 + ((y - 8.5) / 8) ** 2;
            if (d < 1 && (d < .55 || bayer(x, y) < (1 - d) * .9 - .3)) put(x, y, [16, 28, 56, d < .55 ? 92 : 54]);
        }
    });
    function applySelOut(w, h, colBuf, put) {
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const i = y * w + x;
            if (colBuf[i]) { put(x, y, colBuf[i]); continue; }
            const r = x < w - 1 ? colBuf[i + 1] : null, d = y < h - 1 ? colBuf[i + w] : null;
            const l = x > 0 ? colBuf[i - 1] : null, u = y > 0 ? colBuf[i - w] : null;
            if (r || d) put(x, y, selOut(r || d, true));
            else if (l || u) put(x, y, selOut(l || u, false));
        }
    }
    function pine(seed) {
        const P = ['#8cd84e', '#56ae40', '#327e3c', '#1e5238', '#143832'].map(hex);
        const T1 = hex('#9a683e'), T2 = hex('#6c4226'), T3 = hex('#3e2218'), AO = hex('#18242c');
        return sprite(30, 44, put => {
            const buf = new Array(30 * 44);
            const set = (x, y, c) => { if (x >= 1 && x < 29 && y >= 1 && y < 43) buf[y * 30 + x] = c; };
            // tronco com casca e raízes
            for (let y = 32; y < 42; y++) {
                set(13, y, (y & 1) ? T1 : T2); set(14, y, T2); set(15, y, T2); set(16, y, T3); set(17, y, T3);
            }
            for (let x = 11; x <= 19; x++) set(x, 42, x <= 14 ? T2 : T3);
            for (let x = 12; x <= 18; x++) set(x, 43, AO);
            const layers = [[2, 12, 5], [8, 19, 8], [14, 26, 10], [20, 32, 12], [26, 37, 12 + (seed % 2)]];
            for (const [a, b, m] of layers) {
                for (let y = a; y <= b; y++) {
                    const t = (y - a) / (b - a);
                    const half = Math.round(1.5 + t * (m - 1.5));
                    for (let x = 15 - half; x < 15 + half; x++) {
                        // pontas irregulares na borda inferior dos galhos
                        if (y === b && ((x + seed) % 3 === 0)) continue;
                        const s = (x - 14) / 10 + (y - a) / (b - a + 2) * .7 + (y - 18) / 40 + bayer(x, y) * .32;
                        const idx = Math.max(0, Math.min(4, Math.floor((s + .92) * 2.2)));
                        set(x, y, P[idx]);
                    }
                }
            }
            applySelOut(30, 44, buf, put);
        });
    }
    function round(seed, pal = ['#a6e654', '#64b83e', '#3c863a', '#225638', '#143830']) {
        const P = pal.map(hex);
        const T1 = hex('#9a683e'), T2 = hex('#6c4226'), T3 = hex('#3e2218'), AO = hex('#18242c');
        return sprite(30, 44, put => {
            const buf = new Array(30 * 44);
            const set = (x, y, c) => { if (x >= 1 && x < 29 && y >= 1 && y < 43) buf[y * 30 + x] = c; };
            for (let y = 26; y < 42; y++) {
                const topSh = y < 31;
                set(12, y, topSh ? T3 : ((y & 1) ? T1 : T2));
                set(13, y, topSh ? T3 : T1);
                set(14, y, topSh ? T3 : T2);
                set(15, y, T2); set(16, y, T3); set(17, y, T3);
            }
            for (let x = 10; x <= 19; x++) set(x, 42, x <= 14 ? T2 : T3);
            for (let x = 11; x <= 18; x++) set(x, 43, AO);
            // 8 leaf-clusters individuais com micro-iluminação e profundidade
            const ox = (seed % 3) - 1;
            const clusters = [
                [19, 22, 6.2], [11, 22, 6.4], [20.5, 16, 6.8], [9, 16, 6.8],
                [15, 20, 7.2], [18.5, 11, 6.4], [11.5, 11, 6.5], [14.5 + ox * .8, 9.2, 6.8]
            ];
            for (const [cx, cy, rad] of clusters) {
                for (let y = 2; y < 31; y++) for (let x = 2; x < 28; x++) {
                    const dx = x - cx, dy = (y - cy) * 1.08, d = Math.hypot(dx, dy);
                    if (d > rad) continue;
                    const localS = (dx + dy * 1.2) / rad * .55;
                    const globS = (x - 13) / 12 + (y - 13) / 13;
                    const s = localS + globS * .65 + bayer(x, y) * .34;
                    const idx = Math.max(0, Math.min(4, Math.floor((s + 1.05) * 2.15)));
                    set(x, y, P[idx]);
                }
            }
            applySelOut(30, 44, buf, put);
        });
    }
    function palm(seed) {
        const P = ['#a8ea54', '#64be3e', '#368638', '#1e5434', '#12362c'].map(hex);
        const T1 = hex('#b2824e'), T2 = hex('#825632'), T3 = hex('#50321e'), CC = hex('#6e3e20');
        const lean = seed % 2 ? 1 : -1;
        return sprite(30, 44, put => {
            const buf = new Array(30 * 44);
            const set = (x, y, c) => { if (x >= 1 && x < 29 && y >= 1 && y < 43) buf[y * 30 + x] = c; };
            for (let y = 16; y < 42; y++) {
                const t = (42 - y) / 26;
                const cx = Math.round(15 + lean * Math.sin(t * 1.4) * 2.6);
                const ring = (y % 3 === 0);
                set(cx - 1, y, ring ? T1 : T2); set(cx, y, ring ? T1 : T2); set(cx + 1, y, ring ? T2 : T3);
            }
            const topX = Math.round(15 + lean * 2.5), topY = 14;
            // 3 cocos detalhados
            [[topX - 2, topY + 3], [topX + 1, topY + 3], [topX, topY + 5]].forEach(([x, y]) => {
                set(x, y, CC); set(x + 1, y, T3); set(x, y + 1, T3);
            });
            // 7 frondes longas e arqueadas (cabendo com margem completa de sel-out)
            const fronds = [
                [-1, -1, 9.2, .42], [1, -1, 9.2, .42], [-1, -.3, 10.0, .62], [1, -.3, 10.0, .62],
                [-.7, .2, 8.8, .78], [.7, .2, 8.8, .78], [0, -1, 8.5, .24]
            ];
            for (const [dx, dy, len, droop] of fronds) {
                for (let s = 0; s <= 26; s++) {
                    const f = s / 26;
                    const fx = Math.round(topX + dx * f * len);
                    const fy = Math.round(topY + dy * f * 6.5 + f * f * len * droop);
                    const thick = f < .68 ? 1 : 0;
                    for (let oy = -thick; oy <= thick; oy++) for (let ox = 0; ox <= 1; ox++) {
                        const px = fx + ox, py = fy + oy;
                        const sh = (px - topX) / 11 + (py - topY) / 10 + bayer(px, py) * .28;
                        const idx = Math.max(0, Math.min(4, Math.floor((sh + .9) * 2.2)));
                        set(px, py, P[idx]);
                    }
                }
            }
            applySelOut(30, 44, buf, put);
        });
    }
    function burnt(seed) {
        const A = hex('#3a3230'), B = hex('#201a1c'), E = hex('#dc4e1c'), EH = hex('#ff9c2c');
        return sprite(30, 44, put => {
            const r = rng(seed), buf = new Array(30 * 44);
            const set = (x, y, c) => { if (x >= 1 && x < 29 && y >= 1 && y < 43) buf[y * 30 + x] = c; };
            for (let y = 16; y < 43; y++) { set(13, y, A); set(14, y, A); set(15, y, B); set(16, y, B); }
            for (let x = 11; x <= 18; x++) set(x, 42, B);
            [[12, 22], [11, 21], [10, 20], [9, 19], [8, 18], [17, 20], [18, 19], [19, 18], [20, 17], [12, 30], [11, 29], [10, 28], [17, 28], [18, 27], [19, 26]].forEach(([x, y]) => {
                set(x, y, r() < .5 ? A : B); set(x, y + 1, B);
            });
            if (seed % 2) { set(14, 33, E); set(15, 32, EH); set(14, 24, E); }
            applySelOut(30, 44, buf, put);
        });
    }
    function scorch(src) {
        const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
        const g = c.getContext('2d'); g.drawImage(src, 0, 0);
        const id = g.getImageData(0, 0, c.width, c.height), d = id.data;
        for (let i = 0; i < d.length; i += 4) {
            if (!d[i + 3]) continue;
            const r = d[i], gr = d[i + 1], b = d[i + 2];
            const lum = r * .3 + gr * .55 + b * .15;
            if (lum > 45) { d[i] = Math.min(255, lum * .78 | 0); d[i + 1] = lum * .48 | 0; d[i + 2] = lum * .30 | 0; }
            else { d[i] = r * .72 | 0; d[i + 1] = gr * .66 | 0; d[i + 2] = b * .68 | 0; }
        }
        g.putImageData(id, 0, 0); return c;
    }
    const IPE_Y = ['#fff89e', '#f8ca2c', '#d28e18', '#8a5018', '#462614'];
    const IPE_P = ['#fcb4f0', '#da68c4', '#9c3c94', '#5c2464', '#2e143c'];
    const treeImgs = [
        [0, 1, 2].map(s => pine(200 + s)),
        [0, 1, 2].map(s => round(300 + s)),
        [0, 1, 2].map(s => round(400 + s, IPE_Y)),
        [0, 1, 2].map(s => round(500 + s, IPE_P)),
        [0, 1, 2].map(s => palm(600 + s)),
    ];
    const scorchedImgs = treeImgs.map(row => row.map(scorch));
    const burntImgs = [burnt(1), burnt(2)];

    /* ---------- props de terreno detalhados (18x14) ---------- */
    const decoImgs = [
        null,
        sprite(18, 14, put => { // moita florida
            const P = ['#88d44a', '#4ea03c', '#2a6c34', '#18442c'].map(hex);
            const F1 = hex('#ffe864'), F2 = hex('#ff8cc0'), buf = new Array(18 * 14);
            const puffs = [[6, 8, 3.6], [10, 7, 4.0], [13, 8.5, 3.3], [9, 9.5, 3.8]];
            for (let y = 2; y < 13; y++) for (let x = 2; x < 16; x++) {
                for (const [px, py, rad] of puffs) if (Math.hypot(x - px, (y - py) * 1.15) <= rad) {
                    const s = (x - 8) / 7 + (y - 6) / 6 + bayer(x, y) * .3;
                    buf[y * 18 + x] = P[Math.max(0, Math.min(3, Math.floor((s + .9) * 1.8)))];
                    break;
                }
            }
            buf[6 * 18 + 6] = F1; buf[6 * 18 + 7] = F1; buf[5 * 18 + 10] = F2; buf[8 * 18 + 12] = F1;
            applySelOut(18, 14, buf, put);
        }),
        sprite(18, 14, put => { // rocha facetada com musgo
            const P = ['#c2cce0', '#8c98ae', '#5c667c', '#363e54'].map(hex), MS = hex('#529a3e');
            const buf = new Array(18 * 14);
            for (let y = 3; y < 12; y++) for (let x = 3; x < 15; x++) {
                const d = Math.hypot((x - 9) / 5.5, (y - 8) / 3.8);
                if (d > 1) continue;
                const s = (x - 7.5) / 6 + (y - 6) / 5 + bayer(x, y) * .25;
                buf[y * 18 + x] = P[Math.max(0, Math.min(3, Math.floor((s + .9) * 1.8)))];
            }
            buf[5 * 18 + 7] = MS; buf[5 * 18 + 8] = MS; buf[6 * 18 + 6] = MS;
            applySelOut(18, 14, buf, put);
        }),
        sprite(18, 14, put => { // capim alto detalhado
            const D = hex('#2a6230'), M = hex('#54a23c'), L = hex('#9ae050');
            [[4, 11, D], [4, 10, M], [3, 9, M], [2, 8, L], [6, 11, D], [6, 10, M], [6, 9, L], [5, 8, L],
             [9, 11, D], [9, 10, M], [9, 9, M], [10, 8, L], [10, 7, L], [12, 11, D], [12, 10, M], [13, 9, L], [14, 8, L]].forEach(([x, y, c]) => put(x, y, c));
        }),
    ];

    /* ---------- estradas isométricas detalhadas (48x24, 16 conexões autotile) ---------- */
    function segDistIso(px, py, x0, y0, x1, y1) {
        const vx = x1 - x0, vy = (y1 - y0) * 2, wx = px - x0, wy = (py - y0) * 2;
        const len2 = vx * vx + vy * vy || 1;
        const t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / len2));
        return Math.hypot(wx - t * vx, wy - t * vy);
    }
    const roadTiles = Array.from({ length: 16 }, (_, mask) => diamond(['#4b903c', '#3d7c38', '#62a842'], 900 + mask, (put, r) => {
        const A1 = hex('#545c70'), A2 = hex('#464e62'), A3 = hex('#646c82');
        const CL = hex('#aeb8ca'), CM = hex('#7e889e'), CD = hex('#2c3244'), YL = hex('#f8d044'), WH = hex('#e4ecf8');
        const arms = [];
        if (mask & 1) arms.push([12, 6]);   // TL
        if (mask & 2) arms.push([36, 6]);   // TR
        if (mask & 4) arms.push([12, 18]);  // BL
        if (mask & 8) arms.push([36, 18]);  // BR
        const isJunction = arms.length >= 3;
        for (let y = 0; y < TH; y++) {
            const half = y < HH2 ? (y + 1) * 2 : (TH - y) * 2;
            for (let x = HW2 - half; x < HW2 + half; x++) {
                const dc = Math.hypot(x - HW2, (y - HH2) * 2);
                let d = dc, onAxis = false, onCross = false;
                for (const [ax, ay] of arms) {
                    const sd = segDistIso(x, y, HW2, HH2, ax, ay);
                    if (sd < d) d = sd;
                    if (sd <= .95 && dc > 3.5) onAxis = true;
                    if (isJunction && sd <= 4.5 && dc > 6.8 && dc < 9.2 && (Math.round(sd * 2) % 2 === 0)) onCross = true;
                }
                if (d > 7.8) continue;
                if (d > 6.2) { put(x, y, y < HH2 ? CL : CD); continue; }
                if (d > 5.4) { put(x, y, CM); continue; }
                let c = bayer(x, y) > .32 ? A3 : bayer(x, y) < -.32 ? A2 : A1;
                if (onCross) c = WH;
                else if (onAxis && ((x + y) % 6 < 3)) c = YL;
                put(x, y, c);
            }
        }
    }));

    /* ---------- casas e construções 16-bit detalhadas (42x46, telhas, janelas, AO, sel-out) ---------- */
    const houseShadow = sprite(46, 24, put => {
        for (let y = 0; y < 24; y++) for (let x = 0; x < 46; x++) {
            const d = Math.abs(x - 23) / 22 + Math.abs(y - 12) / 11;
            if (d <= 1 && (d < .68 || bayer(x, y) < (1 - d) * 1.1 - .2)) put(x, y, [16, 26, 54, d < .68 ? 95 : 55]);
        }
    });
    function buildHouse(cfg) {
        const WL = hex(cfg.wl), WR = hex(cfg.wr), WSH = hex(cfg.wsh || cfg.wr);
        const WAO = [Math.round(WR[0] * .72), Math.round(WR[1] * .70), Math.round(WR[2] * .80), 255];
        const PL = hex('#6e7486'), PL2 = hex('#4e5468'); // fundação de pedra
        const RL = hex(cfg.rl), RR = hex(cfg.rr), RH = hex(cfg.rh);
        const RSH = [Math.round(RR[0] * .76), Math.round(RR[1] * .74), Math.round(RR[2] * .86), 255];
        const GL = hex('#4fa4e4'), GH = hex('#e6f8ff'), WF = hex('#f4f2ec'), DR = hex(cfg.door || '#5a3620'), DK = hex('#f6cc44');
        const ST = cfg.stripe ? hex(cfg.stripe) : null, CH = hex('#9a5442'), CH2 = hex('#623028');
        return sprite(42, 46, put => {
            const w = cfg.w || 11, d = cfg.d || 11, h = cfg.h || 10, rh = cfg.rhH || 8;
            const cx = 21, by = 42;
            const buf = new Array(42 * 46);
            const set = (x, y, c) => { if (x >= 1 && x < 41 && y >= 1 && y < 45) buf[y * 42 + x] = c; };
            // paredes (esquerda iluminada, direita sombreada + fundação de pedra + AO sob beiral)
            for (let z = 0; z < h; z++) {
                for (let u = 0; u < w; u++) {
                    const px = cx - u, py = by - (u >> 1) - z;
                    let c = z === 0 ? PL : z === h - 1 ? WAO : WL;
                    if (ST && z >= 2 && z <= 3) c = ST;
                    if (cfg.wood && z > 0 && z < h - 1 && (z & 1)) c = WSH;
                    set(px, py, c);
                }
                for (let v = 0; v < d; v++) {
                    const px = cx + v, py = by - (v >> 1) - z;
                    let c = z === 0 ? PL2 : z === h - 1 ? WAO : WR;
                    if (ST && z >= 2 && z <= 3) c = ST;
                    if (cfg.wood && z > 0 && z < h - 1 && (z & 1)) c = WSH;
                    set(px, py, c);
                }
            }
            // porta / garagem + janelas com moldura e reflexo diagonal
            if (cfg.garage) {
                for (let z = 0; z < 6; z++) for (let u = 2; u <= 9; u++) {
                    set(cx - u, by - (u >> 1) - z, (z === 5 ? hex('#d8382a') : (z % 2 === 0 ? hex('#586276') : hex('#32384a'))));
                }
                for (let z = 4; z <= 7; z++) for (let v = 2; v <= 9; v++) {
                    if (v === 5 || v === 6) continue;
                    const c = (z === 4 || z === 7) ? WF : ((z === 6 && (v === 2 || v === 7)) ? GH : GL);
                    set(cx + v, by - (v >> 1) - z, c);
                }
            } else {
                // porta com moldura e maçaneta
                for (let z = 0; z < 5; z++) for (let u = 2; u <= 4; u++) set(cx - u, by - (u >> 1) - z, z === 4 ? WSH : DR);
                set(cx - 2, by - 1 - 2, DK);
                // janela frontal esquerda
                for (let z = 3; z <= 6; z++) for (let u = 7; u <= 9; u++) set(cx - u, by - (u >> 1) - z, (z === 3 ? WF : (z === 6 && u === 9 ? GH : GL)));
                // 2 janelas laterais direitas
                for (const v0 of [2, 7]) {
                    for (let z = 3; z <= 6; z++) for (let v = v0; v <= v0 + 2; v++) set(cx + v, by - (v >> 1) - z, (z === 3 ? WF : (z === 6 && v === v0 ? GH : GL)));
                }
            }
            // telhado detalhado
            if (cfg.flat) {
                for (let u = -1; u <= w; u++) for (let v = -1; v <= d; v++) {
                    const px = cx - u + v, py = by - ((u + v) >> 1) - h;
                    const edge = u === -1 || u === w || v === -1 || v === d;
                    set(px, py, edge ? RH : (u < w / 2 ? RL : RR));
                }
                // unidade de ar/claraboia + torre de rádio no quartel
                for (let z = 1; z <= 2; z++) for (let u = 2; u <= 4; u++) for (let v = 2; v <= 4; v++) set(cx - u + v, by - ((u + v) >> 1) - h - z, z === 2 ? hex('#b8c4d8') : hex('#6a748c'));
                for (let z = 1; z <= 8; z++) set(cx + 2, by - 5 - h - z, z >= 7 ? hex('#ff4c38') : hex('#96a4bc'));
            } else {
                for (let s = 0; s <= rh; s++) {
                    const u0 = -1 + Math.floor(s * (w / 2 + 1) / rh);
                    const u1 = w - Math.floor(s * (w / 2 + 1) / rh);
                    for (let v = -1; v <= d; v++) {
                        for (let u = u0; u <= u1; u++) {
                            const px = cx - u + v, py = by - ((u + v) >> 1) - h - s;
                            let c;
                            if (s === rh) c = RH;
                            else if (u <= w / 2) c = ((s % 2 === 0 && (v & 1)) ? RH : ((s + v) & 1) ? RL : RR);
                            else c = ((s + v) & 1) ? RR : RSH;
                            set(px, py, c);
                        }
                    }
                }
                if (cfg.chimney) {
                    const chx = cx + 3, chy = by - 5 - h - rh + 2;
                    for (let z = 0; z < 6; z++) { set(chx, chy - z, (z & 1) ? CH : CH2); set(chx + 1, chy - z, CH2); set(chx + 2, chy - z, hex('#40201e')); }
                }
            }
            applySelOut(42, 46, buf, put);
        });
    }
    // Edifícios urbanos 16-bit de grande porte (48x68): Hospital, Delegacia e Prédios
    function buildCivic(cfg) {
        const Wc = 48, Hc = 68, cx = 24, by = 63;
        const WL = hex(cfg.wl), WR = hex(cfg.wr), WSH = hex(cfg.wsh || cfg.wr);
        const WAO = [Math.round(WR[0] * .72), Math.round(WR[1] * .70), Math.round(WR[2] * .80), 255];
        const PL = hex('#6e7486'), PL2 = hex('#4e5468');
        const RL = hex(cfg.rl), RR = hex(cfg.rr), RH = hex(cfg.rh);
        const GL = hex(cfg.gl || '#4ea4e6'), GH = hex('#e8faff'), GD = hex('#2a66a4');
        const WF = hex(cfg.wf || '#f4f4f0'), ST = cfg.stripe ? hex(cfg.stripe) : null;
        const ST2 = cfg.stripe2 ? hex(cfg.stripe2) : null;
        const RED = hex('#e82c2c'), RED2 = hex('#a61c20'), WHT = hex('#ffffff'), GLD = hex('#f6cc44');
        const DR = hex('#242c40'), DR2 = hex('#5c88b8');
        return sprite(Wc, Hc, put => {
            const w = cfg.w || 13, d = cfg.d || 13, h = cfg.h || 20;
            const buf = new Array(Wc * Hc);
            const set = (x, y, c) => { if (x >= 1 && x < Wc - 1 && y >= 1 && y < Hc - 1) buf[y * Wc + x] = c; };
            // Corpo principal isométrico (paredes esquerda iluminada / direita sombreada)
            for (let z = 0; z < h; z++) {
                const isSlab = cfg.floors && z > 1 && z < h - 1 && (z % cfg.floors === 0);
                for (let u = 0; u < w; u++) {
                    const px = cx - u, py = by - (u >> 1) - z;
                    let c = z <= 1 ? PL : z === h - 1 ? WAO : isSlab ? WSH : WL;
                    if (ST && cfg.stZ && z >= cfg.stZ[0] && z <= cfg.stZ[1]) c = ST;
                    if (ST2 && cfg.st2Z && z === cfg.st2Z) c = ST2;
                    set(px, py, c);
                }
                for (let v = 0; v < d; v++) {
                    const px = cx + v, py = by - (v >> 1) - z;
                    let c = z <= 1 ? PL2 : z === h - 1 ? WAO : isSlab ? WAO : WR;
                    if (ST && cfg.stZ && z >= cfg.stZ[0] && z <= cfg.stZ[1]) c = ST;
                    if (ST2 && cfg.st2Z && z === cfg.st2Z) c = ST2;
                    set(px, py, c);
                }
            }
            // Detalhes específicos por tipo de edifício
            if (cfg.kind === 'hospital') {
                // Entrada de emergência com portas de vidro duplas + marquise
                for (let z = 0; z < 6; z++) for (let u = 2; u <= 6; u++) {
                    set(cx - u, by - (u >> 1) - z, (z === 5 || u === 4) ? WF : (z >= 3 ? GH : DR2));
                }
                // Marquise sobre a entrada
                for (let u = 1; u <= 7; u++) { set(cx - u, by - (u >> 1) - 6, WHT); set(cx - u, by - (u >> 1) - 7, RED); }
                // Cruz vermelha destacada na fachada esquerda superior
                const cu = 9, cz = 11;
                for (let k = -2; k <= 2; k++) {
                    set(cx - (cu + k), by - ((cu + k) >> 1) - cz, RED);
                    set(cx - cu, by - (cu >> 1) - (cz + k), RED);
                }
                set(cx - cu, by - (cu >> 1) - cz, WHT);
                // Grade de janelas clínicas (2 andares na face direita + 2º andar esquerda)
                for (const z0 of [4, 11]) {
                    for (const v0 of [2, 6, 10]) {
                        for (let z = z0; z <= z0 + 3; z++) for (let v = v0; v <= v0 + 2; v++) {
                            if (v >= d - 1) continue;
                            set(cx + v, by - (v >> 1) - z, z === z0 ? WF : (z === z0 + 3 && v === v0 ? GH : GL));
                        }
                    }
                }
                for (let z = 11; z <= 14; z++) for (let u = 2; u <= 5; u++) {
                    set(cx - u, by - (u >> 1) - z, z === 11 ? WF : (z === 14 && u === 5 ? GH : GL));
                }
            } else if (cfg.kind === 'police') {
                // Entrada robusta da delegacia com degrau e porta dupla azul-escura
                for (let z = 0; z < 6; z++) for (let u = 3; u <= 7; u++) {
                    set(cx - u, by - (u >> 1) - z, z === 5 ? GLD : (u === 5 ? WF : DR));
                }
                // Escudo/distintivo dourado acima da entrada
                for (let dz = 0; dz <= 2; dz++) for (let du = -1; du <= 1; du++) {
                    if (dz === 0 && du !== 0) continue;
                    set(cx - (5 + du), by - ((5 + du) >> 1) - (8 + dz), dz === 2 ? WHT : GLD);
                }
                // Janelas laterais com barras/molduras
                for (const z0 of [4, 10]) {
                    for (const v0 of [2, 6, 9]) {
                        for (let z = z0; z <= z0 + 2; z++) for (let v = v0; v <= v0 + 2; v++) {
                            if (v >= d - 1) continue;
                            set(cx + v, by - (v >> 1) - z, (z === z0) ? WF : ((v === v0 && z === z0 + 2) ? GH : GL));
                        }
                    }
                }
                for (let z = 10; z <= 12; z++) for (let u = 9; u <= 11; u++) {
                    set(cx - u, by - (u >> 1) - z, z === 10 ? WF : GL);
                }
            } else {
                // Prédio multi-andar: entrada térrea + fileiras regulares de janelas espelhadas
                for (let z = 0; z < 5; z++) for (let u = 3; u <= 6; u++) {
                    set(cx - u, by - (u >> 1) - z, z === 4 ? GLD : (u === 4 || u === 5 ? DR2 : DR));
                }
                const flStep = cfg.floors || 6;
                for (let z0 = 6; z0 <= h - 5; z0 += flStep) {
                    for (const u0 of [2, 6, 10]) {
                        if (u0 + 2 >= w) continue;
                        for (let z = z0; z <= z0 + 2; z++) for (let u = u0; u <= u0 + 2; u++) {
                            set(cx - u, by - (u >> 1) - z, z === z0 ? WF : ((z === z0 + 2 && u === u0 + 2) ? GH : ((z + u) & 1 ? GL : GD)));
                        }
                    }
                    for (const v0 of [2, 6, 10]) {
                        if (v0 + 2 >= d) continue;
                        for (let z = z0; z <= z0 + 2; z++) for (let v = v0; v <= v0 + 2; v++) {
                            set(cx + v, by - (v >> 1) - z, z === z0 ? WF : ((z === z0 + 2 && v === v0) ? GH : GD));
                        }
                    }
                }
            }
            // Telhado plano com platibanda/parapeito
            for (let u = -1; u <= w; u++) for (let v = -1; v <= d; v++) {
                const px = cx - u + v, py = by - ((u + v) >> 1) - h;
                const edge = u === -1 || u === w || v === -1 || v === d;
                const inner = u === 0 || u === w - 1 || v === 0 || v === d - 1;
                set(px, py, edge ? RH : inner ? RR : RL);
            }
            // Elementos no telhado
            if (cfg.kind === 'hospital') {
                // Cruz vermelha bem visível no topo do hospital (padrão aéreo!)
                const mc = w >> 1, md = d >> 1;
                for (let u = mc - 3; u <= mc + 3; u++) for (let v = md - 3; v <= md + 3; v++) {
                    const px = cx - u + v, py = by - ((u + v) >> 1) - h;
                    set(px, py, WHT);
                }
                for (let k = -2; k <= 2; k++) {
                    const p1x = cx - (mc + k) + md, p1y = by - ((mc + k + md) >> 1) - h;
                    const p2x = cx - mc + (md + k), p2y = by - ((mc + md + k) >> 1) - h;
                    set(p1x, p1y, RED); set(p1x, p1y - 1, RED);
                    set(p2x, p2y, RED); set(p2x + 1, p2y, RED2);
                }
                // Caixa de acesso / helipad light
                for (let z = 1; z <= 3; z++) for (let u = 1; u <= 3; u++) for (let v = 1; v <= 3; v++) {
                    set(cx - u + v, by - ((u + v) >> 1) - h - z, z === 3 ? WHT : hex('#98a8be'));
                }
            } else if (cfg.kind === 'police') {
                // Torre de rádio policial + base da sirene
                for (let z = 1; z <= 3; z++) for (let u = 4; u <= 7; u++) for (let v = 4; v <= 7; v++) {
                    set(cx - u + v, by - ((u + v) >> 1) - h - z, z === 3 ? hex('#3a66b8') : hex('#223c74'));
                }
                for (let z = 1; z <= 9; z++) set(cx + 3, by - 7 - h - z, z >= 8 ? WHT : hex('#9aa8c0'));
                set(cx + 1, by - 7 - h - 6, hex('#9aa8c0')); set(cx + 5, by - 7 - h - 6, hex('#9aa8c0'));
            } else {
                // Prédio: casa de máquinas / caixa d'água + antena de TV/para-raios
                for (let z = 1; z <= 5; z++) for (let u = 2; u <= 6; u++) for (let v = 2; v <= 5; v++) {
                    const isTop = z === 5;
                    set(cx - u + v, by - ((u + v) >> 1) - h - z, isTop ? RH : (u > 4 ? WL : WR));
                }
                for (let z = 1; z <= 10; z++) set(cx - 1, by - 6 - h - z, z >= 9 ? RED : hex('#9aa6bc'));
                set(cx - 3, by - 6 - h - 7, hex('#b8c4d8')); set(cx + 1, by - 6 - h - 7, hex('#b8c4d8'));
            }
            applySelOut(Wc, Hc, buf, put);
        });
    }
    const structImgs = [
        null,
        buildHouse({ wl: '#f4f0e6', wr: '#c6bed0', rl: '#d8382a', rr: '#942222', rh: '#ff7854', stripe: '#f4c83a', w: 12, d: 12, h: 10, flat: true, garage: true }),
        buildHouse({ wl: '#f6ebd6', wr: '#c8b4a4', rl: '#de5e32', rr: '#9e3422', rh: '#ff985c', w: 11, d: 11, h: 9, rhH: 8, chimney: true }),
        buildHouse({ wl: '#f8efc8', wr: '#cabca0', rl: '#5088cc', rr: '#2e5490', rh: '#90c8fc', w: 11, d: 11, h: 10, rhH: 7, chimney: true }),
        buildHouse({ wl: '#b87c48', wr: '#7e4e30', wsh: '#683c26', rl: '#62943e', rr: '#3a642c', rh: '#92c85a', w: 10, d: 10, h: 9, rhH: 7, wood: true }),
        // 5: Hospital (branco-marfim, faixa azul-saúde, cruz vermelha na fachada e no telhado)
        buildCivic({ kind: 'hospital', wl: '#f6f8fc', wr: '#c6d2e4', wsh: '#a8b8d0', rl: '#dce4f0', rr: '#9eaec6', rh: '#ffffff', stripe: '#2e86d6', stZ: [7, 8], w: 14, d: 13, h: 18 }),
        // 6: Delegacia (cinza-pedra, faixa azul-polícia, distintivo dourado, antena e sirene no topo)
        buildCivic({ kind: 'police', wl: '#e4eaf4', wr: '#a4b2ca', wsh: '#8696b2', rl: '#586884', rr: '#384660', rh: '#8ca0c2', stripe: '#244e9e', stZ: [6, 7], stripe2: '#f4c842', st2Z: 8, w: 13, d: 13, h: 16 }),
        // 7: Prédio comercial moderno (4 andares, vidro azul-turquesa e concreto claro)
        buildCivic({ kind: 'tower', wl: '#e4e8f2', wr: '#a6b2c8', wsh: '#8a96ae', rl: '#9aa6bc', rr: '#68748c', rh: '#d0daec', gl: '#4ab0e8', w: 13, d: 13, h: 31, floors: 6 }),
        // 8: Prédio residencial terracota (3-4 andares, fachada quente tijolo/ocre)
        buildCivic({ kind: 'tower', wl: '#dfa472', wr: '#a66c4c', wsh: '#885238', rl: '#967c72', rr: '#644e4a', rh: '#c8b0a2', gl: '#64a8d8', w: 13, d: 12, h: 25, floors: 6 }),
    ];

    /* ---------- penhascos e montanhas monumentais multi-tile 16-bit (2x2 e 3x3 tiles, Bayer 4x4, sel-out) ---------- */
    const MOUNT_SPAN = [0, 2, 3, 3]; // 1: penhasco 2x2, 2: montanha 3x3, 3: pico alto 3x3
    function makeMountShadow(span) {
        const w = span * TW + 12, h = span * TH + 8, cx = w >> 1, cy = h >> 1;
        return sprite(w, h, put => {
            for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
                const d = Math.abs(x - cx) / (cx - 1) + Math.abs(y - cy) / (cy - 1);
                if (d <= 1 && (d < .72 || bayer(x, y) < (1 - d) * 1.15 - .15)) put(x, y, [14, 22, 48, d < .72 ? 92 : 52]);
            }
        });
    }
    const mountShadows = [null, makeMountShadow(2), makeMountShadow(3), makeMountShadow(3)];
    function makeMountain(kind, seed) {
        // kind 1: penhasco/platô 2x2 (108x104); kind 2: montanha 3x3 (156x144); kind 3: pico nevado 3x3 (164x168)
        const r = rng(seed);
        const span = MOUNT_SPAN[kind];
        const radX = span * HW2 - 1, radY = span * HH2 - 1;
        const Wc = span * TW + 14;
        const Hc = kind === 1 ? 104 : kind === 2 ? 144 : 168;
        const cx = Wc >> 1, botTipY = Hc - 3, midY = botTipY - radY;
        // Paleta de rocha 16-bit hue-shifted (calcário iluminado quente -> cinza -> ardósia índigo profunda)
        const R_HI = hex('#d8ceb8'), R_LT = hex('#b0a89c'), R_MD = hex('#848494'), R_DK = hex('#5c607a'), R_SH = hex('#3d425e'), R_CR = hex('#292d44');
        const G_HI = hex('#9ce258'), G_LT = hex('#76cc46'), G_MD = hex('#52a83c'), G_DK = hex('#347430');
        const S_HI = hex('#ffffff'), S_LT = hex('#e2effc'), S_MD = hex('#b8cee8'), S_SH = hex('#8ba6cc');
        const peakH = kind === 1 ? 42 : kind === 2 ? 84 : 112;
        const peakShift = kind === 1 ? 0 : Math.round((r() - .5) * 10);
        return sprite(Wc, Hc, put => {
            const buf = new Array(Wc * Hc);
            const set = (x, y, c) => { if (x >= 1 && x < Wc - 1 && y >= 1 && y < Hc - 1) buf[y * Wc + x] = c; };
            for (let y = 2; y < Hc - 2; y++) for (let x = 2; x < Wc - 2; x++) {
                const dxBase = Math.abs(x - cx) / radX;
                if (dxBase > 1) continue;
                // Limite inferior exato no losango isométrico de SxS tiles (botTipY na ponta frontal)
                const botY = Math.round(midY + (1 - dxBase) * radY);
                if (y > botY) continue;
                const relX = (x - (cx + peakShift)) / radX;
                const ax = Math.abs(relX);
                let topY, platTopY = -999, platBotY = -999;
                if (kind === 1) {
                    // Penhasco com topo plano isométrico (platô gramado largo elevado em peakH) + paredões verticais escarpados
                    const pRadX = radX * .82, pRadY = radY * .82;
                    const pdx = Math.abs(x - cx) / pRadX;
                    const cragEdge = Math.sin(x * .26 + seed) * 1.8 + Math.cos(x * .13 - seed) * 1.2;
                    if (pdx <= 1) {
                        platTopY = Math.round(midY - peakH - (1 - pdx) * pRadY + cragEdge * .6);
                        platBotY = Math.round(midY - peakH + (1 - pdx) * pRadY + cragEdge);
                        topY = platTopY;
                    } else {
                        const slope = (dxBase - .82) / .18;
                        topY = Math.round(midY - peakH * (1 - Math.pow(slope, .85)) + cragEdge);
                    }
                } else {
                    // Montanha multi-crista monumental (pico principal + 2 contrafortes laterais)
                    const mainH = Math.max(0, 1 - Math.pow(ax, 1.05)) * peakH;
                    const s1 = kind === 3 ? -.46 : .44, s2 = kind === 3 ? .48 : -.46;
                    const sub1 = Math.max(0, 1 - Math.abs(relX - s1) * 1.75) * (peakH * .66);
                    const sub2 = Math.max(0, 1 - Math.abs(relX - s2) * 2.05) * (peakH * .50);
                    const crag = Math.sin(x * .24 + seed) * 3.0 + Math.cos(x * .11 - seed) * 2.2 + Math.sin(x * .55) * 1.1;
                    // Elevação acompanha levemente o losango traseiro para volume isométrico real
                    const backLift = (1 - dxBase) * (radY * .26);
                    topY = Math.round(midY - Math.max(mainH, sub1, sub2) - backLift + crag);
                }
                if (y < topY) continue;
                // Crista principal luz/sombra ziguezagueando do cume até a base frontal
                const dyFromTop = y - topY;
                const ridgeX = cx + peakShift + Math.sin(dyFromTop * .11 + seed) * 6.5 + Math.cos(dyFromTop * .23) * 2.5 + dyFromTop * .05;
                const litSide = x < ridgeX;
                const hFrac = Math.max(0, Math.min(1, (botY - y) / Math.max(12, botY - topY)));
                const strata = Math.sin(y * .48 + x * .08 + seed) * .18 + Math.cos(y * .19 - x * .14) * .12 + bayer(x, y) * .20;
                // Fissuras/ravinas verticais na rocha
                const fissure = Math.abs(Math.sin((x - ridgeX) * .24 + dyFromTop * .06 + seed)) > .94;
                let col;
                if (kind === 1 && y <= platBotY) {
                    // Platô gramado no topo do penhasco (iluminado à esquerda, leve textura Bayer + overhang)
                    const gNoise = Math.sin(x * .35 + y * .4 + seed) * .18 + bayer(x, y) * .24;
                    const edgeNear = (platBotY - y) <= 2;
                    if (edgeNear) col = litSide ? G_HI : G_MD;
                    else {
                        const gv = (litSide ? .35 : -.10) + gNoise;
                        col = gv > .35 ? G_HI : gv > .05 ? G_LT : gv > -.25 ? G_MD : G_DK;
                    }
                } else if (kind === 1 && y <= platBotY + 3 + (bayer(x, y) > .05 ? 2 : 0)) {
                    // Overhang de grama caindo na borda do paredão do penhasco
                    col = litSide ? G_MD : G_DK;
                } else if (kind === 3 && hFrac > .68 + Math.sin(x * .20 + seed) * .08 - (litSide ? .03 : 0)) {
                    // Calota nevada/glaciar no topo do pico alto escorrendo pelas fendas
                    const sv = (litSide ? .45 : -.25) + hFrac * .35 + bayer(x, y) * .18;
                    col = sv > .72 ? S_HI : sv > .35 ? S_LT : sv > .0 ? S_MD : S_SH;
                } else {
                    // Paredões de rocha estratificada com contraste dramático sol/sombra
                    let v = (litSide ? .48 : -.30) + hFrac * .30 + strata;
                    if (fissure) v -= .38;
                    // Sombra de sub-beiral logo abaixo do platô no penhasco
                    if (kind === 1 && platBotY > 0 && y <= platBotY + 7) v -= .24;
                    col = v > .72 ? R_HI : v > .36 ? R_LT : v > .02 ? R_MD : v > -.26 ? R_DK : v > -.52 ? R_SH : R_CR;
                    // Vegetação/musgo denso subindo pelo pé da montanha
                    if (y >= botY - 5 + Math.round(Math.sin(x * .3 + seed) * 2) && bayer(x, y) < .18) {
                        col = litSide ? G_MD : G_DK;
                    }
                }
                set(x, y, col);
            }
            // Detalhe extra: 2 pequenos arbustos/pinheirinhos no platô do penhasco para dar escala real!
            if (kind === 1) {
                for (const [tx, ty] of [[cx - 10, midY - peakH - 2], [cx + 8, midY - peakH + 1]]) {
                    for (let dy = -6; dy <= 0; dy++) {
                        const hw = Math.max(1, Math.round((dy + 7) * .45));
                        for (let dx = -hw; dx <= hw; dx++) set(tx + dx, ty + dy, dx < 0 ? G_HI : (dy < -3 ? G_MD : G_DK));
                    }
                    set(tx, ty + 1, hex('#5a3620'));
                }
            }
            applySelOut(Wc, Hc, buf, put);
        });
    }
    const mountImgs = [null, makeMountain(1, 911), makeMountain(2, 922), makeMountain(3, 933)];

    /* ---------- barragem / represa hidrelétrica 16-bit animada (3x1 tiles, 4 frames de vertedouro) ---------- */
    const damFrames = [0, 1, 2, 3].map(fr => {
        const Wd = 136, Hd = 92, ox = 56, oy = 38;
        const C_HI = hex('#e2e8f2'), C_LT = hex('#bfc8d8'), C_MD = hex('#8e9ab2'), C_DK = hex('#626e88'), C_SH = hex('#424c66');
        const RD = hex('#747e94'), RL = hex('#a2aec4'), YL = hex('#f2c83a'), BK = hex('#242a3c');
        const W_HI = hex('#ffffff'), W_LT = hex('#c4f2ff'), W_MD = hex('#52aef2'), W_DK = hex('#2a76cc');
        const GL = hex('#64c0f4'), GH = hex('#e6faff');
        return sprite(Wd, Hd, put => {
            const zb = new Float32Array(Wd * Hd).fill(-1e9);
            const buf = new Array(Wd * Hd);
            const putIso = (u, v, z, col) => {
                const px = Math.round(ox + u - v), py = Math.round(oy + (u + v) * .5 - z);
                if (px < 1 || py < 1 || px >= Wd - 1 || py >= Hd - 1) return;
                const dep = u + v + z * .85, idx = py * Wd + px;
                if (dep >= zb[idx]) { zb[idx] = dep; buf[idx] = col; }
            };
            const isGate = u => (u >= 9 && u <= 20) || (u >= 27 && u <= 38) || (u >= 45 && u <= 56);
            const isPier = u => (u >= 5 && u <= 8) || (u >= 21 && u <= 26) || (u >= 39 && u <= 44) || (u >= 57 && u <= 60);
            const Hwall = 20;
            // 1) Corpo inclinado da barragem (u = 0..72 = 3 tiles exatos, v = 0..24 = 1 tile exato)
            for (let u = 0; u <= 71; u++) {
                const gate = isGate(u), pier = isPier(u);
                for (let z = 0; z <= Hwall; z++) {
                    // Talude frontal inclinado (mais largo na base z=0, mais estreito no topo z=20)
                    const vFront = Math.round(10 + (1 - z / Hwall) * (pier ? 13 : 11));
                    for (let v = 0; v <= vFront; v++) {
                        // Só preenche superfícies visíveis (topo, frente, laterais extremas e trás)
                        const isTop = z === Hwall, isFront = v >= vFront - 1, isLeft = u === 0, isRight = u === 71, isBack = v === 0;
                        if (!isTop && !isFront && !isLeft && !isRight && !isBack) continue;
                        let col;
                        if (isTop) {
                            // Passarela de concreto no topo com faixa central e parapeito
                            if (v === 0 || v === vFront) col = C_HI;
                            else if (v === 5 && (u % 6 < 3)) col = YL;
                            else col = bayer(u, v) > .25 ? RL : RD;
                        } else if (gate && isFront && z <= Hwall - 2) {
                            // Vertedouro com comportas no topo e queda d'água espumando animada
                            if (z >= Hwall - 4) col = (u & 1) ? BK : C_DK;
                            else if (z <= 3) {
                                // Espuma turbulenta na base da queda
                                const sp = ((u + fr * 2 + z) % 4 === 0) || bayer(u + fr, z) > .05;
                                col = sp ? W_HI : W_LT;
                            } else {
                                const flow = (z + fr * 3 + (u & 1)) % 6;
                                col = flow === 0 ? W_HI : flow <= 2 ? W_LT : flow <= 4 ? W_MD : W_DK;
                            }
                        } else if (isRight) {
                            col = z < 4 ? C_SH : C_DK;
                        } else if (isFront) {
                            // Concreto com juntas horizontais, umidade na base e sombreamento 16-bit
                            const seam = (z % 5 === 0);
                            const wetBase = z <= 3;
                            const d = bayer(u, z);
                            if (wetBase) col = d > .1 ? C_DK : C_SH;
                            else if (pier) col = seam ? C_DK : (d > .2 ? C_HI : C_LT);
                            else col = seam ? C_DK : (d > .15 ? C_LT : C_MD);
                        } else {
                            col = C_MD;
                        }
                        putIso(u, v, z, col);
                    }
                }
                // Parapeito e postes de iluminação na crista da barragem
                if (u % 3 === 0) putIso(u, 10, Hwall + 1, C_HI);
                if (u % 12 === 6) {
                    putIso(u, 1, Hwall + 1, C_DK); putIso(u, 1, Hwall + 2, C_DK);
                    putIso(u, 1, Hwall + 3, YL);
                }
                // Faixa amarela/preta de segurança sobre os vertedouros
                if (gate) putIso(u, 10, Hwall - 1, ((u >> 1) & 1) ? YL : BK);
            }
            // 2) Espuma animada na bacia frontal logo abaixo dos 3 vertedouros
            for (let u = 8; u <= 58; u++) {
                if (!isGate(u)) continue;
                for (let dv = 1; dv <= 3; dv++) {
                    if (((u + dv + fr * 2) % 3) === 0) putIso(u, 22 + dv, 0, dv === 1 ? W_HI : W_LT);
                }
            }
            // 3) Casa de força / Torre de controle da hidrelétrica na cabeceira direita (u = 60..70)
            for (let z = Hwall + 1; z <= Hwall + 12; z++) {
                for (let u = 60; u <= 70; u++) for (let v = 1; v <= 9; v++) {
                    const top = z === Hwall + 12, front = v === 9, right = u === 70, left = u === 60;
                    if (!top && !front && !right && !left) continue;
                    let col;
                    if (top) col = (u === 60 || u === 70 || v === 1 || v === 9) ? C_HI : C_MD;
                    else if (front) {
                        if (z === Hwall + 3) col = YL;
                        else if (z >= Hwall + 6 && z <= Hwall + 9 && u >= 62 && u <= 68 && u !== 65) col = z === Hwall + 9 ? GH : GL;
                        else col = C_LT;
                    } else if (right) {
                        col = (z >= Hwall + 6 && z <= Hwall + 8 && v >= 3 && v <= 7) ? GL : C_DK;
                    } else col = C_HI;
                    putIso(u, v, z, col);
                }
            }
            // Transformador / torre de transmissão no topo da casa de força
            for (let z = Hwall + 13; z <= Hwall + 18; z++) putIso(65, 5, z, z === Hwall + 18 ? hex('#ff4838') : C_DK);
            putIso(63, 5, Hwall + 16, C_LT); putIso(67, 5, Hwall + 16, C_LT);
            applySelOut(Wd, Hd, buf, put);
        });
    });

    /* ---------- veículos 16-bit detalhados (26x20, 4 tipos x 4 direções, sel-out) ---------- */
    const CAR_DIRS = [[-1, 0], [0, -1], [0, 1], [1, 0]]; // 0:TL, 1:TR, 2:BL, 3:BR
    function makeCarSprites(bodyHi, bodyLo, roof, mode = 'car') {
        const BH = hex(bodyHi), BL = hex(bodyLo), RF = hex(roof);
        const GL = hex('#6ec4f8'), GH = hex('#e2f8ff'), WH = hex('#181a28'), HUB = hex('#9aa6bc');
        const HL = hex('#fff698'), TL = hex('#ff3828'), LD = hex('#e8eef8'), BED = hex('#2c3242'), TAXI = hex('#ffe650');
        return [0, 1, 2, 3].map(dir => {
            const [dx, dy] = CAR_DIRS[dir];
            const ang = Math.atan2(dy, dx), ca = Math.cos(ang), sa = Math.sin(ang);
            return sprite(26, 20, put => {
                const zb = new Float32Array(26 * 20).fill(-1e9), col = new Array(26 * 20);
                const isFire = mode === 'fire', isTruck = mode === 'pickup', isTaxi = mode === 'taxi';
                const L = isFire ? 6.6 : isTruck ? 5.2 : 4.8, Wc = isFire ? 2.6 : 2.2, Hc = isFire ? 3.8 : 2.8;
                for (let z = 0; z <= Hc; z += .4) for (let y = -Wc; y <= Wc; y += .4) for (let x = -L; x <= L; x += .4) {
                    if (z > Hc * .58 && !isFire && (isTruck ? (x < -L * .1 || x > L * .55) : Math.abs(x) > L * .54)) continue;
                    const X = x * ca - y * sa, Y = x * sa + y * ca;
                    const px = Math.round(13 + X - Y), py = Math.round(12 + (X + Y) / 2 - z);
                    if (px < 1 || py < 1 || px >= 25 || py >= 19) continue;
                    const dep = X + Y + z * .9, pi = py * 26 + px;
                    if (dep <= zb[pi]) continue;
                    zb[pi] = dep;
                    let c = z > Hc * .78 ? RF : (X - Y < 0 ? BH : BL);
                    if (isFire && Math.abs(z - Hc * .45) < .35) c = LD; // faixa branca lateral bombeiro
                    if (z < .85 && Math.abs(x) > L * .36 && Math.abs(x) < L * .76 && Math.abs(y) > Wc * .65) c = (z > .28 && z < .58 && Math.abs(Math.abs(x) - L * .56) < .4) ? HUB : WH;
                    else if (isTruck && x < -L * .1 && z > Hc * .42 && Math.abs(y) < Wc * .78) c = BED;
                    else if (z > Hc * .52 && z < Hc * .84 && (x > L * .28 || (Math.abs(y) > Wc * .75 && Math.abs(x) < L * .45))) c = (z > Hc * .72 ? GH : GL);
                    else if (x > L - .6 && z >= .8 && z <= 1.7 && Math.abs(y) > Wc * .35) c = HL;
                    else if (x < -L + .6 && z >= .8 && z <= 1.7 && Math.abs(y) > Wc * .35) c = TL;
                    else if (isFire && z > Hc * .82 && Math.abs(y) < .9 && x < L * .45) c = LD;
                    else if (isTaxi && z > Hc * .88 && Math.abs(x) < .8 && Math.abs(y) < .9) c = TAXI;
                    col[pi] = c;
                }
                applySelOut(26, 20, col, put);
            });
        });
    }
    const carImgs = [
        makeCarSprites('#e43c2c', '#982022', '#f6f6fc', 'fire'),
        makeCarSprites('#ec4c3c', '#a42828', '#ff8470', 'car'),
        makeCarSprites('#face3c', '#bc8a1c', '#ffec8c', 'taxi'),
        makeCarSprites('#4890e4', '#2656a4', '#8cc6fc', 'pickup'),
    ];

    /* ---------- nuvens pixel art 5 tons (Bayer 4x4) + sombras frias ---------- */
    function makeCloud(w, h, seed) {
        const r = rng(seed);
        // Paleta 16-bit 6 tons (sol creme-quente no topo -> azul-lavanda -> índigo atmosférico na base)
        const P = ['#ffffff', '#fffdf2', '#e4eef8', '#bed4ec', '#8aa8d0', '#607da8'].map(hex);
        const O_TOP = hex('#c8dcf0'), O_MID = hex('#7a9ac2'), O_BOT = hex('#48628c');
        // Composição orgânica de cúmulos: base achatada + cúpula alta + ombros assimétricos
        const peakShift = (r() - .5) * .12;
        const puffs = [
            // cúpula principal (topo volumoso)
            { cx: w * (.48 + peakShift), cy: h * .37, rx: w * .19, ry: h * .28, z: 1.0 },
            // ombro esquerdo alto
            { cx: w * (.31 + peakShift * .5), cy: h * .47, rx: w * .17, ry: h * .24, z: .86 },
            // ombro direito alto
            { cx: w * (.66 + peakShift * .5), cy: h * .49, rx: w * .17, ry: h * .23, z: .82 },
            // tufos laterais nas pontas
            { cx: w * .18, cy: h * .61, rx: w * .13, ry: h * .17, z: .64 },
            { cx: w * .82, cy: h * .62, rx: w * .13, ry: h * .16, z: .62 },
            // base fofa contínua (achatada embaixo como cúmulos reais)
            { cx: w * .34, cy: h * .66, rx: w * .17, ry: h * .15, z: .72 },
            { cx: w * .52, cy: h * .67, rx: w * .20, ry: h * .15, z: .78 },
            { cx: w * .68, cy: h * .66, rx: w * .16, ry: h * .15, z: .70 },
            // lóbulo extra decorativo para variedade entre seeds
            { cx: w * (.40 + r() * .20), cy: h * (.42 + r() * .08), rx: w * (.11 + r() * .04), ry: h * (.17 + r() * .04), z: .92 },
        ];
        const mask = new Uint8Array(w * h);
        const shade = new Float32Array(w * h);
        const flatCut = h * .79;
        for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
            if (y > flatCut + Math.sin(x * .16 + seed) * 1.6) continue;
            let bestH = 0, bnx = 0, bny = 0, bnz = 1, sumW = 0;
            for (const p of puffs) {
                const dx = (x - p.cx) / p.rx, dy = (y - p.cy) / p.ry;
                const d2 = dx * dx + dy * dy;
                if (d2 >= 1) continue;
                const hz = Math.sqrt(1 - d2) * p.z;
                sumW += (1 - d2);
                if (hz > bestH) {
                    bestH = hz;
                    bnx = dx; bny = dy; bnz = Math.sqrt(Math.max(.05, 1 - d2));
                }
            }
            if (bestH <= .12 && sumW < .22) continue;
            // Recorte dithered muito leve apenas nas pontinhas extremas
            if (bestH < .22 && sumW < .32 && bayer(x, y) > .25) continue;
            mask[y * w + x] = 1;
            // Iluminação 3D por lóbulo (sol superior-esquerdo) + sombra na base achatada
            const nl = Math.hypot(bnx, bny, bnz) || 1;
            const diff = (-bnx * .44 - bny * .80 + bnz * .40) / nl;
            const yNorm = y / flatCut;
            const baseAO = Math.max(0, (yNorm - .64) / .36);
            shade[y * w + x] = diff * .68 + (1 - yNorm) * .42 - baseAO * .58;
        }
        const has = (x, y) => x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x] === 1;
        const cloud = sprite(w, h, put => {
            for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
                if (has(x, y)) {
                    const topEdge = !has(x, y - 1) || !has(x - 1, y);
                    const botEdge = !has(x, y + 1);
                    let v = shade[y * w + x] + bayer(x, y) * .20;
                    if (topEdge && y < flatCut * .72) v += .22; // brilho solar na crista superior
                    if (botEdge) v -= .28; // sub-base mais sombreada
                    const idx = v > .74 ? 0 : v > .52 ? 1 : v > .28 ? 2 : v > .04 ? 3 : v > -.20 ? 4 : 5;
                    put(x, y, P[idx]);
                } else if (has(x - 1, y) || has(x + 1, y) || has(x, y - 1) || has(x, y + 1)) {
                    // Selective outline suave coerente com a estética 16-bit do cenário
                    const oc = (has(x, y - 1) && !has(x, y + 1)) ? O_BOT : (y < flatCut * .56 ? O_TOP : O_MID);
                    put(x, y, oc);
                }
            }
        });
        const shH = Math.max(18, Math.round(h * .72));
        const shadow = sprite(w, shH, put => {
            for (let y = 0; y < shH; y++) {
                const sy = Math.min(h - 1, Math.round((y / shH) * h));
                for (let x = 0; x < w; x++) {
                    if (mask[sy * w + x] && bayer(x, y) < .10) put(x, y, [14, 26, 56, 72]);
                }
            }
        });
        return { cloud, shadow, w, h };
    }
    const cloudTypes = [makeCloud(104, 44, 701), makeCloud(124, 52, 702), makeCloud(144, 58, 703), makeCloud(114, 48, 704)];

    /* ---------- sprites pixel art de fogo (36x36), fumaça, vapor e setas ---------- */
    const fireImgs = [0, 1, 2].map(tier => {
        const sc = [.52, .80, 1.06][tier];
        const C0 = hex('#7a1414'), C1 = hex('#d83218'), C2 = hex('#ff7e18'), C3 = hex('#ffe44c'), C4 = hex('#fffad8');
        return [0, 1, 2, 3, 4, 5].map(f => sprite(36, 36, put => {
            const ph = f / 6 * Math.PI * 2;
            const tongues = [
                { cx: 10.5 + Math.sin(ph) * 2.0, h: (13 + Math.cos(ph + 1) * 3.0) * sc, w: 4.8 * (.75 + sc * .25) },
                { cx: 18 + Math.cos(ph + .6) * 2.2, h: (22 + Math.sin(ph + 2) * 3.8) * sc, w: 6.4 * (.75 + sc * .25) },
                { cx: 25.5 + Math.sin(ph + 2.2) * 2.0, h: (15 + Math.sin(ph + 4) * 3.2) * sc, w: 4.8 * (.75 + sc * .25) },
                { cx: 14.5 + Math.cos(ph + 3.5) * 1.6, h: (17 + Math.sin(ph + 5) * 2.8) * sc, w: 4.2 * (.75 + sc * .25) },
            ];
            for (let y = 2; y < 33; y++) for (let x = 3; x < 33; x++) {
                let v = 0;
                for (const tg of tongues) {
                    const dy = 32 - y;
                    if (dy < 0 || dy > tg.h) continue;
                    const t = dy / tg.h;
                    const sway = Math.sin(ph + dy * .32) * t * 2.2;
                    const rx = tg.w * (1 - t * .78);
                    const d = Math.abs(x - (tg.cx + sway)) / Math.max(.8, rx);
                    if (d < 1) v = Math.max(v, (1 - d * d) * (1 - t * .52));
                }
                if (v <= .12) continue;
                put(x, y, v > .78 ? C4 : v > .58 ? C3 : v > .38 ? C2 : v > .22 ? C1 : C0);
            }
            if (tier > 0) {
                const sy = Math.max(2, Math.round(20 - ((f * 3.2) % 14) * sc)), sx = Math.round(18 + Math.sin(ph + tier) * 6);
                put(sx, sy, C3); put(sx + 1, sy, C4);
            }
        }));
    });
    function puffSprite(sz, hi, mid, lo) {
        const H = hex(hi), M = hex(mid), L = hex(lo), c = (sz - 1) / 2, rad = sz / 2;
        return sprite(sz, sz, put => {
            for (let y = 0; y < sz; y++) for (let x = 0; x < sz; x++) {
                const dx = x - c, dy = y - c, d = Math.hypot(dx, dy);
                if (d > rad - .2) continue;
                if (d > rad - 1.3 && bayer(x, y) > .05) continue;
                const s = (dx + dy) / rad + bayer(x, y) * .3;
                put(x, y, s < -.28 ? H : s < .35 ? M : L);
            }
        });
    }
    const smokeImgs = [7, 10, 13, 16].map(sz => puffSprite(sz, '#848092', '#585464', '#343040'));
    const steamImgs = [7, 10, 13, 16].map(sz => puffSprite(sz, '#ffffff', '#dceaf8', '#9eb4cc'));
    const arrowImgs = [0, 1, 2, 3, 4, 5, 6, 7].map(dir => {
        const ang = dir * Math.PI / 4, ca = Math.cos(ang), sa = Math.sin(ang);
        const O = hex('#080810'), B = hex('#ff5226'), H = hex('#ffe258');
        const mask = new Uint8Array(17 * 17);
        for (let y = 1; y < 16; y++) for (let x = 1; x < 16; x++) {
            const rx = (x - 8) * ca + (y - 8) * sa, ry = -(x - 8) * sa + (y - 8) * ca;
            if (rx >= -5 && rx <= 6 && Math.abs(ry) <= (6 - rx) * .55) mask[y * 17 + x] = 1;
        }
        const has = (x, y) => x >= 0 && y >= 0 && x < 17 && y < 17 && mask[y * 17 + x];
        return sprite(17, 17, put => {
            for (let y = 0; y < 17; y++) for (let x = 0; x < 17; x++) {
                if (has(x, y)) {
                    const rx = (x - 8) * ca + (y - 8) * sa, ry = -(x - 8) * sa + (y - 8) * ca;
                    put(x, y, (ry < 0 && rx > -2) ? H : B);
                } else if (has(x - 1, y) || has(x + 1, y) || has(x, y - 1) || has(x, y + 1)) put(x, y, O);
            }
        });
    });
    const glow = sprite(64, 32, put => {
        for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) {
            const d = ((x - 31.5) / 32) ** 2 + ((y - 15.5) / 16) ** 2;
            const v = 1 - d + bayer(x, y) * .35;
            if (v > .72) put(x, y, [255, 210, 80, 110]);
            else if (v > .42) put(x, y, [255, 130, 34, 72]);
            else if (v > .14) put(x, y, [220, 68, 22, 38]);
        }
    });

    /* ---------- helicóptero: modelo voxel 3D (5 tons hue-shifted, Bayer 4x4, sel-out) ---------- */
    const HELI_PAL = {
        1: ['#3e1222', '#7a1c24', '#bc302a', '#e85838', '#ff945c'], // corpo (bombeiro 5 tons)
        2: ['#3a3c56', '#6c708a', '#a6acc4', '#d8deee', '#fffef8'], // parte baixa
        3: ['#6a4416', '#a4741a', '#dfaa24', '#ffd84c', '#fff6a6'], // faixa amarela
        4: ['#0e2042', '#204a8a', '#448cd4', '#8cd4fc', '#eefaff'], // vidro
        5: ['#141626', '#2a2e42', '#4c5268', '#788098', '#aeb6cc'], // metal
        6: ['#0c0e1c', '#1c1e2e', '#323444', '#4e5062', '#6e7286'], // escuro
    };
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
    const HSC = 1.02, HW = 104, HHt = 76, HOX = 52, HOY = 46, VS = .45;
    const HVOX = (() => {
        const X0 = -26, Y0 = -9, Z0 = -4, nx = 94, ny = 41, nz = 37, g = new Uint8Array(nx * ny * nz);
        const id = (i, j, k) => (k * ny + j) * nx + i;
        for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) g[id(i, j, k)] = heliMat(X0 + i * VS, Y0 + j * VS, Z0 + k * VS);
        const occ = (i, j, k) => i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz && g[id(i, j, k)] > 0;
        const out = [];
        for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
            const m = g[id(i, j, k)]; if (!m) continue;
            if (occ(i - 1, j, k) && occ(i + 1, j, k) && occ(i, j - 1, k) && occ(i, j + 1, k) && occ(i, j, k - 1) && occ(i, j, k + 1)) continue;
            let gx = 0, gy = 0, gz = 0;
            for (let c = -2; c <= 2; c++) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (occ(i + a, j + b, k + c)) { gx -= a; gy -= b; gz -= c; }
            const l = Math.hypot(gx, gy, gz) || 1;
            const x = X0 + i * VS, y = Y0 + j * VS, z = Z0 + k * VS;
            out.push({ x, y, z, m, nx: gx / l, ny: gy / l, nz: gz / l });
        }
        return out;
    })();
    const heliDirs = [], heliShadows = [];
    (() => {
        const P = {}; for (const k in HELI_PAL) P[k] = HELI_PAL[k].map(hex);
        let lx = -.55, ly = .15, lz = 1; const ll = Math.hypot(lx, ly, lz); lx /= ll; ly /= ll; lz /= ll;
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
                let s = Math.max(0, nX * lx + nY * ly + v.nz * lz) * .92 + .10;
                if (v.m === 4 && nX + nY > .25) s += .28;
                let t = Math.floor(s * 4 + bayer(px, py) * .85); t = Math.max(0, Math.min(4, t));
                col[pi] = P[v.m][t];
            }
            heliDirs.push(sprite(HW, HHt, put => applySelOut(HW, HHt, col, put)));
            heliShadows.push(sprite(HW, HHt, put => { for (let i = 0; i < HW * HHt; i++) if (sh[i]) put(i % HW, i / HW | 0, [14, 24, 52, 95]); }));
        }
    })();
    function pixLine(x0, y0, x1, y1) {
        const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
        for (let s = 0; s <= n; s++) ctx.fillRect(Math.round(x0 + (x1 - x0) * s / n), Math.round(y0 + (y1 - y0) * s / n), 1, 1);
    }
    const isoP = (X, Y, Z) => [(X - Y) * HSC, ((X + Y) / 2 - Z) * HSC];
    function drawHeli(hsx, hyy, hgy) {
        const hd = heli.hd, d = ((Math.round(hd / (Math.PI * 2) * 16) % 16) + 16) % 16;
        const a = d / 16 * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        // marola concêntrica na água (rotor wash) quando voa baixo sobre lago
        const hgi = Math.max(0, Math.min(N - 1, heli.wy | 0)) * N + Math.max(0, Math.min(N - 1, heli.wx | 0));
        if (ground[hgi] === WATER && heli.z > 3 && heli.z < 42) {
            for (let ring = 0; ring < 2; ring++) {
                const ph = (T * 1.4 + ring * .5) % 1, rad = 7 + ph * 20;
                ctx.globalAlpha = (1 - ph) * .72;
                ctx.fillStyle = '#ccf2ff';
                for (let ang = 0; ang < 20; ang++) {
                    const aa = ang / 20 * Math.PI * 2;
                    ctx.fillRect(Math.round(hsx + Math.cos(aa) * rad), Math.round(hgy + Math.sin(aa) * rad * .5), 1, 1);
                }
            }
            ctx.globalAlpha = 1;
        }
        ctx.drawImage(heliShadows[d], hsx - HOX, hgy - HOY - 2);
        // corda + balde detalhado (7x7) com pêndulo por inércia
        const rope = Math.round(heli.rope), ry = hyy + 2;
        const bx = Math.round(hsx + (heli.swx || 0)), by = Math.round(ry + rope + (heli.swy || 0));
        ctx.fillStyle = '#241e2e'; pixLine(hsx, ry, bx, by);
        ctx.fillStyle = '#12101e'; ctx.fillRect(bx - 3, by, 7, 7);
        ctx.fillStyle = '#ffa040'; ctx.fillRect(bx - 2, by + 1, 5, 1);
        ctx.fillStyle = '#a84418'; ctx.fillRect(bx - 2, by + 2, 5, 4);
        ctx.fillStyle = '#dc6822'; ctx.fillRect(bx - 2, by + 2, 2, 4);
        if (heli.tank > 0) {
            ctx.fillStyle = '#5ab0f4'; ctx.fillRect(bx - 2, by + 1, 5, 2);
            ctx.fillStyle = '#d4f4ff'; ctx.fillRect(bx - 1, by + 1, 2, 1);
        }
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

    /* ---------- áudio + trilha sonora 16-bit adaptativa (WebAudio, 4 canais) ---------- */
    const S = { ac: null, muted: false, step: 0, nextT: 0 };
    const mtof = n => 440 * Math.pow(2, (n - 69) / 12);

    // 1) MENU: calma e serena (Cmaj7 - Am7 - Fmaj7 - G6, 64 steps, 92 BPM)
    const TITLE_CHORDS = [
        { root: 48, arp: [60, 64, 67, 71] }, // Cmaj7
        { root: 45, arp: [60, 64, 67, 69] }, // Am7
        { root: 41, arp: [60, 64, 65, 69] }, // Fmaj7
        { root: 43, arp: [62, 64, 67, 71] }, // G6
    ];
    const TITLE_LEAD = [
        79, 0, 0, 0, 76, 0, 0, 0, 72, 0, 0, 0, 71, 0, 0, 0,
        69, 0, 0, 0, 72, 0, 0, 0, 76, 0, 0, 0, 74, 0, 0, 0,
        72, 0, 0, 0, 76, 0, 0, 0, 81, 0, 0, 0, 79, 0, 0, 0,
        76, 0, 0, 0, 74, 0, 0, 0, 71, 0, 0, 0, 74, 0, 0, 0,
    ];

    // 2) JOGO NORMAL: animada, heroica e controlada (C-G-Am-F / Dm-Am-F-G, 128 steps, 126 BPM)
    const PLAY_CHORDS = [
        { root: 48, arp: [67, 72, 76, 79] }, // C
        { root: 43, arp: [67, 71, 74, 79] }, // G
        { root: 45, arp: [69, 72, 76, 81] }, // Am
        { root: 41, arp: [65, 69, 72, 77] }, // F
        { root: 50, arp: [69, 74, 77, 81] }, // Dm
        { root: 45, arp: [69, 72, 76, 81] }, // Am
        { root: 41, arp: [65, 69, 72, 77] }, // F
        { root: 43, arp: [67, 71, 74, 79] }, // G
    ];
    const PLAY_LEAD = [
        76, 0, 79, 0, 84, 0, 79, 0, 0, 76, 74, 0, 72, 0, 74, 0,
        79, 0, 74, 0, 79, 0, 83, 0, 0, 81, 79, 0, 76, 0, 74, 0,
        72, 0, 76, 0, 81, 0, 79, 0, 0, 76, 72, 0, 74, 0, 76, 0,
        77, 0, 76, 0, 74, 0, 72, 0, 0, 69, 72, 0, 74, 0, 0, 0,
        74, 0, 77, 0, 81, 0, 77, 0, 0, 79, 81, 0, 84, 0, 81, 0,
        76, 0, 81, 0, 79, 0, 76, 0, 0, 72, 74, 0, 76, 0, 0, 0,
        77, 0, 81, 0, 79, 0, 77, 0, 0, 76, 74, 0, 72, 0, 74, 0,
        79, 0, 74, 0, 79, 0, 83, 0, 0, 81, 79, 0, 74, 0, 76, 0,
    ];
    const PLAY_BASS = [0, -1, 7, -1, 0, -1, 12, -1, 0, -1, 7, -1, 12, -1, 7, -1];

    // 3) URGÊNCIA (mata perto do limite de 50%): tensa frígia (Am-Bb-Gm-E7, 64 steps, 144..168 BPM)
    const URG_CHORDS = [
        { root: 45, arp: [69, 72, 76, 81] }, // Am
        { root: 46, arp: [70, 74, 77, 82] }, // Bb
        { root: 43, arp: [67, 70, 74, 79] }, // Gm
        { root: 40, arp: [64, 68, 71, 76] }, // E7
    ];
    const URG_LEAD = [
        81, 0, 76, 81, 0, 79, 76, 0, 81, 0, 84, 0, 83, 0, 81, 0,
        82, 0, 77, 82, 0, 81, 77, 0, 82, 0, 86, 0, 84, 0, 82, 0,
        79, 0, 74, 79, 0, 77, 74, 0, 79, 0, 82, 0, 81, 0, 79, 0,
        80, 0, 76, 80, 83, 0, 80, 0, 88, 0, 83, 0, 80, 0, 76, 0,
    ];
    const URG_BASS = [0, 0, 12, 0, 0, 0, 12, 7, 0, 0, 12, 0, 7, 12, 7, 0];

    function audioInit() {
        if (S.ac) { if (S.ac.state === 'suspended') S.ac.resume(); return; }
        try {
            const ac = new (window.AudioContext || window.webkitAudioContext)(); S.ac = ac;
            const m = ac.createGain(); m.gain.value = .53; m.connect(ac.destination); S.m = m;
            // barramento de música 16-bit (com filtro para efeito de pausa e clima do menu)
            const bgmF = ac.createBiquadFilter(); bgmF.type = 'lowpass'; bgmF.frequency.value = 3400;
            const bgmG = ac.createGain(); bgmG.gain.value = .25;
            bgmF.connect(bgmG); bgmG.connect(m); S.bgmF = bgmF; S.bgmG = bgmG;
            // buffer de ruído compartilhado
            const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
            for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; S.buf = buf;
            const mk = (type, freq, q, dest = m) => {
                const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
                const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; if (q) f.Q.value = q;
                const g = ac.createGain(); g.gain.value = 0; src.connect(f); f.connect(g); g.connect(dest); src.start();
                return g;
            };
            const rotorOut = ac.createGain(); rotorOut.gain.value = 0; rotorOut.connect(m); S.rotorOut = rotorOut;
            S.rotor = mk('lowpass', 260, 0, rotorOut); S.water = mk('bandpass', 900, .8); S.fire = mk('highpass', 2500);
            const lfo = ac.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 14;
            const lg = ac.createGain(); lg.gain.value = .14; lfo.connect(lg); lg.connect(S.rotor.gain); lfo.start(); S.lfo = lfo;
            S.rotor.gain.value = .18;
            S.step = 0; S.nextT = ac.currentTime + .05;
        } catch (e) { S.ac = null; }
    }
    function bgmNote(t, freq, dur, type, vol, cut = 2200) {
        const ac = S.ac, o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
        o.type = type; o.frequency.setValueAtTime(freq, t);
        f.type = 'lowpass'; f.frequency.setValueAtTime(cut, t);
        g.gain.setValueAtTime(.0001, t);
        g.gain.linearRampToValueAtTime(vol, t + .012);
        g.gain.exponentialRampToValueAtTime(.0008, t + dur);
        o.connect(f); f.connect(g); g.connect(S.bgmF);
        o.start(t); o.stop(t + dur + .02);
    }
    function bgmDrum(t, kind, boost = 1) {
        const ac = S.ac;
        if (kind === 0) { // kick
            const o = ac.createOscillator(), g = ac.createGain();
            o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + .085);
            g.gain.setValueAtTime(.23 * boost, t); g.gain.exponentialRampToValueAtTime(.001, t + .10);
            o.connect(g); g.connect(S.bgmF); o.start(t); o.stop(t + .11);
        } else if (kind === 1) { // snare
            const src = ac.createBufferSource(); src.buffer = S.buf;
            const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1650; f.Q.value = .9;
            const g = ac.createGain(); g.gain.setValueAtTime(.13 * boost, t); g.gain.exponentialRampToValueAtTime(.001, t + .09);
            src.connect(f); f.connect(g); g.connect(S.bgmF); src.start(t); src.stop(t + .10);
            bgmNote(t, 185, .055, 'triangle', .10 * boost, 900);
        } else { // hi-hat
            const src = ac.createBufferSource(); src.buffer = S.buf;
            const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 6800;
            const g = ac.createGain(); g.gain.setValueAtTime(.042 * boost, t); g.gain.exponentialRampToValueAtTime(.001, t + .035);
            src.connect(f); f.connect(g); g.connect(S.bgmF); src.start(t); src.stop(t + .04);
        }
    }
    function bgmStep(st, t, stepDur, mode, health) {
        const s = st & 15;
        if (mode === 'title') {
            // menu calmo e sereno (sem bateria)
            const idx = st & 63, ch = TITLE_CHORDS[(idx >> 4) & 3];
            const ln = TITLE_LEAD[idx];
            if (ln > 0) bgmNote(t, mtof(ln), stepDur * 3.8, 'triangle', .095, 1300);
            if ((s & 3) === 0) bgmNote(t, mtof(ch.arp[(s >> 2) & 3]), stepDur * 3.6, 'triangle', .055, 1200);
            if (s === 0 || s === 8) bgmNote(t, mtof(ch.root), stepDur * 7.2, 'sine', .11, 380);
            return;
        }
        if (mode === 'urgent') {
            // modo urgência: harmonia tensa, baixo galopante, bateria dobrada e pulso de alerta
            const idx = st & 63, ch = URG_CHORDS[(idx >> 4) & 3];
            const ln = URG_LEAD[idx];
            if (ln > 0) bgmNote(t, mtof(ln), stepDur * 1.65, 'square', .115, 2400);
            bgmNote(t, mtof(ch.arp[s & 3]), stepDur * .95, 'triangle', .055, 1750);
            bgmNote(t, mtof(ch.root + URG_BASS[s]), stepDur * .95, 'sawtooth', .12, 520);
            if (s === 0 || s === 3 || s === 6 || s === 8 || s === 10 || s === 14) bgmDrum(t, 0, 1.1);
            if (s === 4 || s === 12 || s === 15) bgmDrum(t, 1, 1.1);
            bgmDrum(t, 2, (s & 1) ? .75 : 1.05);
            if (health < .58 && (s === 0 || s === 8)) bgmNote(t, s === 0 ? 1175 : 988, stepDur * 1.4, 'sine', .055, 2200);
            return;
        }
        // jogo normal: animada, heroica e controlada
        const barIdx = (st >> 4) & 7, ch = PLAY_CHORDS[barIdx];
        const ln = PLAY_LEAD[st];
        if (ln > 0) bgmNote(t, mtof(ln), stepDur * 1.9, 'square', .10, 1850);
        if ((s & 1) === 0) bgmNote(t, mtof(ch.arp[(s >> 1) & 3]), stepDur * 1.25, 'triangle', .06, 1450);
        const bo = PLAY_BASS[s];
        if (bo >= 0) bgmNote(t, mtof(ch.root + bo), stepDur * 1.55, 'sawtooth', .105, 420);
        if (s === 0 || s === 8 || s === 10) bgmDrum(t, 0, .95);
        if (s === 4 || s === 12 || ((barIdx === 3 || barIdx === 7) && s === 15)) bgmDrum(t, 1, .92);
        if ((s & 1) === 0) bgmDrum(t, 2, .85);
    }
    function bgmTick() {
        if (!S.ac || state === 'over') return;
        const now = S.ac.currentTime;
        if (S.nextT < now - .25) S.nextT = now + .02;
        const health = initTrees > 0 ? aliveTrees / initTrees : 1;
        const mode = state === 'title' ? 'title' : (health < .68 ? 'urgent' : 'play');
        // BPM sobe progressivamente de 144 até 168 conforme a mata cai de 68% rumo aos 50%
        const urgRatio = Math.max(0, Math.min(1, (.68 - health) / .18));
        const bpm = mode === 'title' ? 92 : mode === 'urgent' ? (144 + urgRatio * 24) : 126;
        const stepDur = 60 / bpm / 4;
        while (S.nextT < now + .14) {
            if (!S.muted) bgmStep(S.step, S.nextT, stepDur, mode, health);
            S.step = (S.step + 1) & 127;
            S.nextT += stepDur;
        }
    }
    function thunder() {
        if (!S.ac) return; const ac = S.ac, t = ac.currentTime;
        // 1) Estalo elétrico agudo (crack) no clarão do raio
        const cSrc = ac.createBufferSource(); cSrc.buffer = S.buf;
        const cF = ac.createBiquadFilter(); cF.type = 'bandpass'; cF.frequency.setValueAtTime(1750, t); cF.Q.value = .7;
        const cG = ac.createGain(); cG.gain.setValueAtTime(.95, t); cG.gain.exponentialRampToValueAtTime(.001, t + .20);
        cSrc.connect(cF); cF.connect(cG); cG.connect(S.m); cSrc.start(t); cSrc.stop(t + .22);
        // impacto subgrave inicial
        const sub = ac.createOscillator(), sG = ac.createGain();
        sub.type = 'triangle'; sub.frequency.setValueAtTime(118, t); sub.frequency.exponentialRampToValueAtTime(36, t + .28);
        sG.gain.setValueAtTime(.55, t); sG.gain.exponentialRampToValueAtTime(.001, t + .30);
        sub.connect(sG); sG.connect(S.m); sub.start(t); sub.stop(t + .32);
        // 2) Trovão grave retumbante com eco secundário
        const src = ac.createBufferSource(); src.buffer = S.buf; src.loop = true;
        const f = ac.createBiquadFilter(); f.type = 'lowpass';
        f.frequency.setValueAtTime(360, t); f.frequency.exponentialRampToValueAtTime(95, t + 2.5);
        const g = ac.createGain();
        g.gain.setValueAtTime(.95, t);
        g.gain.linearRampToValueAtTime(.48, t + .30);
        g.gain.linearRampToValueAtTime(.74, t + .46);
        g.gain.exponentialRampToValueAtTime(.001, t + 2.6);
        src.connect(f); f.connect(g); g.connect(S.m);
        src.start(t); src.stop(t + 2.65);
    }
    function chargeSound() {
        if (!S.ac) return; const ac = S.ac, t = ac.currentTime;
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(1120, t + .58);
        const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(1400, t); f.Q.value = 3.2;
        g.gain.setValueAtTime(.015, t); g.gain.linearRampToValueAtTime(.18, t + .52); g.gain.exponentialRampToValueAtTime(.001, t + .62);
        o.connect(f); f.connect(g); g.connect(S.m); o.start(t); o.stop(t + .64);
    }
    function zapSound() {
        if (!S.ac) return; const ac = S.ac, t = ac.currentTime;
        // zumbido elétrico / curto-circuito no helicóptero
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(92, t + .38);
        g.gain.setValueAtTime(.32, t); g.gain.exponentialRampToValueAtTime(.001, t + .40);
        o.connect(g); g.connect(S.m); o.start(t); o.stop(t + .42);
        const src = ac.createBufferSource(); src.buffer = S.buf;
        const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(2900, t); f.Q.value = 2.2;
        const ng = ac.createGain(); ng.gain.setValueAtTime(.50, t); ng.gain.exponentialRampToValueAtTime(.001, t + .28);
        src.connect(f); f.connect(ng); ng.connect(S.m); src.start(t); src.stop(t + .30);
    }
    function extSound(streak) {
        if (!S.ac) return; const ac = S.ac, t = ac.currentTime;
        // Escala ascendente estilo arcade clássico (C5 -> D5 -> E5 -> G5 -> A5 -> C6 -> D6 -> E6)
        const scale = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50, 1174.66, 1318.51];
        const f0 = scale[Math.min(scale.length - 1, Math.max(0, streak - 1))];
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'square'; o.frequency.setValueAtTime(f0, t);
        if (streak >= 5) o.frequency.setValueAtTime(f0 * 1.25, t + .055);
        g.gain.setValueAtTime(.14, t); g.gain.exponentialRampToValueAtTime(.001, t + (streak >= 5 ? .18 : .12));
        o.connect(g); g.connect(S.m); o.start(t); o.stop(t + .20);
        if (streak >= 3) {
            const o2 = ac.createOscillator(), g2 = ac.createGain();
            o2.type = 'triangle'; o2.frequency.setValueAtTime(f0 * 1.5, t + .025);
            g2.gain.setValueAtTime(.11, t + .025); g2.gain.exponentialRampToValueAtTime(.001, t + .17);
            o2.connect(g2); g2.connect(S.m); o2.start(t + .025); o2.stop(t + .19);
        }
    }
    function sizzleSound() {
        if (!S.ac || sizzleCd > 0) return;
        sizzleCd = .11;
        const ac = S.ac, t = ac.currentTime;
        const src = ac.createBufferSource(); src.buffer = S.buf;
        const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.setValueAtTime(3400, t);
        const g = ac.createGain(); g.gain.setValueAtTime(.15, t); g.gain.exponentialRampToValueAtTime(.001, t + .075);
        src.connect(f); f.connect(g); g.connect(S.m); src.start(t); src.stop(t + .085);
    }
    function blip(freqs, dur = .09, type = 'square', vol = .12) {
        if (!S.ac) return; const ac = S.ac; let t = ac.currentTime;
        freqs.forEach(fr => { const o = ac.createOscillator(); o.type = type; o.frequency.value = fr; const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(S.m); o.start(t); o.stop(t + dur); t += dur; });
    }
    function audioFrame(filling, dropping, near) {
        if (!S.ac) return; const t = S.ac.currentTime;
        const flying = (state === 'play' || state === 'clear') && !paused;
        S.m.gain.setTargetAtTime(S.muted ? 0 : .53, t, .05);
        S.rotorOut.gain.setTargetAtTime(flying ? .75 : 0, t, .08);
        S.water.gain.setTargetAtTime(flying && filling ? .28 : flying && dropping ? .18 : 0, t, .05);
        S.fire.gain.setValueAtTime(flying ? Math.min(.16, near * .012) * (R() < .25 ? 1 : .15) : 0, t);
        S.lfo.frequency.setTargetAtTime(13 + Math.hypot(heli.vx, heli.vy) / 36, t, .1);
        // volume e filtro da música adaptam ao estado (menu calmo / jogo / urgência / pausa / game over)
        const health = initTrees > 0 ? aliveTrees / initTrees : 1;
        const bgmTarget = state === 'over' ? 0 : paused ? .09 : state === 'title' ? .17 : (health < .68 ? .29 : .25);
        S.bgmG.gain.setTargetAtTime(bgmTarget, t, .08);
        S.bgmF.frequency.setTargetAtTime(paused ? 520 : state === 'title' ? 1650 : (health < .68 ? 4200 : 3200), t, .08);
        bgmTick();
    }

    /* ---------- estado do mundo ---------- */
    const ground = new Uint8Array(N * N), gvar = new Uint8Array(N * N), tree = new Uint8Array(N * N),
        tkind = new Uint8Array(N * N), tvar = new Uint8Array(N * N), tox = new Int8Array(N * N),
        struct = new Uint8Array(N * N), mount = new Uint8Array(N * N), dam = new Uint8Array(N * N), deco = new Uint8Array(N * N), rmask = new Uint8Array(N * N), wdepth = new Uint8Array(N * N),
        fire = new Float32Array(N * N), fuel = new Float32Array(N * N), wet = new Float32Array(N * N), waterHit = new Float32Array(N * N);
    let pad = { x: 0, y: 0 }, damPos = null, initTrees = 0, aliveTrees = 0, burnList = [];
    let cars = [], clouds = [], birds = [], chimneys = [], floats = [];
    let heli, P = [], state = 'title', wave = 0, waveTime = 0, score = 0, T = 0, tickAcc = 0, dropAcc = 0;
    let lightningT = 20, flash = 0, bolt = null, boltWarn = null, shake = 0, banner = null, clearT = 0, overT = 0, extTotal = 0, overReason = 'forest';
    let combo = 0, comboT = 0, sizzleCd = 0, rankGoalPos = 0, rankOvertake = null;
    const COMBO_WIN = 3.8;
    let wind = { x: 1, y: 0, s: .5 }, windT = 30, filling = false, dropping = false, servicing = false, nearFire = 0, paused = false, inCloud = false;
    const cam = { x: 0, y: 0 };

    function makeNoise(seed) {
        const r = rng(seed), g = new Float32Array(64 * 64); for (let i = 0; i < g.length; i++) g[i] = r();
        const v = (a, b) => g[(a & 63) + (b & 63) * 64], s = t => t * t * (3 - 2 * t);
        return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), u = s(x - xi), w = s(y - yi); const a = v(xi, yi), b = v(xi + 1, yi), c = v(xi, yi + 1), d = v(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w; };
    }
    function carveRoad(sx, sy, tx, ty) {
        const prev = new Int32Array(N * N).fill(-1), vis = new Uint8Array(N * N);
        const start = sy * N + sx, goal = ty * N + tx;
        const q = [start]; vis[start] = 1;
        let qi = 0, found = false;
        while (qi < q.length) {
            const u = q[qi++];
            if (u === goal) { found = true; break; }
            const ux = u % N, uy = u / N | 0;
            for (const [dx, dy] of CAR_DIRS) {
                const vx = ux + dx, vy = uy + dy;
                if (vx < 2 || vy < 2 || vx >= N - 2 || vy >= N - 2) continue;
                const v = vy * N + vx;
                if (vis[v] || ground[v] === WATER || ground[v] === PAD || struct[v] || mount[v] || dam[v]) continue;
                vis[v] = 1; prev[v] = u;
                if (ground[v] === ROAD) { q.splice(qi, 0, v); } else q.push(v);
            }
        }
        if (!found) return false;
        for (let u = goal; u !== -1; u = prev[u]) {
            if (ground[u] !== PAD && !struct[u]) { ground[u] = ROAD; tree[u] = 0; deco[u] = 0; }
        }
        return true;
    }
    function genMap(seed) {
        const fbm = (n, x, y) => n(x / 9, y / 9) * .6 + n(x / 4.5, y / 4.5) * .28 + n(x / 2, y / 2) * .12;
        const E = new Float32Array(N * N);
        let waterCount = 0, mapRng = rng(seed + 7);
        for (let attempt = 0; attempt < 12; attempt++) {
            const cur = seed + attempt * 7919;
            const n1 = makeNoise(cur), n2 = makeNoise(cur + 99), r = rng(cur + 7);
            mapRng = r;
            let mn = 9, mx = -9;
            for (let i = 0; i < N * N; i++) { const x = i % N, y = i / N | 0; E[i] = fbm(n1, x, y); mn = Math.min(mn, E[i]); mx = Math.max(mx, E[i]); }
            const span = mx - mn || 1;
            waterCount = 0;
            for (let i = 0; i < N * N; i++) {
                const x = i % N, y = i / N | 0, e = (E[i] - mn) / span, f = fbm(n2, x + 50, y + 50);
                ground[i] = e < .26 ? WATER : e < .31 ? SAND : GRASS;
                if (ground[i] === WATER) waterCount++;
                gvar[i] = r() * 4 | 0; tox[i] = (r() * 5 | 0) - 2;
                struct[i] = 0; mount[i] = 0; dam[i] = 0; deco[i] = 0; rmask[i] = 0;
                fire[i] = 0; wet[i] = 0; fuel[i] = 1;
                if (ground[i] === SAND && r() < .14) {
                    tree[i] = 1; tkind[i] = 4; tvar[i] = r() * 3 | 0;
                } else if (ground[i] === GRASS && (f > .47 ? r() < .86 : r() < .15)) {
                    tree[i] = 1;
                    const kv = r();
                    tkind[i] = kv < .09 ? 2 : kv < .15 ? 3 : (f > .56 ? 0 : (r() < .42 ? 0 : 1));
                    tvar[i] = r() * 3 | 0;
                } else {
                    tree[i] = 0; tkind[i] = 0; tvar[i] = 0;
                }
            }
            // palmeiras extras em grama colada na areia/água
            for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
                const i = y * N + x;
                if (tree[i] === 1 && ground[i] === GRASS && (ground[i - 1] === SAND || ground[i + 1] === SAND || ground[i - N] === SAND || ground[i + N] === SAND) && r() < .32) tkind[i] = 4;
            }
            // heliponto: grama perto de água, o mais central possível
            let best = null, bd = 1e9;
            for (let y = 4; y < N - 4; y++) for (let x = 4; x < N - 4; x++) {
                if (ground[y * N + x] !== GRASS) continue;
                let w = false;
                for (let dy = -4; dy <= 4 && !w; dy++) for (let dx = -4; dx <= 4; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < N && yy < N && ground[yy * N + xx] === WATER && Math.hypot(dx, dy) > 2) { w = true; break; } }
                if (!w) continue;
                const d = Math.hypot(x - N / 2, y - N / 2); if (d < bd) { bd = d; best = { x, y }; }
            }
            pad = best || { x: N / 2 | 0, y: N / 2 | 0 };
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const i = (pad.y + dy) * N + pad.x + dx; tree[i] = 0; if (ground[i] !== WATER) ground[i] = GRASS; }
            ground[pad.y * N + pad.x] = PAD; gvar[pad.y * N + pad.x] = 0;
            initTrees = 0;
            for (let i = 0; i < N * N; i++) if (tree[i]) initTrees++;
            if (best && waterCount >= 40 && initTrees >= 140) break;
        }
        // salvaguarda caso nenhuma tentativa gere lago suficiente
        if (waterCount < 9) {
            const lx = Math.max(2, Math.min(N - 3, pad.x + 4)), ly = Math.max(2, Math.min(N - 3, pad.y));
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const i = (ly + dy) * N + lx + dx; ground[i] = WATER; tree[i] = 0; }
        }
        // penhascos (2x2) e montanhas monumentais (3x3) nas áreas mais elevadas do mapa
        const placeMount = (kind) => {
            const span = MOUNT_SPAN[kind];
            let best = null, bestScore = -1e9;
            for (let y = 2; y <= N - 2 - span; y++) for (let x = 2; x <= N - 2 - span; x++) {
                const cx = x + span * .5, cy = y + span * .5;
                const dPad = Math.hypot(cx - pad.x, cy - pad.y);
                if (dPad < 6.5) continue;
                let ok = true, sumE = 0;
                for (let dy = -1; dy <= span && ok; dy++) for (let dx = -1; dx <= span; dx++) {
                    const xx = x + dx, yy = y + dy;
                    if (xx < 1 || yy < 1 || xx >= N - 1 || yy >= N - 1) { ok = false; break; }
                    const j = yy * N + xx;
                    if (mount[j]) { ok = false; break; }
                    if (dx >= 0 && dx < span && dy >= 0 && dy < span) {
                        if (ground[j] !== GRASS) { ok = false; break; }
                        sumE += E[j];
                    }
                }
                if (!ok) continue;
                const avgE = sumE / (span * span) + (mapRng() - .5) * .04;
                if (avgE > bestScore) { bestScore = avgE; best = { x, y }; }
            }
            if (!best) return false;
            for (let dy = 0; dy < span; dy++) for (let dx = 0; dx < span; dx++) {
                const mi = (best.y + dy) * N + (best.x + dx);
                mount[mi] = (dx === span - 1 && dy === span - 1) ? kind : (10 + kind);
                tree[mi] = 0; deco[mi] = 0;
            }
            return true;
        };
        // 1 Pico Majestoso (3x3), 1 Montanha Grande (3x3) e 2 Penhascos/Platôs (2x2)
        for (const mk of [3, 2, 1, 1]) placeMount(mk);
        // barragem hidrelétrica com reservatório e bacia de descarga próxima à cidade/lago
        damPos = null;
        let bestDam = null, bestDamScore = -1e9;
        for (let y = 5; y <= N - 6; y++) for (let x = 4; x <= N - 7; x++) {
            const dPad = Math.hypot(x + 1 - pad.x, y - pad.y);
            if (dPad < 4.5 || dPad > 15) continue;
            let ok = true, nearWater = 0;
            for (let dy = -2; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 3; dx++) {
                const xx = x + dx, yy = y + dy, j = yy * N + xx;
                if (mount[j] || ground[j] === PAD || Math.hypot(xx - pad.x, yy - pad.y) < 2.5) { ok = false; break; }
                if (dx >= 0 && dx <= 2 && ground[j] === WATER) nearWater++;
            }
            if (!ok) continue;
            // Prefere borda de lago existente perto da cidade (entre 2 e 9 tiles já sendo água)
            const sc = (nearWater > 0 ? 10 : 0) + Math.min(6, nearWater) * 2 - Math.abs(dPad - 7.5);
            if (sc > bestDamScore) { bestDamScore = sc; bestDam = { x, y }; }
        }
        if (bestDam) {
            damPos = bestDam;
            for (let dy = -2; dy <= 1; dy++) for (let dx = 0; dx <= 2; dx++) {
                const j = (bestDam.y + dy) * N + (bestDam.x + dx);
                ground[j] = WATER; tree[j] = 0; deco[j] = 0;
                if (dy === 0) dam[j] = dx === 2 ? 1 : 2;
            }
            // garante cabeceiras em terra firme dos dois lados da barragem
            for (const sx of [bestDam.x - 1, bestDam.x + 3]) {
                const j = bestDam.y * N + sx;
                if (ground[j] !== PAD && !mount[j]) { ground[j] = GRASS; tree[j] = 0; }
            }
        }
        // quartel de bombeiros ao lado do heliponto
        for (const [dx, dy] of [[-1, 0], [0, -1], [1, 0], [0, 1]]) {
            const bx = pad.x + dx, by = pad.y + dy, bi = by * N + bx;
            if (bx >= 2 && by >= 2 && bx < N - 2 && by < N - 2 && ground[bi] === GRASS && !mount[bi]) { struct[bi] = 1; tree[bi] = 0; break; }
        }
        // rede de estradas conectando a base a 4 polos da ilha
        let roadStart = null;
        for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1]]) {
            const rx = pad.x + dx, ry = pad.y + dy, ri = ry * N + rx;
            if (rx >= 2 && ry >= 2 && rx < N - 2 && ry < N - 2 && ground[ri] === GRASS && !struct[ri] && !mount[ri]) { roadStart = { x: rx, y: ry }; break; }
        }
        const hubs = [];
        const quads = [[6, 17, 6, 17], [25, N - 7, 6, 17], [6, 17, 25, N - 7], [25, N - 7, 25, N - 7]];
        for (const [x0, x1, y0, y1] of quads) {
            for (let t = 0; t < 30; t++) {
                const hx = x0 + (mapRng() * (x1 - x0) | 0), hy = y0 + (mapRng() * (y1 - y0) | 0), hi = hy * N + hx;
                if (ground[hi] === GRASS && !struct[hi] && !mount[hi] && Math.hypot(hx - pad.x, hy - pad.y) > 7) { hubs.push({ x: hx, y: hy }); break; }
            }
        }
        if (roadStart) {
            ground[roadStart.y * N + roadStart.x] = ROAD; tree[roadStart.y * N + roadStart.x] = 0;
            for (const h of hubs) carveRoad(roadStart.x, roadStart.y, h.x, h.y);
            if (hubs.length >= 2) carveRoad(hubs[0].x, hubs[0].y, hubs[1].x, hubs[1].y);
            if (hubs.length >= 4) carveRoad(hubs[2].x, hubs[2].y, hubs[3].x, hubs[3].y);
            // estrada de acesso até a cabeceira da barragem
            if (damPos) {
                const ax = damPos.x + 3, ay = damPos.y;
                if (ax < N - 2 && ground[ay * N + ax] === GRASS && !mount[ay * N + ax]) carveRoad(roadStart.x, roadStart.y, ax, ay);
            }
        }
        // calcular máscaras 4-bit de autotiling das estradas
        const roadList = [];
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
            const i = y * N + x;
            if (ground[i] !== ROAD) continue;
            let m = 0;
            if (x > 0 && ground[i - 1] === ROAD) m |= 1;
            if (y > 0 && ground[i - N] === ROAD) m |= 2;
            if (y < N - 1 && ground[i + N] === ROAD) m |= 4;
            if (x < N - 1 && ground[i + 1] === ROAD) m |= 8;
            rmask[i] = m;
            if (m) roadList.push(i);
        }
        // centro urbano + casas ao longo das estradas (hospital, delegacia, prédios e casas)
        const houseCands = [];
        for (let y = 3; y < N - 3; y++) for (let x = 3; x < N - 3; x++) {
            const i = y * N + x;
            if (ground[i] !== GRASS || struct[i] || mount[i] || Math.hypot(x - pad.x, y - pad.y) < 3) continue;
            if (ground[i - 1] === ROAD || ground[i + 1] === ROAD || ground[i - N] === ROAD || ground[i + N] === ROAD) houseCands.push(i);
        }
        // prioriza edifícios cívicos e prédios mais próximos do centro/base para sempre brilharem no mapa
        houseCands.sort((a, b) => Math.hypot((a % N) - pad.x, (a / N | 0) - pad.y) - Math.hypot((b % N) - pad.x, (b / N | 0) - pad.y));
        const civicQueue = [5, 6, 7, 8, 7]; // Hospital, Delegacia, Prédio comercial, Prédio terracota, 2º Prédio
        let placed = 0;
        const canPlaceStruct = (idx, rad) => {
            const x = idx % N, y = idx / N | 0;
            for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
                const xx = x + dx, yy = y + dy;
                if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue;
                const j = yy * N + xx;
                if (struct[j] || mount[j] || dam[j]) return false;
            }
            return true;
        };
        for (const cKind of civicQueue) {
            let ci = -1;
            for (let k = 0; k < houseCands.length; k++) {
                if (canPlaceStruct(houseCands[k], 1)) { ci = k; break; }
            }
            if (ci >= 0) {
                const idx = houseCands.splice(ci, 1)[0];
                struct[idx] = cKind; tree[idx] = 0; deco[idx] = 0; placed++;
            }
        }
        while (houseCands.length && placed < 17) {
            const idx = houseCands.splice(mapRng() * houseCands.length | 0, 1)[0];
            if (!canPlaceStruct(idx, 1)) continue;
            const rv = mapRng();
            struct[idx] = rv < .42 ? 2 : rv < .75 ? 3 : 4;
            tree[idx] = 0; deco[idx] = 0; placed++;
        }
        // cabanas rurais isoladas próximas a clareiras/lagos
        for (let t = 0; t < 40 && placed < 21; t++) {
            const x = 4 + (mapRng() * (N - 8) | 0), y = 4 + (mapRng() * (N - 8) | 0), i = y * N + x;
            if (ground[i] !== GRASS || struct[i] || mount[i] || Math.hypot(x - pad.x, y - pad.y) < 6) continue;
            if (canPlaceStruct(i, 2)) { struct[i] = 4; tree[i] = 0; placed++; }
        }
        // props de terreno (arbustos floridos, pedras, capim alto) em grama livre
        for (let i = 0; i < N * N; i++) {
            if (ground[i] === GRASS && !tree[i] && !struct[i] && !mount[i] && mapRng() < .18) {
                const dv = mapRng();
                deco[i] = dv < .42 ? 1 : dv < .68 ? 2 : 3;
            }
        }
        // veículos circulando nas estradas
        cars = [];
        const numCars = Math.min(9, Math.max(3, roadList.length / 10 | 0));
        for (let k = 0; k < numCars && roadList.length; k++) {
            const ri = roadList[mapRng() * roadList.length | 0];
            const tx = ri % N, ty = ri / N | 0;
            const dirs = [];
            for (let d = 0; d < 4; d++) {
                const nx = tx + CAR_DIRS[d][0], ny = ty + CAR_DIRS[d][1];
                if (nx >= 0 && ny >= 0 && nx < N && ny < N && ground[ny * N + nx] === ROAD) dirs.push(d);
            }
            if (!dirs.length) continue;
            const dir = dirs[mapRng() * dirs.length | 0];
            const type = k < 2 ? 0 : (1 + (mapRng() * 3 | 0)); // 2 caminhões de bombeiros + civis
            cars.push({ tx, ty, nx: tx + CAR_DIRS[dir][0], ny: ty + CAR_DIRS[dir][1], p: mapRng(), dir, speed: type === 0 ? 1.55 : (1.1 + mapRng() * .6), type });
        }
        // nuvens e pássaros (8 nuvens densas que cruzam a rota e ocultam o helicóptero)
        clouds = Array.from({ length: 8 }, (_, k) => ({
            wx: ((k % 4) * .25 + mapRng() * .20) * N,
            wy: ((k >> 2) * .50 + mapRng() * .42) * N,
            type: k % cloudTypes.length,
            sp: .68 + mapRng() * .52,
            alt: 76 + (k % 3) * 4,
        }));
        birds = Array.from({ length: 6 }, () => {
            const a = mapRng() * Math.PI * 2;
            return { wx: mapRng() * N, wy: mapRng() * N, vx: Math.cos(a) * (1.2 + mapRng() * .8), vy: Math.sin(a) * (1.2 + mapRng() * .8), ph: mapRng() * 6 };
        });

        // calcular profundidade dos lagos (0=raso/costa, 1=médio, 2=fundo) + chaminés
        chimneys = [];
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
            const i = y * N + x;
            if (struct[i] === 2 || struct[i] === 3) chimneys.push(i);
            if (ground[i] !== WATER) { wdepth[i] = 0; continue; }
            let dMin = 3;
            for (let dy = -2; dy <= 2 && dMin > 1; dy++) for (let dx = -2; dx <= 2; dx++) {
                const xx = x + dx, yy = y + dy;
                if (xx < 0 || yy < 0 || xx >= N || yy >= N || ground[yy * N + xx] !== WATER) {
                    dMin = Math.min(dMin, Math.max(Math.abs(dx), Math.abs(dy)));
                }
            }
            wdepth[i] = Math.min(2, dMin - 1);
        }
        initTrees = 0;
        for (let i = 0; i < N * N; i++) if (tree[i]) initTrees++;
        if (initTrees === 0) {
            for (let i = 0; i < N * N; i++) if (ground[i] === GRASS && !struct[i]) { tree[i] = 1; initTrees++; if (initTrees >= 50) break; }
            initTrees = Math.max(1, initTrees);
        }
        aliveTrees = initTrees;
    }

    function newGame() {
        genMap((Date.now() & 0xffffff) ^ (R() * 1e6 | 0));
        waterHit.fill(0);
        heli = { wx: pad.x + .5, wy: pad.y + .5, z: 0, vx: 0, vy: 0, hd: -Math.PI / 4, tank: 100, hp: 100, fuel: 100, rope: 9, swx: 0, swy: 0, shockT: 0, heatT: 0 };
        cam.x = (heli.wx - heli.wy) * HW2; cam.y = (heli.wx + heli.wy) * HH2;
        P = []; floats = []; wave = 0; score = 0; extTotal = 0; burnList = []; banner = null; flash = 0; bolt = null; boltWarn = null; shake = 0; overT = 0; overReason = 'forest'; inCloud = false; servicing = false;
        combo = 0; comboT = 0; sizzleCd = 0; rankOvertake = null; rankGoalPos = ranking.length;
        newRecord = false; paused = false; editingMidGame = false; S.step = 0;
        newWind();
    }
    function newWind() { const a = R() * Math.PI * 2; wind = { x: Math.cos(a), y: Math.sin(a), s: .3 + R() * .7 }; windT = 25 + R() * 20; }
    function treeTilesFar(minD) {
        const dense = [], linked = [], any = [];
        for (let i = 0; i < N * N; i++) {
            if (tree[i] !== 1 || fire[i] > 0) continue;
            const x = i % N, y = i / N | 0;
            if (Math.hypot(x - heli.wx, y - heli.wy) <= minD) continue;
            let adj = 0;
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                if (!dx && !dy) continue;
                const xx = x + dx, yy = y + dy;
                if (xx >= 0 && yy >= 0 && xx < N && yy < N && tree[yy * N + xx] === 1) adj++;
            }
            if (adj >= 2 && fuel[i] >= .5) dense.push(i);
            else if (adj >= 1) linked.push(i);
            any.push(i);
        }
        return dense.length ? dense : linked.length ? linked : any;
    }
    function startWave() {
        wave++; waveTime = 0;
        const cands = treeTilesFar(9), n = Math.min(8, wave + 1);
        for (let k = 0; k < n && cands.length; k++) {
            const i = cands.splice(R() * cands.length | 0, 1)[0];
            if (fire[i] > 0) { k--; continue; }
            fire[i] = .35;
            const x = i % N, y = i / N | 0, nbrs = [];
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                if (!dx && !dy) continue;
                const xx = x + dx, yy = y + dy;
                if (xx >= 0 && yy >= 0 && xx < N && yy < N) {
                    const ni = yy * N + xx;
                    if (tree[ni] === 1 && fire[ni] === 0) nbrs.push(ni);
                }
            }
            for (let j = 0; j < 2 && nbrs.length; j++) {
                const ni = nbrs.splice(R() * nbrs.length | 0, 1)[0];
                fire[ni] = .2;
            }
        }
        lightningT = (16 + R() * 14) / (1 + wave * .15);
        banner = { text: 'RODADA ' + wave, sub: n + ' FOCOS DE INCÊNDIO', t: 2.5 };
        blip([392, 523, 659], .1);
        fireTick(true);
    }
    function startGame() { newGame(); state = 'play'; startWave(); syncLiveStats(); }

    /* ---------- simulação do fogo ---------- */
    function fireTick(countOnly) {
        const ign = []; burnList = [];
        const mul = .0042 * (1 + (wave - 1) * .15);
        for (let i = 0; i < N * N; i++) {
            if (!countOnly && wet[i] > 0) wet[i] = Math.max(0, wet[i] - .2);
            if (fire[i] <= 0) continue;
            if (countOnly) { burnList.push(i); continue; }
            const cap = fuel[i] < .35 ? Math.max(.08, fuel[i] / .35) : 1;
            fire[i] = fire[i] > cap ? Math.max(cap, fire[i] - .08) : Math.min(cap, fire[i] + (wet[i] > 0 ? .015 : .05));
            fuel[i] -= .015 * (.35 + .65 * fire[i]);
            if (fuel[i] <= 0) {
                fire[i] = 0; tree[i] = 2; ground[i] = ASH; aliveTrees--;
                const x = i % N, y = i / N | 0;
                if (P.length < 1800) for (let k = 0; k < 4; k++) P.push({ t: 1, wx: x + .5 + (R() - .5) * .5, wy: y + .5 + (R() - .5) * .5, z: 6 + R() * 8, vz: 8 + R() * 8, vwx: wind.x * wind.s * .7, vwy: wind.y * wind.s * .7, life: 1.6 + R() * 1.2, max: 2.8 });
                continue;
            }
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
    function addFloat(wx, wy, z, text, col = '#ffe468', pulse = false) {
        if (floats.length > 40) floats.shift();
        floats.push({ wx, wy, z, vz: 25, text, col, pulse, life: 1.15, max: 1.15 });
    }
    function getRankGoal() {
        if (!ranking.length) return null;
        for (let i = ranking.length - 1; i >= 0; i--) {
            if (ranking[i].score >= score) {
                return { pos: i + 1, diff: ranking[i].score - score + 1, target: ranking[i] };
            }
        }
        return { pos: 0, diff: 0, leader: true };
    }
    function checkRankOvertake() {
        if (!ranking.length) return;
        const g = getRankGoal();
        const curPos = g.leader ? 0 : g.pos;
        if (curPos < rankGoalPos) {
            const passed = curPos + 1;
            rankGoalPos = curPos;
            rankOvertake = { text: passed === 1 ? 'NOVO RECORDE #1!' : ('ULTRAPASSOU #' + passed + '!'), t: 2.2 };
            addFloat(heli.wx, heli.wy, heli.z + 18, passed === 1 ? 'RECORDE #1!' : ('PASSOU #' + passed + '!'), '#88ff70', true);
            blip(passed === 1 ? [659, 880, 1046, 1318] : [659, 880, 1175], .075, 'square', .13);
        }
    }
    function land(wx, wy) {
        const x0 = Math.floor(wx), y0 = Math.floor(wy); let hit = false, extCount = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            const x = x0 + dx, y = y0 + dy; if (x < 0 || y < 0 || x >= N || y >= N) continue;
            const i = y * N + x, d = Math.hypot(x + .5 - wx, y + .5 - wy); if (d > 1.15) continue;
            if (fire[i] > 0) {
                hit = true;
                waterHit[i] = 1;
                fire[i] -= .07 * (1.3 - d);
                if (fire[i] <= 0) {
                    fire[i] = 0; extCount++; extTotal++;
                    combo = comboT > 0 ? combo + 1 : 1;
                    comboT = COMBO_WIN;
                    const mult = Math.min(5, combo);
                    const pts = 10 * mult;
                    score += pts;
                    const cCols = ['#ffe468', '#ffd248', '#ffa438', '#ff6e3c', '#7ef8ff'];
                    const label = mult > 1 ? ('+' + pts + ' X' + mult + '!') : ('+' + pts);
                    addFloat(x + .5, y + .5, 20, label, cCols[mult - 1], mult >= 4);
                    // Bônus de resgate no último segundo se a árvore quase queimou inteira
                    if (fuel[i] < .38) {
                        score += 15;
                        addFloat(x + .5, y + .5, 31, 'SALVO! +15', '#88ff70', true);
                    }
                    extSound(combo);
                    shake = Math.max(shake, mult >= 3 ? 2.8 : 2.0);
                    checkRankOvertake();
                    for (let k = 0; k < 8; k++) P.push({ t: 4, wx: x + .5 + (R() - .5) * .6, wy: y + .5 + (R() - .5) * .6, z: 5 + R() * 8, vz: 16 + R() * 14, vwx: (R() - .5) * .6, vwy: (R() - .5) * .6, life: .9 + R() * .9, max: 1.8 });
                    for (let k = 0; k < 4; k++) P.push({ t: 3, wx: x + .5 + (R() - .5) * .4, wy: y + .5 + (R() - .5) * .4, z: 4 + R() * 6, vz: 26 + R() * 24, vwx: (R() - .5) * 1.4, vwy: (R() - .5) * 1.4, life: .45, max: .45 });
                }
            }
            if (ground[i] !== WATER) wet[i] = Math.max(wet[i], 7);
        }
        if (hit) {
            sizzleSound();
            if (!extCount) shake = Math.max(shake, 1.05);
            if (R() < .75) P.push({ t: 4, wx: wx + (R() - .5) * .35, wy: wy + (R() - .5) * .35, z: 4 + R() * 6, vz: 18 + R() * 14, vwx: (R() - .5) * .5, vwy: (R() - .5) * .5, life: .85 + R() * .55, max: 1.4 });
            if (R() < .75) P.push({ t: 3, wx: wx + (R() - .5) * .3, wy: wy + (R() - .5) * .3, z: 2 + R() * 5, vz: 28 + R() * 28, vwx: (R() - .5) * 1.3, vwy: (R() - .5) * 1.3, life: .42, max: .42 });
        } else if (R() < .45) {
            P.push({ t: 3, wx, wy, z: 0, vz: 25 + R() * 25, vwx: (R() - .5) * .8, vwy: (R() - .5) * .8, life: .5, max: .5 });
        }
    }

    /* ---------- nome do piloto e ranking (localStorage) ---------- */
    const RANK_KEY = 'bombrigada_ranking_v1', NAME_KEY = 'bombrigada_player_v1';
    const startBox = document.getElementById('start-box');
    const nameInput = document.getElementById('player-name');
    const btnStart = document.getElementById('btn-start');
    const curPilotEl = document.getElementById('cur-pilot');
    const liveScoreEl = document.getElementById('live-score');
    const liveWaveEl = document.getElementById('live-wave');
    const rankListEl = document.getElementById('rank-list');
    const btnEditName = document.getElementById('btn-edit-name');
    const btnClearRank = document.getElementById('btn-clear-rank');

    function storageGet(key, fallback) {
        try { const v = localStorage.getItem(key); return v !== null ? v : fallback; } catch (e) { return fallback; }
    }
    function storageSet(key, val) {
        try { localStorage.setItem(key, val); } catch (e) { }
    }
    function sanitizeName(raw) {
        return String(raw || '').trim().replace(/\s+/g, ' ').toUpperCase().slice(0, 12) || 'PILOTO';
    }
    let playerName = sanitizeName(storageGet(NAME_KEY, ''));
    let ranking = (() => {
        try {
            const arr = JSON.parse(storageGet(RANK_KEY, '[]'));
            return Array.isArray(arr) ? arr.slice(0, 10) : [];
        } catch (e) { return []; }
    })();
    let lastSavedId = 0, newRecord = false, editingMidGame = false, lastUiScore = -1, lastUiWave = -1, clearConfirmT = 0;

    function syncPilotUI() {
        if (curPilotEl) curPilotEl.textContent = playerName;
        if (nameInput && document.activeElement !== nameInput) nameInput.value = playerName === 'PILOTO' && !storageGet(NAME_KEY, '') ? '' : playerName;
    }
    function renderRanking() {
        if (!rankListEl) return;
        rankListEl.innerHTML = '';
        if (!ranking.length) {
            const li = document.createElement('li');
            li.className = 'rank-empty';
            li.textContent = 'SEM RECORDES AINDA. VOE E APAGUE FOCOS PARA ENTRAR NO TOP 10!';
            rankListEl.appendChild(li);
            return;
        }
        ranking.forEach((entry, idx) => {
            const li = document.createElement('li');
            li.className = 'rank-item' + (idx === 0 ? ' top1' : idx === 1 ? ' top2' : idx === 2 ? ' top3' : '') + (entry.id === lastSavedId ? ' latest' : '');
            const pos = document.createElement('span');
            pos.className = 'rank-pos';
            pos.textContent = '#' + (idx + 1);
            const info = document.createElement('div');
            info.className = 'rank-info';
            const nm = document.createElement('span');
            nm.className = 'rank-name';
            nm.textContent = entry.name;
            const wv = document.createElement('span');
            wv.className = 'rank-wave';
            wv.textContent = 'RODADA ' + entry.wave;
            info.appendChild(nm); info.appendChild(wv);
            const sc = document.createElement('span');
            sc.className = 'rank-score';
            sc.textContent = String(entry.score).padStart(6, '0');
            li.appendChild(pos); li.appendChild(info); li.appendChild(sc);
            rankListEl.appendChild(li);
        });
    }
    function recordScore() {
        if (score <= 0) { newRecord = false; return; }
        const id = Date.now();
        const entry = { id, name: playerName, score, wave };
        ranking.push(entry);
        ranking.sort((a, b) => (b.score - a.score) || (b.wave - a.wave));
        ranking = ranking.slice(0, 10);
        lastSavedId = ranking.some(e => e.id === id) ? id : 0;
        newRecord = ranking.length > 0 && ranking[0].id === id;
        storageSet(RANK_KEY, JSON.stringify(ranking));
        renderRanking();
    }
    function showStartBox(label, focusInput = false) {
        if (!startBox) return;
        if (btnStart) btnStart.textContent = label;
        startBox.classList.remove('hidden');
        if (focusInput && nameInput) { nameInput.focus(); nameInput.select(); }
    }
    function hideStartBox() {
        if (!startBox) return;
        startBox.classList.add('hidden');
        if (nameInput) nameInput.blur();
    }
    function syncLiveStats() {
        if (liveScoreEl && score !== lastUiScore) { liveScoreEl.textContent = String(score).padStart(6, '0'); lastUiScore = score; }
        if (liveWaveEl && wave !== lastUiWave) { liveWaveEl.textContent = String(wave); lastUiWave = wave; }
    }
    function commitPilotAndLaunch() {
        if (nameInput) {
            playerName = sanitizeName(nameInput.value);
            storageSet(NAME_KEY, playerName);
            syncPilotUI();
        }
        audioInit();
        if (editingMidGame) {
            editingMidGame = false;
            hideStartBox();
            paused = false;
            return;
        }
        if (canStart()) {
            hideStartBox();
            startGame();
        }
    }
    if (startBox) {
        startBox.addEventListener('submit', e => { e.preventDefault(); commitPilotAndLaunch(); });
    }
    if (nameInput) {
        nameInput.addEventListener('pointerdown', audioInit);
        nameInput.addEventListener('input', audioInit);
    }
    if (btnEditName) {
        btnEditName.addEventListener('click', () => {
            if (state === 'play' || state === 'clear') {
                paused = true; editingMidGame = true;
                showStartBox('SALVAR', true);
            } else {
                showStartBox(state === 'over' ? 'RECOMEÇAR' : 'DECOLAR', true);
            }
        });
    }
    if (btnClearRank) {
        btnClearRank.addEventListener('click', () => {
            if (clearConfirmT > 0) {
                ranking = []; lastSavedId = 0; clearConfirmT = 0;
                storageSet(RANK_KEY, '[]');
                btnClearRank.textContent = 'LIMPAR RANKING';
                renderRanking();
            } else {
                clearConfirmT = 3;
                btnClearRank.textContent = 'CONFIRMAR?';
            }
        });
    }
    syncPilotUI();
    renderRanking();
    showStartBox('DECOLAR', true);

    /* ---------- entrada ---------- */
    const K = {}, joy = { x: 0, y: 0 };
    const canStart = () => state === 'title' || (state === 'over' && overT <= 0);
    const isTyping = () => !!(nameInput && document.activeElement === nameInput);
    addEventListener('keydown', e => {
        const k = e.key.toLowerCase();
        if (isTyping()) {
            if (k === 'escape' && editingMidGame) {
                e.preventDefault(); editingMidGame = false; hideStartBox(); paused = false;
            }
            return;
        }
        if (K[k]) return; K[k] = true;
        if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'escape'].includes(k)) e.preventDefault();
        audioInit();
        if ((k === 'enter' || k === ' ') && canStart()) commitPilotAndLaunch();
        if (k === 'm') S.muted = !S.muted;
        if (k === 'escape' && (state === 'play' || state === 'clear')) {
            if (editingMidGame) { editingMidGame = false; hideStartBox(); paused = false; }
            else paused = !paused;
        }
    });
    addEventListener('keyup', e => { K[e.key.toLowerCase()] = false; });
    addEventListener('blur', () => { for (const k in K) K[k] = false; });
    cv.addEventListener('pointerdown', () => { audioInit(); if (canStart() && !isTyping()) commitPilotAndLaunch(); });
    const jEl = document.getElementById('joy'), knob = document.getElementById('knob'), actEl = document.getElementById('act'); let jid = null;
    function jm(e) { const r = jEl.getBoundingClientRect(); let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2); const m = Math.hypot(dx, dy), mx = r.width / 2 - 12; if (m > mx) { dx *= mx / m; dy *= mx / m; } joy.x = dx / mx; joy.y = dy / mx; knob.style.transform = `translate(${dx}px,${dy}px)`; }
    jEl.addEventListener('pointerdown', e => { jid = e.pointerId; jEl.setPointerCapture(jid); jm(e); audioInit(); });
    jEl.addEventListener('pointermove', e => { if (e.pointerId === jid) jm(e); });
    const jend = e => { if (e.pointerId === jid) { jid = null; joy.x = joy.y = 0; knob.style.transform = ''; } };
    jEl.addEventListener('pointerup', jend); jEl.addEventListener('pointercancel', jend);
    actEl.addEventListener('pointerdown', e => { e.preventDefault(); audioInit(); if (canStart()) commitPilotAndLaunch(); K.act = true; });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => actEl.addEventListener(ev, () => { K.act = false; }));

    /* ---------- atualização ---------- */
    function updateLife(dt) {
        // tráfego nas estradas
        for (const c of cars) {
            c.p += c.speed * dt;
            if (c.p >= 1) {
                c.tx = c.nx; c.ty = c.ny; c.p -= 1;
                const opp = 3 - c.dir, opts = [];
                for (let d = 0; d < 4; d++) {
                    if (d === opp) continue;
                    const nx = c.tx + CAR_DIRS[d][0], ny = c.ty + CAR_DIRS[d][1];
                    if (nx < 0 || ny < 0 || nx >= N || ny >= N || ground[ny * N + nx] !== ROAD) continue;
                    opts.push(d);
                }
                const nextDir = opts.length
                    ? (opts.includes(c.dir) && R() < .65 ? c.dir : opts[R() * opts.length | 0])
                    : opp;
                const nx = c.tx + CAR_DIRS[nextDir][0], ny = c.ty + CAR_DIRS[nextDir][1];
                if (nx >= 0 && ny >= 0 && nx < N && ny < N && ground[ny * N + nx] === ROAD) {
                    c.dir = nextDir; c.nx = nx; c.ny = ny;
                } else {
                    c.p = 0;
                }
            }
        }
        // nuvens levadas pelo vento
        const cwx = wind.x * (.35 + wind.s * .55), cwy = wind.y * (.35 + wind.s * .55);
        for (const cl of clouds) {
            cl.wx += cwx * cl.sp * dt; cl.wy += cwy * cl.sp * dt;
            if (cl.wx < -8) cl.wx += N + 16; else if (cl.wx > N + 8) cl.wx -= N + 16;
            if (cl.wy < -8) cl.wy += N + 16; else if (cl.wy > N + 8) cl.wy -= N + 16;
        }
        // pássaros planando
        for (const b of birds) {
            const turn = Math.sin(T * .6 + b.ph) * .35 * dt;
            const ca = Math.cos(turn), sa = Math.sin(turn);
            const nvx = b.vx * ca - b.vy * sa, nvy = b.vx * sa + b.vy * ca;
            b.vx = nvx; b.vy = nvy;
            b.wx += b.vx * dt; b.wy += b.vy * dt;
            if (b.wx < -4) b.wx += N + 8; else if (b.wx > N + 4) b.wx -= N + 8;
            if (b.wy < -4) b.wy += N + 8; else if (b.wy > N + 4) b.wy -= N + 8;
        }
        // fumaça delicada saindo das chaminés das casas + névoa nos vertedouros da barragem
        if (P.length < 1600) {
            for (const ci of chimneys) {
                if (R() < dt * .75) {
                    const x = ci % N, y = ci / N | 0;
                    P.push({ t: 4, wx: x + .58, wy: y + .38, z: 24, vz: 8 + R() * 5, vwx: wind.x * wind.s * .45, vwy: wind.y * wind.s * .45, life: 1.4 + R() * .9, max: 2.3 });
                }
            }
            if (damPos && R() < dt * 7) {
                const gx = damPos.x + .55 + R() * 1.85, gy = damPos.y + .95;
                P.push({ t: R() < .55 ? 4 : 3, wx: gx, wy: gy, z: 2 + R() * 4, vz: 10 + R() * 14, vwx: (R() - .5) * .35, vwy: .25 + R() * .3, life: .65 + R() * .45, max: 1.1 });
            }
        }
    }
    function makeBolt(wx, wy, targetHeli, targetIdx) {
        const segs = 14, pts = [];
        // Começa no topo com leve deslocamento e ziguezagueia até 0 exato no impacto
        let px = (R() - .5) * 46;
        for (let k = 0; k <= segs; k++) {
            const f = k / segs;
            pts.push({ x: k === segs ? 0 : px, f });
            const pull = (0 - px) * (f > .65 ? .45 : .18);
            px += pull + (R() - .5) * (k < segs - 2 ? 22 : 10);
        }
        // Galhos primários e sub-ramificações brotando do tronco principal
        const branches = [];
        const bCount = 4 + (R() < .55 ? 1 : 0);
        let side = R() < .5 ? 1 : -1;
        for (let b = 0; b < bCount; b++) {
            const k0 = Math.max(2, Math.min(segs - 3, Math.round(2 + (b + .3 + R() * .4) * ((segs - 5) / bCount))));
            const start = pts[k0];
            side = -side;
            let bx = start.x, bf = start.f;
            const bPts = [{ x: bx, f: bf }];
            const bSegs = 3 + (R() * 3 | 0);
            for (let s = 1; s <= bSegs; s++) {
                bx += side * (7 + R() * 14) + (R() - .5) * 8;
                bf = Math.min(.98, bf + .048 + R() * .045);
                bPts.push({ x: bx, f: bf });
                // sub-galho (ramificação secundária)
                if (s === 2 && bSegs >= 4 && R() < .65) {
                    const subSide = R() < .65 ? side : -side;
                    let sx = bx, sf = bf;
                    const sPts = [{ x: sx, f: sf }];
                    for (let q = 0; q < 2; q++) {
                        sx += subSide * (5 + R() * 9) + (R() - .5) * 5;
                        sf = Math.min(.99, sf + .038 + R() * .035);
                        sPts.push({ x: sx, f: sf });
                    }
                    branches.push({ pts: sPts, startF: bf, endF: sf, sub: true });
                }
            }
            branches.push({ pts: bPts, startF: start.f, endF: bf, sub: false });
        }
        return { wx, wy, pts, branches, targetHeli, targetIdx, hitHeli: false, struck: false, age: 0, formDur: .095, dur: .48 };
    }
    function shockHeli() {
        heli.shockT = 1.85;
        heli.tank = Math.max(0, heli.tank - 25);
        heli.hp = Math.max(0, heli.hp - 28);
        const ang = R() * Math.PI * 2;
        heli.vx += Math.cos(ang) * 115;
        heli.vy += Math.sin(ang) * 95;
        heli.z = Math.max(26, heli.z - 12);
        shake = 8.5;
        zapSound();
        addFloat(heli.wx, heli.wy, heli.z + 18, '-28 VIDA!', '#ff5c48', true);
        addFloat(heli.wx, heli.wy, heli.z + 8, '-25% ÁGUA', '#ffaa48', false);
        banner = { text: 'RAIO NO HELICÓPTERO!', sub: 'DANO NO CASCO E TURBULÊNCIA!', t: 2.2 };
        for (let k = 0; k < 22; k++) {
            P.push({
                t: 5, wx: heli.wx + (R() - .5) * .6, wy: heli.wy + (R() - .5) * .6,
                z: heli.z + (R() - .5) * 8, vz: 18 + R() * 48,
                vwx: (R() - .5) * 2.6, vwy: (R() - .5) * 2.6, life: .35 + R() * .35, max: .7
            });
        }
        for (let k = 0; k < 8; k++) {
            P.push({
                t: 1, wx: heli.wx + (R() - .5) * .4, wy: heli.wy + (R() - .5) * .4,
                z: heli.z + 2, vz: 10 + R() * 10, vwx: wind.x * wind.s * .7, vwy: wind.y * wind.s * .7, life: 1.1 + R() * .8, max: 1.9
            });
        }
    }
    function resolveBoltImpact(b) {
        b.struck = true;
        flash = 1;
        thunder();
        shake = Math.max(shake, 5.2);
        const distHeli = Math.hypot(heli.wx - b.wx, heli.wy - b.wy);
        const hitDist = b.targetHeli ? 1.45 : 1.15;
        if (state === 'play' && heli.z > 18 && distHeli < hitDist) {
            b.hitHeli = true;
            b.wx = heli.wx; b.wy = heli.wy;
            shockHeli();
            return;
        }
        // Impacto no solo / floresta
        let idx = b.targetIdx;
        if (idx < 0) {
            const gx = Math.max(0, Math.min(N - 1, Math.floor(b.wx))), gy = Math.max(0, Math.min(N - 1, Math.floor(b.wy)));
            const gi = gy * N + gx;
            if (tree[gi] === 1 && fire[gi] === 0) idx = gi;
        }
        if (idx >= 0 && tree[idx] === 1 && fire[idx] === 0) {
            fire[idx] = .55; burnList.push(idx);
            banner = banner || { text: 'RAIO!', sub: 'NOVO FOCO NO MAPA', t: 1.6 };
        }
        for (let k = 0; k < 14; k++) {
            P.push({
                t: 5, wx: b.wx + (R() - .5) * .5, wy: b.wy + (R() - .5) * .5,
                z: 2 + R() * 10, vz: 25 + R() * 45,
                vwx: (R() - .5) * 2.2, vwy: (R() - .5) * 2.2, life: .3 + R() * .3, max: .6
            });
        }
    }
    function update(dt) {
        if (banner) { banner.t -= dt; if (banner.t <= 0) banner = null; }
        if (overT > 0) {
            overT = Math.max(0, overT - dt);
            if (overT === 0 && state === 'over') showStartBox('RECOMEÇAR', false);
        }
        if (clearConfirmT > 0) {
            clearConfirmT = Math.max(0, clearConfirmT - dt);
            if (clearConfirmT === 0 && btnClearRank) btnClearRank.textContent = 'LIMPAR RANKING';
        }
        flash = Math.max(0, flash - dt * 3.4);
        shake = Math.max(0, shake - dt * 18);
        if (sizzleCd > 0) sizzleCd = Math.max(0, sizzleCd - dt);
        if (comboT > 0) {
            comboT = Math.max(0, comboT - dt);
            if (comboT === 0) combo = 0;
        }
        if (rankOvertake) { rankOvertake.t -= dt; if (rankOvertake.t <= 0) rankOvertake = null; }
        for (let i = 0; i < N * N; i++) if (waterHit[i] > 0) waterHit[i] = Math.max(0, waterHit[i] - dt * 4.8);
        if (bolt) {
            bolt.age += dt;
            if (!bolt.struck) shake = Math.max(shake, 1.4);
            if (!bolt.struck && bolt.age >= bolt.formDur) resolveBoltImpact(bolt);
            if (bolt.hitHeli) { bolt.wx = heli.wx; bolt.wy = heli.wy; }
            if (bolt.age >= bolt.dur) bolt = null;
        }
        if (state === 'play' || state === 'clear') updatePlay(dt);
        updateLife(dt);
        updateParticles(dt);
        syncLiveStats();
        const hx = (heli.wx - heli.wy) * HW2, hy = (heli.wx + heli.wy) * HH2 - heli.z * .5;
        const cf = 1 - Math.exp(-7.6 * dt);
        cam.x += (hx - cam.x) * cf; cam.y += (hy - cam.y) * cf;
        audioFrame(filling, dropping, nearFire);
    }
    function updatePlay(dt) {
        waveTime += dt;
        if (heli.shockT > 0) {
            heli.shockT = Math.max(0, heli.shockT - dt);
            // turbulência elétrica e faíscas na fuselagem
            heli.vx += (R() - .5) * 340 * dt;
            heli.vy += (R() - .5) * 340 * dt;
            if (R() < dt * 18 && P.length < 1800) {
                P.push({ t: 5, wx: heli.wx + (R() - .5) * .5, wy: heli.wy + (R() - .5) * .5, z: heli.z + (R() - .5) * 6, vz: 10 + R() * 24, vwx: (R() - .5) * 1.4, vwy: (R() - .5) * 1.4, life: .22 + R() * .18, max: .4 });
            }
        }
        let ix = (K.arrowright || K.d ? 1 : 0) - (K.arrowleft || K.a ? 1 : 0) + joy.x;
        let iy = (K.arrowdown || K.s ? 1 : 0) - (K.arrowup || K.w ? 1 : 0) + joy.y;
        const m = Math.hypot(ix, iy); if (m > 1) { ix /= m; iy /= m; }
        const air = (heli.z > 28 ? 1 : .35) * (heli.shockT > 0 ? .45 : 1);
        heli.vx += ix * 495 * air * dt; heli.vy += iy * 495 * air * dt;
        const dr = Math.pow(.08, dt); heli.vx *= dr; heli.vy *= dr;
        const sp = Math.hypot(heli.vx, heli.vy); if (sp > 150) { heli.vx *= 150 / sp; heli.vy *= 150 / sp; }
        const wvx = (heli.vx / HW2 + heli.vy / HH2) / 2, wvy = (heli.vy / HH2 - heli.vx / HW2) / 2;
        heli.wx = Math.max(.5, Math.min(N - .5, heli.wx + wvx * dt));
        heli.wy = Math.max(.5, Math.min(N - .5, heli.wy + wvy * dt));
        if (sp > 24) { let dd = Math.atan2(wvy, wvx) - heli.hd; dd = Math.atan2(Math.sin(dd), Math.cos(dd)); heli.hd += dd * Math.min(1, dt * 5); }

        const gi = (heli.wy | 0) * N + (heli.wx | 0), overWater = ground[gi] === WATER && !dam[gi];
        const onPad = Math.hypot(heli.wx - (pad.x + .5), heli.wy - (pad.y + .5)) < 1.15;
        const act = K[' '] || K.act;
        filling = act && overWater && heli.tank < 100 && heli.shockT <= 0;
        dropping = act && !overWater && heli.tank > 0 && heli.shockT <= 0;
        servicing = onPad && sp < 48 && !dropping && (heli.fuel < 100 || heli.hp < 100);
        const targetZ = servicing ? 18 : filling ? 21 : (heli.shockT > 0 ? 48 + Math.sin(T * 26) * 5 : 57);
        heli.z += (targetZ - heli.z) * Math.min(1, dt * 2.5);
        heli.rope += ((filling ? heli.z - 2 : 10) - heli.rope) * Math.min(1, dt * 4);
        // pêndulo suave do balde por inércia do helicóptero
        const swScale = filling ? .01 : .055;
        heli.swx += (-heli.vx * swScale - heli.swx) * Math.min(1, dt * 7);
        heli.swy += (-heli.vy * swScale * .5 - heli.swy) * Math.min(1, dt * 7);
        if (servicing) {
            const wasLow = heli.fuel < 100 || heli.hp < 100;
            heli.fuel = Math.min(100, heli.fuel + 36 * dt);
            heli.hp = Math.min(100, heli.hp + 26 * dt);
            if (wasLow && heli.fuel >= 100 && heli.hp >= 100) {
                blip([587, 784, 1046], .07);
                addFloat(heli.wx, heli.wy, heli.z + 14, 'BASE OK! 100%', '#88ff70', true);
            }
            if (R() < dt * 10 && P.length < 1800) P.push({ t: 4, wx: heli.wx + (R() - .5) * .5, wy: heli.wy + (R() - .5) * .5, z: 6, vz: 10 + R() * 8, vwx: (R() - .5) * .4, vwy: (R() - .5) * .4, life: .5, max: .5 });
        } else if (state === 'play') {
            // consumo realista de combustível em voo (~50-65s de autonomia -> exige visita tática à base)
            const burnRate = 1.35 + (sp / 150) * .65 + (heli.tank / 100) * .25;
            heli.fuel = Math.max(0, heli.fuel - burnRate * dt);
        }
        // calor extremo ao pairar diretamente sobre chamas fortes sem soltar água
        if (state === 'play' && fire[gi] > .62 && !dropping) {
            heli.heatT += dt;
            if (heli.heatT > .45) {
                heli.hp = Math.max(0, heli.hp - 7.5 * dt);
                if (R() < dt * 14 && P.length < 1800) P.push({ t: 0, wx: heli.wx + (R() - .5) * .4, wy: heli.wy + (R() - .5) * .4, z: heli.z - 2, vz: 14, vwx: (R() - .5), vwy: (R() - .5), life: .35, max: .35 });
            }
        } else {
            heli.heatT = Math.max(0, heli.heatT - dt * 2.5);
        }
        // fumaça de avaria quando vida está baixa
        if (heli.hp < 40 && R() < dt * (heli.hp < 20 ? 14 : 7) && P.length < 1800) {
            P.push({ t: 1, wx: heli.wx + (R() - .5) * .3, wy: heli.wy + (R() - .5) * .3, z: heli.z + 2, vz: 8 + R() * 6, vwx: wind.x * wind.s * .6, vwy: wind.y * wind.s * .6, life: 1.0 + R() * .6, max: 1.6 });
        }
        if (filling && heli.z - heli.rope < 6) {
            const before = heli.tank; heli.tank = Math.min(100, heli.tank + 40 * dt);
            if (before < 100 && heli.tank >= 100) blip([660, 880], .07);
            if (R() < dt * 25) P.push({ t: 3, wx: heli.wx + (R() - .5) * .4, wy: heli.wy + (R() - .5) * .4, z: 0, vz: 30 + R() * 35, vwx: (R() - .5), vwy: (R() - .5), life: .5, max: .5 });
        }
        if (dropping) {
            heli.tank = Math.max(0, heli.tank - 32 * dt); dropAcc += dt;
            while (dropAcc > .014) { dropAcc -= .014; P.push({ t: 2, wx: heli.wx + (R() - .5) * .14, wy: heli.wy + (R() - .5) * .14, z: heli.z - heli.rope - 3, vz: -30 - R() * 30, vwx: wvx * .7, vwy: wvy * .7, life: 4, max: 4 }); }
        }
        // verificar se o helicóptero está passando sob uma nuvem densa (obstáculo visual + fiapos de névoa)
        inCloud = false;
        const hScrX = (heli.wx - heli.wy) * HW2, hScrY = (heli.wx + heli.wy) * HH2 - heli.z;
        for (const cl of clouds) {
            const ct = cloudTypes[cl.type];
            const cScrX = (cl.wx - cl.wy) * HW2, cScrY = (cl.wx + cl.wy) * HH2 - cl.alt;
            if (Math.abs(hScrX - cScrX) < ct.w * .42 && Math.abs(hScrY - cScrY) < ct.h * .38) {
                inCloud = true; break;
            }
        }
        if (inCloud && R() < dt * 9 && P.length < 1800) {
            P.push({ t: 4, wx: heli.wx + (R() - .5) * .6, wy: heli.wy + (R() - .5) * .6, z: heli.z + 6, vz: 6 + R() * 6, vwx: wind.x * wind.s * .8, vwy: wind.y * wind.s * .8, life: .65 + R() * .4, max: 1.05 });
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
            // aviso de carga estática antes do raio mirar no helicóptero
            if (boltWarn) {
                boltWarn.t -= dt;
                if (boltWarn.lockT > 0) {
                    boltWarn.lockT -= dt;
                    boltWarn.wx += (heli.wx - boltWarn.wx) * Math.min(1, dt * 6);
                    boltWarn.wy += (heli.wy - boltWarn.wy) * Math.min(1, dt * 6);
                }
                if (boltWarn.t <= 0) {
                    bolt = makeBolt(boltWarn.wx, boltWarn.wy, true, -1);
                    boltWarn = null;
                }
            }
            // raios (às vezes miram no helicóptero com aviso estático rápido; nos demais caem na mata)
            lightningT -= dt;
            if (lightningT <= 0 && !bolt && !boltWarn) {
                lightningT = (16 + R() * 14) / (1 + wave * .15);
                const aimHeli = heli.z > 28 && heli.shockT <= 0 && R() < .32;
                if (aimHeli) {
                    boltWarn = { wx: heli.wx, wy: heli.wy, t: .68, maxT: .68, lockT: .22 };
                    chargeSound();
                } else {
                    const c = treeTilesFar(0);
                    if (c.length) {
                        const i = c[R() * c.length | 0];
                        bolt = makeBolt(i % N + .5, (i / N | 0) + .5, false, i);
                    }
                }
            }
            if (aliveTrees / initTrees < .5 || heli.fuel <= 0 || heli.hp <= 0) {
                overReason = heli.hp <= 0 ? 'hp' : heli.fuel <= 0 ? 'fuel' : 'forest';
                state = 'over'; overT = .8; filling = dropping = servicing = false; boltWarn = null;
                recordScore();
                blip([392, 330, 262, 196], .18, 'triangle', .18);
            } else if (burnList.length === 0 && waveTime > 2) {
                state = 'clear'; clearT = 3.5; boltWarn = null;
                const bonus = wave * 100 + Math.round(aliveTrees / initTrees * 100) * 5; score += bonus;
                checkRankOvertake();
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
            if (p.t === 2) { p.vz -= 390 * dt; p.z += p.vz * dt; p.wx += p.vwx * dt; p.wy += p.vwy * dt; if (p.z <= 0) { land(p.wx, p.wy); p.life = 0; } }
            else { p.z += p.vz * dt; p.wx += (p.vwx || 0) * dt; p.wy += (p.vwy || 0) * dt; if (p.t === 3 || p.t === 5) { p.vz -= (p.t === 5 ? 160 : 210) * dt; if (p.z < 0) p.life = 0; } }
            if (p.life <= 0) { P[k] = P[P.length - 1]; P.pop(); }
        }
        for (let k = floats.length - 1; k >= 0; k--) {
            const fl = floats[k]; fl.life -= dt;
            fl.z += fl.vz * dt;
            fl.vz *= Math.pow(.28, dt);
            if (fl.life <= 0) floats.splice(k, 1);
        }
    }

    /* ---------- fonte bitmap 16-bit (pixel-perfect, sem anti-aliasing) ---------- */
    const GLYPHS = {
        A: [' .###.', ' #...#', ' #...#', ' #####', ' #...#', ' #...#', ' #...#'],
        B: [' ####.', ' #...#', ' #...#', ' ####.', ' #...#', ' #...#', ' ####.'],
        C: [' .####', ' #....', ' #....', ' #....', ' #....', ' #....', ' .####'],
        D: [' ####.', ' #...#', ' #...#', ' #...#', ' #...#', ' #...#', ' ####.'],
        E: [' #####', ' #....', ' #....', ' ####.', ' #....', ' #....', ' #####'],
        F: [' #####', ' #....', ' #....', ' ####.', ' #....', ' #....', ' #....'],
        G: [' .####', ' #....', ' #....', ' #..##', ' #...#', ' #...#', ' .####'],
        H: [' #...#', ' #...#', ' #...#', ' #####', ' #...#', ' #...#', ' #...#'],
        I: [' .###.', ' ..#..', ' ..#..', ' ..#..', ' ..#..', ' ..#..', ' .###.'],
        J: [' ..###', ' ...#.', ' ...#.', ' ...#.', ' #..#.', ' #..#.', ' .##..'],
        K: [' #...#', ' #..#.', ' #.#..', ' ##...', ' #.#..', ' #..#.', ' #...#'],
        L: [' #....', ' #....', ' #....', ' #....', ' #....', ' #....', ' #####'],
        M: [' #...#', ' ##.##', ' #.#.#', ' #.#.#', ' #...#', ' #...#', ' #...#'],
        N: [' #...#', ' ##..#', ' #.#.#', ' #..##', ' #...#', ' #...#', ' #...#'],
        O: [' .###.', ' #...#', ' #...#', ' #...#', ' #...#', ' #...#', ' .###.'],
        P: [' ####.', ' #...#', ' #...#', ' ####.', ' #....', ' #....', ' #....'],
        Q: [' .###.', ' #...#', ' #...#', ' #...#', ' #.#.#', ' #..#.', ' .##.#'],
        R: [' ####.', ' #...#', ' #...#', ' ####.', ' #.#..', ' #..#.', ' #...#'],
        S: [' .####', ' #....', ' #....', ' .###.', ' ....#', ' ....#', ' ####.'],
        T: [' #####', ' ..#..', ' ..#..', ' ..#..', ' ..#..', ' ..#..', ' ..#..'],
        U: [' #...#', ' #...#', ' #...#', ' #...#', ' #...#', ' #...#', ' .###.'],
        V: [' #...#', ' #...#', ' #...#', ' #...#', ' #...#', ' .#.#.', ' ..#..'],
        W: [' #...#', ' #...#', ' #...#', ' #.#.#', ' #.#.#', ' ##.##', ' #...#'],
        X: [' #...#', ' #...#', ' .#.#.', ' ..#..', ' .#.#.', ' #...#', ' #...#'],
        Y: [' #...#', ' #...#', ' .#.#.', ' ..#..', ' ..#..', ' ..#..', ' ..#..'],
        Z: [' #####', ' ....#', ' ...#.', ' ..#..', ' .#...', ' #....', ' #####'],
        0: [' .###.', ' #..##', ' #.#.#', ' #.#.#', ' ##..#', ' #...#', ' .###.'],
        1: [' ..#..', ' .##..', ' ..#..', ' ..#..', ' ..#..', ' ..#..', ' .###.'],
        2: [' .###.', ' #...#', ' ....#', ' ..##.', ' .#...', ' #....', ' #####'],
        3: [' ####.', ' ....#', ' ....#', ' ..##.', ' ....#', ' ....#', ' ####.'],
        4: [' ...#.', ' ..##.', ' .#.#.', ' #..#.', ' #####', ' ...#.', ' ...#.'],
        5: [' #####', ' #....', ' ####.', ' ....#', ' ....#', ' #...#', ' .###.'],
        6: [' .###.', ' #....', ' ####.', ' #...#', ' #...#', ' #...#', ' .###.'],
        7: [' #####', ' ....#', ' ...#.', ' ..#..', ' .#...', ' .#...', ' .#...'],
        8: [' .###.', ' #...#', ' #...#', ' .###.', ' #...#', ' #...#', ' .###.'],
        9: [' .###.', ' #...#', ' #...#', ' .####', ' ....#', ' ....#', ' .###.'],
        ':': [' .....', ' ..#..', ' ..#..', ' .....', ' ..#..', ' ..#..', ' .....'],
        '/': [' ....#', ' ...#.', ' ...#.', ' ..#..', ' .#...', ' .#...', ' #....'],
        '!': [' ..#..', ' ..#..', ' ..#..', ' ..#..', ' ..#..', ' .....', ' ..#..'],
        '+': [' .....', ' ..#..', ' ..#..', ' #####', ' ..#..', ' ..#..', ' .....'],
        '-': [' .....', ' .....', ' .....', ' #####', ' .....', ' .....', ' .....'],
        '.': [' .....', ' .....', ' .....', ' .....', ' .....', ' ..#..', ' ..#..'],
        ',': [' .....', ' .....', ' .....', ' .....', ' ..#..', ' ..#..', ' .#...'],
        '%': [' ##..#', ' ##.#.', ' ..#..', ' .#...', ' #..##', ' ...##', ' .....'],
        '#': [' .#.#.', ' #####', ' .#.#.', ' .#.#.', ' #####', ' .#.#.', ' .....'],
        '(': [' ...#.', ' ..#..', ' .#...', ' .#...', ' .#...', ' ..#..', ' ...#.'],
        ')': [' .#...', ' ..#..', ' ...#.', ' ...#.', ' ...#.', ' ..#..', ' .#...'],
        ' ': [' .....', ' .....', ' .....', ' .....', ' .....', ' .....', ' .....'],
    };
    const ACC = {
        'Á': ['A', 'a'], 'À': ['A', 'g'], 'Â': ['A', 'c'], 'Ã': ['A', 't'],
        'É': ['E', 'a'], 'Ê': ['E', 'c'], 'Í': ['I', 'a'],
        'Ó': ['O', 'a'], 'Ô': ['O', 'c'], 'Õ': ['O', 't'],
        'Ú': ['U', 'a'], 'Ç': ['C', 'd'],
    };
    const ACC_M = {
        a: [' ...#.', ' ..#..'],
        g: [' .#...', ' ..#..'],
        c: [' ..#..', ' .#.#.'],
        t: [' .##.#', ' #..#.'],
    };
    const glyphCache = new Map();
    function getGlyph(ch, col) {
        const key = ch + '|' + col;
        let cvg = glyphCache.get(key);
        if (cvg) return cvg;
        const ac = ACC[ch], base = ac ? ac[0] : ch, rows = GLYPHS[base] || GLYPHS[' '];
        const pts = [];
        for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) if (rows[y][x + 1] === '#') pts.push([x + 1, y + 4]);
        if (ac) {
            if (ac[1] === 'd') { pts.push([3, 11], [2, 12]); }
            else {
                const mk = ACC_M[ac[1]];
                for (let y = 0; y < 2; y++) for (let x = 0; x < 5; x++) if (mk[y][x + 1] === '#') pts.push([x + 1, y + 1]);
            }
        }
        const FG = hex(col), O = [11, 14, 30, 255];
        // gradiente vertical arcade 16-bit de 3 tons (topo iluminado quente -> meio -> base rica)
        const HI = [Math.min(255, Math.round(FG[0] + (255 - FG[0]) * .42)), Math.min(255, Math.round(FG[1] + (255 - FG[1]) * .40)), Math.min(255, Math.round(FG[2] + (242 - FG[2]) * .28)), 255];
        const LO = [Math.round(FG[0] * .74), Math.round(FG[1] * .70), Math.round(FG[2] * .80), 255];
        cvg = sprite(8, 14, put => {
            for (const [x, y] of pts) {
                for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) put(x + dx, y + dy, O);
                put(x + 1, y + 2, O);
            }
            for (const [x, y] of pts) put(x, y, y <= 5 ? HI : y <= 8 ? FG : LO);
        });
        glyphCache.set(key, cvg);
        return cvg;
    }

    /* ---------- renderização ---------- */
    function txt(s, x, y, col = '#fff', align = 'left', size = 8) {
        const str = String(s).toUpperCase(), sc = Math.max(1, Math.round(size / 8)), adv = 7 * sc;
        const tw = str.length ? (str.length * adv - sc) : 0;
        let px = Math.round(x);
        if (align === 'center') px = Math.round(x - tw / 2);
        else if (align === 'right') px = Math.round(x - tw);
        const py = Math.round(y) - 4 * sc;
        for (let i = 0; i < str.length; i++) {
            const ch = str[i];
            if (ch !== ' ') {
                const g = getGlyph(ch, col);
                if (sc === 1) ctx.drawImage(g, px - 1, py);
                else ctx.drawImage(g, px - sc, py, g.width * sc, g.height * sc);
            }
            px += adv;
        }
    }
    function panel(x, y, w, h, bg = '#182038') {
        ctx.fillStyle = '#070912'; ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#52648c'; ctx.fillRect(x + 1, y + 1, w - 2, 1); ctx.fillRect(x + 1, y + 1, 1, h - 2);
        ctx.fillStyle = '#0c1020'; ctx.fillRect(x + 1, y + h - 2, w - 2, 1); ctx.fillRect(x + w - 2, y + 1, 1, h - 2);
        ctx.fillStyle = bg; ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
    }
    function forTiles(ox, oy, fn) {
        for (let s = 0; s < 2 * N - 1; s++) {
            const x0 = Math.max(0, s - N + 1), x1 = Math.min(N - 1, s);
            for (let x = x0; x <= x1; x++) {
                const y = s - x, sx = (x - y) * HW2 + ox, sy = (x + y) * HH2 + oy;
                if (sx < -104 || sx > W + 104 || sy < -40 || sy > H + 178) continue;
                fn(x, y, y * N + x, sx, sy);
            }
        }
    }
    function render() {
        const hx = (heli.wx - heli.wy) * HW2;
        const shx = shake > .2 ? Math.round((R() - .5) * shake) : 0;
        const shy = shake > .2 ? Math.round((R() - .5) * shake) : 0;
        const ox = Math.round(W / 2 - cam.x) + shx, oy = Math.round(H / 2 + HH2 - cam.y) + shy;
        // fundo oceânico 16-bit com brilhos de onda sutis
        ctx.fillStyle = '#143264'; ctx.fillRect(0, 0, W, H);
        const bgShift = Math.floor(T * 6);
        ctx.fillStyle = '#1c4280';
        for (let wy = 24; wy < H; wy += 24) {
            for (let wx = ((wy * 7 + bgShift) % 56) - 56; wx < W; wx += 56) ctx.fillRect(wx, wy, 12, 1);
        }
        ctx.fillStyle = '#245298';
        for (let wy = 36; wy < H; wy += 36) {
            for (let wx = ((wy * 11 - bgShift) % 72) - 72; wx < W; wx += 72) ctx.fillRect(wx, wy, 8, 1);
        }

        // chão + estradas + água com profundidade + autotiling de costa/espuma (48x24)
        const wf = Math.floor(T * 2.5);
        forTiles(ox, oy, (x, y, i, sx, sy) => {
            const g = ground[i];
            if (g === WATER) ctx.drawImage(waterFrames[wdepth[i]][(wf + x * 3 + y) & 3], sx - HW2, sy);
            else if (g === ROAD) ctx.drawImage(roadTiles[rmask[i]], sx - HW2, sy);
            else ctx.drawImage(tiles[g][g === PAD ? 0 : gvar[i]], sx - HW2, sy);
            if (g === WATER) {
                const ff = (wf + x + y) & 3;
                if (x > 0 && ground[i - 1] !== WATER) ctx.drawImage(foamEdges[ff][0], sx - HW2, sy);
                if (y > 0 && ground[i - N] !== WATER) ctx.drawImage(foamEdges[ff][1], sx - HW2, sy);
                if (y < N - 1 && ground[i + N] !== WATER) ctx.drawImage(foamEdges[ff][2], sx - HW2, sy);
                if (x < N - 1 && ground[i + 1] !== WATER) ctx.drawImage(foamEdges[ff][3], sx - HW2, sy);
            } else if (g === GRASS) {
                if (x > 0 && ground[i - 1] === SAND) ctx.drawImage(grassSandEdges[0], sx - HW2, sy);
                if (y > 0 && ground[i - N] === SAND) ctx.drawImage(grassSandEdges[1], sx - HW2, sy);
                if (y < N - 1 && ground[i + N] === SAND) ctx.drawImage(grassSandEdges[2], sx - HW2, sy);
                if (x < N - 1 && ground[i + 1] === SAND) ctx.drawImage(grassSandEdges[3], sx - HW2, sy);
            }
            if (x === N - 1) ctx.drawImage(g === WATER ? sideRW : sideR, sx - HW2, sy);
            if (y === N - 1) ctx.drawImage(g === WATER ? sideLW : sideL, sx - HW2, sy);
            if (wet[i] > 0 && g !== WATER) { ctx.globalAlpha = Math.min(1, wet[i] / 3); ctx.drawImage(wetImg, sx - HW2, sy); ctx.globalAlpha = 1; }
        });

        // sombras das nuvens deslizando no terreno
        for (const cl of clouds) {
            const sh = cloudTypes[cl.type].shadow;
            const csx = Math.round((cl.wx - cl.wy) * HW2 + ox) - (sh.width >> 1) + 20;
            const csy = Math.round((cl.wx + cl.wy) * HH2 + oy) - (sh.height >> 1) + 14;
            if (csx < -sh.width || csx > W || csy < -sh.height || csy > H) continue;
            ctx.drawImage(sh, csx, csy);
        }

        // indexar carros por tile para Z-order isométrico perfeito com casas e árvores
        const carBuckets = new Map();
        for (const c of cars) {
            const [dx, dy] = CAR_DIRS[c.dir];
            const cwx = c.tx + .5 + (c.nx - c.tx) * c.p - dy * .14;
            const cwy = c.ty + .5 + (c.ny - c.ty) * c.p + dx * .14;
            const ti = Math.max(0, Math.min(N - 1, cwy | 0)) * N + Math.max(0, Math.min(N - 1, cwx | 0));
            let arr = carBuckets.get(ti); if (!arr) { arr = []; carBuckets.set(ti, arr); }
            arr.push({ c, wx: cwx, wy: cwy });
        }

        const hsx = Math.round(hx + ox), hgy = Math.round((heli.wx + heli.wy) * HH2 + oy);

        // objetos (props + penhascos/montanhas + edifícios + carros + árvores + fogo), de trás para frente
        const fireAnim = Math.floor(T * 10), sirenBlink = Math.floor(T * 6) % 2;
        forTiles(ox, oy, (x, y, i, sx, sy) => {
            if (deco[i]) ctx.drawImage(decoImgs[deco[i]], sx - 9 + tox[i], sy + 2);
            if (mount[i] >= 1 && mount[i] <= 3) {
                const mk = mount[i], mImg = mountImgs[mk], mSh = mountShadows[mk];
                ctx.drawImage(mSh, sx - (mSh.width >> 1) + 6, sy + 27 - mSh.height);
                ctx.drawImage(mImg, sx - (mImg.width >> 1), sy + 26 - mImg.height);
            }
            if (dam[i] === 1) {
                ctx.drawImage(damFrames[Math.floor(T * 7) & 3], sx - 104, sy - 62);
            }
            if (struct[i]) {
                const sImg = structImgs[struct[i]];
                const syOff = sImg.height > 50 ? 21 : 20;
                ctx.drawImage(houseShadow, sx - 20, sy + 2);
                ctx.drawImage(sImg, sx - (sImg.width >> 1), sy + syOff - sImg.height);
                // Sirene policial animada no topo da Delegacia (6) e luz de heliponto no Hospital (5)
                if (struct[i] === 6) {
                    ctx.fillStyle = sirenBlink ? '#ff3020' : '#40a8ff';
                    ctx.fillRect(sx - 2, sy - 10, 2, 2);
                    ctx.fillStyle = sirenBlink ? '#40a8ff' : '#ff3020';
                    ctx.fillRect(sx + 1, sy - 10, 2, 2);
                } else if (struct[i] === 5 && Math.floor(T * 3) % 2) {
                    ctx.fillStyle = '#ff5448';
                    ctx.fillRect(sx - 1, sy - 12, 2, 2);
                }
            }
            const cb = carBuckets.get(i);
            if (cb) {
                for (const item of cb) {
                    const cx = Math.round((item.wx - item.wy) * HW2 + ox), cy = Math.round((item.wx + item.wy) * HH2 + oy);
                    ctx.fillStyle = 'rgba(14,24,52,.38)'; ctx.fillRect(cx - 7, cy - 1, 14, 4);
                    ctx.drawImage(carImgs[item.c.type][item.c.dir], cx - 13, cy - 14);
                    if (item.c.type === 0) {
                        ctx.fillStyle = sirenBlink ? '#ff3020' : '#40a8ff';
                        ctx.fillRect(cx - 1, cy - 8, 2, 1);
                        ctx.fillStyle = sirenBlink ? '#40a8ff' : '#ff3020';
                        ctx.fillRect(cx + 1, cy - 8, 2, 1);
                    }
                }
            }
            const t = tree[i]; if (!t) return;
            const bx = sx - 15 + tox[i], by = sy - 29;
            if (t === 2) { ctx.drawImage(burntImgs[tvar[i] & 1], bx, by); return; }
            ctx.drawImage(treeShadow, sx - 11 + tox[i], sy + 5);
            const f = fire[i], tImg = fuel[i] < .45 ? scorchedImgs[tkind[i]][tvar[i]] : treeImgs[tkind[i]][tvar[i]];
            const sway = Math.round(Math.sin(T * 2.2 + x * .7 + y * .5) * .6 * wind.s);
            if (sway) {
                ctx.drawImage(tImg, 0, 0, 30, 33, bx + sway, by, 30, 33); // copa balança com o vento
                ctx.drawImage(tImg, 0, 33, 30, 11, bx, by + 33, 30, 11);  // tronco firme no chão
            } else ctx.drawImage(tImg, bx, by);
            if (f > 0) {
                ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, f * 1.1);
                ctx.drawImage(glow, sx - 32, sy - 4); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
                const tier = f < .35 ? 0 : f < .72 ? 1 : 2;
                ctx.drawImage(fireImgs[tier][(fireAnim + i * 5) % 6], sx - 18 + tox[i], sy - 20);
            }
            if (waterHit[i] > 0) {
                const wh = waterHit[i], fx = sx + tox[i], fy = sy - 4;
                ctx.globalCompositeOperation = 'lighter';
                ctx.globalAlpha = wh * .88;
                ctx.fillStyle = '#8ef0ff';
                const rW = Math.round(6 + (1 - wh) * 8), rH = Math.round(3 + (1 - wh) * 4);
                ctx.fillRect(fx - rW, fy - 1, rW * 2, 3);
                ctx.fillRect(fx - 2, fy - rH - 4, 5, rH * 2 + 4);
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(fx - Math.round(rW * .55), fy - 3, Math.round(rW * 1.1), 4);
                ctx.globalAlpha = 1;
                ctx.globalCompositeOperation = 'source-over';
            }
        });

        // mira de impacto da água no solo (escala 48x24)
        if ((state === 'play' || state === 'clear') && heli.tank > 0 && heli.z > 18 && !filling) {
            const hgi = (heli.wy | 0) * N + (heli.wx | 0);
            if (ground[hgi] !== WATER) {
                const wvx = (heli.vx / HW2 + heli.vy / HH2) / 2, wvy = (heli.vy / HH2 - heli.vx / HW2) / 2;
                const z0 = Math.max(0, heli.z - heli.rope - 3);
                const tf = (-45 + Math.sqrt(2025 + 780 * z0)) / 390;
                const twx = Math.max(0, Math.min(N - .01, heli.wx + wvx * .7 * tf));
                const twy = Math.max(0, Math.min(N - .01, heli.wy + wvy * .7 * tf));
                const rx = Math.round((twx - twy) * HW2 + ox), ry = Math.round((twx + twy) * HH2 + oy);
                const x0 = Math.floor(twx), y0 = Math.floor(twy);
                let onFire = false;
                for (let dy = -1; dy <= 1 && !onFire; dy++) for (let dx = -1; dx <= 1; dx++) {
                    const x = x0 + dx, y = y0 + dy;
                    if (x >= 0 && y >= 0 && x < N && y < N && fire[y * N + x] > 0 && Math.hypot(x + .5 - twx, y + .5 - twy) <= 1.15) { onFire = true; break; }
                }
                const col = dropping ? '#d8f6ff' : onFire ? '#ffe678' : '#7cd0ff';
                ctx.globalAlpha = dropping ? .9 : .65;
                for (let k = 0; k <= 20; k += 2) {
                    const dx = k, dy = (20 - k) >> 1;
                    ctx.fillStyle = '#000';
                    ctx.fillRect(rx + dx, ry - dy + 1, 1, 1); ctx.fillRect(rx - dx, ry - dy + 1, 1, 1);
                    ctx.fillRect(rx + dx, ry + dy + 1, 1, 1); ctx.fillRect(rx - dx, ry + dy + 1, 1, 1);
                    ctx.fillStyle = col;
                    ctx.fillRect(rx + dx, ry - dy, 1, 1); ctx.fillRect(rx - dx, ry - dy, 1, 1);
                    ctx.fillRect(rx + dx, ry + dy, 1, 1); ctx.fillRect(rx - dx, ry + dy, 1, 1);
                }
                ctx.fillStyle = '#000'; ctx.fillRect(rx - 3, ry + 1, 7, 1); ctx.fillRect(rx, ry - 2, 1, 7);
                ctx.fillStyle = col; ctx.fillRect(rx - 3, ry, 7, 1); ctx.fillRect(rx, ry - 3, 1, 7);
                ctx.globalAlpha = 1;
            }
        }

        // partículas (fumaça, vapor e faíscas elétricas em pixel art)
        for (const p of P) {
            const sx = Math.round((p.wx - p.wy) * HW2 + ox), sy = Math.round((p.wx + p.wy) * HH2 + oy - p.z);
            if (sx < -16 || sx > W + 16 || sy < -16 || sy > H + 16) continue;
            const a = p.life / p.max;
            if (p.t === 0) { ctx.fillStyle = a > .7 ? '#fff4a8' : a > .45 ? '#ffb030' : a > .2 ? '#f05a1e' : '#a82418'; ctx.fillRect(sx, sy, 2, 2); }
            else if (p.t === 1) { const img = smokeImgs[Math.min(3, Math.floor((1 - a) * 4))]; ctx.globalAlpha = .65 * a; ctx.drawImage(img, sx - (img.width >> 1), sy - (img.height >> 1)); ctx.globalAlpha = 1; }
            else if (p.t === 2) { ctx.fillStyle = '#4a98e8'; ctx.fillRect(sx, sy, 2, 4); ctx.fillStyle = '#e4f6ff'; ctx.fillRect(sx, sy + 3, 2, 1); }
            else if (p.t === 3) { ctx.fillStyle = '#e8f8ff'; ctx.fillRect(sx, sy, 2, 2); }
            else if (p.t === 5) {
                ctx.fillStyle = a > .65 ? '#fffff4' : a > .3 ? '#8ee0ff' : '#3a84ff';
                ctx.fillRect(sx, sy, a > .5 ? 2 : 1, a > .5 ? 2 : 1);
            }
            else { const img = steamImgs[Math.min(3, Math.floor((1 - a) * 4))]; ctx.globalAlpha = .72 * a; ctx.drawImage(img, sx - (img.width >> 1), sy - (img.height >> 1)); ctx.globalAlpha = 1; }
        }

        // helicóptero (+ arcos elétricos quando atingido por raio)
        const bob = heli.z > 8 ? Math.round(Math.sin(T * 4)) : 0, hyy = hgy - Math.round(heli.z) + bob;
        drawHeli(hsx, hyy, hgy);
        if (heli.shockT > 0) {
            const arcs = Math.floor(T * 24) % 2 ? 3 : 2;
            for (let k = 0; k < arcs; k++) {
                const a1 = T * 19 + k * 2.3, a2 = a1 + 1.4;
                const x1 = hsx + Math.cos(a1) * 14, y1 = hyy - 3 + Math.sin(a1) * 7;
                const xm = hsx + Math.cos((a1 + a2) * .5) * 6 + (R() - .5) * 6, ym = hyy - 3 + Math.sin((a1 + a2) * .5) * 4 + (R() - .5) * 5;
                const x2 = hsx + Math.cos(a2) * 14, y2 = hyy - 3 + Math.sin(a2) * 7;
                ctx.fillStyle = '#52b8ff'; pixLine(x1, y1 + 1, xm, ym + 1); pixLine(xm, ym + 1, x2, y2 + 1);
                ctx.fillStyle = '#fffff4'; pixLine(x1, y1, xm, ym); pixLine(xm, ym, x2, y2);
            }
        }

        // pássaros planando
        for (const b of birds) {
            const bx = Math.round((b.wx - b.wy) * HW2 + ox), by = Math.round((b.wx + b.wy) * HH2 + oy - 38);
            if (bx < -8 || bx > W + 8 || by < -8 || by > H + 8) continue;
            const flap = Math.floor(T * 7 + b.ph) % 2;
            ctx.fillStyle = 'rgba(14,24,52,.22)'; ctx.fillRect(bx, by + 32, 3, 1);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(bx, by, 2, 1);
            ctx.fillRect(bx - 2, by - (flap ? 1 : 0), 2, 1);
            ctx.fillRect(bx + 2, by - (flap ? 1 : 0), 2, 1);
        }

        // nuvens cúmulos 16-bit densas (acima do helicóptero: ocultam a visão como obstáculo real)
        ctx.globalAlpha = .91;
        for (const cl of clouds) {
            const img = cloudTypes[cl.type].cloud;
            const csx = Math.round((cl.wx - cl.wy) * HW2 + ox) - (img.width >> 1);
            const csy = Math.round((cl.wx + cl.wy) * HH2 + oy - cl.alt) - (img.height >> 1);
            if (csx < -img.width || csx > W || csy < -img.height || csy > H) continue;
            ctx.drawImage(img, csx, csy);
        }
        ctx.globalAlpha = 1;

        // aviso de carga estática antes do raio cair próximo/no helicóptero
        if (boltWarn) {
            const wx = Math.round((boltWarn.wx - boltWarn.wy) * HW2 + ox);
            const wy = Math.round((boltWarn.wx + boltWarn.wy) * HH2 + oy - Math.round(heli.z));
            const p = 1 - boltWarn.t / boltWarn.maxT;
            const rad = Math.max(8, Math.round(24 * (1 - p * .55)));
            if (Math.floor(T * 22) % 2) {
                for (let k = 0; k < 12; k++) {
                    const a = k * Math.PI / 6 + T * 6;
                    const px = Math.round(wx + Math.cos(a) * rad), py = Math.round(wy + Math.sin(a) * (rad * .5));
                    ctx.fillStyle = p > .65 ? '#fffff0' : '#7cd4ff';
                    ctx.fillRect(px, py, 2, 1);
                }
            }
            // mini-faíscas estáticas convergindo para o ponto do raio
            for (let k = 0; k < 2; k++) {
                const a = T * 15 + k * 3.1;
                const sx1 = wx + Math.cos(a) * (rad + 6), sy1 = wy + Math.sin(a) * (rad * .5 + 4);
                ctx.fillStyle = '#90e0ff';
                pixLine(sx1, sy1, wx + (R() - .5) * 6, wy + (R() - .5) * 4);
            }
            if (p > .25 && Math.floor(T * 14) % 2) txt('RAIO!', wx, Math.max(24, wy - 20), '#90e8ff', 'center');
        }

        // raio 16-bit com galhos/ramificações e formação progressiva em milissegundos
        if (bolt) {
            const bx = bolt.hitHeli ? hsx : Math.round((bolt.wx - bolt.wy) * HW2 + ox);
            const by = bolt.hitHeli ? (hyy - 4) : Math.round((bolt.wx + bolt.wy) * HH2 + oy);
            const topY = Math.min(-10, by - Math.max(180, Math.round(H * .72)));
            const spanY = by - topY;
            const prog = Math.min(1, bolt.age / bolt.formDur);
            // cintilação (re-strike) após impacto + dissipação suave
            const post = Math.max(0, bolt.age - bolt.formDur);
            const fadeDur = bolt.dur - bolt.formDur;
            const fade = post < .18 ? (Math.floor(post * 42) % 3 === 1 ? .72 : 1) : Math.max(0, 1 - (post - .18) / (fadeDur - .18));
            const drawSeg = (x0, y0, x1, y1, thick, alpha) => {
                if (alpha <= .04) return;
                ctx.globalAlpha = alpha * .55;
                ctx.fillStyle = '#387eff';
                if (thick >= 2) { pixLine(x0 - 2, y0, x1 - 2, y1); pixLine(x0 + 2, y0, x1 + 2, y1); }
                pixLine(x0 - 1, y0, x1 - 1, y1); pixLine(x0 + 1, y0, x1 + 1, y1);
                ctx.globalAlpha = alpha * .92;
                ctx.fillStyle = '#9ae6ff';
                if (thick >= 1) { pixLine(x0 - 1, y0, x1 - 1, y1); pixLine(x0 + 1, y0, x1 + 1, y1); }
                ctx.globalAlpha = alpha;
                ctx.fillStyle = '#fffff4';
                pixLine(x0, y0, x1, y1);
                if (thick >= 2) pixLine(x0 + 1, y0, x1 + 1, y1);
            };
            // 1) Galhos e sub-ramificações (crescem quando a ponta do raio passa por sua bifurcação e somem primeiro)
            const brFade = Math.max(0, fade * (post < .14 ? 1 : 1 - (post - .14) / .20));
            for (const br of bolt.branches) {
                if (prog < br.startF || brFade <= .05) continue;
                const bPts = br.pts;
                for (let k = 0; k < bPts.length - 1; k++) {
                    const p0 = bPts[k], p1 = bPts[k + 1];
                    if (prog < p0.f) break;
                    const t = p1.f > p0.f ? Math.min(1, (prog - p0.f) / (p1.f - p0.f)) : 1;
                    const x0 = bx + p0.x, y0 = topY + spanY * p0.f;
                    const x1 = bx + p0.x + (p1.x - p0.x) * t, y1 = topY + spanY * (p0.f + (p1.f - p0.f) * t);
                    drawSeg(x0, y0, x1, y1, br.sub ? 0 : 1, brFade * (br.sub ? .72 : .92));
                }
            }
            // 2) Tronco principal (desce rasgando o céu até o ponto exato de impacto)
            const mPts = bolt.pts;
            const thick = (bolt.struck && post < .14) ? 2 : 1;
            for (let k = 0; k < mPts.length - 1; k++) {
                const p0 = mPts[k], p1 = mPts[k + 1];
                if (prog < p0.f) break;
                const t = p1.f > p0.f ? Math.min(1, (prog - p0.f) / (p1.f - p0.f)) : 1;
                const x0 = bx + p0.x, y0 = topY + spanY * p0.f;
                const x1 = bx + p0.x + (p1.x - p0.x) * t, y1 = topY + spanY * (p0.f + (p1.f - p0.f) * t);
                drawSeg(x0, y0, x1, y1, thick, fade);
            }
            // 3) Clarão de impacto pixel art (estrela elétrica no ponto atingido)
            if (bolt.struck && post < .16) {
                const imp = 1 - post / .16;
                const rOut = Math.round(14 * imp + 4), rIn = Math.round(7 * imp + 2);
                ctx.globalAlpha = imp * .75;
                ctx.fillStyle = '#58b4ff';
                ctx.fillRect(bx - rOut, by - 1, rOut * 2 + 1, 3);
                ctx.fillRect(bx - 1, by - rOut, 3, rOut * 2 + 1);
                pixLine(bx - rIn, by - rIn, bx + rIn, by + rIn);
                pixLine(bx - rIn, by + rIn, bx + rIn, by - rIn);
                ctx.globalAlpha = imp;
                ctx.fillStyle = '#fffff4';
                ctx.fillRect(bx - rIn, by, rIn * 2 + 1, 1);
                ctx.fillRect(bx, by - rIn, 1, rIn * 2 + 1);
                ctx.fillRect(bx - 2, by - 2, 5, 5);
            }
            ctx.globalAlpha = 1;
        }
        if (flash > 0) { ctx.fillStyle = `rgba(235,248,255,${flash * .42})`; ctx.fillRect(0, 0, W, H); }

        // números e alertas flutuantes no mapa (+10, +40 X4!, SALVO!)
        for (const fl of floats) {
            const a = fl.life / fl.max;
            if (a < .22 && Math.floor(T * 24) % 2) continue;
            const fsx = Math.round((fl.wx - fl.wy) * HW2 + ox);
            const fsy = Math.round((fl.wx + fl.wy) * HH2 + oy - fl.z);
            if (fsx < -60 || fsx > W + 60 || fsy < 18 || fsy > H + 16) continue;
            const col = (fl.pulse && Math.floor(T * 14) % 2) ? '#ffffff' : fl.col;
            txt(fl.text, fsx, fsy, col, 'center');
        }

        // seta pixel art para o foco mais próximo fora da tela (respeitando margens do HUD)
        if (state === 'play' && burnList.length) {
            let bi = -1, bd = 1e9;
            for (const i of burnList) { const d = Math.hypot(i % N + .5 - heli.wx, (i / N | 0) + .5 - heli.wy); if (d < bd) { bd = d; bi = i; } }
            const fx = (bi % N - (bi / N | 0)) * HW2 + ox, fy = (bi % N + (bi / N | 0) + 1) * HH2 + oy;
            if ((fx < 10 || fx > W - 10 || fy < 26 || fy > H - 10) && Math.floor(T * 4) % 2) {
                const ang = Math.atan2(fy - H / 2, fx - W / 2);
                const dir = ((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8;
                let cx = Math.round(W / 2 + Math.cos(ang) * (W / 2 - 22));
                let cy = Math.round(H / 2 + Math.sin(ang) * (H / 2 - 34));
                cy = Math.max(28, Math.min(H - 18, cy));
                if (cy > H - 62 && cx > W - 110) cy = H - 64;
                if (cy > H - 52 && cx < 114) cy = H - 54;
                ctx.drawImage(arrowImgs[dir], cx - 8, cy - 8);
            }
        }

        drawHUD(hsx, hgy - Math.round(heli.z));
    }

    const mm = document.createElement('canvas'); mm.width = N * 2; mm.height = N; const mmc = mm.getContext('2d'), mmd = mmc.createImageData(N * 2, N);
    function drawMini(x0, y0) {
        const d = mmd.data; d.fill(0); const blink = Math.floor(T * 6) % 2;
        for (let i = 0; i < N * N; i++) {
            const x = i % N, y = i / N | 0; let c;
            if (fire[i] > 0) c = blink ? [255, 232, 76] : [255, 64, 32];
            else if (dam[i]) c = [212, 224, 238];
            else if (mount[i]) {
                const mk = mount[i] > 10 ? mount[i] - 10 : mount[i];
                c = mk === 3 ? [208, 218, 232] : mk === 2 ? [136, 134, 148] : [114, 128, 118];
            }
            else if (struct[i] === 1) c = [232, 76, 60];
            else if (struct[i] === 5) c = [255, 255, 255];
            else if (struct[i] === 6) c = [64, 136, 240];
            else if (struct[i] >= 7) c = [196, 206, 224];
            else if (struct[i] > 1) c = [242, 214, 172];
            else if (ground[i] === ROAD) c = [146, 154, 170];
            else if (ground[i] === WATER) c = wdepth[i] === 0 ? [58, 134, 212] : wdepth[i] === 1 ? [40, 98, 186] : [28, 72, 148];
            else if (tree[i] === 1) c = tkind[i] === 2 ? [216, 172, 42] : tkind[i] === 3 ? [184, 88, 168] : [36, 114, 52];
            else if (tree[i] === 2 || ground[i] === ASH) c = [66, 56, 48];
            else if (ground[i] === PAD) c = ((heli.fuel < 28 || heli.hp < 35) && blink) ? [120, 248, 255] : [228, 232, 240];
            else if (ground[i] === SAND) c = [212, 184, 118];
            else c = [84, 158, 66];
            const px = x - y + N - 1, py = (x + y) >> 1;
            for (const q of [px, px + 1]) { const k = (py * N * 2 + q) * 4; d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255; }
        }
        mmc.putImageData(mmd, 0, 0);
        panel(x0 - 4, y0 - 4, N * 2 + 8, N + 8, '#0c1428');
        ctx.drawImage(mm, x0, y0);
        if (Math.floor(T * 3) % 2) { ctx.fillStyle = '#fff'; ctx.fillRect(Math.round(x0 + heli.wx - heli.wy + N - 1), Math.round(y0 + (heli.wx + heli.wy) / 2) - 1, 2, 2); }
    }
    function bar(x, y, w, h, v, col, hi, back = '#0e1322') {
        const fw = Math.round(w * Math.max(0, Math.min(1, v)));
        ctx.fillStyle = '#070912'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
        ctx.fillStyle = back; ctx.fillRect(x, y, w, h);
        if (fw > 0) {
            ctx.fillStyle = col; ctx.fillRect(x, y, fw, h);
            ctx.fillStyle = hi; ctx.fillRect(x, y, fw, 2);
            ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(x, y + h - 1, fw, 1);
        }
    }

    const isTouch = () => matchMedia('(pointer:coarse)').matches;
    function drawHUD(hsx, hyy) {
        if (state === 'title') { drawTitle(); return; }
        panel(0, 0, W, 20, '#1a223a');
        // 4 barras distribuídas igualmente (PTS e RODADA ficam destacados junto ao Ranking lateral)
        const slotW = Math.floor((W - 14) / 4);
        const barW = Math.max(26, slotW - 40);
        const blinkFast = Math.floor(T * 5) % 2;
        // 1) ÁGUA
        const x0 = 7;
        txt('ÁGUA', x0, 7, '#9ad6ff');
        const lowW = heli.tank < 20 && blinkFast;
        bar(x0 + 32, 6, barW, 8, heli.tank / 100, lowW ? '#e03c2c' : '#2e86e8', lowW ? '#ff8470' : '#78c4ff');
        // 2) VIDA
        const x1 = 7 + slotW;
        const lowHp = heli.hp < 30 && blinkFast;
        const hpCol = lowHp ? '#ff3828' : heli.hp < 55 ? '#e09628' : '#32c462';
        const hpHi = lowHp ? '#ff9484' : heli.hp < 55 ? '#ffd06c' : '#7ef29c';
        txt('VIDA', x1, 7, lowHp ? '#ff8470' : '#8ef0a4');
        bar(x1 + 32, 6, barW, 8, heli.hp / 100, hpCol, hpHi);
        // 3) COMBUSTÍVEL
        const x2 = 7 + slotW * 2;
        const lowF = heli.fuel < 22 && blinkFast;
        const fCol = lowF ? '#e03c2c' : heli.fuel < 40 ? '#e68c24' : '#e4b22c';
        const fHi = lowF ? '#ff8874' : heli.fuel < 40 ? '#ffc464' : '#ffe878';
        txt('COMB', x2, 7, lowF ? '#ff8470' : '#ffe078');
        bar(x2 + 32, 6, barW, 8, heli.fuel / 100, fCol, fHi);
        // 4) MATA (com marcador do limite de 50%)
        const x3 = 7 + slotW * 3;
        const health = aliveTrees / initTrees;
        txt('MATA', x3, 7, '#8ce068');
        const mx = x3 + 32;
        bar(mx, 6, barW, 8, health, health < .6 ? '#e09628' : '#3eb040', health < .6 ? '#ffd06c' : '#80e86c');
        ctx.fillStyle = '#070912'; ctx.fillRect(mx + Math.round(barW * .5) - 1, 4, 3, 12);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(mx + Math.round(barW * .5), 4, 1, 12);

        // vento + focos (painel 16-bit)
        panel(4, H - 40, 106, 36, '#182038');
        txt('VENTO', 10, H - 33, '#c8d8f0');
        const vx = (wind.x - wind.y) * 16, vy = (wind.x + wind.y) * 8, vl = Math.hypot(vx, vy) || 1;
        const cx = 84, cy = H - 29, L = 4 + wind.s * 6;
        ctx.fillStyle = '#070912'; ctx.fillRect(cx - 12, cy - 7, 25, 15);
        ctx.fillStyle = '#101628'; ctx.fillRect(cx - 11, cy - 6, 23, 13);
        ctx.fillStyle = '#a8c0dc'; pixLine(cx - vx / vl * L, cy - vy / vl * L, cx + vx / vl * L, cy + vy / vl * L);
        ctx.fillStyle = '#ffe468'; ctx.fillRect(Math.round(cx + vx / vl * L) - 1, Math.round(cy + vy / vl * L) - 1, 3, 3);
        txt('FOCOS ' + burnList.length, 10, H - 17, burnList.length ? '#ff7c48' : '#8ce068');

        drawMini(W - N * 2 - 8, H - N - 8);
        if (S.muted) {
            panel(W - 68, 24, 62, 16, '#2a1620');
            txt('SOM OFF', W - 37, 29, '#ff8470', 'center');
        }
        // meta dinâmica ligada ao Ranking (incentivo competitivo ao vivo)
        if (state === 'play' || state === 'clear') {
            let goalMsg = '', goalCol = '#9ad6ff', goalBg = '#162038';
            if (rankOvertake) {
                goalMsg = rankOvertake.text;
                goalCol = Math.floor(T * 10) % 2 ? '#ffe468' : '#88ff70';
                goalBg = '#1b2e20';
            } else {
                const g = getRankGoal();
                if (!g) {
                    goalMsg = score > 0 ? 'NOVO RECORDE #1!' : (W >= 430 ? 'META #1: FAÇA SEU RECORDE!' : 'META #1: NOVO RECORDE');
                    goalCol = score > 0 ? '#ffe468' : '#9ad6ff';
                } else if (g.leader) {
                    goalMsg = 'LÍDER DO RANKING #1!';
                    goalCol = '#ffe468';
                    goalBg = '#262014';
                } else {
                    const close = g.diff <= 50;
                    goalMsg = W >= 430
                        ? ('FALTAM ' + g.diff + ' PTS P/ PASSAR #' + g.pos + '!')
                        : ('META #' + g.pos + ': -' + g.diff + ' PTS');
                    goalCol = close ? (Math.floor(T * 8) % 2 ? '#ffe468' : '#ffaa48') : '#9ad6ff';
                    if (close) goalBg = '#241e18';
                }
            }
            const gw = Math.min(W - 108, goalMsg.length * 7 + 14);
            panel(4, 23, gw, 16, goalBg);
            txt(goalMsg, 11, 28, goalCol);
        }
        // indicador de Combo ativo (x2..x5) com barra de tempo
        if ((state === 'play' || state === 'clear') && combo >= 2 && comboT > 0) {
            const mult = Math.min(5, combo);
            const cCols = ['#ffe468', '#ffd248', '#ffa438', '#ff6e3c', '#7ef8ff'];
            const cHi = ['#fff4a8', '#ffec88', '#ffd078', '#ffaa78', '#d4ffff'];
            const cy = S.muted ? 43 : 23;
            const cw = 84;
            panel(W - cw - 4, cy, cw, 22, mult >= 5 ? '#162838' : '#241a2e');
            const cCol = (mult >= 5 && Math.floor(T * 12) % 2) ? '#ffffff' : cCols[mult - 1];
            txt('COMBO X' + mult, W - cw / 2 - 4, cy + 5, cCol, 'center');
            bar(W - cw + 2, cy + 14, cw - 12, 4, comboT / COMBO_WIN, cCols[mult - 1], cHi[mult - 1]);
        }

        // dicas contextuais (estáveis sem bob e dentro da tela)
        if (state === 'play' || state === 'clear') {
            const gi = (heli.wy | 0) * N + (heli.wx | 0), overWater = ground[gi] === WATER, act = K[' '] || K.act;
            let hint = null;
            if (servicing) hint = ['REABASTECENDO NA BASE...', '#88ff70'];
            else if (heli.heatT > .45) hint = ['CALOR EXTREMO! SAIA DO FOGO', '#ff5c48'];
            else if (heli.fuel < 22) hint = ['COMBUSTÍVEL BAIXO! VOLTE À BASE', '#ffe078'];
            else if (heli.hp < 30) hint = ['CASCO AVARIADO! REPARE NA BASE', '#ff7c48'];
            else if (overWater && heli.tank >= 100) hint = ['TANQUE CHEIO!', '#9ad6ff'];
            else if (overWater && !act) hint = [isTouch() ? 'SEGURE ÁGUA P/ ENCHER' : 'SEGURE ESPAÇO P/ ENCHER', '#9ad6ff'];
            else if (!overWater && heli.tank <= 0) hint = ['SEM ÁGUA! VÁ AO LAGO', '#ff7c48'];
            if (hint && (servicing || Math.floor(T * 3) % 3)) {
                const hxClamped = Math.max(108, Math.min(W - 108, hsx));
                const hyClamped = Math.max(42, hyy - 46);
                txt(hint[0], hxClamped, hyClamped, hint[1], 'center');
            }
        }
        if (banner) {
            const yb = 44;
            panel(Math.round(W / 2) - 154, yb - 8, 308, 44, '#1a223a');
            txt(banner.text, W / 2, yb, '#ffb838', 'center', 16);
            if (banner.sub) txt(banner.sub, W / 2, yb + 21, '#ffffff', 'center');
        }
        if (paused && !editingMidGame) {
            ctx.fillStyle = 'rgba(6,8,18,.58)'; ctx.fillRect(0, 0, W, H);
            panel(Math.round(W / 2) - 96, Math.round(H / 2) - 28, 192, 56, '#1a223a');
            txt('PAUSA', W / 2, Math.round(H / 2) - 16, '#ffffff', 'center', 16);
            txt('ESC P/ CONTINUAR', W / 2, Math.round(H / 2) + 8, '#9ad6ff', 'center');
        }
        if (state === 'over') {
            ctx.fillStyle = 'rgba(10,4,6,.72)'; ctx.fillRect(0, 0, W, H);
            const oyBox = Math.max(24, Math.round(H * .5 - 102));
            panel(Math.round(W / 2) - 166, oyBox, 332, 142, '#22141a');
            const overTitle = overReason === 'hp' ? 'HELICÓPTERO AVARIADO' : overReason === 'fuel' ? 'SEM COMBUSTÍVEL' : 'FLORESTA PERDIDA';
            const overSub = overReason === 'hp' ? 'A AERONAVE SOFREU DANOS CRÍTICOS' : overReason === 'fuel' ? 'O COMBUSTÍVEL ACABOU EM VOO' : 'MAIS DA METADE DA MATA QUEIMOU';
            txt(overTitle, W / 2, oyBox + 16, '#ff5c30', 'center', 16);
            if (newRecord && Math.floor(T * 3) % 2) txt('NOVO RECORDE NO RANKING!', W / 2, oyBox + 44, '#ffe468', 'center');
            else txt(overSub, W / 2, oyBox + 44, '#f0d0c0', 'center');
            txt('PILOTO: ' + playerName, W / 2, oyBox + 70, '#9ad6ff', 'center');
            txt('PONTOS: ' + score, W / 2, oyBox + 92, '#ffe468', 'center');
            txt('RODADA: ' + wave + '   FOCOS APAGADOS: ' + extTotal, W / 2, oyBox + 114, '#ffffff', 'center');
        }
    }
    function drawTitle() {
        ctx.fillStyle = 'rgba(8,14,30,.58)'; ctx.fillRect(0, 0, W, H);
        const ty = Math.max(12, Math.round(H * .5 - 122));
        panel(Math.round(W / 2) - 176, ty, 352, 70, '#1a223a');
        txt('BOMBRIGADA', W / 2 + 2, ty + 14, '#8c1e1e', 'center', 24);
        txt('BOMBRIGADA', W / 2, ty + 12, '#ffb838', 'center', 24);
        txt('APAGUE AS QUEIMADAS E OS FOCOS DE INCÊNDIO', W / 2, ty + 48, '#d4e4f8', 'center');
        panel(Math.round(W / 2) - 156, ty + 80, 312, 114, '#141c30');
        const lines = [
            ['SETAS / WASD', 'VOAR'],
            ['ESPAÇO NO LAGO', 'ENCHER ÁGUA'],
            ['ESPAÇO NO FOGO', 'SOLTAR ÁGUA'],
            ['HELIPONTO BASE', 'COMB / REPARO'],
            ['ESC / M', 'PAUSA / SOM'],
        ];
        lines.forEach(([a, b], k) => { txt(a, W / 2 - 8, ty + 90 + k * 14, '#ffe468', 'right'); txt(b, W / 2 + 8, ty + 90 + k * 14, '#ffffff'); });
        txt('PROTEJA A MATA, A VIDA E O COMBUSTÍVEL', W / 2, ty + 174, '#8ce068', 'center');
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
