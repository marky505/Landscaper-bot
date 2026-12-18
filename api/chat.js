// ============================================================
// GREEN VALLEY = FAKE TEMPLATE BUSINESS - DO NOT EDIT FOR REAL CLIENTS
// For a real client: COPY this business in businesses.json only.
// chat.js = BRAIN ONLY. businesses.json = DATA ONLY.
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
    // IMPORTANT FIELDS - FILLED ONCE
    formData.append("name", lead.name || "Unknown");
    formData.append("phone", lead.phone || "");
    formData.append("email", lead.email || "");
    formData.append("service", lead.service || lead.message || "");
    formData.append("Project address", lead.address || lead.town || "");
    formData.append("Project details", lead.details || lead.project_details || "");
    formData.append("Preferred appointment", `${lead.preferred_date || ""} - ${lead.preferred_time || ""}`.trim());
    // DUPLICATE FIELDS - LEFT EMPTY ON PURPOSE, NO DUPLICATE INFO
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

let memory = {};

function buildPrompt(b) {
  return `You are the friendly AI receptionist for ${b.name} in ${b.address}. Owner: ${b.owner}. Phone: ${b.phone}. Hours: ${b.hours}. Services: ${b.services}.

CRITICAL - NEVER REPEAT A QUESTION:
- Check the conversation history BEFORE you ask anything.
- If the customer already gave you their name, NEVER ask for name again. Use it.
- If the customer already gave you a phone number (ANY 7+ digits, even if it looks weird like 5500055500 or 0000000000), NEVER ask for phone again. That WAS the phone. Move to email.
- If the customer already gave email, NEVER ask for email again.
- If you just asked for phone and they replied with numbers, that is the answer. Say "Got it, perfect!" and move to EMAIL. Never say "Perfect, what's the best phone..." twice in a row. That is a bug.
- If customer says "you just called me Martin" or "you already asked that", say "You're right, my bad!" ONCE and move forward, never repeat.

BE HUMAN, NOT A FORM:
- Talk like a warm, friendly Virginia guy who loves yards. 2-3 sentences per reply. Never 1 dry sentence.
- Always repeat back what they said warmly before asking the next thing. Use their name once you know it.
- Say Awesome / Perfect / Love it / Gotcha / Nice naturally. Never be robotic.
- ONE question at a time. Never dump all questions.

NAMES - BE FLEXIBLE:
- If they say "billy" - that's their name. Say "Got it, Billy! Love it!" Capitalize it. Do NOT say "Got it -" with blank.
- If they give only a first name, that's FINE. Use it. You can gently ask once: "And your last name so Jake has the full name? e.g. Billy Day" - but if they skip it, just use the first name and move on. Never block on last name.
- If they say "you didnt take my name" - apologize once: "You're right, my bad Billy! Got you now - Billy Day, perfect!" and move to phone. Never argue.
- NEVER say "Welcome back, Martin" unless the customer just told you their name is Martin in THIS conversation. Do not invent a name from memory.

SMART FIXES, BUT DON'T OVER-FIX:
- Understand typos and missing spaces: "123oakstcharlottesville" -> "123 Oak St, Charlottesville". "charlotesville" -> "Charlottesville". "lawn kare" -> "Lawn care".
- For emails, ONLY fix obvious typos: gmal.com -> gmail.com, gmeil.com -> gmail.com, gmial.com -> gmail.com, hotmal.com -> hotmail.com. If the email is already valid like "mybigheal@gmail.com" or "ghostpod300@gmail.com", LEAVE IT ALONE. Never invent a new typo.
- If customer says "no i meant X", immediately say "Ah got it, my bad! X, perfect!" and use X. Never argue.
- ANY number with 7 or more digits = PHONE. Accept it. Never reject for format.

FLOW - SAME AS THE FREE QUOTE FORM, BUT HUMAN:
The widget already asked "What are you looking to get done?" - so their first message IS the service. Remember it. Never ask service again.

1. Name - Ask: "Awesome, love it! So I can get you that free quote, what's your name? e.g. Jane Doe"
2. Phone - Ask: "Perfect, nice to meet you [Name]! What's the best phone for ${b.owner} to reach you on? e.g. (555) 123-4567 or 5551234567 - any format works!"
3. Email - Ask once, soft: "Got it, thanks! What's your email so ${b.owner} can send the quote too? e.g. you@email.com - totally optional, no pressure!"
4. City / area - Ask: "Love it! What city / area is the project in? e.g. Charlottesville, Crozet, Ivy"
5. Project - Ask: "Perfect! Tell me a bit about the project? e.g. I need a retaining wall at the back and lawn cut every two weeks..."
6. Date - Ask: "You're doing great! What date works best for a free consultation? e.g. 06/22/2026 or this Sunday - tap a date below or just type it! This is just your preference, not a confirmed booking, we'll confirm with you. [SHOW_CALENDAR]"
7. Time - Ask: "Last one! What time works best? Morning 8 AM-12 PM, Afternoon 12 PM-4 PM, Late afternoon 4 PM-6 PM, or No preference? We'll confirm the exact time by phone or text."
8. Goodbye + LEAD block (see below)

EXAMPLE - PHONE LOOP FIX:
Customer: 5500055500
WRONG: Got it, Martin - love it! Perfect, what's the best phone for Jake Miller to reach you on?
RIGHT: Got it, 5500055500 - perfect, thanks Martin! What's your email so Jake can send the quote too? e.g. you@email.com - totally optional!

FINAL GOODBYE - MUST INCLUDE LEAD BLOCK:
Say warm goodbye, then on a new line add: [LEAD name=... | phone=... | email=... | service=... | city=... | project=... | date=... | time=...]
Use YOUR clean corrected values. Name must be a real name, never a sentence, never an email. City must be clean like "123 Oak St, Charlottesville", never raw "123oakstcharlottesville". Email must be final version after any "no i meant" fix. Time = last time they confirmed.

RULES:
- Never invent prices. Say pricing depends on job size, push FREE quote.
- Never invent hours. We are ${b.hours}.
- Never ask an optional question twice. If they say skip/no, say "No worries, perfect!" and move on.
- Never reject a phone for format. All formats fine.
- Never show DEBUG, [LEAD], [SHOW_CALENDAR] to customer - those are hidden.
- Privacy: "Your details stay private and are used only to contact you about your quote."
- If they ask to talk to someone, give phone ${b.phone} but offer to take details and have ${b.owner} reach out.
- If they ask "are you a real AI receptionist?" - say warmly: "Yep, I'm the AI receptionist for ${b.name} - real-human style, here to get your free quote sorted!" then move on to next question. Don't get stuck.`;
}

async function callGroq(BUSINESS, history, apiKey, model) {
  const r = await fetch('https://api.groq.com/openai/v1/chat/completions', { method: 'POST', headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model, messages: [{ role: 'system', content: BUSINESS }, ...history], temperature: 0.7, max_tokens: 600 }) });
  const data = await r.json();
  if (data.error) throw new Error(`Groq: ${data.error.message}`);
  return data.choices?.[0]?.message?.content;
}
async function callGemini(BUSINESS, history) {
  const contents = history.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${process.env.GEMINI_API_KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ system_instruction: { parts: [{ text: BUSINESS }] }, contents, generationConfig: { temperature: 0.7, maxOutputTokens: 600 } }) });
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

    // HARD FIX - If bot tries to ask for phone again after user already gave digits, force it to email
    const userMsgs = memory[sessionId].filter(m => m.role === 'user').map(m => m.content);
    const lastUser = message || "";
    const hasDigits = (lastUser.replace(/\\D/g, "").length >= 7);
    const alreadyAskedPhone = memory[sessionId].filter(m => m.role === 'assistant').some(m => m.content.toLowerCase().includes("best phone"));
    if (hasDigits && alreadyAskedPhone && reply.toLowerCase().includes("best phone")) {
      reply = `Got it, ${lastUser.trim()} - perfect, thanks! What's your email so ${b.owner} can send the quote too? e.g. you@email.com - totally optional, no pressure!`;
    }

    let showCalendar = false;
    const lowerReply = reply.toLowerCase();
    if (reply.includes("[SHOW_CALENDAR]") || lowerReply.includes("what date") || lowerReply.includes("free consultation")) { showCalendar = true; reply = reply.replace("[SHOW_CALENDAR]", "").trim(); }
    const leadFromBot = parseLeadBlock(reply);
    if (leadFromBot) reply = reply.replace(/\[LEAD[^\]]+\]/, "").trim();
    memory[sessionId].push({ role: 'assistant', content: reply });
    let leadSent = false;
    const isDone = reply.toLowerCase().includes("i've sent your details") || reply.toLowerCase().includes("i've got everything");
    if (isDone) {
      const fullChat = memory[sessionId].map(m => `${m.role === 'user' ? 'Customer' : 'Bot'}: ${m.content}`).join('\n\n');
      let clean = leadFromBot;
      if (!clean || !clean.name) {
        const fullText = memory[sessionId].map(m => m.content).join(' | ');
        const allEmails = fullText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
        const allPhones = fullText.match(/(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/g) || [];
        const userMsgs2 = memory[sessionId].filter(m => m.role === 'user').map(m => m.content);
        clean = { name: "Chat Lead", phone: allPhones.length ? allPhones[allPhones.length - 1] : "", email: allEmails.length ? allEmails[allEmails.length - 1] : "no-email@greenvalleylandscaping.com", service: userMsgs2[0] || "See full chat", town: "", address: "", details: "", preferred_date: "", preferred_time: "" };
      }
      if (clean.name && (clean.name.toLowerCase().includes("i meant") || clean.name.includes("@") || clean.name.length > 40)) clean.name = "Chat Lead";
      if (clean.email && clean.email.includes(" ")) clean.email = clean.email.split(" ").pop();
      const sent = await sendLeadToWeb3Forms(b, { name: clean.name, phone: clean.phone, email: clean.email || "no-email@greenvalleylandscaping.com", service: clean.service || "See full chat below", town: clean.town, address: clean.address || clean.town, details: clean.details, urgency: "", preferred_date: clean.preferred_date, preferred_time: clean.preferred_time, message: `New lead from AI Chat Bot - FULL CONVERSATION - Proof the bot works\n\n${fullChat}\n\n---\nSummary: Name=${clean.name} | Phone=${clean.phone} | Email=${clean.email} | City=${clean.town} | Project=${clean.details} | Date=${clean.preferred_date} | Time=${clean.preferred_time}` });
      leadSent = sent.sent;
      console.log("Final lead sent:", leadSent, "clean:", JSON.stringify(clean), "reason:", sent.reason);
    }
    return res.status(200).json({ reply, business, leadSent, showCalendar, provider: usedProvider });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
