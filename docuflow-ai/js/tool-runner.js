import { AG, state, saveFavorites, pushRecentTool, formatBytes, escapeHtml } from './state.js';
import { readFileBytes, saveBytesToVault, exportToDownloads, extractPdfTextPages, renderPdfPageToCanvas, guessKind } from './vault.js';
import { textToPdfBytes } from './pdf-engine.js';

export function initToolRunner(callbacks) {
  const overlay = document.getElementById('overlay-tool');
  const body = document.getElementById('tool-body');
  const titleEl = document.getElementById('tool-header-title');
  const badgeEl = document.getElementById('tool-header-badge');
  const starBtn = document.getElementById('tool-btn-star');

  let currentTool = null;
  let toolCtx = null;

  function open(tool, preselectedDoc = null) {
    currentTool = tool;
    pushRecentTool(tool.id);
    titleEl.textContent = tool.title;
    badgeEl.textContent = `#${tool.num} • ${tool.category}`;
    syncStar();

    toolCtx = {
      pdf: null,
      pdfs: [],
      pdfB: null,
      image: null,
      images: [],
      file: null,
      files: [],
      zip: null,
      text: '',
      params: {},
      signatureDataUrl: state.signatures[0] || '',
      canvasOverlayDataUrl: '',
      canvasPageNum: 1
    };

    for (const p of tool.params || []) {
      if (p.default !== undefined) toolCtx.params[p.key] = p.default;
    }

    if (preselectedDoc) {
      preloadDoc(preselectedDoc);
    }

    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
    render();
  }

  async function preloadDoc(doc) {
    try {
      const bytes = await readFileBytes(doc.path);
      if (doc.kind === 'pdf') {
        const item = { name: doc.name, bytes, doc };
        if (currentTool.input === 'pdf' || currentTool.input === 'pdf_pair') toolCtx.pdf = item;
        else if (currentTool.input === 'pdfs') toolCtx.pdfs.push(item);
        else if (currentTool.input === 'file') toolCtx.file = item;
        else if (currentTool.input === 'files') toolCtx.files.push(item);
      } else if (doc.kind === 'image') {
        const mime = doc.name.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
        const item = { name: doc.name, bytes, mime, doc };
        if (currentTool.input === 'image') toolCtx.image = item;
        else if (currentTool.input === 'images') toolCtx.images.push(item);
        else if (currentTool.input === 'file') toolCtx.file = item;
        else if (currentTool.input === 'files') toolCtx.files.push(item);
      } else {
        const item = { name: doc.name, bytes, doc };
        if (currentTool.input === 'file') toolCtx.file = item;
        else if (currentTool.input === 'files') toolCtx.files.push(item);
        else if (currentTool.input === 'zip') toolCtx.zip = item;
      }
      render();
    } catch (_) {}
  }

  function close() {
    if (overlay.contains(document.activeElement)) document.activeElement.blur();
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
  }

  function syncStar() {
    const isFav = state.favorites.has(currentTool.id);
    starBtn.textContent = isFav ? '★' : '☆';
    starBtn.classList.toggle('is-active', isFav);
  }

  starBtn.onclick = () => {
    if (!currentTool) return;
    if (state.favorites.has(currentTool.id)) state.favorites.delete(currentTool.id);
    else state.favorites.add(currentTool.id);
    saveFavorites();
    syncStar();
    AG.device.haptic('selection');
    callbacks.onFavoritesChanged();
  };

  document.getElementById('tool-btn-back').onclick = () => callbacks.onRequestClose();

  function render() {
    if (!currentTool) return;
    const t = currentTool;
    body.innerHTML = '';

    // Description Card
    const intro = document.createElement('div');
    intro.className = 'tool-panel';
    intro.innerHTML = `
      <div style="display:flex;align-items:center;gap:10px;">
        <div class="tool-ico" style="background:${t.tint}">${t.icon}</div>
        <div>
          <div style="font-weight:800;font-size:14.5px">${escapeHtml(t.title)}</div>
          <div style="font-size:12px;color:var(--ink-muted)">${escapeHtml(t.desc)}</div>
        </div>
      </div>`;
    body.appendChild(intro);

    // Input Picker Card
    if (t.input !== 'none') {
      body.appendChild(buildInputPanel(t));
    }

    // Parameters Card
    if (t.params?.length) {
      body.appendChild(buildParamsPanel(t));
    }

    // Run Button
    const runBtn = document.createElement('button');
    runBtn.type = 'button';
    runBtn.className = 'btn-full';
    runBtn.textContent = `Run ${t.title}`;
    const resultHost = document.createElement('div');

    runBtn.onclick = async () => {
      try {
        validateInputs(t);
        runBtn.disabled = true;
        runBtn.textContent = 'Processing on device...';
        resultHost.innerHTML = '';
        const res = await t.run({
          ...toolCtx,
          progress: (m) => { runBtn.textContent = m; }
        });
        AG.device.haptic('success');
        renderResult(resultHost, res);
      } catch (err) {
        AG.device.haptic('error');
        resultHost.innerHTML = `<div class="tool-panel" style="border-color:var(--danger);color:var(--danger);font-size:13px;">⚠️ ${escapeHtml(err.message || String(err))}</div>`;
      } finally {
        runBtn.disabled = false;
        runBtn.textContent = `Run ${t.title}`;
      }
    };

    body.appendChild(runBtn);
    body.appendChild(resultHost);
  }

  function validateInputs(t) {
    if (t.input === 'pdf' && !toolCtx.pdf) throw new Error('Please choose a PDF file first.');
    if (t.input === 'pdfs' && toolCtx.pdfs.length < 2) throw new Error('Please choose at least 2 PDF files.');
    if (t.input === 'pdf_pair' && (!toolCtx.pdf || !toolCtx.pdfB)) throw new Error('Please select both PDF A and PDF B.');
    if (t.input === 'image' && !toolCtx.image) throw new Error('Please choose an image first.');
    if (t.input === 'images' && !toolCtx.images.length) throw new Error('Please add at least 1 image.');
    if (t.input === 'file' && !toolCtx.file) throw new Error('Please choose a file first.');
    if (t.input === 'files' && !toolCtx.files.length) throw new Error('Please add at least 1 file.');
    if (t.input === 'zip' && !toolCtx.zip) throw new Error('Please select a .zip archive first.');
  }

  function buildInputPanel(t) {
    const panel = document.createElement('div');
    panel.className = 'tool-panel';

    if (t.input === 'text') {
      panel.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span class="field-label" style="margin:0">Input Text / Data</span>
          <div style="display:flex;gap:6px;">
            <button type="button" class="pill-btn" id="tr-paste">Paste</button>
            <button type="button" class="pill-btn" id="tr-from-pdf">From PDF</button>
          </div>
        </div>
        <textarea class="textarea-input" id="tr-textarea" placeholder="Type or paste content here...">${escapeHtml(toolCtx.text)}</textarea>`;
      const ta = panel.querySelector('#tr-textarea');
      ta.oninput = () => { toolCtx.text = ta.value; };
      panel.querySelector('#tr-paste').onclick = async () => {
        try {
          if (AG.permissions.query('clipboard') !== 'granted') await AG.permissions.request('clipboard');
          const txt = await AG.device.paste();
          if (txt) { ta.value = txt; toolCtx.text = txt; }
        } catch (e) { AG.ui.toast(e.message || 'Paste failed'); }
      };
      panel.querySelector('#tr-from-pdf').onclick = async () => {
        const picked = await pickSingleFromVaultOrDevice('application/pdf', 'pdf');
        if (!picked) return;
        const pages = await extractPdfTextPages(picked.bytes);
        const txt = pages.map(p => p.text).join('\n\n').trim();
        ta.value = txt; toolCtx.text = txt;
      };
      return panel;
    }

    const acceptMap = {
      pdf: 'application/pdf', pdfs: 'application/pdf', pdf_pair: 'application/pdf',
      image: 'image/*', images: 'image/*', zip: 'application/zip', file: '*/*', files: '*/*'
    };
    const accept = acceptMap[t.input] || '*/*';
    const isMulti = ['pdfs', 'images', 'files'].includes(t.input);

    if (t.input === 'pdf_pair') {
      panel.appendChild(createSingleFilePickerRow('PDF A (Base)', 'application/pdf', 'pdf', toolCtx.pdf, (it) => { toolCtx.pdf = it; render(); }));
      panel.appendChild(createSingleFilePickerRow('PDF B (Second)', 'application/pdf', 'pdf', toolCtx.pdfB, (it) => { toolCtx.pdfB = it; render(); }));
      return panel;
    }

    if (!isMulti) {
      const targetKey = t.input; // pdf | image | zip | file
      panel.appendChild(createSingleFilePickerRow(`Select ${t.input.toUpperCase()}`, accept, t.input, toolCtx[targetKey], (it) => {
        toolCtx[targetKey] = it;
        render();
      }));
      return panel;
    }

    // Multi-file list
    const listKey = t.input; // pdfs | images | files
    const items = toolCtx[listKey];
    const head = document.createElement('div');
    head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;';
    head.innerHTML = `<span class="field-label" style="margin:0">Selected (${items.length})</span>`;
    const btns = document.createElement('div');
    btns.style.cssText = 'display:flex;gap:6px;';
    const btnVault = document.createElement('button');
    btnVault.type = 'button'; btnVault.className = 'pill-btn'; btnVault.textContent = '+ From Vault';
    btnVault.onclick = async () => {
      const picked = await pickFromVaultSheet(t.input === 'pdfs' ? 'pdf' : t.input === 'images' ? 'image' : 'all');
      if (picked) { items.push(picked); render(); }
    };
    const btnPhone = document.createElement('button');
    btnPhone.type = 'button'; btnPhone.className = 'pill-btn primary'; btnPhone.textContent = '+ Phone Picker';
    btnPhone.onclick = async () => {
      const files = await AG.fs.pick({ accept, multiple: true });
      for (const f of files) {
        const bytes = await readFileBytes(f.path);
        items.push({ name: f.name, bytes, mime: f.type || (t.input === 'images' ? 'image/jpeg' : 'application/pdf') });
      }
      render();
    };
    btns.append(btnVault, btnPhone);
    head.appendChild(btns);
    panel.appendChild(head);

    if (items.length) {
      const ul = document.createElement('div');
      ul.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
      items.forEach((it, idx) => {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;align-items:center;gap:8px;padding:7px 10px;background:var(--bg-page);border-radius:10px;font-size:12.5px;';
        row.innerHTML = `<span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${idx + 1}. ${escapeHtml(it.name)} (${formatBytes(it.bytes.byteLength)})</span>`;
        const rm = document.createElement('button');
        rm.type = 'button'; rm.textContent = '✕'; rm.style.color = 'var(--danger)';
        rm.onclick = () => { items.splice(idx, 1); render(); };
        row.appendChild(rm);
        ul.appendChild(row);
      });
      panel.appendChild(ul);
    }
    return panel;
  }

  function createSingleFilePickerRow(label, accept, kindFilter, currentVal, onPick) {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;flex-direction:column;gap:8px;';
    wrap.innerHTML = `<div class="field-label" style="margin:0">${label}</div>`;
    if (currentVal) {
      const badge = document.createElement('div');
      badge.style.cssText = 'padding:8px 12px;border-radius:12px;background:var(--bg-soft);font-size:12.5px;font-weight:700;display:flex;justify-content:space-between;align-items:center;';
      badge.innerHTML = `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">📎 ${escapeHtml(currentVal.name)} (${formatBytes(currentVal.bytes.byteLength)})</span>`;
      const clr = document.createElement('button');
      clr.type = 'button'; clr.textContent = 'Change'; clr.style.color = 'var(--primary)';
      clr.onclick = () => onPick(null);
      badge.appendChild(clr);
      wrap.appendChild(badge);
    }
    const row = document.createElement('div');
    row.className = 'btn-row';
    const b1 = document.createElement('button');
    b1.type = 'button'; b1.className = 'pill-btn'; b1.textContent = 'Choose from My Files';
    b1.onclick = async () => {
      const p = await pickFromVaultSheet(kindFilter);
      if (p) onPick(p);
    };
    const b2 = document.createElement('button');
    b2.type = 'button'; b2.className = 'pill-btn primary'; b2.textContent = 'Pick from Phone';
    b2.onclick = async () => {
      const picked = await pickSingleFromVaultOrDevice(accept, kindFilter);
      if (picked) onPick(picked);
    };
    row.append(b1, b2);
    wrap.appendChild(row);
    return wrap;
  }

  async function pickFromVaultSheet(kindFilter) {
    const docs = state.docs.filter(d => kindFilter === 'all' || kindFilter === 'file' || d.kind === kindFilter);
    if (!docs.length) {
      AG.ui.toast(`No ${kindFilter} files in My Files yet — use Pick from Phone`);
      return null;
    }
    const chosenId = await AG.ui.sheet({
      title: 'Choose from My Files',
      items: docs.slice(0, 20).map(d => ({
        id: d.id,
        label: `${d.name} (${formatBytes(d.size)})`,
        icon: d.kind === 'pdf' ? '📄' : d.kind === 'image' ? '🖼️' : '📦'
      }))
    });
    if (!chosenId) return null;
    const doc = docs.find(d => d.id === chosenId);
    const bytes = await readFileBytes(doc.path);
    return { name: doc.name, bytes, mime: doc.kind === 'image' ? (doc.name.endsWith('.png') ? 'image/png' : 'image/jpeg') : 'application/pdf', doc };
  }

  async function pickSingleFromVaultOrDevice(accept, kindFilter) {
    const picked = await AG.fs.pick({ accept, multiple: false });
    if (!picked.length) return null;
    const f = picked[0];
    const bytes = await readFileBytes(f.path);
    const kind = guessKind(f.name, f.type);
    const doc = await saveBytesToVault(f.name, bytes, { kind }, false);
    callbacks.onVaultChanged();
    return { name: f.name, bytes, mime: f.type || (kind === 'image' ? 'image/jpeg' : 'application/pdf'), doc };
  }

  function buildParamsPanel(t) {
    const panel = document.createElement('div');
    panel.className = 'tool-panel';

    for (const p of t.params) {
      const group = document.createElement('div');
      if (p.type === 'signature_pad') {
        group.appendChild(buildSignaturePad(p.label));
      } else if (p.type === 'page_canvas') {
        group.appendChild(buildPageCanvas(p.label, p.mode));
      } else if (p.type === 'checkbox') {
        group.innerHTML = `
          <label style="display:flex;align-items:center;justify-content:space-between;font-size:13px;font-weight:700;">
            <span>${escapeHtml(p.label)}</span>
            <input type="checkbox" ${toolCtx.params[p.key] ? 'checked' : ''}>
          </label>`;
        const cb = group.querySelector('input');
        cb.onchange = () => { toolCtx.params[p.key] = cb.checked; };
      } else if (p.type === 'select') {
        group.innerHTML = `<label class="field-label">${escapeHtml(p.label)}</label>
          <select class="select-input">${p.options.map(o => `<option value="${escapeHtml(o.value)}" ${toolCtx.params[p.key] === o.value ? 'selected' : ''}>${escapeHtml(o.label)}</option>`).join('')}</select>`;
        const sel = group.querySelector('select');
        sel.onchange = () => { toolCtx.params[p.key] = sel.value; };
      } else if (p.type === 'textarea') {
        group.innerHTML = `<label class="field-label">${escapeHtml(p.label)}</label>
          <textarea class="textarea-input">${escapeHtml(toolCtx.params[p.key] ?? '')}</textarea>`;
        const ta = group.querySelector('textarea');
        ta.oninput = () => { toolCtx.params[p.key] = ta.value; };
      } else if (p.type === 'range') {
        group.innerHTML = `<label class="field-label">${escapeHtml(p.label)}: <strong id="rv-${p.key}">${toolCtx.params[p.key]}</strong></label>
          <input type="range" style="width:100%" min="${p.min}" max="${p.max}" step="${p.step || 1}" value="${toolCtx.params[p.key]}">`;
        const rng = group.querySelector('input');
        const lbl = group.querySelector(`#rv-${p.key}`);
        rng.oninput = () => { toolCtx.params[p.key] = Number(rng.value); lbl.textContent = rng.value; };
      } else {
        const typ = p.type === 'number' ? 'number' : p.type === 'color' ? 'color' : 'text';
        group.innerHTML = `<label class="field-label">${escapeHtml(p.label)}</label>
          <input class="text-input" type="${typ}" value="${escapeHtml(toolCtx.params[p.key] ?? '')}" ${p.min !== undefined ? `min="${p.min}"` : ''} ${p.max !== undefined ? `max="${p.max}"` : ''}>`;
        const inp = group.querySelector('input');
        inp.oninput = () => { toolCtx.params[p.key] = typ === 'number' ? Number(inp.value) : inp.value; };
      }
      panel.appendChild(group);
    }
    return panel;
  }

  function buildSignaturePad(label) {
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <span class="field-label" style="margin:0">${escapeHtml(label)}</span>
        <div style="display:flex;gap:6px;">
          <button type="button" class="pill-btn" id="sig-ink">Ink: Black</button>
          <button type="button" class="pill-btn" id="sig-clear">Clear</button>
        </div>
      </div>
      <canvas class="canvas-box" id="sig-canvas" width="560" height="220"></canvas>`;

    const cv = wrap.querySelector('#sig-canvas');
    const ctx = cv.getContext('2d');
    let ink = '#111111';
    let drawing = false;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = ink;

    const getPos = (e) => {
      const r = cv.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * cv.width, y: ((e.clientY - r.top) / r.height) * cv.height };
    };
    cv.onpointerdown = (e) => {
      drawing = true;
      cv.setPointerCapture(e.pointerId);
      const p = getPos(e);
      ctx.beginPath(); ctx.moveTo(p.x, p.y);
    };
    cv.onpointermove = (e) => {
      if (!drawing) return;
      const p = getPos(e);
      ctx.lineTo(p.x, p.y); ctx.stroke();
    };
    cv.onpointerup = () => {
      drawing = false;
      toolCtx.signatureDataUrl = cv.toDataURL('image/png');
    };
    wrap.querySelector('#sig-clear').onclick = () => {
      ctx.clearRect(0, 0, cv.width, cv.height);
      toolCtx.signatureDataUrl = '';
    };
    wrap.querySelector('#sig-ink').onclick = (e) => {
      ink = ink === '#111111' ? '#1D4ED8' : '#111111';
      ctx.strokeStyle = ink;
      e.target.textContent = ink === '#111111' ? 'Ink: Black' : 'Ink: Blue';
    };
    return wrap;
  }

  function buildPageCanvas(label, mode) {
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <span class="field-label" style="margin:0">${escapeHtml(label)}</span>
        <button type="button" class="pill-btn" id="pc-clear">Clear</button>
      </div>
      <div style="position:relative;width:100%;border:1px solid var(--border);border-radius:12px;overflow:hidden;background:#fff;">
        <canvas id="pc-bg" style="width:100%;display:block;"></canvas>
        <canvas id="pc-draw" style="position:absolute;inset:0;width:100%;height:100%;touch-action:none;"></canvas>
      </div>`;

    const bg = wrap.querySelector('#pc-bg');
    const draw = wrap.querySelector('#pc-draw');
    const dCtx = draw.getContext('2d');

    if (toolCtx.pdf) {
      renderPdfPageToCanvas(toolCtx.pdf.bytes, toolCtx.canvasPageNum || 1, 1.1).then(({ canvas }) => {
        bg.width = canvas.width; bg.height = canvas.height;
        draw.width = canvas.width; draw.height = canvas.height;
        bg.getContext('2d').drawImage(canvas, 0, 0);
      }).catch(() => {});
    } else {
      bg.width = 520; bg.height = 360; draw.width = 520; draw.height = 360;
      const bCtx = bg.getContext('2d');
      bCtx.fillStyle = '#F8F7FC'; bCtx.fillRect(0, 0, 520, 360);
      bCtx.fillStyle = '#6C6982'; bCtx.font = '16px sans-serif';
      bCtx.fillText('Select a PDF above to preview page here', 110, 180);
    }

    let active = false;
    let start = null;
    const pos = (e) => {
      const r = draw.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * draw.width, y: ((e.clientY - r.top) / r.height) * draw.height };
    };
    draw.onpointerdown = (e) => {
      active = true; draw.setPointerCapture(e.pointerId);
      start = pos(e);
      if (mode === 'annotate') {
        dCtx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
        dCtx.lineWidth = 18; dCtx.lineCap = 'round';
        dCtx.beginPath(); dCtx.moveTo(start.x, start.y);
      }
    };
    draw.onpointermove = (e) => {
      if (!active || mode !== 'annotate') return;
      const p = pos(e);
      dCtx.lineTo(p.x, p.y); dCtx.stroke();
    };
    draw.onpointerup = (e) => {
      if (!active) return;
      active = false;
      if (mode === 'redact' && start) {
        const end = pos(e);
        dCtx.fillStyle = '#000000';
        dCtx.fillRect(
          Math.min(start.x, end.x), Math.min(start.y, end.y),
          Math.max(24, Math.abs(end.x - start.x)), Math.max(18, Math.abs(end.y - start.y))
        );
      }
      toolCtx.canvasOverlayDataUrl = draw.toDataURL('image/png');
    };
    wrap.querySelector('#pc-clear').onclick = () => {
      dCtx.clearRect(0, 0, draw.width, draw.height);
      toolCtx.canvasOverlayDataUrl = '';
    };
    return wrap;
  }

  async function renderResult(host, res) {
    const box = document.createElement('div');
    box.className = 'result-box';

    if (res.kind === 'text') {
      box.innerHTML = `
        <div style="font-weight:800;font-size:14px;">✅ Result Ready ${res.stats ? `• ${escapeHtml(res.stats)}` : ''}</div>
        <pre class="result-text-pre">${escapeHtml(res.text)}</pre>
        <div class="btn-row">
          <button class="pill-btn primary" id="res-copy" type="button">Copy</button>
          <button class="pill-btn" id="res-save-txt" type="button">Save .txt</button>
          <button class="pill-btn" id="res-save-pdf" type="button">Save as PDF</button>
        </div>`;
      box.querySelector('#res-copy').onclick = async () => {
        await AG.device.copy(res.text);
        AG.ui.toast('Copied to clipboard');
      };
      box.querySelector('#res-save-txt').onclick = async () => {
        const doc = await saveBytesToVault(res.name || `result_${Date.now()}.txt`, res.text, { kind: 'file', category: 'Exports' });
        callbacks.onVaultChanged();
        AG.ui.toast(`Saved ${doc.name}`);
      };
      box.querySelector('#res-save-pdf').onclick = async () => {
        const pdfB = textToPdfBytes(currentTool.title, res.text);
        const doc = await saveBytesToVault(`${currentTool.id}_${Date.now()}.pdf`, pdfB, { kind: 'pdf', category: 'Exports' });
        callbacks.onVaultChanged();
        AG.ui.toast(`Saved ${doc.name}`);
      };
      host.appendChild(box);
      return;
    }

    // Auto-save generated file/image to My Files vault right away!
    const savedDoc = await saveBytesToVault(res.name, res.bytes, {
      kind: res.kind === 'image' ? 'image' : undefined,
      category: 'Exports'
    });
    callbacks.onVaultChanged();

    box.innerHTML = `
      <div style="font-weight:800;font-size:14px;">✅ Saved to My Files: ${escapeHtml(savedDoc.name)}</div>
      <div style="font-size:12px;color:var(--ink-muted)">Size: ${formatBytes(savedDoc.size)} ${res.stats ? `• ${escapeHtml(res.stats)}` : ''}</div>
      ${res.dataUrl ? `<img class="result-preview-img" src="${res.dataUrl}" alt="Preview">` : ''}
      <div class="btn-row">
        ${savedDoc.kind === 'pdf' ? `<button class="pill-btn primary" id="res-open-reader" type="button">Open Reader</button>` : ''}
        <button class="pill-btn" id="res-dl" type="button">Save to Downloads</button>
        <button class="pill-btn" id="res-share" type="button">Share</button>
      </div>`;

    const rBtn = box.querySelector('#res-open-reader');
    if (rBtn) rBtn.onclick = () => callbacks.onOpenReader(savedDoc);

    box.querySelector('#res-dl').onclick = async () => {
      try {
        const out = await exportToDownloads(savedDoc.name, res.bytes);
        AG.ui.toast(`Saved to ${out}`);
      } catch (e) { AG.ui.toast(e.message); }
    };
    box.querySelector('#res-share').onclick = async () => {
      try {
        await AG.intent.send({ action: 'share', path: savedDoc.path, title: savedDoc.name });
      } catch (e) { AG.ui.toast(e.message || 'Share cancelled'); }
    };
    host.appendChild(box);
  }

  return { open, close, isOpen: () => overlay.classList.contains('is-open') };
}
