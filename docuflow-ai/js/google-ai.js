import { state } from './state.js';

// ==================== GEMINI + SMART OFFLINE AI ====================
export async function askAiAssistant({ prompt, docText = '', imageBase64 = '', imageMime = 'image/jpeg', history = [] }) {
  const apiKey = (state.gemini?.apiKey || '').trim();
  const model = state.gemini?.model || 'gemini-2.5-flash';

  if (apiKey) {
    try {
      return await callGeminiApi({ apiKey, model, prompt, docText, imageBase64, imageMime, history });
    } catch (err) {
      const localAns = runSmartOfflineAi(prompt, docText);
      return `⚠️ Gemini API error (${err.message}). Switched to Offline Smart AI:\n\n${localAns}`;
    }
  }
  return runSmartOfflineAi(prompt, docText);
}

async function callGeminiApi({ apiKey, model, prompt, docText, imageBase64, imageMime, history }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const systemText = [
    'You are DocuFlow AI Assistant inside a mobile PDF app.',
    'Be concise, accurate, and format answers with clean bullet points.',
    docText ? `Attached Document Content:\n"""\n${docText.slice(0, 28000)}\n"""` : ''
  ].filter(Boolean).join('\n\n');

  const parts = [{ text: `${systemText}\n\nUser request: ${prompt}` }];
  if (imageBase64) {
    parts.push({
      inline_data: {
        mime_type: imageMime || 'image/jpeg',
        data: imageBase64
      }
    });
  }

  const contents = [
    ...history.slice(-6).map(m => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.text }]
    })),
    { role: 'user', parts }
  ];

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents })
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || `HTTP ${res.status}`);
  }
  const text = data?.candidates?.[0]?.content?.parts?.map(p => p.text).filter(Boolean).join('\n');
  if (!text) throw new Error('Empty AI response');
  return text;
}

export function runSmartOfflineAi(prompt = '', docText = '') {
  const q = prompt.trim().toLowerCase();
  const cleanDoc = (docText || '').trim();

  if (!cleanDoc) {
    if (q.includes('hi') || q.includes('hello') || q.includes('namaskar')) {
      return 'Namaskar! Mi DocuFlow AI Assistant ahe. Konatya hi PDF la summarize karayche, prashna vicharayche, kinva flashcards banvayche aslyas "Attach" var tap karun PDF select kara! (Live Gemini AI sathi Profile madhe API key add karu shakta.)';
    }
    return '📎 Please attach a PDF or paste text first, or add your Gemini API key in Profile → Gemini AI Settings for open-ended chat & image OCR!';
  }

  const sentences = splitSentences(cleanDoc);
  const words = cleanDoc.split(/\s+/).filter(Boolean);

  // Summarization
  if (q.includes('summar') || q.includes('short') || q.includes('tldr') || q.includes('saransh') || q.includes('key')) {
    const top = rankSentences(sentences, 4);
    return `✨ Smart Summary (${words.length} words analyzed):\n\n` + top.map(s => `• ${s}`).join('\n');
  }

  // Flashcards / Quiz
  if (q.includes('flashcard') || q.includes('quiz') || q.includes('study') || q.includes('question')) {
    const top = rankSentences(sentences, 4);
    return '🎓 Study Flashcards:\n\n' + top.map((s, idx) => {
      const kws = extractKeywords(s, 2).join(', ') || 'Key Concept';
      return `Q${idx + 1}: Explain "${kws}" from this document.\nA${idx + 1}: ${s}`;
    }).join('\n\n');
  }

  // Action items / numbers / dates
  if (q.includes('action') || q.includes('todo') || q.includes('amount') || q.includes('date') || q.includes('number')) {
    const matches = sentences.filter(s => /(\d+|action|todo|must|need|due|inr|rs|\$|₹|invoice)/i.test(s)).slice(0, 5);
    const list = matches.length ? matches : rankSentences(sentences, 3);
    return '📌 Key Facts, Numbers & Action Items:\n\n' + list.map(s => `• ${s}`).join('\n');
  }

  // Stats / Analytics
  if (q.includes('stat') || q.includes('count') || q.includes('long')) {
    const mins = Math.max(1, Math.round(words.length / 190));
    return `📊 Document Stats:\n• Words: ${words.length}\n• Sentences: ${sentences.length}\n• Estimated Read/Audio Time: ~${mins} min\n• Top Keywords: ${extractKeywords(cleanDoc, 6).join(', ')}`;
  }

  // Grounded Q&A via keyword overlap
  const qTokens = tokenize(q);
  const scored = sentences.map((s, idx) => {
    const sTokens = new Set(tokenize(s));
    let score = 0;
    for (const t of qTokens) {
      if (sTokens.has(t)) score += 2;
      else if (s.toLowerCase().includes(t)) score += 1;
    }
    return { s, idx, score };
  }).sort((a, b) => b.score - a.score);

  const hits = scored.filter(x => x.score > 0).slice(0, 3);
  if (hits.length > 0) {
    return `🔍 Found in document:\n\n${hits.map(h => `• ${h.s}`).join('\n\n')}\n\n💡 Tip: Add your free Gemini API key in Profile for deep reasoning & Marathi/Hindi translation.`;
  }

  const fallback = rankSentences(sentences, 3);
  return `📄 No exact keyword match for "${prompt}", here are the main points from the document:\n\n${fallback.map(s => `• ${s}`).join('\n')}`;
}

export function splitSentences(text = '') {
  return String(text)
    .replace(/\r/g, '')
    .split(/(?<=[.!?])\s+|\n+/)
    .map(s => s.trim())
    .filter(s => s.length > 8);
}

const STOPWORDS = new Set(['the','and','for','with','that','this','from','are','was','were','have','has','will','can','your','into','about','more','also','which','their','there','what','when','where','how','you','not','but','all','any','our','its']);

function tokenize(str) {
  return (str.toLowerCase().match(/[a-z0-9\u0900-\u097f]{3,}/g) || []).filter(w => !STOPWORDS.has(w));
}

function extractKeywords(text, limit = 5) {
  const freq = new Map();
  for (const w of tokenize(text)) freq.set(w, (freq.get(w) || 0) + 1);
  return [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(x => x[0]);
}

function rankSentences(sentences, count = 4) {
  if (sentences.length <= count) return sentences;
  const freq = new Map();
  for (const s of sentences) {
    for (const w of tokenize(s)) freq.set(w, (freq.get(w) || 0) + 1);
  }
  return sentences
    .map((s, idx) => {
      const toks = tokenize(s);
      const score = toks.reduce((acc, w) => acc + (freq.get(w) || 0), 0) / Math.max(4, toks.length);
      return { s, idx, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .sort((a, b) => a.idx - b.idx)
    .map(x => x.s);
}

// ==================== GOOGLE SIGN-IN & DRIVE CLIENT ====================
export async function verifyGoogleAccessToken(token) {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) throw new Error(`Google Auth failed (${res.status})`);
  const info = await res.json();
  return {
    name: info.name || info.given_name || 'Google User',
    email: info.email || '',
    picture: info.picture || '',
    mode: 'oauth',
    signedInAt: Date.now()
  };
}

export async function listGoogleDrivePdfs(token) {
  const q = encodeURIComponent("mimeType='application/pdf' and trashed=false");
  const fields = encodeURIComponent('files(id,name,size,modifiedTime,mimeType)');
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=${fields}&pageSize=25&orderBy=modifiedTime desc`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `Drive API error (${res.status})`);
  return data.files || [];
}

export async function downloadGoogleDriveFile(token, fileId) {
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) throw new Error(`Drive download failed (${res.status})`);
  return new Uint8Array(await res.arrayBuffer());
}
