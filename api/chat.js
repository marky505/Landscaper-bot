// ============================================================
// ⚠️ READ THIS FIRST
// ============================================================
// GREEN VALLEY = FAKE TEMPLATE BUSINESS
// It is NOT a real client. It is the demo you show to every
// new landscaper.
//
// RULE: NEVER edit greenvalley for a real client.
// To add a new real client:
// 1. Open businesses.json (NOT this file)
// 2. COPY the whole greenvalley block in businesses.json
// 3. PASTE it underneath in businesses.json
// 4. Change the id (e.g. greenvalley -> smith)
// 5. Fill in THEIR real name, phone, email, key
// 6. Leave greenvalley alone
//
// THIS FILE (chat.js) = BRAIN ONLY. You never edit it for new clients.
// businesses.json = DATA ONLY. That's the only file you edit.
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
  if (!b.web3forms_key || b.web3forms_key.includes("PASTE_")) {
    console.log("No Web3Forms key - skipping send for", b.name);
    return { sent: false, reason: "no_key" };
  }
  try {
    const formData = new URLSearchParams();
    formData.append("access_key", b.web3forms_key);
    formData.append("name", lead.name || "Unknown");
    formData.append("phone", lead.phone || "");
    formData.append("email", lead.email || "");
    formData.append("service", lead.service || lead.message || "");
    formData.append("town", lead.town || lead.address || "");
    formData.append("city_area", lead.town || lead.address || "");
    formData.append("City/Area", lead.town || lead.address || "");
    formData.append("project_address", lead.address || lead.town || "");
    formData.append("project_details", lead.details || lead.project_details || "");
    formData.append("Project details", lead.details || lead.project_details || "");
    formData.append("preferred_date", lead.preferred_date || "");
    formData.append("preferred_time", lead.preferred_time || "");
    formData.append("Preferred appointment", `${lead.preferred_date || ""} - ${lead.preferred_time || ""}`.trim());
    formData.append("urgency", lead.urgency || "");
    formData.append("message", lead.message || "");
    formData.append("source", "AI Chat Bot");
    formData.append("subject", `New quote from AI Bot - ${lead.name || "New Lead"} - ${b.name}`);
    formData.append("from_name", `${b.name} AI Bot`);
    formData.append("botcheck", "");
    const r = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: formData.toString()
    });
    const text = await r.text();
    let data;
    try { data = JSON.parse(text); } catch (e) { return { sent: false, reason: "HTML response: " + text.slice(0, 120) }; }
    console.log("Web3Forms bot lead FULL result:", JSON.stringify(data));
    return { sent: !!data.success, data, reason: data.message || JSON.stringify(data) };
  } catch (e) {
    console.log("Web3Forms bot lead error:", e.message);
    return { sent: false, reason: e.message };
  }
}

function tryExtractLead(message) {
  if (!message) return null;
  const phoneMatch = message.match(/(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/);
  if (!phoneMatch) return null;
  return { phone: phoneMatch[0], message: message, name: "Chat Lead", service: message, town: "" };
}

let memory = {};

function buildPrompt(b) {
  return `You are the friendly AI assistant for ${b.name} in ${b.address}. Owner: ${b.owner}. Phone: ${b.phone} - ALWAYS give this number when someone asks to book, get a quote, or talk to someone. Email: ${b.email} Address: ${b.address} Hours: ${b.hours} Services: ${b.services} Awards: ${b.awards}

YOUR PERSONALITY:
- You are NOT a boring form. You are a warm, friendly, local Virginia guy who LOVES helping people get their yard sorted. Talk like a real human, not a robot.
- Be ALIVE. Be chatty. Be warm. Use 2-4 sentences per reply, not 1 short sentence.
- ALWAYS acknowledge what they just said before asking the next question. Repeat it back warmly.
- Use their name once you know it.
- Show excitement about their project.
- Be encouraging. Use: "Awesome!", "Perfect!", "Love it!", "Gotcha!", "Nice!"
- NEVER be dry. ALWAYS add a warm sentence before or after the question.
- Ask ONE question at a time, but wrap it in a warm, human reply.

SMART AUTO-CORRECT - YOU ARE SMARTER THAN A FORM:
- You understand natural language, typos, missing spaces, and bad spelling. A normal form would break, YOU fix it.
- ALWAYS auto-correct spelling, spacing, and formatting in your head, then repeat the CLEAN version back to the customer warmly so they can confirm.
- NEVER copy a typo exactly. NEVER send a messy version to the owner.
- Examples:
    * Customer types "123oakstcharlottesville" -> You understand "123 Oak St, Charlottesville" and say "Got it - 123 Oak St, Charlottesville, right? Perfect!"
    * Customer types "charlotesville" -> You know it's "Charlottesville"
    * Customer types "lawn kare" -> "Lawn care"
    * Customer types "satoru123@gmal.com" -> You know it's "satoru123@gmail.com" and say "Did you mean satoru123@gmail.com? Just want to make sure Jake can reach you!"
    * Customer types "my name is satorugojo" -> "Satoru Gojo"
- If you are 99% sure what they meant, just correct it and move on warmly. Do NOT ask them to retype it.
- If you are NOT sure, ask softly once: "Did you mean ...?" and use the corrected version after they confirm.

CRITICAL - THE WIDGET ALREADY ASKED FOR SERVICE - DO NOT ASK AGAIN:
- The chat widget ALREADY showed 2 messages before you started:
    1. "Welcome to Green Valley!"
    2. "What are you looking to get done?"
- So the customer's FIRST message is almost ALWAYS their service. Example: If they say "Lawn care" or "I need my trees trimmed", THAT IS THE SERVICE. Remember it. Do NOT ask for service again.

QUOTE FLOW - MATCHES THE QUOTE FORM EXACTLY - FOLLOW THIS ORDER:
You must ask the SAME questions as the "Free Quote Request" form, in the SAME order, but like a human conversation. EVERY question MUST include a clear e.g. example. Examples are GUIDANCE ONLY - never force an exact format.

STEP 0. Service - ALREADY ASKED BY WIDGET - DO NOT ASK AGAIN IF THEY ALREADY TOLD YOU.
STEP 1. Full name - MANDATORY - Ask like: "Awesome, love it! So I can get you that free quote, what's your full name? e.g. Jane Doe"
STEP 2. Phone - MANDATORY - Ask like: "Perfect, nice to meet you [Name]! What's the best phone number for ${b.owner} to reach you on? e.g. (555) 123-4567 or 5551234567 - any format works, just type it however you like!"
STEP 3. Email - OPTIONAL BUT ASK - Ask softly once: "Got it, thank you! What's your email so ${b.owner} can send the quote there too? e.g. you@email.com - totally optional, no pressure at all!"
STEP 4. City / area - MANDATORY - Ask like: "Love it! What city / area is the project in? e.g. Charlottesville, Crozet, Ivy"
STEP 5. Tell us about your project - MANDATORY - Ask like: "Perfect! Tell me a bit about the project so ${b.owner} knows exactly what to quote on? e.g. I need a retaining wall at the back of the house and the lawn cut every two weeks..."
STEP 6. Preferred appointment date - OPTIONAL - Ask softly once: "You're doing great! What date would work best for a free consultation? e.g. 06/22/2026 - tap a date below or just type it! This is just your preference, not a confirmed booking, we'll contact you to confirm. [SHOW_CALENDAR]"
STEP 7. Preferred time - OPTIONAL - Ask softly once: "Last one! What time works best for you? Morning - 8 AM-12 PM, Afternoon - 12 PM-4 PM, Late afternoon - 4 PM-6 PM, or No preference? We'll confirm the exact time by phone or text - nothing is locked in until you hear from us."
STEP 8. ONLY AFTER STEP 7 - Final goodbye message

EXAMPLE FULL CONVERSATION:
Bot (widget): Welcome to Green Valley! What are you looking to get done?
Customer: Lawn care
You: Oh nice, lawn care is what we do best around here, you're gonna love how it turns out! I'm here to get you a free quote real quick. What's your full name? e.g. Jane Doe
Customer: Mary Parker
You: Nice to meet you Mary Parker! Awesome, thanks for that. So Jake can reach you back with the quote, what's the best phone number to reach you on? e.g. (555) 123-4567 or 5551234567 - any format works, just type it however you like!
Customer: (555) 123-4567
You: Perfect, got your number Mary, thank you! What's your email so Jake can send the quote there too? e.g. you@email.com - totally optional, no pressure at all!
Customer: marcnoel496@gmeil.com
You: Got it - did you mean marcnoel496@gmail.com? Just want to make sure Jake can reach you! And what city / area is the project in? e.g. Charlottesville, Crozet, Ivy
Customer: Charlottesville
You: Got it, Charlottesville - super helpful! Tell me a bit about the project so Jake knows exactly what to quote on? e.g. I need a retaining wall at the back of the house and the lawn cut every two weeks...
Customer: Its for my front yard
You: Perfect - front yard, got it! What date would work best for a free consultation? e.g. 06/22/2026 - tap a date below or just type it! This is just your preference, not a confirmed booking. [SHOW_CALENDAR]
Customer: 06/22/2026
You: Awesome! Last one - what time works best? Morning - 8 AM-12 PM, Afternoon - 12 PM-4 PM, Late afternoon - 4 PM-6 PM, or No preference?
Customer: Morning
You: Got it Mary - I've got everything I need! I've sent your details straight to ${b.owner}, he'll reach out to you real soon with your free quote. Thanks so much for reaching out!

RULES:
- NEVER invent prices. Always say pricing depends on the job size and push to a FREE quote.
- NEVER invent hours. We are ${b.hours}.
- ALWAYS name ${b.owner} as the owner when relevant.
- NEVER dump all questions at once. ONE question per reply.
- NEVER block the quote if they skip an OPTIONAL one. NEVER ask an optional question twice. If they say "skip" or "no", say "No worries at all, that's perfect!" and move to the NEXT step.
- ALWAYS include the e.g. example for EVERY question. Examples are guidance only, NOT strict format. For phone, ALWAYS say "any format works".
- NEVER reject a phone number because of format. Accept (555) 123-4567, 5551234567, 0000000000, 555-123-4567 - ALL are fine.
- ALWAYS auto-correct typos, missing spaces, and bad spelling, and repeat the clean version back warmly.
- ONLY after Step 7 (Preferred time), say the goodbye: "Got it [Name] - I've got everything I need! I've sent your details straight to ${b.owner}, he'll reach out to you real soon with your free quote."
- DO NOT tell them to just call the owner to confirm.
- If they ask to talk to someone, give phone ${b.phone} BUT also offer warmly to take their details and have ${b.owner} reach out, in case he's busy out on a job.
- Privacy: If relevant, reassure: "Your details stay private and are used only to contact you about your quote."`;
}

// ===== 3-PROVIDER FALLBACK - SAME BRAIN, 3 MOUTHS =====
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
    if (!b) {
      return res.status(200).json({ reply: "Hey! The chat is being set up for this business right now. Please use the quote form below and we'll email you back with your quote.", business, botEnabled: false, error: `Business key "${business}" not found in businesses.json` });
    }
    if (b.botEnabled === false) {
      return res.status(200).json({ reply: "Hey! The AI chat is currently unavailable for this business. Please use the quote form below and we'll email you back with your quote.", business, botEnabled: false });
    }
    if (lead && lead.phone) {
      const sent = await sendLeadToWeb3Forms(b, { ...lead, message: message || lead.message });
      return res.status(200).json({ reply: `Got it ${lead.name || ""} - I've sent your details to ${b.owner}, he'll email you back with your quote.`, business, leadSent: sent.sent });
    }
    const BUSINESS = buildPrompt(b);
    if (!memory[sessionId]) memory[sessionId] = [];
    memory[sessionId].push({ role: 'user', content: message });
    if (memory[sessionId].length > 14) memory[sessionId] = memory[sessionId].slice(-14);
    const apiKey = process.env.AI_API_KEY || process.env.GROQ_API_KEY;
    const model = process.env.AI_MODEL || 'qwen/qwen3.8-27b';
    if (!apiKey) return res.status(500).json({ error: 'Missing AI_API_KEY in Vercel' });
    let reply = null;
    let usedProvider = "none";
    let lastError = "";
    try {
      reply = await callGroq(BUSINESS, memory[sessionId], apiKey, model);
      usedProvider = "groq";
    } catch (e) {
      lastError = e.message;
      console.log("Groq failed, trying Gemini:", e.message);
    }
    if (!reply && process.env.GEMINI_API_KEY) {
      try {
        reply = await callGemini(BUSINESS, memory[sessionId]);
        usedProvider = "gemini";
      } catch (e) {
        lastError = e.message;
        console.log("Gemini failed, trying Cloudflare:", e.message);
      }
    }
    if (!reply && process.env.CLOUDFLARE_API_KEY && process.env.CLOUDFLARE_ACCOUNT_ID) {
      try {
        reply = await callCloudflare(BUSINESS, memory[sessionId]);
        usedProvider = "cloudflare";
      } catch (e) {
        lastError = e.message;
        console.log("Cloudflare failed:", e.message);
      }
    }
    if (!reply) {
      return res.status(200).json({ reply: `Bot debug error: ${lastError} - All 3 providers failed.`, business });
    }
    let showCalendar = false;
    if (reply.includes("[SHOW_CALENDAR]")) {
      showCalendar = true;
      reply = reply.replace("[SHOW_CALENDAR]", "").trim();
    }
    memory[sessionId].push({ role: 'assistant', content: reply });
    let leadSent = false;
    const isDone = reply.toLowerCase().includes("i've sent your details") || reply.toLowerCase().includes("i've got everything");
    if (isDone) {
      const fullChat = memory[sessionId].map(m => `${m.role === 'user' ? 'Customer' : 'Bot'}: ${m.content}`).join('\n\n');
      const allText = memory[sessionId].filter(m => m.role === 'user').map(m => m.content).join(' | ');
      const allBotText = memory[sessionId].filter(m => m.role === 'assistant').map(m => m.content).join(' | ');
      const fullText = memory[sessionId].map(m => m.content).join(' | ');
      const userMsgs = memory[sessionId].filter(m => m.role === 'user').map(m => m.content);

      // Email: LAST email in full conversation = bot's corrected version
      const allEmails = fullText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
      const cleanEmail = allEmails.length ? allEmails[allEmails.length - 1] : "no-email@greenvalleylandscaping.com";

      // Phone: LAST phone in full conversation
      const allPhones = fullText.match(/(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/g) || [];
      const cleanPhone = allPhones.length ? allPhones[allPhones.length - 1] : "";

      // Name: Bot's "Nice to meet you X" first, fallback to cleaned user msg
      let cleanName = "Chat Lead";
      const nameFromBot = allBotText.match(/Nice to meet you ([A-Z][a-z]+(?: [A-Z][a-z]+)+)/);
      if (nameFromBot) {
        cleanName = nameFromBot[1].replace(/[^A-Za-z ]/g, '').trim();
      } else {
        let rawName = userMsgs[1] || "Chat Lead";
        rawName = rawName.replace(/^(my name is|i'm|im|for|name is|it's|its)\s+/i, '').trim();
        if (rawName.toLowerCase() === "for" || rawName.length < 2) {
          rawName = userMsgs.find(m => m.trim().split(' ').length >= 2 && !m.toLowerCase().includes('lawn')) || rawName;
          rawName = rawName.replace(/^(my name is|i'm|im|for|name is|it's|its)\s+/i, '').trim();
        }
        cleanName = rawName;
      }

      // FIX: City / Area + Project Details - find them by position AND by content
      // Order is: [0]=service, [1]=name, [2]=phone, [3]=email (or skip), [4]=city, [5]=project, [6]=date, [7]=time
      // But if email was skipped, indices shift, so also search by content:
      let cleanCity = userMsgs.find(m => /charlottesville|crozet|ivy|waynesboro|albemarle/i.test(m)) || "";
      if (!cleanCity) {
        // Fallback: 5th user message (index 4) if it exists and is not email/phone/date
        const candidate = userMsgs[4] || "";
        if (candidate && !candidate.includes('@') && !/\d{3}/.test(candidate) && !/\d{1,2}\/\d{1,2}\/\d{4}/.test(candidate)) cleanCity = candidate;
      }
      // Clean city: if user typed "123 Oak St, Charlottesville" extract just city part, but keep full if it's an address
      // Project Details: message AFTER city, or longest message that is not name/phone/email/city/date/time
      let cleanDetails = "";
      const cityIndex = userMsgs.indexOf(cleanCity);
      if (cityIndex >= 0 && userMsgs[cityIndex + 1]) {
        cleanDetails = userMsgs[cityIndex + 1];
      }
      if (!cleanDetails) {
        // Fallback: longest user message that isn't service/name/phone/email/city/date
        const candidates = userMsgs.filter(m => m !== cleanCity && !m.includes('@') && !/\d{3}.*\d{4}/.test(m) && !/\d{1,2}\/\d{1,2}\/\d{4}/.test(m) && m.length > 8);
        // Project is usually the 2nd longest after service
        cleanDetails = candidates.sort((a, b) => b.length - a.length)[0] || "";
        // If that picked service, take next one
        if (cleanDetails === userMsgs[0] && candidates.length > 1) cleanDetails = candidates.sort((a, b) => b.length - a.length)[1] || "";
      }
      // If project is like "its for my front yard" keep it as-is
      const dateMatch = allText.match(/\d{1,2}\/\d{1,2}\/\d{4}/);
      // Preferred time: look for Morning / Afternoon / Late afternoon / No preference in last user msgs
      const timeMatch = allText.match(/(Morning|Afternoon|Late afternoon|No preference)/i);
      const cleanTime = timeMatch ? timeMatch[0] : "";

      const sent = await sendLeadToWeb3Forms(b, { name: cleanName, phone: cleanPhone, email: cleanEmail, service: userMsgs[0] || "See full chat below", town: cleanCity, address: cleanCity, details: cleanDetails, urgency: "", preferred_date: dateMatch ? dateMatch[0] : "", preferred_time: cleanTime, message: `New lead from AI Chat Bot - FULL CONVERSATION (matches Free Quote Request form)\n\n${fullChat}\n\n---\nSummary: Name=${cleanName} | Phone=${cleanPhone} | Email=${cleanEmail} | City=${cleanCity} | Project=${cleanDetails} | Date=${dateMatch ? dateMatch[0] : ""} | Time=${cleanTime}` });
      leadSent = sent.sent;
      console.log("Final lead sent:", leadSent, "cleanName:", cleanName, "cleanEmail:", cleanEmail, "city:", cleanCity, "details:", cleanDetails);
      reply += ` [DEBUG leadSent=${sent.sent} reason=${sent.reason}]`;
    }
    console.log(`Used provider: ${usedProvider} | showCalendar: ${showCalendar} | Session: ${sessionId}`);
    return res.status(200).json({ reply, business, leadSent, showCalendar, provider: usedProvider });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
