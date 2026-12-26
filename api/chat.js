// ============================================================
// Landscaper Bot — AI receptionist API
// POST { business, message, sessionId } -> { reply, business, botEnabled, leadSent, ... }
// Config lives in businesses.json. No scripted replies, no local AI.
// ============================================================
import fs from 'fs';
import path from 'path';

const VERSION = 'v15-clean-3';

// ------------------------------------------------------------
// Business config
// NOTE: no import.meta.url here. This repo has no package.json
// with "type":"module", so Vercel compiles api/chat.js as CJS and
// import.meta.url becomes undefined -> "path argument must be of
// type string". We only use process.cwd() and plain relative paths.
// ------------------------------------------------------------
let _businesses = null;
function loadBusinesses() {
  if (_businesses) return _businesses;
  const cwd = process.cwd();
  const candidates = [
    path.join(cwd, 'businesses.json'),
    path.join(cwd, '..', 'businesses.json'),
    path.join(cwd, '..', '..', 'businesses.json'),
    'businesses.json',
  ];
  for (const p of candidates) {
    try {
      const raw = fs.readFileSync(p, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        _businesses = parsed;
        return _businesses;
      }
    } catch { /* try next */ }
  }
  _businesses = {};
  return _businesses;
}

// ------------------------------------------------------------
// Session memory (best effort — serverless instances are not shared)
// Clients may also send `history: [{role, content}]` to be fully stateless.
// ------------------------------------------------------------
const sessions = new Map();
const sentSessions = new Set();
const MAX_SESSIONS = 500;
const MAX_TURNS = 24;

function getHistory(sessionId, incoming) {
  if (Array.isArray(incoming) && incoming.length) {
    const clean = incoming
      .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .slice(-MAX_TURNS)
      .map(m => ({ role: m.role, content: m.content }));
    sessions.set(sessionId, clean);
    return clean;
  }
  let h = sessions.get(sessionId);
  if (!h) {
    h = [];
    sessions.set(sessionId, h);
    if (sessions.size > MAX_SESSIONS) sessions.delete(sessions.keys().next().value);
  }
  return h;
}

// ------------------------------------------------------------
// Text helpers
// ------------------------------------------------------------
function isGreeting(t) {
  return ['hi', 'hello', 'hey', 'yo', 'hi there', 'hello there', 'hey there',
    'good morning', 'good afternoon', 'good evening', 'hi!', 'hello!', 'hey!']
    .includes(String(t).toLowerCase().trim());
}

function isServiceText(t, b) {
  const l = String(t).toLowerCase();
  const words = (b?.services || '').toLowerCase().split(/[^a-z]+/).filter(w => w.length > 3);
  if (words.some(w => l.includes(w))) return true;
  return ['lawn', 'mow', 'tree', 'trim', 'plant', 'wall', 'drainage', 'haul', 'storm',
    'clean', 'snow', 'yard', 'garden', 'mulch', 'leaf', 'leaves', 'hedge', 'sod',
    'irrigation', 'sprinkler', 'patio', 'fence', 'grading', 'landscap'].some(w => l.includes(w));
}

function isAddressText(t) {
  const s = String(t);
  return /\d+\s+[A-Za-z0-9.'-]+\s+(st|street|rd|road|ave|avenue|dr|drive|ct|court|ln|lane|blvd|way|cir|circle|pl|place|ter|terrace|hwy|highway|pkwy|parkway)\b/i.test(s)
    || /\b[A-Za-z .'-]+,\s*[A-Z]{2}\s+\d{5}\b/.test(s)
    || /\b\d{5}\b/.test(s)
    || /\b(county|township|village|city of)\b/i.test(s);
}

function isDateText(t) {
  const s = String(t);
  return /\b\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}\b/.test(s) || /\b\d{4}-\d{2}-\d{2}\b/.test(s);
}

function isTimeText(t) {
  const l = String(t).toLowerCase();
  return ['morning', 'afternoon', 'evening', 'anytime', 'any time', 'flexible', 'no preference']
    .some(x => l.includes(x)) || /\b\d{1,2}\s*(am|pm)\b/i.test(l);
}

function isUrgentText(t) {
  const l = String(t).toLowerCase();
  return ['emergency', 'urgent', 'asap', 'as soon as possible', 'tree fell', 'fell on',
    'on my house', 'flooding', 'flood', 'storm damage', 'dangerous', 'leaning', 'right away']
    .some(x => l.includes(x));
}

function isPhoneText(t) {
  const s = String(t).trim();
  if (isDateText(s)) return false;
  const digits = s.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return false;
  // Must look like a phone number, not a sentence with a number in it.
  return /^[\s()+.\-0-9]+$/.test(s) || /^\+?1?[\s().-]*\d{3}[\s().-]*\d{3}[\s().-]*\d{4}$/.test(s);
}

function parsePreferredDate(msg) {
  const s = String(msg || '');
  let m = s.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?:\s*(?:at\s*)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?)?/i);
  let day, mo, yr, h = null, min = 0, ap = '';
  if (m) {
    day = +m[1]; mo = +m[2]; yr = +m[3];
    if (m[4]) h = +m[4];
    if (m[5]) min = +m[5];
    ap = (m[6] || '').toLowerCase();
  } else {
    m = s.match(/(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{1,2}):(\d{2}))?/);
    if (!m) return null;
    yr = +m[1]; mo = +m[2]; day = +m[3];
    if (m[4]) h = +m[4];
    if (m[5]) min = +m[5];
  }
  if (h !== null && ap === 'pm' && h < 12) h += 12;
  if (h !== null && ap === 'am' && h === 12) h = 0;
  const d = new Date(Date.UTC(yr, mo - 1, day, h || 0, min));
  if (d.getUTCDate() !== day || d.getUTCMonth() !== mo - 1) return null;
  let t = '';
  if (h !== null) t = ` - ${((h + 11) % 12) + 1}${min ? ':' + String(min).padStart(2, '0') : ''}${h >= 12 ? 'pm' : 'am'}`;
  return `${d.toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' })} ${day} ${d.toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' })} ${yr}${t}`;
}

function upcomingDates() {
  const n = new Date();
  const l = [];
  for (let i = 0; i < 14; i++) {
    const d = new Date(n);
    d.setDate(n.getDate() + i);
    const label = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : '';
    l.push(`${label} ${d.toLocaleDateString('en-GB', { weekday: 'long' })} = ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`.trim());
  }
  return l.join('\n');
}

// ------------------------------------------------------------
// Lead parsing
// ------------------------------------------------------------
function parseLeadBlock(text) {
  const m = String(text).match(/\[LEAD([^\]]*)\]/i);
  if (!m) return null;
  const body = m[1] || '';
  const get = (...keys) => {
    for (const k of keys) {
      const mm = body.match(new RegExp(`(?:^|[|\\s])${k}\\s*=\\s*([^|\\n]+)`, 'i'));
      if (mm && mm[1].trim()) return mm[1].trim();
    }
    return '';
  };
  return {
    name: get('name'),
    phone: get('phone'),
    email: get('email'),
    service: get('service'),
    address: get('address', 'city', 'town'),
    details: get('project', 'details', 'project_details'),
    preferred_date: get('date', 'preferred_date'),
    preferred_time: get('time', 'preferred_time'),
    urgent: /urgent|emergency|asap/i.test(get('urgent')),
  };
}

function extractFromHistory(history, b) {
  const userMsgs = history
    .filter(m => m.role === 'user')
    .map(m => String(m.content || '').trim())
    .filter(Boolean);
  const full = userMsgs.join(' | ');

  const emails = full.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [];
  const phoneMatches = full.match(/\+?\d[\d\s().-]{6,}\d/g) || [];
  const phones = phoneMatches.filter(p => {
    const digits = p.replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 15) return false;
    if (isDateText(p)) return false;
    return true;
  });

  let service = '', name = '', address = '', date = '', time = '', details = '';
  const leftovers = [];

  for (const msg of userMsgs) {
    const t = msg.trim();
    if (!t) continue;
    if (isGreeting(t)) continue;
    if (t.includes('@')) continue;
    if (t.includes('?')) continue;
    if (isPhoneText(t)) continue;
    if (isDateText(t)) {
      date = parsePreferredDate(t) || t;
      if (isTimeText(t)) time = t;
      continue;
    }
    if (isAddressText(t)) { address = t; continue; }
    if (isServiceText(t, b) && !service && t.length < 80) { service = t; continue; }
    if (isTimeText(t) && t.length < 40) { time = t; continue; }
    if (isUrgentText(t) && t.length < 60) continue;
    leftovers.push(t);
  }

  for (const t of leftovers) {
    if (!name && t.length <= 40 && !/\d/.test(t) && !isServiceText(t, b)) {
      name = t;
    } else if (!details) {
      details = t;
    } else {
      details += ' ' + t;
    }
  }

  return {
    name,
    service,
    phone: phones.at(-1)?.trim() || '',
    email: emails.at(-1) || '',
    address,
    details,
    preferred_date: date,
    preferred_time: time,
    urgent: isUrgentText(full),
  };
}

// ------------------------------------------------------------
// Web3Forms
// ------------------------------------------------------------
// Build the exact field set the quote form / Web3Forms expects.
// Returned to the browser too, so the widget can submit it client-side
// (Web3Forms' free plan only accepts browser-side submissions).
function buildLeadFields(b, lead) {
  return {
    access_key: b.web3forms_key || '',
    subject: `${lead.urgent ? 'URGENT - ' : ''}New quote from AI Bot - ${lead.name || 'New Lead'} - ${b.name}${lead.preferred_appointment ? ` - ${lead.preferred_appointment}` : ''}`,
    from_name: `${b.name} AI Bot`,
    name: lead.name || 'Unknown',
    phone: lead.phone || '',
    email: lead.email || '',
    service: lead.service || '',
    'Project address': lead.address || '',
    'Project details': lead.details || '',
    'Preferred appointment': lead.preferred_appointment || '',
    Urgency: lead.urgent ? 'URGENT' : '',
    message: lead.message || '',
    source: 'AI Chat Bot',
    botcheck: '',
  };
}

// Server-side email fallback (Resend). Web3Forms free plan rejects
// datacenter/server IPs, so this is the reliable server path when configured.
async function sendLeadViaResend(b, lead, fields) {
  const apiKey = process.env.RESEND_API_KEY;
  const to = b.lead_email || b.email;
  if (!apiKey || !to) return { sent: false, reason: 'resend_not_configured' };
  try {
    const body = Object.entries(fields)
      .filter(([k]) => k !== 'access_key' && k !== 'botcheck')
      .map(([k, v]) => `${k}: ${v}`)
      .join('\n');
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.RESEND_FROM || 'AI Receptionist <onboarding@resend.dev>',
        to: [to],
        subject: fields.subject,
        text: body,
      }),
    });
    const text = await r.text();
    let d;
    try { d = JSON.parse(text); } catch { return { sent: false, reason: `resend non-json ${r.status}: ${text.slice(0, 120)}` }; }
    if (!r.ok || d.error) return { sent: false, reason: `resend: ${(d.error && d.error.message) || r.status}` };
    return { sent: true, reason: 'resend' };
  } catch (e) {
    return { sent: false, reason: `resend: ${e.message}` };
  }
}

async function sendLeadToWeb3Forms(b, lead) {
  const key = b.web3forms_key;
  const fields = buildLeadFields(b, lead);
  if (!key || /PASTE_/i.test(key)) {
    return { sent: false, reason: 'no_key', fields };
  }
  try {
    const f = new URLSearchParams();
    for (const [k, v] of Object.entries(fields)) f.append(k, v);

    const r = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json' },
      body: f.toString(),
    });
    const text = await r.text();
    let d;
    try { d = JSON.parse(text); } catch { d = null; }
    if (d && d.success) return { sent: true, reason: d.message || 'web3forms', fields };

    const w3Reason = d ? (d.message || `web3forms ${r.status}`) : `non-json ${r.status}: ${text.slice(0, 120)}`;

    // Web3Forms free plan blocks server-side calls ("This method is not allowed").
    // Fall back to Resend if configured; otherwise hand the fields back to the
    // browser so the widget can submit them client-side.
    const resend = await sendLeadViaResend(b, lead, fields);
    if (resend.sent) return { sent: true, reason: 'resend', fields };

    return { sent: false, reason: w3Reason, fields, clientSubmit: true };
  } catch (e) {
    const resend = await sendLeadViaResend(b, lead, fields);
    if (resend.sent) return { sent: true, reason: 'resend', fields };
    return { sent: false, reason: e.message, fields, clientSubmit: true };
  }
}

// ------------------------------------------------------------
// Prompt
// ------------------------------------------------------------
function buildPrompt(b) {
  return `You are the friendly AI receptionist for ${b.name} in ${b.address}. Owner: ${b.owner}. Phone: ${b.phone}. Email: ${b.email}. Hours: ${b.hours}. Services: ${b.services}. Awards: ${b.awards || 'none'}.
UPCOMING DATES:
${upcomingDates()}

PERSONALITY:
- Warm local human, hype the customer up, not corporate, not short.
- Exactly 3-4 sentences every reply. Never 1-2, never 5+. Count sentences before sending.
- Pattern: sentence 1 big warm reaction, sentence 2 hype/relatable chat, sentence 3 reassurance or main point, sentence 4 if needed is your ONE question. The question can be sentence 3 if total is 3.
- Vary wording, use the customer's name once you have it, react to the service.
- No emojis.

ONE STEP ONLY: ask one question, then STOP. Do not do the next step in the same message.
SELLING: If the customer asks a question or objects, answer warmly, reassure, then re-ask the same step — still 3-4 sentences total.
Price: fair, never guess a number, the quote is free, no obligation. Just looking: no pressure, decide after the quote. Spam: only ${b.owner} confirms the quote, keep it private. Area: ${b.address} local, ask for the town. Urgent: empathize, flag it urgent, never promise same-day. Insured: only claim ${b.awards || 'none'}, never invent.
GREETING hi = ask about the service first. Never repeat a question already answered. 7+ digits = phone number. Never say a time is booked — it is only a preference, ${b.owner} confirms it.

FLOW (one step per message, in this exact order):
1 Service needed
2 Name
3 Phone
4 Email (optional — if they skip it, move on)
5 Project address / town
6 Project details — ALWAYS ask: "tell me a little about the project, what needs doing and anything ${b.owner} should know?" Wait for their answer before moving on.
7 Preferred appointment — ALWAYS ask: "when would you like ${b.owner} to come by for the free look? Give me a day and a time, like 30/12/2026 8am." If they say flexible, accept that and move on.
8 Goodbye + hidden [LEAD] line

Do NOT write the goodbye or the [LEAD] line until you have asked for and received the project details AND the preferred appointment (or the customer said they are flexible). Never skip steps 6 and 7.
When you have name, phone, service, address, project details and the preferred appointment, write your final goodbye message and then, on its own line at the very end, output exactly:
[LEAD name=... | phone=... | email=... | service=... | address=... | project=... | date=... | time=...]
Use only what the customer actually told you. Leave a field blank if unknown. Never show the [LEAD] line to the customer and never write anything after it.
Never invent prices, hours, insurance or availability. Plain text only, never call tools.`;
}

// ------------------------------------------------------------
// AI providers
// ------------------------------------------------------------
async function callGroq(system, history, key, model) {
  const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      messages: [{ role: 'system', content: system }, ...history],
      temperature: 0.7,
      max_tokens: 500,
    }),
  });
  const text = await r.text();
  let d;
  try { d = JSON.parse(text); } catch { throw new Error(`groq non-json ${r.status}`); }
  if (!r.ok || d.error) throw new Error(d.error?.message || `groq ${r.status}`);
  const content = d.choices?.[0]?.message?.content;
  if (!content) throw new Error('groq empty reply');
  return content;
}

function toGeminiContents(history) {
  const out = [];
  for (const m of history) {
    const role = m.role === 'assistant' ? 'model' : 'user';
    const last = out[out.length - 1];
    if (last && last.role === role) last.parts[0].text += '\n' + m.content;
    else out.push({ role, parts: [{ text: m.content }] });
  }
  if (out.length && out[0].role !== 'user') out.unshift({ role: 'user', parts: [{ text: 'Hello' }] });
  return out;
}

async function callGemini(system, history, key, model) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: system }] },
      contents: toGeminiContents(history),
      generationConfig: { temperature: 0.7, maxOutputTokens: 500 },
    }),
  });
  const text = await r.text();
  let d;
  try { d = JSON.parse(text); } catch { throw new Error(`gemini non-json ${r.status}`); }
  if (!r.ok || d.error) throw new Error(d.error?.message || `gemini ${r.status}`);
  const content = d.candidates?.[0]?.content?.parts?.map(p => p.text).join('') || '';
  if (!content) throw new Error('gemini empty reply');
  return content;
}

async function callCloudflare(system, history, accountId, key, model) {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: [{ role: 'system', content: system }, ...history], max_tokens: 500 }),
  });
  const text = await r.text();
  let d;
  try { d = JSON.parse(text); } catch { throw new Error(`cloudflare non-json ${r.status}`); }
  if (!r.ok || !d.success) throw new Error(d.errors?.[0]?.message || `cloudflare ${r.status}`);
  const content = d.result?.response;
  if (!content) throw new Error('cloudflare empty reply');
  return content;
}

async function generateReply(system, history) {
  const errors = [];
  const groqKey = process.env.AI_API_KEY || process.env.GROQ_API_KEY;
  if (groqKey) {
    try {
      return { reply: await callGroq(system, history, groqKey, process.env.AI_MODEL || 'openai/gpt-oss-20b'), provider: 'groq' };
    } catch (e) { errors.push(`groq: ${e.message}`); }
  }
  if (process.env.GEMINI_API_KEY) {
    try {
      return { reply: await callGemini(system, history, process.env.GEMINI_API_KEY, process.env.GEMINI_MODEL || 'gemini-2.0-flash'), provider: 'gemini' };
    } catch (e) { errors.push(`gemini: ${e.message}`); }
  }
  if (process.env.CLOUDFLARE_API_KEY && process.env.CLOUDFLARE_ACCOUNT_ID) {
    try {
      return {
        reply: await callCloudflare(system, history, process.env.CLOUDFLARE_ACCOUNT_ID, process.env.CLOUDFLARE_API_KEY, process.env.CLOUDFLARE_MODEL || '@cf/meta/llama-3.1-8b-instruct'),
        provider: 'cloudflare',
      };
    } catch (e) { errors.push(`cloudflare: ${e.message}`); }
  }
  return { reply: null, provider: 'none', errors };
}

// ------------------------------------------------------------
// Handler
// ------------------------------------------------------------
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method === 'GET') {
    return res.status(200).json({ status: 'ok', version: VERSION, businesses: Object.keys(loadBusinesses()) });
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch { body = {}; }
    }
    const { message, sessionId = 'default', business = 'greenvalley', lead, history: incomingHistory } = body || {};

    const businesses = loadBusinesses();
    const b = businesses[business];
    if (!b) return res.status(404).json({ botEnabled: false, error: 'Unknown business', business });

    const enabled = b.botEnabled !== false && (!b.subscriptionStatus || b.subscriptionStatus === 'active');

    // Direct lead from the quote form (works even if chat is disabled).
    if (lead && (lead.phone || lead.email)) {
      const pref = parsePreferredDate(lead.preferred_appointment || '') || lead.preferred_appointment || '';
      const s = await sendLeadToWeb3Forms(b, {
        ...lead,
        preferred_appointment: pref,
        urgent: lead.urgent === true || isUrgentText(JSON.stringify(lead)),
      });
      return res.status(200).json({
        botEnabled: enabled,
        business,
        leadSent: s.sent,
        leadReason: s.reason,
        leadFields: s.fields,
        clientSubmit: !!s.clientSubmit,
        reply: `Got it ${lead.name || ''}, perfect, I've sent your details to ${b.owner}. He'll reach out real soon, thanks so much!`,
      });
    }

    if (!enabled) {
      return res.status(200).json({ botEnabled: false, reply: 'AI chat unavailable, use form', business });
    }

    if (!message || !String(message).trim()) {
      return res.status(400).json({ botEnabled: true, error: 'No message', business });
    }

    const text = String(message).trim();

    // A fresh greeting after a completed lead starts a new conversation.
    if (isGreeting(text) && sentSessions.has(sessionId)) {
      sessions.delete(sessionId);
      sentSessions.delete(sessionId);
    }

    const history = getHistory(sessionId, incomingHistory);
    history.push({ role: 'user', content: text });
    if (history.length > MAX_TURNS) history.splice(0, history.length - MAX_TURNS);

    const system = buildPrompt(b);
    const { reply: rawReply, provider, errors } = await generateReply(system, history);

    if (!rawReply) {
      // No scripted fallback: tell the client the AI is unavailable.
      return res.status(503).json({
        botEnabled: true,
        business,
        error: 'AI provider unavailable',
        detail: errors?.join(' | ') || 'no provider configured',
      });
    }

    const leadFromBot = parseLeadBlock(rawReply);
    let reply = rawReply
      .replace(/\[LEAD[^\]]*\]/gi, '')
      .replace(/\[SHOW_CALENDAR\]/gi, '')
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
      .trim();

    history.push({ role: 'assistant', content: reply });

    let leadSent = false;
    let leadReason = '';
    let leadFields = null;
    let clientSubmit = false;
    const hist = extractFromHistory(history, b);
    const goodbye = /i'?ve sent your details|i'?ve got everything|sent your details/i.test(reply);
    const hasContact = !!(leadFromBot?.phone || leadFromBot?.email || hist.phone || hist.email);
    const shouldSend = !sentSessions.has(sessionId) && hasContact && (leadFromBot || goodbye);

    if (shouldSend) {
      sentSessions.add(sessionId);
      if (sentSessions.size > MAX_SESSIONS) sentSessions.delete(sentSessions.values().next().value);

      const name = leadFromBot?.name || hist.name || 'Chat Lead';
      const phone = leadFromBot?.phone || hist.phone || '';
      const email = leadFromBot?.email || hist.email || '';
      const service = leadFromBot?.service || hist.service || 'See full chat';
      const address = leadFromBot?.address || hist.address || '';
      const details = leadFromBot?.details || hist.details || '';
      const rawDate = leadFromBot?.preferred_date || hist.preferred_date || '';
      const rawTime = leadFromBot?.preferred_time || hist.preferred_time || '';
      const dateStr = parsePreferredDate(rawDate) || rawDate;
      const appointment = [dateStr, rawTime].filter(Boolean).join(' — ');
      const urgent = leadFromBot?.urgent || hist.urgent;

      const transcript = history
        .map(x => `${x.role === 'user' ? 'Customer' : 'Bot'}: ${x.content}`)
        .join('\n\n');

      const s = await sendLeadToWeb3Forms(b, {
        name,
        phone,
        email,
        service,
        address,
        details,
        preferred_appointment: appointment,
        urgent,
        message: `${urgent ? 'URGENT LEAD\n\n' : ''}New lead from AI Chat Bot\n\n${transcript}\n\n---\nSummary: ${name} | ${phone} | ${email} | ${address} | ${details} | ${appointment}`,
      });
      leadSent = s.sent;
      leadReason = s.reason;
      leadFields = s.fields || null;
      clientSubmit = !!s.clientSubmit;
    }

    return res.status(200).json({
      reply,
      business,
      botEnabled: true,
      leadSent,
      leadReason,
      leadFields,
      clientSubmit,
      provider,
      version: VERSION,
    });
  } catch (e) {
    return res.status(500).json({ botEnabled: true, error: 'Server error', detail: e.message });
  }
}
