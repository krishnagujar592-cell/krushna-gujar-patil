import { AG, state, setReadingProgress } from './state.js';
import { readFileBytes, extractPdfTextPages, renderPdfPageToCanvas } from './vault.js';
import { askAiAssistant, splitSentences } from './google-ai.js';

let currentDoc = null;
let sentences = [];
let activeIdx = 0;
let isPlaying = false;
let speed = 1.0;
let viewMode = 'text'; // 'text' | 'pages'
let fullText = '';
let fallbackTimer = null;
let currentBytes = null;

const SPEEDS = [0.75, 1.0, 1.25, 1.5, 2.0];

export function initReader(callbacks) {
  const overlay = document.getElementById('overlay-reader');
  const textView = document.getElementById('reader-text-view');
  const pagesView = document.getElementById('reader-pages-view');
  const aiBanner = document.getElementById('reader-ai-banner');
  const aiBannerText = document.getElementById('reader-ai-banner-text');
  const playBtn = document.getElementById('reader-btn-play');
  const speedBtn = document.getElementById('reader-btn-speed');

  buildWaveform();

  async function open(doc, opts = {}) {
    stopSpeech();
    currentDoc = doc;
    viewMode = opts.mode || 'text';
    activeIdx = 0;
    document.getElementById('reader-title').textContent = doc.name;
    aiBanner.classList.add('is-hidden');
    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');

    textView.innerHTML = '<div style="padding:20px;color:var(--ink-muted)">Extracting document text...</div>';
    pagesView.innerHTML = '';

    try {
      currentBytes = await readFileBytes(doc.path);
      if (doc.kind === 'image') {
        sentences = ['This is an image file. Open AI Vision OCR or Image Tools to process or extract text.'];
        fullText = sentences[0];
        viewMode = 'pages';
        pagesView.innerHTML = `<img class="reader-page-img" src="${AG.fs.url(doc.path)}" alt="${doc.name}">`;
      } else {
        const pages = await extractPdfTextPages(currentBytes);
        fullText = pages.map(p => p.text).filter(Boolean).join('\n\n');
        sentences = splitSentences(fullText);
        if (!sentences.length) {
          sentences = [`${doc.name} appears to be a scanned image PDF (${pages.length} pages). Switch to Page View or run AI Image OCR.`];
          viewMode = 'pages';
        }
      }
      renderTextSentences();
      const savedProg = state.readingProgress[doc.id];
      if (savedProg && savedProg.idx < sentences.length) activeIdx = savedProg.idx;
      setReadingProgress(doc.id, activeIdx, sentences.length);
      highlightActive();
      await syncViewMode();
      updatePlayerMeta();
      if (opts.autoPlay) togglePlay();
      if (opts.autoSummary) generateSummaryBanner();
    } catch (e) {
      textView.innerHTML = `<div style="padding:16px;color:var(--danger)">Failed to load document: ${e.message}</div>`;
    }
  }

  function close() {
    stopSpeech();
    if (overlay.contains(document.activeElement)) document.activeElement.blur();
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
    callbacks.onProgress?.();
  }

  async function syncViewMode() {
    const modeBtn = document.getElementById('reader-btn-mode');
    if (viewMode === 'pages') {
      textView.classList.add('is-hidden');
      pagesView.classList.remove('is-hidden');
      modeBtn.textContent = '📝';
      if (!pagesView.childElementCount && currentBytes && currentDoc?.kind === 'pdf') {
        pagesView.innerHTML = '<div style="padding:16px;color:var(--ink-muted)">Rendering PDF pages...</div>';
        const pdf = await window.pdfjsLib.getDocument({ data: currentBytes.slice() }).promise;
        pagesView.innerHTML = '';
        const limit = Math.min(pdf.numPages, 15);
        for (let i = 1; i <= limit; i++) {
          const { canvas } = await renderPdfPageToCanvas(currentBytes, i, 1.35);
          const img = document.createElement('img');
          img.className = 'reader-page-img';
          img.src = canvas.toDataURL('image/jpeg', 0.88);
          img.alt = `Page ${i}`;
          pagesView.appendChild(img);
        }
        if (pdf.numPages > limit) {
          const note = document.createElement('div');
          note.className = 'page-sub';
          note.textContent = `Showing first ${limit} of ${pdf.numPages} pages`;
          pagesView.appendChild(note);
        }
      }
    } else {
      pagesView.classList.add('is-hidden');
      textView.classList.remove('is-hidden');
      modeBtn.textContent = '📄';
    }
  }

  function renderTextSentences() {
    textView.innerHTML = sentences.map((s, idx) =>
      `<span class="reader-sentence ${idx === activeIdx ? 'is-speaking' : ''}" data-sidx="${idx}">${escapeText(s)} </span>`
    ).join('');
    textView.querySelectorAll('.reader-sentence').forEach(el => {
      el.onclick = () => {
        activeIdx = Number(el.dataset.sidx);
        highlightActive();
        if (isPlaying) speakCurrent();
      };
    });
  }

  function highlightActive() {
    if (currentDoc) setReadingProgress(currentDoc.id, activeIdx, sentences.length);
    textView.querySelectorAll('.reader-sentence').forEach((el, idx) => {
      el.classList.toggle('is-speaking', idx === activeIdx);
      if (idx === activeIdx && isPlaying) {
        el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
    });
    updatePlayerMeta();
  }

  function buildWaveform() {
    const row = document.getElementById('reader-waveform');
    const heights = [30,55,40,75,90,45,65,85,50,35,80,95,60,40,70,88,50,65,92,45,75,60,35,80,55,70,40,85,50,65,45,75];
    row.innerHTML = heights.map((h, i) => `<div class="wave-bar" data-w="${i}" style="height:${h}%"></div>`).join('');
  }

  function updatePlayerMeta() {
    const ratio = sentences.length ? (activeIdx + 1) / sentences.length : 0;
    const totalWords = fullText.split(/\s+/).filter(Boolean).length || 20;
    const totalSec = Math.max(10, Math.round((totalWords / (165 * speed)) * 60));
    const curSec = Math.round(totalSec * ratio);
    document.getElementById('reader-time-cur').textContent = fmtSec(curSec);
    document.getElementById('reader-time-total').textContent = fmtSec(totalSec);

    const bars = document.querySelectorAll('#reader-waveform .wave-bar');
    const playedCount = Math.round(ratio * bars.length);
    bars.forEach((b, i) => b.classList.toggle('is-played', i < playedCount));
  }

  function togglePlay() {
    if (isPlaying) stopSpeech();
    else {
      isPlaying = true;
      playBtn.textContent = '⏸';
      speakCurrent();
    }
  }

  function stopSpeech() {
    isPlaying = false;
    playBtn.textContent = '▶';
    clearTimeout(fallbackTimer);
    try { window.speechSynthesis?.cancel(); } catch (_) {}
  }

  function speakCurrent() {
    clearTimeout(fallbackTimer);
    if (!isPlaying || activeIdx >= sentences.length) {
      stopSpeech();
      return;
    }
    highlightActive();
    const text = sentences[activeIdx];
    const hasSynth = typeof window.speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance !== 'undefined';

    if (hasSynth) {
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.rate = speed;
        let ended = false;
        u.onend = () => {
          if (ended || !isPlaying) return;
          ended = true;
          activeIdx++;
          speakCurrent();
        };
        u.onerror = () => {
          if (ended || !isPlaying) return;
          ended = true;
          runFallbackStep(text);
        };
        window.speechSynthesis.speak(u);
        // Safety watchdog in case Android WebView speechSynthesis stalls silently
        const expectedMs = Math.max(2200, Math.round((text.split(/\s+/).length / (2.6 * speed)) * 1000) + 1200);
        fallbackTimer = setTimeout(() => {
          if (!ended && isPlaying && !window.speechSynthesis.speaking) {
            ended = true;
            activeIdx++;
            speakCurrent();
          }
        }, expectedMs);
        return;
      } catch (_) {}
    }
    runFallbackStep(text);
  }

  function runFallbackStep(text) {
    const ms = Math.max(1500, Math.round((text.split(/\s+/).length / (2.7 * speed)) * 1000));
    fallbackTimer = setTimeout(() => {
      if (!isPlaying) return;
      activeIdx++;
      speakCurrent();
    }, ms);
  }

  async function generateSummaryBanner() {
    aiBanner.classList.remove('is-hidden');
    aiBannerText.textContent = '✨ Generating AI summary...';
    const summary = await askAiAssistant({
      prompt: 'Summarize this document in 3 concise bullet points.',
      docText: fullText
    });
    aiBannerText.textContent = summary;
  }

  // Controls
  document.getElementById('reader-btn-back').onclick = () => callbacks.onRequestClose();
  document.getElementById('reader-btn-summary').onclick = () => {
    if (aiBanner.classList.contains('is-hidden')) generateSummaryBanner();
    else aiBanner.classList.add('is-hidden');
  };
  document.getElementById('reader-btn-ask-ai').onclick = () => {
    callbacks.onAskAi(currentDoc, fullText);
  };
  document.getElementById('reader-btn-mode').onclick = async () => {
    viewMode = viewMode === 'text' ? 'pages' : 'text';
    await syncViewMode();
  };
  document.getElementById('reader-btn-more').onclick = () => {
    if (currentDoc) callbacks.onMore(currentDoc);
  };
  playBtn.onclick = () => togglePlay();
  document.getElementById('reader-btn-rew').onclick = () => {
    activeIdx = Math.max(0, activeIdx - 2);
    highlightActive();
    if (isPlaying) speakCurrent();
  };
  document.getElementById('reader-btn-fwd').onclick = () => {
    activeIdx = Math.min(sentences.length - 1, activeIdx + 2);
    highlightActive();
    if (isPlaying) speakCurrent();
  };
  speedBtn.onclick = () => {
    const next = (SPEEDS.indexOf(speed) + 1) % SPEEDS.length;
    speed = SPEEDS[next];
    speedBtn.innerHTML = `${speed}x<br><small>Speed</small>`;
    if (isPlaying) speakCurrent();
    updatePlayerMeta();
  };

  return { open, close, isOpen: () => overlay.classList.contains('is-open'), getFullText: () => fullText };
}

function fmtSec(s) {
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function escapeText(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
