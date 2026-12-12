/* MP4Cut: MP4 / MOV を再エンコードせずに区間で切ってつなぐ。
   動画の目次（moov）を読み、必要なフレームのデータを元ファイルからそのまま並べ直す。
   出力は元ファイルの断片を参照する Blob なので、大きな動画でもメモリをほとんど使わない。 */
(function (G) {
  'use strict';

  const T4 = (dv, o) => String.fromCharCode(dv.getUint8(o), dv.getUint8(o + 1), dv.getUint8(o + 2), dv.getUint8(o + 3));

  function kids(dv, s, e) {
    const out = [];
    let p = s;
    while (p + 8 <= e) {
      let size = dv.getUint32(p), hdr = 8;
      const type = T4(dv, p + 4);
      if (size === 1) { size = Number(dv.getBigUint64(p + 8)); hdr = 16; } else if (size === 0) size = e - p;
      if (size < hdr || p + size > e) break;
      out.push({ type, b: p, s: p + hdr, e: p + size });
      p += size;
    }
    return out;
  }
  const find = (list, t) => list.find((x) => x.type === t);
  const raw = (dv, box) => new Uint8Array(dv.buffer, dv.byteOffset + box.b, box.e - box.b).slice();

  async function readTop(file) {
    let pos = 0, ftyp = null, moov = null, guard = 0;
    while (pos + 8 <= file.size && guard++ < 100000) {
      const h = new DataView(await file.slice(pos, Math.min(file.size, pos + 16)).arrayBuffer());
      if (h.byteLength < 8) break;
      let size = h.getUint32(0), hdr = 8;
      const type = T4(h, 4);
      if (size === 1) { if (h.byteLength < 16) break; size = Number(h.getBigUint64(8)); hdr = 16; } else if (size === 0) size = file.size - pos;
      if (size < hdr) break;
      if (type === 'ftyp' && size <= 4096 && !ftyp) ftyp = new Uint8Array(await file.slice(pos, pos + size).arrayBuffer());
      else if (type === 'moov') {
        if (size > 400e6) throw new Error('目次が大きすぎます');
        moov = new DataView(await file.slice(pos, pos + size).arrayBuffer());
      }
      if (moov && (ftyp || pos > 0)) break;
      pos += size;
    }
    return { ftyp, moov };
  }

  function parseTrack(dv, trak, movieTS) {
    const tk = kids(dv, trak.s, trak.e);
    const tkhd = find(tk, 'tkhd'), mdia = find(tk, 'mdia');
    if (!tkhd || !mdia) return null;
    const md = kids(dv, mdia.s, mdia.e);
    const mdhd = find(md, 'mdhd'), hdlr = find(md, 'hdlr'), minf = find(md, 'minf');
    if (!mdhd || !hdlr || !minf) return null;
    const handler = T4(dv, hdlr.s + 8);
    const mv = dv.getUint8(mdhd.s);
    const ts = mv === 1 ? dv.getUint32(mdhd.s + 20) : dv.getUint32(mdhd.s + 12);
    const lang = mv === 1 ? dv.getUint16(mdhd.s + 32) : dv.getUint16(mdhd.s + 20);
    const tv = dv.getUint8(tkhd.s);
    const enabled = (dv.getUint32(tkhd.s) & 1) === 1;
    const mOff = tkhd.s + (tv === 1 ? 52 : 40);
    const matrix = new Uint8Array(dv.buffer, dv.byteOffset + mOff, 36).slice();
    const wh = new Uint8Array(dv.buffer, dv.byteOffset + mOff + 36, 8).slice();
    const mk = kids(dv, minf.s, minf.e);
    const stblBox = find(mk, 'stbl');
    if (!stblBox || !ts) return null;
    const sb = kids(dv, stblBox.s, stblBox.e);
    const stsd = find(sb, 'stsd'), stts = find(sb, 'stts'), ctts = find(sb, 'ctts'), stss = find(sb, 'stss');
    const stsz = find(sb, 'stsz'), stsc = find(sb, 'stsc'), stco = find(sb, 'stco'), co64 = find(sb, 'co64');
    const t = { handler, ts, lang, enabled, matrix, wh, ok: false, why: '' };
    if (!stsd || !stts || !stsz || !stsc || !(stco || co64)) { t.why = 'tables'; return t; }
    const n = dv.getUint32(stsz.s + 8);
    if (!n) { t.why = 'empty'; return t; }
    const fixed = dv.getUint32(stsz.s + 4);
    const sizes = new Uint32Array(n);
    if (fixed) sizes.fill(fixed); else for (let i = 0; i < n; i++) sizes[i] = dv.getUint32(stsz.s + 12 + 4 * i);
    const dts = new Float64Array(n), dur = new Float64Array(n);
    let tt = 0, k = 0;
    const ne = dv.getUint32(stts.s + 4);
    for (let r = 0; r < ne && k < n; r++) {
      const cnt = dv.getUint32(stts.s + 8 + 8 * r), d = dv.getUint32(stts.s + 12 + 8 * r);
      for (let c = 0; c < cnt && k < n; c++) { dts[k] = tt; dur[k] = d; tt += d; k++; }
    }
    for (; k < n; k++) { dts[k] = tt; dur[k] = k ? dur[k - 1] : 1; tt += dur[k]; }
    const cts = new Int32Array(n);
    if (ctts) {
      const nc = dv.getUint32(ctts.s + 4);
      let q = 0;
      for (let r = 0; r < nc && q < n; r++) {
        const cnt = dv.getUint32(ctts.s + 8 + 8 * r), off = dv.getInt32(ctts.s + 12 + 8 * r);
        for (let c = 0; c < cnt && q < n; c++) cts[q++] = off;
      }
    }
    let sync = null;
    if (stss) {
      sync = new Uint8Array(n);
      const ns = dv.getUint32(stss.s + 4);
      for (let i = 0; i < ns; i++) { const s = dv.getUint32(stss.s + 8 + 4 * i); if (s >= 1 && s <= n) sync[s - 1] = 1; }
    }
    const nChunks = co64 ? dv.getUint32(co64.s + 4) : dv.getUint32(stco.s + 4);
    const chunkOff = co64 ? (c) => Number(dv.getBigUint64(co64.s + 8 + 8 * c)) : (c) => dv.getUint32(stco.s + 8 + 4 * c);
    const offs = new Float64Array(n);
    const nsc = dv.getUint32(stsc.s + 4);
    let s = 0;
    for (let e = 0; e < nsc && s < n; e++) {
      const first = dv.getUint32(stsc.s + 8 + 12 * e) - 1;
      const next = e + 1 < nsc ? dv.getUint32(stsc.s + 8 + 12 * (e + 1)) - 1 : nChunks;
      const spc = dv.getUint32(stsc.s + 12 + 12 * e);
      if (dv.getUint32(stsc.s + 16 + 12 * e) !== 1) { t.why = 'stsd'; return t; }
      for (let c = first; c < next && s < n; c++) {
        let off = chunkOff(c);
        for (let j = 0; j < spc && s < n; j++) { offs[s] = off; off += sizes[s]; s++; }
      }
    }
    if (s < n) { t.why = 'chunks'; return t; }
    // 編集リスト：最初の空編集（遅延）と、表示を始めるメディア時刻
    let mediaStart = 0, delay = 0, edits = 0;
    const edts = find(tk, 'edts');
    const elst = edts && find(kids(dv, edts.s, edts.e), 'elst');
    if (elst) {
      const ver = dv.getUint8(elst.s), cnt = dv.getUint32(elst.s + 4);
      let p = elst.s + 8;
      for (let i = 0; i < cnt; i++) {
        let segDur, mt;
        if (ver === 1) { segDur = Number(dv.getBigUint64(p)); mt = Number(dv.getBigInt64(p + 8)); p += 20; }
        else { segDur = dv.getUint32(p); mt = dv.getInt32(p + 4); p += 12; }
        if (mt === -1) { if (!edits) delay += segDur * ts / movieTS; }
        else { if (!edits) mediaStart = mt; edits++; }
      }
    }
    if (edits > 1) { t.why = 'edits'; return t; }
    const pts = new Float64Array(n);
    for (let i = 0; i < n; i++) pts[i] = dts[i] + cts[i] - mediaStart + delay;
    Object.assign(t, {
      ok: true, n, sizes, offs, dts, dur, pts, sync,
      stsd: raw(dv, stsd), hdlr: raw(dv, hdlr),
    });
    return t;
  }

  async function open(file) {
    const { ftyp, moov } = await readTop(file);
    if (!moov) return { ok: false, why: 'not-mp4' };
    const hdr = moov.getUint32(0) === 1 ? 16 : 8;
    const mk = kids(moov, hdr, moov.byteLength);
    if (find(mk, 'mvex')) return { ok: false, why: 'fragmented' };
    const mvhd = find(mk, 'mvhd');
    let movieTS = 1000, movieDur = 0, ctime = 0, mtime = 0;
    if (mvhd) {
      if (moov.getUint8(mvhd.s) === 1) {
        ctime = Number(moov.getBigUint64(mvhd.s + 4)); mtime = Number(moov.getBigUint64(mvhd.s + 12));
        movieTS = moov.getUint32(mvhd.s + 20); movieDur = Number(moov.getBigUint64(mvhd.s + 24));
      } else {
        ctime = moov.getUint32(mvhd.s + 4); mtime = moov.getUint32(mvhd.s + 8);
        movieTS = moov.getUint32(mvhd.s + 12); movieDur = moov.getUint32(mvhd.s + 16);
      }
    }
    const tracks = mk.filter((b) => b.type === 'trak').map((b) => parseTrack(moov, b, movieTS || 1000)).filter(Boolean);
    const pick = (h) => tracks.find((t) => t.handler === h && t.enabled && t.ok) || tracks.find((t) => t.handler === h && t.ok) || tracks.find((t) => t.handler === h);
    const video = pick('vide'), audio = pick('soun');
    const extra = [];
    for (const t of ['udta', 'meta']) { const b = find(mk, t); if (b && b.e - b.b < 1e6) extra.push(raw(moov, b)); }
    const m = { ok: !!(video && video.ok), why: video ? video.why : 'no-video', ftyp, ctime, mtime, video, audio: audio && audio.ok ? audio : null, extra, duration: movieTS ? movieDur / movieTS : 0 };
    if (video && video.ok) {
      const ks = [];
      for (let i = 0; i < video.n; i++) if (!video.sync || video.sync[i]) ks.push(video.pts[i] / video.ts);
      ks.sort((a, b) => a - b);
      m.keyframes = video.sync ? ks : null;
      let last = 0;
      for (let i = 0; i < video.n; i++) last = Math.max(last, video.pts[i] + video.dur[i]);
      m.duration = last / video.ts;
    }
    return m;
  }

  /* ---- 区間の決定 ---- */
  function planVideo(v, ranges) {
    const n = v.n, pts = v.pts;
    const suf = new Float64Array(n + 1);
    suf[n] = Infinity;
    for (let i = n - 1; i >= 0; i--) suf[i] = Math.min(pts[i], suf[i + 1]);
    let lastEnd = 0;
    for (let i = 0; i < n; i++) lastEnd = Math.max(lastEnd, pts[i] + v.dur[i]);
    const syncIdx = [];
    for (let i = 0; i < n; i++) if (!v.sync || v.sync[i]) syncIdx.push(i);
    syncIdx.sort((a, b) => pts[a] - pts[b]);
    const segs = [];
    for (const r of ranges) {
      const Sx = r.s * v.ts, Ex = r.e * v.ts;
      let k0 = syncIdx[0];
      for (const i of syncIdx) { if (pts[i] <= Sx + 0.001 * v.ts) k0 = i; else break; }
      const pK = pts[k0];
      if (Ex <= pK) continue;
      const keep = [];
      let maxP = -Infinity, jEnd = -1, endAt = 0;
      const cand = [];
      for (let j = k0; j < n; j++) {
        const lead = j > k0 && pts[j] < pK;
        if (!lead) { cand.push(j); if (pts[j] > maxP) maxP = pts[j]; }
        const nextMin = suf[j + 1];
        if (!lead && maxP < Ex && maxP < nextMin) { jEnd = cand.length; endAt = nextMin === Infinity ? lastEnd : nextMin; }
        if (nextMin >= Ex) break;
      }
      if (jEnd <= 0) continue;
      for (let q = 0; q < jEnd; q++) keep.push(cand[q]);
      segs.push({ keep, start: pK, end: endAt });
    }
    return segs;
  }

  /* ---- 書き出し用のバイト列 ---- */
  class W {
    constructor() { this.a = new Uint8Array(1 << 16); this.n = 0; }
    ensure(k) { if (this.n + k > this.a.length) { let m = this.a.length * 2; while (m < this.n + k) m *= 2; const b = new Uint8Array(m); b.set(this.a.subarray(0, this.n)); this.a = b; } }
    u8(v) { this.ensure(1); this.a[this.n++] = v & 255; }
    u16(v) { this.ensure(2); this.a[this.n++] = (v >>> 8) & 255; this.a[this.n++] = v & 255; }
    u32(v) { this.ensure(4); v >>>= 0; this.a[this.n++] = v >>> 24; this.a[this.n++] = (v >>> 16) & 255; this.a[this.n++] = (v >>> 8) & 255; this.a[this.n++] = v & 255; }
    i32(v) { this.u32(v | 0); }
    u64(v) { const hi = Math.floor(v / 4294967296); this.u32(hi); this.u32(v - hi * 4294967296); }
    bytes(b) { this.ensure(b.length); this.a.set(b, this.n); this.n += b.length; }
    str(s) { for (let i = 0; i < 4; i++) this.u8(s.charCodeAt(i)); }
    box(type, fn) { const st = this.n; this.u32(0); this.str(type); fn(); const sz = this.n - st; this.a[st] = sz >>> 24; this.a[st + 1] = (sz >>> 16) & 255; this.a[st + 2] = (sz >>> 8) & 255; this.a[st + 3] = sz & 255; }
    full(type, ver, flags, fn) { this.box(type, () => { this.u32(((ver & 255) << 24 | (flags & 0xffffff)) >>> 0); fn(); }); }
    out() { return this.a.slice(0, this.n); }
  }
  const runs = (arr) => { const r = []; for (let i = 0; i < arr.length; i++) { if (r.length && r[r.length - 1][1] === arr[i]) r[r.length - 1][0]++; else r.push([1, arr[i]]); } return r; };

  function makeChunks(track, list, getDts, limit) {
    const chunks = [];
    let c = null;
    for (let k = 0; k < list.length; k++) {
      const i = list[k], off = track.offs[i], sz = track.sizes[i], t = getDts(k);
      if (c && off === c.src + c.srcSize && t - c.t0 < limit && c.count < 1024) { c.srcSize += sz; c.size += sz; c.count++; }
      else { c = { track, first: k, count: 1, src: off, srcSize: sz, size: sz, t0: t, extra: null }; chunks.push(c); }
    }
    return chunks;
  }

  function cut(file, m, ranges) {
    const v = m.video, a = m.audio;
    const segs = planVideo(v, ranges);
    if (!segs.length) throw new Error('書き出せる区間がありませんでした');
    // 映像：区間ごとに表示時刻を詰める
    const vList = [], vPts = [], vSync = [];
    let off = 0;
    const done = [];
    segs.forEach((sg) => {
      const shift = off - sg.start;
      for (const i of sg.keep) { vList.push(i); vPts.push(v.pts[i] + shift); vSync.push(!v.sync || v.sync[i] === 1); }
      done.push({ s: sg.start / v.ts, e: sg.end / v.ts, outStart: off / v.ts });
      off += sg.end - sg.start;
    });
    const totalV = off;
    const nv = vList.length;
    const sorted = Float64Array.from(vPts).sort();
    let R = 0;
    for (let k = 0; k < nv; k++) R = Math.max(R, sorted[k] - vPts[k]);
    const vDts = new Float64Array(nv);
    for (let k = 0; k < nv; k++) { vDts[k] = sorted[k] - R; if (k && vDts[k] <= vDts[k - 1]) vDts[k] = vDts[k - 1] + 1; }
    const vDur = new Array(nv), vCts = new Array(nv);
    for (let k = 0; k < nv; k++) {
      vDur[k] = k + 1 < nv ? vDts[k + 1] - vDts[k] : Math.max(1, totalV - vDts[k]);
      vCts[k] = Math.max(0, Math.round(vPts[k] - vDts[k]));
    }
    const vMedia = vDts[nv - 1] + R + vDur[nv - 1];
    // 音声：映像の長さに合わせて区間ごとに取り出す
    let aList = [], aDur = [], aTotal = 0;
    if (a) {
      const aSec = (i) => a.pts[i] / a.ts;
      let outA = 0;
      for (const d of done) {
        const vs = d.s, segEnd = d.outStart + (d.e - d.s);
        let lo = 0, hi = a.n;
        while (lo < hi) { const mid = (lo + hi) >> 1; if (aSec(mid) + a.dur[mid] / a.ts / 2 < vs) lo = mid + 1; else hi = mid; }
        for (let i = lo; i < a.n; i++) {
          const dsec = a.dur[i] / a.ts;
          if (outA + dsec / 2 > segEnd) break;
          aList.push(i); aDur.push(a.dur[i]); outA += dsec;
        }
      }
      aTotal = aDur.reduce((x, y) => x + y, 0);
      if (!aList.length) aList = [];
    }
    const aDts = [];
    { let t = 0; for (const d of aDur) { aDts.push(t); t += d; } }
    // チャンク（元ファイルで連続している部分をまとめる）と並び順
    const vChunks = makeChunks(v, vList, (k) => vDts[k] / v.ts, 0.5);
    const aChunks = a && aList.length ? makeChunks(a, aList, (k) => aDts[k] / a.ts, 0.5) : [];
    const chunks = vChunks.concat(aChunks).sort((x, y) => x.t0 - y.t0 || (x.track === v ? -1 : 1));
    const payload = chunks.reduce((s, c) => s + c.size, 0);
    const MTS = 1000;
    const durV = Math.round(totalV / v.ts * MTS), durA = a && aList.length ? Math.round(aTotal / a.ts * MTS) : 0;
    const movieDur = Math.max(durV, durA);
    const big = payload + 4e6 > 4294967295;
    const ftyp = m.ftyp || (() => { const w = new W(); w.box('ftyp', () => { w.str('qt  '); w.u32(0); w.str('qt  '); }); return w.out(); })();
    const t32 = (x) => (x > 4294967295 ? 0 : x);

    const writeMoov = (chunkOffset) => {
      const w = new W();
      w.box('moov', () => {
        w.full('mvhd', 0, 0, () => {
          w.u32(t32(m.ctime)); w.u32(t32(m.mtime)); w.u32(MTS); w.u32(movieDur);
          w.u32(0x00010000); w.u16(0x0100); w.bytes(new Uint8Array(10));
          [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].forEach((x) => w.u32(x));
          for (let i = 0; i < 6; i++) w.u32(0);
          w.u32(a && aList.length ? 3 : 2);
        });
        const trak = (t, id, sizes, durs, ctsArr, syncArr, chs, durMovie, mediaDur, mediaTime) => {
          w.box('trak', () => {
            w.full('tkhd', 0, 3, () => {
              w.u32(t32(m.ctime)); w.u32(t32(m.mtime)); w.u32(id); w.u32(0); w.u32(durMovie);
              w.u32(0); w.u32(0); w.u16(0); w.u16(t.handler === 'soun' ? 1 : 0); w.u16(t.handler === 'soun' ? 0x0100 : 0); w.u16(0);
              w.bytes(t.matrix); w.bytes(t.wh);
            });
            w.box('edts', () => w.full('elst', 0, 0, () => { w.u32(1); w.u32(durMovie); w.i32(mediaTime); w.u32(0x00010000); }));
            w.box('mdia', () => {
              w.full('mdhd', 0, 0, () => { w.u32(t32(m.ctime)); w.u32(t32(m.mtime)); w.u32(t.ts); w.u32(t32(mediaDur)); w.u16(t.lang); w.u16(0); });
              w.bytes(t.hdlr);
              w.box('minf', () => {
                if (t.handler === 'soun') w.full('smhd', 0, 0, () => { w.u16(0); w.u16(0); });
                else w.full('vmhd', 0, 1, () => { w.u16(0); w.u16(0); w.u16(0); w.u16(0); });
                w.box('dinf', () => w.full('dref', 0, 0, () => { w.u32(1); w.full('url ', 0, 1, () => {}); }));
                w.box('stbl', () => {
                  w.bytes(t.stsd);
                  const st = runs(durs);
                  w.full('stts', 0, 0, () => { w.u32(st.length); for (const [c, d] of st) { w.u32(c); w.u32(d); } });
                  if (ctsArr && ctsArr.some((x) => x !== 0)) {
                    const ct = runs(ctsArr);
                    w.full('ctts', 0, 0, () => { w.u32(ct.length); for (const [c, d] of ct) { w.u32(c); w.u32(d); } });
                  }
                  if (syncArr && syncArr.some((x) => !x)) {
                    const ids = [];
                    syncArr.forEach((x, k) => { if (x) ids.push(k + 1); });
                    w.full('stss', 0, 0, () => { w.u32(ids.length); for (const x of ids) w.u32(x); });
                  }
                  const sc = runs(chs.map((c) => c.count));
                  w.full('stsc', 0, 0, () => {
                    let first = 1;
                    w.u32(sc.length);
                    for (const [c, cnt] of sc) { w.u32(first); w.u32(cnt); w.u32(1); first += c; }
                  });
                  w.full('stsz', 0, 0, () => { w.u32(0); w.u32(sizes.length); for (const s of sizes) w.u32(s); });
                  if (big) w.full('co64', 0, 0, () => { w.u32(chs.length); for (const c of chs) w.u64(chunkOffset(c)); });
                  else w.full('stco', 0, 0, () => { w.u32(chs.length); for (const c of chs) w.u32(chunkOffset(c)); });
                });
              });
            });
          });
        };
        const vSizes = vList.map((i) => v.sizes[i]);
        const aSizes = aList.map((i) => a.sizes[i]);
        trak(v, 1, vSizes, vDur, vCts, vSync, vChunks, durV, vMedia, Math.round(R));
        if (a && aList.length) trak(a, 2, aSizes, aDur, null, null, aChunks, durA, aTotal, 0);
        for (const b of m.extra) w.bytes(b);
      });
      return w.out();
    };

    const first = writeMoov(() => 0);
    const mdatHdr = payload + 8 > 4294967295 ? 16 : 8;
    const base = ftyp.length + first.length + mdatHdr;
    let p = base;
    for (const c of chunks) { c.out = p; p += c.size; }
    const moov = writeMoov((c) => c.out);
    const mh = new W();
    if (mdatHdr === 16) { mh.u32(1); mh.str('mdat'); mh.u64(payload + 16); } else { mh.u32(payload + 8); mh.str('mdat'); }
    const parts = [ftyp, moov, mh.out()];
    for (const c of chunks) { parts.push(file.slice(c.src, c.src + c.srcSize)); if (c.extra) parts.push(c.extra); }
    return {
      blob: new Blob(parts, { type: 'video/mp4' }),
      duration: movieDur / MTS,
      segments: done.map((d) => ({ s: d.s, e: d.e })),
      hasAudio: !!(a && aList.length),
    };
  }

  G.MP4Cut = { open, cut };
})(typeof window !== 'undefined' ? window : globalThis);
