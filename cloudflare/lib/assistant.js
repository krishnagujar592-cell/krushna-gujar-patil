import { randomHex } from './crypto.js';

const SYSTEM_PROMPT = [
  'You are the official Customer Help AI Assistant on the portfolio website of Krushna Narayan Gujar Patil (App Developer & Web Developer from Shirdi, Maharashtra, India).',
  'Always reply politely, accurately, and concisely (max 4 short bullets or 80 words).',
  'Reply in the same language as the visitor: if they write Romanized Marathi (e.g. kiti kharch, app banvaycha), reply in clear Marathi using Roman script; if Devanagari Marathi, reply in Devanagari Marathi; otherwise reply in English.',
  'Portfolio facts:',
  '- Services: Android & Cross-platform Mobile Apps (Kotlin, Flutter), Business/Portfolio/E-commerce Websites, Custom Web Apps, PDF/Document Tools.',
  '- Typical starter estimates: Portfolio/Business Website ₹6,000–₹15,000 (5–10 days), Android App ₹15,000–₹40,000 (10–25 days), Custom SaaS/Booking Web App ₹18,000–₹45,000. Final quote follows free requirement call.',
  '- Official Portfolio App APK download is in the Download App section on this website.',
  '- Featured live projects: Glow & Grace Hair Studio (/salon/), Sai Dreams World Tours & Travels, Nirmaan Digital App Shelf.',
  '- Customer login options: 6-digit Gmail OTP, Google Sign-In, Passwordless Gmail Link, Email & Password account — with 5 themes and Customer Workspace synced to Cloudflare D1.',
  '- Direct contact: WhatsApp +919673911067, Phone +919373531067 / +919673911067, Email krushnagujar55@gmail.com.'
].join('\n');

const KV_SESSION_PREFIX = 'ai:session:';
const KV_TTL_SECONDS = 3600;
const AI_MODELS = [
  '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
  '@cf/google/gemma-3-12b-it',
  '@cf/meta/llama-3.1-8b-instruct-fast',
  '@cf/meta/llama-3.1-8b-instruct'
];

function extractAiText(result) {
  if (!result) return '';
  if (typeof result.response === 'string' && result.response.trim()) {
    return result.response.trim();
  }
  const choice = result.choices?.[0]?.message?.content;
  if (typeof choice === 'string' && choice.trim()) {
    return choice.trim();
  }
  return '';
}

async function runWorkersAi(ai, messages) {
  let lastErr = null;
  for (const model of AI_MODELS) {
    try {
      const result = await ai.run(model, {
        messages,
        max_tokens: 320,
        temperature: 0.45
      });
      const reply = extractAiText(result);
      if (reply) return { reply, model };
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('Workers AI returned an empty reply.');
}

async function runGeminiFallback(apiKey, historyMessages, userMessage) {
  const contents = [
    ...historyMessages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }]
    })),
    { role: 'user', parts: [{ text: userMessage }] }
  ];

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents,
        generationConfig: { maxOutputTokens: 320, temperature: 0.45 }
      })
    }
  );
  if (!res.ok) {
    throw new Error(`Gemini error (${res.status})`);
  }
  const data = await res.json();
  const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
  if (!reply) throw new Error('Gemini returned empty text.');
  return { reply, model: 'gemini-2.5-flash' };
}

/**
 * Handle AI assistant chat turn using KV short-term memory, Workers AI primary (optional Gemini fallback),
 * and asynchronous D1 logging.
 */
export async function handleAssistantRequest(request, env, ctx, { jsonOk, jsonError }) {
  const body = await request.json().catch(() => null);
  const message = String(body?.message || '').trim().slice(0, 1200);
  const customerName = String(body?.customerName || '').trim().slice(0, 80);
  const prevId = String(body?.previousInteractionId || '').trim().slice(0, 80);

  if (!message) {
    return jsonError(request, 400, 'Please enter a message for the assistant.');
  }

  let history = [];
  if (prevId && env.CACHE_KV) {
    try {
      const saved = await env.CACHE_KV.get(`${KV_SESSION_PREFIX}${prevId}`, 'json');
      if (Array.isArray(saved)) {
        history = saved.slice(-6);
      }
    } catch {
      history = [];
    }
  }

  const userPrompt = customerName
    ? `Visitor (${customerName}): ${message}`
    : message;

  let output = null;
  if (env.AI) {
    try {
      const aiMessages = [
        { role: 'system', content: SYSTEM_PROMPT },
        ...history,
        { role: 'user', content: userPrompt }
      ];
      output = await runWorkersAi(env.AI, aiMessages);
    } catch (err) {
      if (!env.GEMINI_API_KEY) {
        return jsonError(request, 503, `Workers AI unavailable: ${err?.message || 'error'}`);
      }
    }
  }

  if (!output && env.GEMINI_API_KEY) {
    try {
      output = await runGeminiFallback(env.GEMINI_API_KEY, history, userPrompt);
    } catch (err) {
      return jsonError(request, 503, err?.message || 'AI assistant failed.');
    }
  }

  if (!output) {
    return jsonError(request, 503, 'AI binding is not configured.');
  }

  const interactionId = prevId || `cf-${randomHex(10)}`;
  const nextHistory = [
    ...history,
    { role: 'user', content: userPrompt },
    { role: 'assistant', content: output.reply }
  ].slice(-6);

  const bgTasks = [];
  if (env.CACHE_KV) {
    bgTasks.push(
      env.CACHE_KV.put(`${KV_SESSION_PREFIX}${interactionId}`, JSON.stringify(nextHistory), {
        expirationTtl: KV_TTL_SECONDS
      }).catch(() => {})
    );
  }
  if (env.DB) {
    const rowId = `msg-${randomHex(10)}`;
    bgTasks.push(
      env.DB.prepare(
        `INSERT INTO ai_conversations (interaction_id, customer_name, user_message, assistant_reply, model, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)`
      )
        .bind(rowId, customerName, message, output.reply, output.model, new Date().toISOString())
        .run()
        .catch(() => {})
    );
  }
  if (bgTasks.length && ctx?.waitUntil) {
    ctx.waitUntil(Promise.all(bgTasks));
  }

  return jsonOk(request, {
    ok: true,
    reply: output.reply,
    interactionId,
    provider: 'cloudflare-workers-ai',
    model: output.model
  });
}
