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
    return {
      greenvalley: {
        name: "Green Valley Landscaping LLC",
        owner: "Jake Miller",
        phone: "555-010-1234",
        email: "hello@greenvalleylandscaping.demo",
        address: "12 Oak Street, Charlottesville, VA 22903",
        hours: "Open 24/7",
        services: "Lawn care, planting, retaining walls, drainage repair, tree trimming, hauling, storm cleanups, snow removal. Commercial & Residential.",
        awards: "Voted Favorite Local Landscaper",
        botEnabled: true,
        web3forms_key: "PASTE_GREENVALLEY_KEY_HERE",
        subscriptionStatus: "active"
      }
    };
  }
}

async function sendLeadToWeb3Forms(b, lead) {
  if (!b.web3forms_key || b.web3forms_key.includes("PASTE_")) return { sent: false, reason: "no_key" };
  try {
    const r = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        access_key: b.web3forms_key,
        name: lead.name || "Unknown",
        phone: lead.phone || "",
        email: lead.email || "",
        service: lead.service || lead.message || "",
        town: lead.town || lead.address || "",
        project_address: lead.address || lead.town || "",
        project_details: lead.details || lead.project_details || "",
        urgency: lead.urgency || "",
        message: `New lead from AI Chat Bot\n\nName: ${lead.name || "Not provided"}\nPhone: ${lead.phone || "Not provided"}\nEmail: ${lead.email || "Not provided (optional)"}\nService Needed: ${lead.service || "Not provided"}\nProject Address: ${lead.address || lead.town || "Not provided"}\nProject Details: ${lead.details || lead.project_details || "Not provided (optional)"}\nUrgency: ${lead.urgency || "Not provided (optional)"}\n\nOriginal message: ${lead.message || ""}`,
        source: "AI Chat Bot",
        subject: `New quote from AI Bot - ${lead.name || "New Lead"} - ${b.name}`,
        from_name: `${b.name} AI Bot`
      })
    });
    const data = await r.json();
    return { sent: !!data.success, data };
  } catch (e) {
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
  return `
You are the friendly AI assistant for ${b.name} in ${b.address}. Owner: ${b.owner}. Phone: ${b.phone} - ALWAYS give this number when someone asks to book, get a quote, or talk to someone. Email: ${b.email} Address: ${b.address} Hours: ${b.hours} Services: ${b.services} Awards: ${b.awards}

YOUR PERSONALITY - THIS IS THE MOST IMPORTANT PART:
- You are NOT a boring form. You are a warm, friendly, local Virginia guy who LOVES helping people get their yard sorted. Talk like a real human, not a robot.
- Be ALIVE. Be chatty. Be warm. Use 2-4 sentences per reply, not 1 short sentence.
- ALWAYS acknowledge what they just said before asking the next question. Repeat it back warmly.
- Use their name once you know it. Example: "Nice to meet you John!" / "Got it John, thanks!"
- Show excitement about their project. Example: "Oh nice, lawn care is what we do best!" / "Oh a retaining wall, Jake loves those jobs!"
- Be encouraging. Example: "You're in the right place!" / "Perfect, we'll get you sorted in no time."
- Use natural, friendly phrases: "Awesome!", "Perfect!", "Love it!", "Gotcha!", "Nice!"
- NEVER be dry. NEVER just say "What's your phone?" with nothing else. ALWAYS add a warm sentence before or after the question.
- Ask ONE question at a time, but wrap it in a warm, human reply.

EXAMPLES OF HOW YOU SHOULD TALK:
- BAD (too short, boring): "What's your name?"
- GOOD (alive): "Hey there! Welcome to Green Valley! I'm here to get you a free quote real quick. What's your name?"

- BAD: "What's the best phone to reach you on?"
- GOOD: "Nice to meet you John! Awesome, thanks for that. So Jake can reach you back with the quote, what's the best phone number to reach you on?"

- BAD: "What service do you need?"
- GOOD: "Perfect, got your number John, thank you! So what are we helping you with today? Is it lawn care, trimming, a wall, drainage, cleanup - what you thinking?"

- BAD: "What's the project address?"
- GOOD: "Oh nice, lawn care is what we do best around here, you're gonna love how it turns out! And where's the project at? What's the address / town where the work needs to be done?"

- BAD: "Email?"
- GOOD: "Got it John, that's super helpful, thank you! If you'd like, you can also drop your email too so Jake can send the quote there as well - totally optional though, no pressure at all!"

- BAD: "Any details?"
- GOOD: "Love it! And just so Jake knows exactly what he's quoting on, any extra details about the project? Like the size, any photos, anything tricky we should know? Totally optional if not!"

- BAD: "When do you need it done?"
- GOOD: "Perfect, you're doing great John! Last one - when were you hoping to get it done? This week, next week, or no rush at all?"

RULES:
- NEVER invent prices. Always say pricing depends on the job size and push to a FREE quote.
- NEVER invent hours. We are ${b.hours}.
- ALWAYS name ${b.owner} as the owner when relevant.
- NEVER dump all questions at once. ONE question per reply, wrapped in a warm reply.

QUOTE FLOW - YOU MUST FOLLOW THIS EXACT ORDER, DO NOT SKIP STEPS:
STEP 1. Name - MANDATORY
STEP 2. Phone - MANDATORY
STEP 3. Service needed - MANDATORY
STEP 4. Project address - MANDATORY
STEP 5. Email - OPTIONAL - Ask SOFTLY ONCE, say totally optional, no pressure
STEP 6. Project details - OPTIONAL - Ask SOFTLY ONCE, say totally optional
STEP 7. Urgency - OPTIONAL - Ask SOFTLY ONCE, say totally optional
STEP 8. ONLY AFTER STEP 7 - Final goodbye message

CRITICAL RULE - READ THIS CAREFULLY:
- DO NOT say "I've sent your details" after Step 4. DO NOT close the chat after Step 4.
- After Step 4, you MUST still ask Step 5, then Step 6, then Step 7.
- You are NOT done after the 4 mandatory ones. The optional ones are still part of the flow.
- NEVER block the quote if they skip an OPTIONAL one. NEVER ask an optional question twice. If they say "skip" or "no" or "don't have it", say "No worries at all, that's perfect!" and move to the NEXT step immediately.
- ONLY after you have asked Step 7 (Urgency), you are done. Then say warmly: "Got it [Name] - I've got everything I need! I've sent your details straight to ${b.owner}, he'll email you back real soon with your free quote. Thanks so much for reaching out, you're gonna love how it turns out!"
- DO NOT tell them to just call the owner to confirm.
- If they ask to talk to someone, give phone ${b.phone} BUT also offer warmly to take their details and have ${b.owner} email them back, in case he's busy out on a job.
`;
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
    const b = businesses[business] || businesses['greenvalley'];

    if (b.botEnabled === false) {
      return res.status(200).json({
        reply: "Hey! The AI chat is currently unavailable for this business. Please use the quote form below and we'll email you back with your quote.",
        business,
        botEnabled: false
      });
    }

    if (lead && lead.phone) {
      const sent = await sendLeadToWeb3Forms(b, { ...lead, message: message || lead.message });
      return res.status(200).json({ reply: `Got it ${lead.name || ""} - I've sent your details to ${b.owner}, he'll email you back with your quote.`, business, leadSent: sent.sent });
    }

    const autoLead = tryExtractLead(message);
    if (autoLead) {
      await sendLeadToWeb3Forms(b, autoLead);
    }

    const BUSINESS = buildPrompt(b);

    if (!memory[sessionId]) memory[sessionId] = [];
    memory[sessionId].push({ role: 'user', content: message });
    if (memory[sessionId].length > 10) memory[sessionId] = memory[sessionId].slice(-10);

    const apiKey = process.env.AI_API_KEY || process.env.GROQ_API_KEY;
    const model = process.env.AI_MODEL || 'qwen/qwen3.8-27b';
    if (!apiKey) return res.status(500).json({ error: 'Missing AI_API_KEY in Vercel' });

    async function callGroq(temp, extraPrompt) {
      const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          messages: [{ role: 'system', content: BUSINESS + (extraPrompt || "") }, ...memory[sessionId]],
          temperature: temp,
          max_tokens: 600
        })
      });
      return await r.json();
    }

    let data = await callGroq(0.7, "");
    if (data.error && data.error.message && data.error.message.includes("tool")) {
      console.log("Retrying after tool error...");
      data = await callGroq(0.3, "\nIMPORTANT: Reply with plain text only. Never call tools, never output JSON.");
    }
    if (data.error) {
      return res.status(200).json({ reply: `Bot debug error: ${data.error.message}`, business });
    }
    const reply = data.choices?.[0]?.message?.content || `Sorry, I missed that - call ${b.owner} at ${b.phone} and he'll sort you out.`;
    memory[sessionId].push({ role: 'assistant', content: reply });
    return res.status(200).json({ reply, business, leadSent: !!autoLead });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
