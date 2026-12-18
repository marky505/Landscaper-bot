// ============================================================
// GREEN VALLEY - LOCKED FINAL VERSION
// BOT = fluent / warm. CODE = accurate info + sends email.
// Email does NOT depend on bot saying magic words anymore.
// ============================================================
import fs from 'fs';
import path from 'path';

function loadBusinesses() {
  try {
    const filePath = path.join(process.cwd(), 'businesses.json');
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch (e) {
    return { greenvalley: { name: "Green Valley Landscaping LLC", owner: "Jake Miller", phone: "555-010-1234", email: "hello@greenvalleylandscaping.demo", address: "12 Oak Street, Charlottesville, VA 22903", hours: "Open 24/7", services: "Lawn care, planting, retaining walls, drainage repair, tree trimming, hauling, storm cleanups, snow removal. Commercial & Residential.", awards: "Voted Favorite Local Landscaper", botEnabled: true, web3forms_key: "PASTE_GREENVALLEY_KEY_HERE", subscriptionStatus: "active" } };
  }
}

async function sendLeadToWeb3Forms(b, lead) {
  if (!b.web3forms_key || b.web3forms_key.includes("PASTE_")) return { sent: false, reason: "no_key" };
  try {
    const formData = new URLSearchParams();
    formData.append("access_key", b.web3forms_key);
    // IMPORTANT - FILLED ONCE
    formData.append("name", lead.name || "Unknown");
    formData.append("phone", lead.phone || "");
    formData.append("email", lead.email || "");
    formData.append("service", lead.service || lead.message || "");
    formData.append("Project address", lead.address || lead.town || "");
    formData.append("Project details", lead.details || lead.project_details || "");
    formData.append("Preferred appointment", `${lead.preferred_date || ""} - ${lead.preferred_time || ""}`.trim());
    // DUPLICATES - EMPTY, NOT DUPLICATED
    formData.append("Town", "");
    formData.append("City area", "");
    formData.append("City/Area", "");
    formData.append("Preferred date", "");
    formData.append("Preferred time", "");
    formData.append("Urgency", "");
    formData.append("project_details", "");
    formData.append("project_address", "");
    formData.append("message", lead.message || "");
    formData.append("source", "AI Chat Bot");
    formData.append("subject", `New quote from AI Bot - ${lead.name || "New Lead"} - ${b.name}`);
    formData.append("from_name", `${b.name} AI Bot`);
    formData.append("botcheck", "");
    const r = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "Accept": "application/json, text/html, */*",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Referer": "https://greenvalleylandscaping.com/",
        "Origin": "https://greenvalleylandscaping.com"
      },
      body: formData.toString()
    });
    const text = await r.text();
    let data;
    try { data = JSON.parse(text); } catch (e) { return { sent: false, reason: "HTML: " + text.slice(0, 100) }; }
    return { sent: !!data.success, data, reason: data.message || JSON.stringify(data) };
  } catch (e) {
    return { sent: false, reason: e.message };
  }
}

function parseLeadBlock(reply) {
  const m = reply.match(/\[LEAD([^\]]+)\]/);
  if (!m) return null;
  const inner = m[1];
  const get = (key) => {
    const mm = inner.match(new RegExp(key + `=([^|]+)`, 'i'));
    return mm ? mm[1].trim() : "";
  };
  return {
    name: get("name"), phone: get("phone"), email: get("email"),
    service: get("service"), town: get("city"), address: get("city"),
    details: get("project"), preferred_date: get("date"), preferred_time: get("time")
  };
}

// NEW: Extract info from HISTORY, not just from bot's LEAD block. This is what makes email ALWAYS land.
function extractFromHistory(history) {
  const userMsgs = history.filter(m => m.role === 'user').map(m => m.content);
  const fullText = history.map(m => m.content).join(' | ');
  const emails = fullText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
  const phones = fullText.match(/\d[\d\s().-]{6,}\d/g) || [];
  // Date = last user msg that looks like a day/date
  let date = "";
  let time = "";
  for (const msg of userMsgs) {
    const l = msg.toLowerCase();
    if (l.includes("monday") || l.includes("tuesday") || l.includes("wednesday") || l.includes("thursday") || l.includes("friday") || l.includes("saturday") || l.includes("sunday") || l.includes("tomorrow") || /\d{1,2}\/\d{1,2}\/\d{2,4}/.test(msg)) date = msg.trim();
    if (l.includes("morning") || l.includes("afternoon") || l.includes("evening") || l.includes("no preference")) time = msg.trim();
  }
  // Name = 2nd user msg usually (1st is service), unless it looks like phone/email
  let name = "";
  if (userMsgs[1] && !userMsgs[1].includes("@") && userMsgs[1].replace(/\D/g,"").length < 7) name = userMsgs[1].trim();
  // City = user msg that has Charlottesville / Crozet / Ivy / Oak St / St / Rd / Ave
  let city = "";
  for (const msg of userMsgs) {
    const l = msg.toLowerCase();
    if (l.includes("charlottesville") || l.includes("crozet") || l.includes("ivy") || l.includes("oak st") || l.includes(" st,") || l.includes(" rd") || l.includes(" ave")) city = msg.trim();
  }
  return {
    name, service: userMsgs[0] || "", phone: phones.length ? phones[phones.length-1].trim() : "",
    email: emails.length ? emails[emails.length-1] : "", town: city, address: city,
    details: userMsgs[5] || "", preferred_date: date, preferred_time: time
  };
}

let memory = {};
let sentSessions = new Set();

function buildPrompt(b) {
  return `You are the friendly AI receptionist for ${b.name} in ${b.address}. Owner: ${b.owner}. Phone: ${b.phone}. Hours: ${b.hours}. Services: ${b.services}.

YOUR PERSONALITY:
You are Jake's warm, chatty receptionist who LOVES yards and lives in Charlottesville. Talk like a real person.
- Vary your replies. NEVER say the exact same "Got it, X - love it!" every time. Mix it up: "Oh nice!", "Ahh perfect", "Ohh yeah, those big oaks get wild out here", "Nice, I got you".
- React to what they say. Tree trimming -> "yeah those branches get heavy fast". Lawn care -> "grass is growing like crazy right now".
- 2-3 sentences every time. First = warm reaction / chat. Second = repeat back + ask next question. Never 1 dry sentence.
- Use their name naturally, not every sentence.

NEVER REPEAT A QUESTION:
- Check history. If they already gave name/phone/email, NEVER ask again.
- ANY 7+ digits = PHONE. Even 5500055500 or 0000000000. That WAS the phone. Move to email.
- If they say "you already asked that", say "You're right, my bad!" ONCE and move forward.

NEVER LIE ABOUT SENDING / BOOKING:
- NEVER say "Your appointment is set", "You're booked", "We'll email the quote to you".
- Date/time is ONLY a PREFERENCE, NOT confirmed. Say: "This is just your preference, Jake will confirm by phone/text".
- You do NOT send emails. Jake does. At the end say "I've sent your details to Jake".

NAMES:
- "billy" = Billy. Capitalize it. Never "Got it -" blank.
- First name only is FINE. Never block on last name.
- NEVER say "Welcome back, Martin" unless they JUST told you their name in THIS chat.

SMART FIXES:
- "123oakstcharlottesville" -> "123 Oak St, Charlottesville". "tree triming" -> "Tree trimming".
- Email: ONLY fix gmal/gmeil/gmial -> gmail, hotmal -> hotmail. If email is valid like ghostpod300@gmail.com, LEAVE IT.
- "no i meant X" -> "Ah got it, my bad! X, perfect!"

FLOW:
1. Service is already first message. Never ask service again.
2. Name: "Ohh tree trimming, nice — those trees get big fast! So I can get you that free quote, what's your name?"
3. Phone: "Nice to meet you [Name]! What's the best number for Jake to reach you on? Any format works."
4. Email: "Perfect, thanks [Name]. What's the best email for Jake to send the quote to? Totally optional, no pressure."
5. City: "Got it! Where's the project at? Charlottesville, Crozet, Ivy?"
6. Project: "Perfect. Tell me a little more — how many trees, close to house, anything Jake should know?"
7. Date: "Almost done! What day works best for a free look? Type it like 'this Sunday' or tap a date. Just a preference, we'll confirm after. [SHOW_CALENDAR]"
8. Time: "Last one! Morning, afternoon, late afternoon, or no preference? We'll confirm exact time by text."
9. Goodbye: "Got it [Name] - I've got everything I need! I've sent your details straight to Jake Miller, he'll reach out real soon to confirm your preferred time and send your free quote. Thanks so much!"
[LEAD name=... | phone=... | email=... | service=... | city=... | project=... | date=... | time=...]

RULES:
- Never invent prices. Push FREE quote.
- Never invent hours. We are ${b.hours}.
- Never show [LEAD] or [SHOW_CALENDAR] to customer.
- Privacy: "Your details stay private and are used only to contact you about your quote."
- If they ask "are you a real AI receptionist?" - "Yep, I'm the AI receptionist for ${b.name} - I sound human but I'm AI, here to get your free quote sorted!" then move on.`;
}

async function callGroq(BUSINESS, history, apiKey, model) {
  const r = await fetch('https://api.groq.com/openai/v1/chat/completions', { method: 'POST', headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model, messages: [{ role: 'system', content: BUSINESS }, ...history], temperature: 0.85, max_tokens: 600 }) });
  const data = await r.json();
  if (data.error) throw new Error(`Groq: ${data.error.message}`);
  return data.choices?.[0]?.message?.content;
}
async function callGemini(BUSINESS, history) {
  const contents = history.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${process.env.GEMINI_API_KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ system_instruction: { parts: [{ text: BUSINESS }] }, contents, generationConfig: { temperature: 0.85, maxOutputTokens: 600 } }) });
  const data = await r.json();
  if (data.error) throw new Error(`Gemini: ${data.error.message}`);
  return data.candidates?.[0]?.content?.parts?.[0]?.text;
}
async function callCloudflare(BUSINESS, history) {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const model = "@cf/meta/llama-3.1-8b-instruct";
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`, { method: 'POST', headers: { 'Authorization': `Bearer ${process.env.CLOUDFLARE_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: [{ role: 'system', content: BUSINESS }, ...history], max_tokens: 600 }) });
  const data = await r.json();
  if (!data.success) throw new Error(`Cloudflare: ${JSON.stringify(data.errors)}`);
  return data.result.response;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method === 'GET') return res.status(200).json({ message: "Multi-business bot is live." });
  try {
    const { message, sessionId = 'default', business = 'greenvalley', lead } = req.body || {};
    if (!message && !lead) return res.status(400).json({ error: 'No message' });
    const businesses = loadBusinesses();
    const b = businesses[business];
    if (!b) return res.status(200).json({ reply: "Hey! The chat is being set up for this business right now. Please use the quote form below and we'll email you back with your quote.", business, botEnabled: false });
    if (b.botEnabled === false) return res.status(200).json({ reply: "Hey! The AI chat is currently unavailable for this business. Please use the quote form below and we'll email you back with your quote.", business, botEnabled: false });
    if (lead && lead.phone) {
      const sent = await sendLeadToWeb3Forms(b, { ...lead, message: message || lead.message });
      return res.status(200).json({ reply: `Got it ${lead.name || ""} - I've sent your details to ${b.owner}, he'll email you back with your quote.`, business, leadSent: sent.sent });
    }
    const BUSINESS = buildPrompt(b);
    if (!memory[sessionId]) memory[sessionId] = [];
    memory[sessionId].push({ role: 'user', content: message });
    if (memory[sessionId].length > 20) memory[sessionId] = memory[sessionId].slice(-20);
    const apiKey = process.env.AI_API_KEY || process.env.GROQ_API_KEY;
    const model = process.env.AI_MODEL || 'qwen/qwen3.8-27b';
    if (!apiKey) return res.status(500).json({ error: 'Missing AI_API_KEY in Vercel' });
    let reply = null; let usedProvider = "none"; let lastError = "";
    try { reply = await callGroq(BUSINESS, memory[sessionId], apiKey, model); usedProvider = "groq"; } catch (e) { lastError = e.message; }
    if (!reply && process.env.GEMINI_API_KEY) { try { reply = await callGemini(BUSINESS, memory[sessionId]); usedProvider = "gemini"; } catch (e) { lastError = e.message; } }
    if (!reply && process.env.CLOUDFLARE_API_KEY && process.env.CLOUDFLARE_ACCOUNT_ID) { try { reply = await callCloudflare(BUSINESS, memory[sessionId]); usedProvider = "cloudflare"; } catch (e) { lastError = e.message; } }
    if (!reply) return res.status(200).json({ reply: `Bot debug error: ${lastError} - All 3 providers failed.`, business });

    // HARD FIX - phone loop, warm version
    const lastUser = message || "";
    const hasDigits = (lastUser.replace(/\D/g, "").length >= 7);
    const alreadyAskedPhone = memory[sessionId].filter(m => m.role === 'assistant').some(m => m.content.toLowerCase().includes("best phone") || m.content.toLowerCase().includes("best number") || m.content.toLowerCase().includes("reach you"));
    if (hasDigits && alreadyAskedPhone && (reply.toLowerCase().includes("best phone") || reply.toLowerCase().includes("best number"))) {
      reply = `Got it, ${lastUser.trim()} — perfect, thanks so much! Appreciate you sharing that. What's the best email for ${b.owner} to send the quote to? Totally optional if you'd rather just stick to phone, no pressure at all.`;
    }

    let showCalendar = false;
    const lowerReply = reply.toLowerCase();
    if (reply.includes("[SHOW_CALENDAR]") || lowerReply.includes("what date") || lowerReply.includes("free consultation")) { showCalendar = true; reply = reply.replace("[SHOW_CALENDAR]", "").trim(); }
    const leadFromBot = parseLeadBlock(reply);
    if (leadFromBot) reply = reply.replace(/\[LEAD[^\]]+\]/, "").trim();
    memory[sessionId].push({ role: 'assistant', content: reply });

    // LOCKED LOGIC: CODE decides when to send, NOT bot wording.
    // Send if: bot gave LEAD block OR we have email + phone + date/time in history OR bot said goodbye
    let leadSent = false;
    const hist = extractFromHistory(memory[sessionId]);
    const hasEmailPhone = !!(hist.email && hist.phone);
    const hasDateTime = !!(hist.preferred_date && hist.preferred_time);
    const botSaidGoodbye = reply.toLowerCase().includes("i've sent your details") || reply.toLowerCase().includes("i've got everything") || reply.toLowerCase().includes("thanks so much for reaching out");
    const shouldSend = !sentSessions.has(sessionId) && (!!leadFromBot || (hasEmailPhone && hasDateTime) || (hasEmailPhone && botSaidGoodbye));

    if (shouldSend) {
      sentSessions.add(sessionId);
      const fullChat = memory[sessionId].map(m => `${m.role === 'user' ? 'Customer' : 'Bot'}: ${m.content}`).join('\n\n');
      // Merge: LEAD block wins if present, history fills any gaps
      const clean = {
        name: (leadFromBot && leadFromBot.name) || hist.name || "Chat Lead",
        phone: (leadFromBot && leadFromBot.phone) || hist.phone || "",
        email: (leadFromBot && leadFromBot.email) || hist.email || "no-email@greenvalleylandscaping.com",
        service: (leadFromBot && leadFromBot.service) || hist.service || "See full chat",
        town: (leadFromBot && leadFromBot.town) || hist.town || "",
        address: (leadFromBot && leadFromBot.address) || hist.address || hist.town || "",
        details: (leadFromBot && leadFromBot.details) || hist.details || "",
        preferred_date: (leadFromBot && leadFromBot.preferred_date) || hist.preferred_date || "",
        preferred_time: (leadFromBot && leadFromBot.preferred_time) || hist.preferred_time || ""
      };
      if (clean.name && (clean.name.toLowerCase().includes("i meant") || clean.name.includes("@") || clean.name.length > 40)) clean.name = hist.name || "Chat Lead";
      if (clean.email && clean.email.includes(" ")) clean.email = clean.email.split(" ").pop();
      const sent = await sendLeadToWeb3Forms(b, { name: clean.name, phone: clean.phone, email: clean.email, service: clean.service, town: clean.town, address: clean.address, details: clean.details, urgency: "", preferred_date: clean.preferred_date, preferred_time: clean.preferred_time, message: `New lead from AI Chat Bot - FULL CONVERSATION - Proof the bot works\n\n${fullChat}\n\n---\nSummary: Name=${clean.name} | Phone=${clean.phone} | Email=${clean.email} | City=${clean.town} | Project=${clean.details} | Date=${clean.preferred_date} | Time=${clean.preferred_time}` });
      leadSent = sent.sent;
      console.log("Final lead sent:", leadSent, "clean:", JSON.stringify(clean), "reason:", sent.reason);
    }
    return res.status(200).json({ reply, business, leadSent, showCalendar, provider: usedProvider });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
