/* 動画カッター: ffmpeg (WebAssembly) をページとは別スレッドで動かすワーカー。
   動画はこの端末の中だけで処理し、どこにも送らない。 */
const CORE = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd/';
let core = null;
let loading = null;
let sink = null; // 実行中のコマンドの出力を集める配列

const reply = (msg, transfer) => self.postMessage(msg, transfer || []);

async function loadCore() {
  if (core) return;
  if (!loading) {
    loading = (async () => {
      const res = await fetch(CORE + 'ffmpeg-core.wasm');
      if (!res.ok) throw new Error('エンジンを取得できません (' + res.status + ')');
      const total = Number(res.headers.get('Content-Length')) || 32232419;
      const parts = [];
      let got = 0;
      if (res.body && res.body.getReader) {
        const reader = res.body.getReader();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          parts.push(value);
          got += value.length;
          reply({ type: 'loadprogress', got, total });
        }
      } else {
        const buf = new Uint8Array(await res.arrayBuffer());
        parts.push(buf);
        got = buf.length;
      }
      const wasm = new Uint8Array(got);
      let off = 0;
      for (const p of parts) { wasm.set(p, off); off += p.length; }
      reply({ type: 'loadprogress', got, total: got, compiling: true });
      importScripts(CORE + 'ffmpeg-core.js');
      core = await self.createFFmpegCore({ wasmBinary: wasm.buffer });
      core.setLogger(({ type, message }) => {
        if (sink) (type === 'stdout' ? sink.out : sink.err).push(message);
      });
      core.setProgress(({ progress, time }) => reply({ type: 'progress', progress, time }));
    })();
  }
  try {
    await loading;
  } catch (e) {
    loading = null;
    throw e;
  }
}

function run(fn, args) {
  sink = { out: [], err: [] };
  core.setTimeout(-1);
  let ret;
  try {
    ret = fn(...args);
  } finally {
    core.reset();
  }
  const { out, err } = sink;
  sink = null;
  return { ret, out, err: err.slice(-40) };
}

const handlers = {
  async load() {
    await loadCore();
    return {};
  },
  mount({ file, name }) {
    const FS = core.FS;
    try { FS.unmount('/in'); } catch (e) {}
    try { FS.mkdir('/in'); } catch (e) {}
    FS.mount(FS.filesystems.WORKERFS, { blobs: [{ name, data: file }] }, '/in');
    return { path: '/in/' + name };
  },
  unmount() {
    try { core.FS.unmount('/in'); } catch (e) {}
    return {};
  },
  exec({ args }) {
    return run(core.exec, args);
  },
  probe({ args }) {
    return run(core.ffprobe, args);
  },
  write({ path, text }) {
    core.FS.writeFile(path, text);
    return {};
  },
  size({ path }) {
    try { return { size: core.FS.stat(path).size }; } catch (e) { return { size: -1 }; }
  },
  read({ path }) {
    const data = core.FS.readFile(path);
    try { core.FS.unlink(path); } catch (e) {}
    return { data, transfer: [data.buffer] };
  },
  rm({ paths }) {
    for (const p of paths) { try { core.FS.unlink(p); } catch (e) {} }
    return {};
  },
};

self.onmessage = async (e) => {
  const { id, cmd } = e.data;
  try {
    if (cmd !== 'load' && !core) throw new Error('エンジンがまだ読み込まれていません');
    const result = await handlers[cmd](e.data);
    const transfer = result.transfer;
    delete result.transfer;
    reply({ id, ok: true, ...result }, transfer);
  } catch (err) {
    reply({ id, ok: false, error: String((err && err.message) || err) });
  }
};
