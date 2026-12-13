// In-browser / chat preview fallback when running outside native AntiGem Mini App runtime
(function () {
  if (window.AntiGem) return;

  const vfs = new Map(); // path -> { bytes: Uint8Array, type: string, url?: string }
  const STORAGE_PREFIX = 'df_sim_';
  const backHandlers = [];

  window.__dfHandleBack = function () {
    for (let i = backHandlers.length - 1; i >= 0; i--) {
      try {
        if (backHandlers[i]() === true) return true;
      } catch (_) {}
    }
    return false;
  };

  function u8ToB64(u8) {
    let bin = '';
    const step = 0x8000;
    for (let i = 0; i < u8.length; i += step) {
      bin += String.fromCharCode(...u8.subarray(i, i + step));
    }
    return btoa(bin);
  }

  function mimeFor(path = '') {
    const p = path.toLowerCase();
    if (p.endsWith('.pdf')) return 'application/pdf';
    if (p.endsWith('.png')) return 'image/png';
    if (p.endsWith('.jpg') || p.endsWith('.jpeg')) return 'image/jpeg';
    if (p.endsWith('.webp')) return 'image/webp';
    if (p.endsWith('.json')) return 'application/json';
    if (p.endsWith('.zip')) return 'application/zip';
    return 'application/octet-stream';
  }

  function toBytes(data) {
    if (data instanceof Uint8Array) return data;
    if (data instanceof ArrayBuffer) return new Uint8Array(data);
    return new TextEncoder().encode(String(data ?? ''));
  }

  function ensureToastHost() {
    let el = document.getElementById('df-sim-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'df-sim-toast';
      el.style.cssText = 'position:fixed;left:50%;bottom:88px;transform:translateX(-50%);z-index:9999;background:rgba(21,18,38,0.88);backdrop-filter:blur(16px);color:#fff;padding:9px 16px;border-radius:999px;font-size:12.5px;font-weight:700;opacity:0;pointer-events:none;transition:opacity 0.2s;max-width:86vw;text-align:center;';
      document.body.appendChild(el);
    }
    return el;
  }

  let toastTimer = null;
  function showToast(text) {
    const el = ensureToastHost();
    el.textContent = String(text);
    el.style.opacity = '1';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.style.opacity = '0'; }, 2400);
  }

  function showInPageDialog({ title = 'DocuFlow AI', message = '', kind = 'alert', value = '', placeholder = '', ok = 'OK', cancel = 'Cancel', items = [] }) {
    return new Promise((resolve) => {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'position:fixed;inset:0;z-index:9998;display:flex;align-items:center;justify-content:center;background:rgba(12,10,24,0.48);backdrop-filter:blur(6px);padding:18px;';
      const card = document.createElement('div');
      card.style.cssText = 'width:100%;max-width:360px;background:var(--bg-card-solid,#fff);color:var(--ink,#151226);border-radius:22px;padding:16px;box-shadow:0 20px 50px rgba(0,0,0,0.28);display:flex;flex-direction:column;gap:10px;max-height:78vh;overflow:auto;';

      const h = document.createElement('div');
      h.style.cssText = 'font-weight:800;font-size:16px;';
      h.textContent = title;
      card.appendChild(h);

      if (message) {
        const m = document.createElement('div');
        m.style.cssText = 'font-size:13px;color:var(--ink-muted,#5F5B78);line-height:1.45;';
        m.textContent = message;
        card.appendChild(m);
      }

      const closeWith = (val) => { wrap.remove(); resolve(val); };

      if (kind === 'sheet') {
        items.forEach(it => {
          const b = document.createElement('button');
          b.type = 'button';
          b.style.cssText = 'width:100%;text-align:left;padding:10px 12px;border-radius:12px;background:var(--bg-soft-2,#f2f3f8);font-size:13.5px;font-weight:600;display:flex;gap:8px;align-items:center;';
          b.innerHTML = `<span>${it.icon || '•'}</span><span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${it.label}</span>`;
          b.onclick = () => closeWith(it.id);
          card.appendChild(b);
        });
        const cb = document.createElement('button');
        cb.type = 'button';
        cb.className = 'pill-btn';
        cb.textContent = 'Close';
        cb.onclick = () => closeWith(null);
        card.appendChild(cb);
      } else {
        let inp = null;
        if (kind === 'prompt') {
          inp = document.createElement('input');
          inp.className = 'text-input';
          inp.value = value || '';
          inp.placeholder = placeholder || '';
          card.appendChild(inp);
          setTimeout(() => inp.focus(), 40);
        }
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;justify-content:flex-end;gap:8px;margin-top:4px;';
        if (kind !== 'alert') {
          const cBtn = document.createElement('button');
          cBtn.type = 'button'; cBtn.className = 'pill-btn'; cBtn.textContent = cancel;
          cBtn.onclick = () => closeWith(kind === 'prompt' ? null : false);
          row.appendChild(cBtn);
        }
        const oBtn = document.createElement('button');
        oBtn.type = 'button'; oBtn.className = 'pill-btn primary'; oBtn.textContent = ok;
        oBtn.onclick = () => closeWith(kind === 'prompt' ? inp.value : kind === 'confirm' ? true : undefined);
        row.appendChild(oBtn);
        card.appendChild(row);
      }

      wrap.onclick = (e) => { if (e.target === wrap) closeWith(kind === 'confirm' ? false : kind === 'alert' ? undefined : null); };
      wrap.appendChild(card);
      document.body.appendChild(wrap);
    });
  }

  window.AntiGem = {
    sdk: 1,
    app: { id: 'com.krushna.docuflow', name: 'DocuFlow AI', version: '1.1.0', origin: location.origin },
    page: { id: 'preview', path: 'preview.html', params: {}, root: true, background: false },
    ready: Promise.resolve(),
    theme: { dark: false, colors: {}, appColor: '#7C5DFA' },
    on() {},
    off() {},
    onBack(fn) {
      if (typeof fn === 'function') backHandlers.push(fn);
      return () => {
        const idx = backHandlers.indexOf(fn);
        if (idx >= 0) backHandlers.splice(idx, 1);
      };
    },
    reload() { location.reload(); },
    storage: {
      get(key, fallback) {
        if (key === 'seeded_v1' && !vfs.has('data/vault_index.json')) return false;
        try {
          const raw = localStorage.getItem(STORAGE_PREFIX + key);
          return raw === null ? fallback : JSON.parse(raw);
        } catch (_) { return fallback; }
      },
      set(key, val) {
        try { localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(val)); } catch (_) {}
      },
      remove(key) {
        try { localStorage.removeItem(STORAGE_PREFIX + key); } catch (_) {}
      },
      keys() { return Object.keys(localStorage).filter(k => k.startsWith(STORAGE_PREFIX)).map(k => k.slice(STORAGE_PREFIX.length)); },
      clear() { this.keys().forEach(k => this.remove(k)); }
    },
    fs: {
      async mkdir() {},
      async exists(path) { return vfs.has(path); },
      async read(path, opts = {}) {
        const entry = vfs.get(path);
        if (!entry) throw new Error('File not found: ' + path);
        if (opts.encoding === 'base64') {
          let bin = '';
          entry.bytes.forEach(b => { bin += String.fromCharCode(b); });
          return btoa(bin);
        }
        return new TextDecoder().decode(entry.bytes);
      },
      async readJSON(path) {
        return JSON.parse(await this.read(path));
      },
      async write(path, data) {
        const bytes = toBytes(data);
        const type = mimeFor(path);
        if (path.startsWith('/sdcard/Download/')) {
          const fname = path.split('/').pop() || 'docuflow_export.pdf';
          if (window.AndroidBridge?.saveDownload) {
            window.AndroidBridge.saveDownload(fname, u8ToB64(bytes), type);
            return;
          }
          const dlUrl = URL.createObjectURL(new Blob([bytes], { type }));
          const a = document.createElement('a');
          a.href = dlUrl; a.download = fname;
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(dlUrl), 3000);
          return;
        }
        const old = vfs.get(path);
        if (old?.url) URL.revokeObjectURL(old.url);
        const url = URL.createObjectURL(new Blob([bytes], { type }));
        vfs.set(path, { bytes, type, url });
      },
      async writeJSON(path, value) {
        await this.write(path, JSON.stringify(value, null, 2));
      },
      async move(from, to) {
        const entry = vfs.get(from);
        if (!entry) return;
        vfs.set(to, entry);
        vfs.delete(from);
      },
      async delete(path) {
        const entry = vfs.get(path);
        if (entry?.url) URL.revokeObjectURL(entry.url);
        vfs.delete(path);
      },
      url(path) {
        return vfs.get(path)?.url || '';
      },
      async list() { return []; },
      async pick({ accept = '*/*', multiple = false } = {}) {
        return new Promise((resolve) => {
          const inp = document.createElement('input');
          inp.type = 'file';
          inp.accept = accept;
          inp.multiple = !!multiple;
          inp.onchange = async () => {
            const out = [];
            for (const f of Array.from(inp.files || [])) {
              const p = `data/imports/${Date.now()}_${f.name}`;
              const bytes = new Uint8Array(await f.arrayBuffer());
              await window.AntiGem.fs.write(p, bytes);
              out.push({ name: f.name, path: p, size: bytes.byteLength, type: f.type || mimeFor(f.name) });
            }
            resolve(out);
          };
          inp.oncancel = () => resolve([]);
          inp.click();
        });
      },
      async pickFolder() { showToast('Folder picker is available in full Mini App mode'); return null; }
    },
    permissions: {
      query() { return 'granted'; },
      async request() { return 'granted'; }
    },
    ui: {
      toast: showToast,
      statusBar() {},
      alert(x) { const o = typeof x === 'string' ? { message: x } : x; return showInPageDialog({ ...o, kind: 'alert' }); },
      confirm(x) { const o = typeof x === 'string' ? { message: x } : x; return showInPageDialog({ ...o, kind: 'confirm' }); },
      prompt(x) { const o = typeof x === 'string' ? { message: x } : x; return showInPageDialog({ ...o, kind: 'prompt' }); },
      sheet(o) { return showInPageDialog({ ...o, kind: 'sheet' }); }
    },
    device: {
      haptic() {},
      async copy(t) { try { await navigator.clipboard?.writeText(t); } catch (_) {} },
      async paste() { try { return await navigator.clipboard?.readText() || ''; } catch (_) { return ''; } },
      async share(o) {
        if (window.AndroidBridge?.shareText) {
          window.AndroidBridge.shareText(o?.title || 'DocuFlow AI', [o?.text, o?.url].filter(Boolean).join('\n'));
          return;
        }
        if (navigator.share) { try { await navigator.share(o); return; } catch (_) {} }
        showToast('Share works in mobile browser / AntiGem Mini App');
      },
      async openUrl(u) {
        if (window.AndroidBridge?.openExternalUrl) {
          window.AndroidBridge.openExternalUrl(u);
          return;
        }
        try { window.open(u, '_blank', 'noopener'); } catch (_) { showToast('Link: ' + u); }
      }
    },
    intent: {
      current: null,
      async send(opts = {}) {
        if (opts.path && vfs.has(opts.path)) {
          const entry = vfs.get(opts.path);
          const fname = opts.path.split('/').pop() || 'document.pdf';
          if (window.AndroidBridge?.shareFile) {
            window.AndroidBridge.shareFile(fname, u8ToB64(entry.bytes), entry.type);
            return { to: 'android' };
          }
          const file = new File([entry.bytes], fname, { type: entry.type });
          if (navigator.canShare?.({ files: [file] })) {
            await navigator.share({ files: [file], title: opts.title || fname });
            return { to: 'web-share' };
          }
        }
        showToast('Use Save to Downloads to export this file');
        return null;
      }
    }
  };
})();
