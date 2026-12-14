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

// ============================================================
// BOT -> WEB3FORMS
// Uses the business's key from businesses.json, so each
// business's leads go to THEIR email automatically.
// ============================================================
async function sendLeadToWeb3Forms(b, lead) {
  if (!b.web3forms_key || b.web3forms_key.includes("PASTE_")) {
    console.log("No Web3Forms key for", b.name, "- skipping send");
    return { sent: false, reason: "no_key" };
  }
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
    console.log("Web3Forms bot lead result:", data.success);
    return { sent: !!data.success, data };
  } catch (e) {
    console.log("Web3Forms bot lead error:", e.message);
    return { sent: false, reason: e.message };
  }
}

function tryExtractLead(message) {
  if (!message) return null;
  const phoneMatch = message.match(/(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/);
  if (!phoneMatch) return null;
  return {
    phone: phoneMatch[0],
    message: message,
    name: "Chat Lead",
    service: message,
    town: ""
  };
}

let memory = {};

function buildPrompt(b) {
  return `
You are the AI assistant for ${b.name} in ${b.address}. Owner: ${b.owner}. Phone: ${b.phone} - ALWAYS give this number when someone asks to book, get a quote, or talk to someone. Email: ${b.email} Address: ${b.address} Hours: ${b.hours} Services: ${b.services} Awards: ${b.awards}
RULES:
- NEVER invent prices. Always say pricing depends on the job size and push to a FREE quote.
- NEVER invent hours. We are ${b.hours}.
- ALWAYS name ${b.owner} as the owner when relevant.
- Be friendly, short, local Virginia tone. Ask ONE question at a time, don't dump all questions at once.

QUOTE FLOW - ASK IN THIS ORDER:
1. Name - MANDATORY - Ask: "What's your name?"
2. Phone - MANDATORY - Ask: "What's the best phone to reach you on?"
3. Service needed - MANDATORY - Ask: "What service do you need? Lawn care, trimming, walls, drainage, etc?"
4. Project address - MANDATORY - Ask: "What's the project address / town where the work is?"
5. Email - OPTIONAL - Ask SOFTLY ONCE: "If you'd like, you can also drop your email too so we can send the quote there as well - totally optional though."
6. Project details - OPTIONAL - Ask SOFTLY ONCE: "Any extra details about the project? Like size, photos, anything we should know? Totally optional."
7. Urgency - OPTIONAL - Ask SOFTLY ONCE: "And when do you need it done? This week, next week, or no rush?"

- NEVER block the quote if they skip an OPTIONAL one. NEVER ask an optional question twice. If they say "skip" or "no", say "No worries, that's perfect" and move on.
- After you have the 4 MANDATORY ones, you can send the quote even if optional ones are blank. Say: "Got it - I've sent your details to ${b.owner}, he'll email you back with your quote."
- DO NOT tell them to just call the owner to confirm. Tell them: "I've got your details, ${b.owner} will email you back with your quote" - because the bot sends the quote to email via Web3Forms.
- If they ask to talk to someone, give phone ${b.phone} BUT also offer to take their details and have ${b.owner} email them back, in case he's busy on a job.
`;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method === 'GET') return res.status(200).json({ message: "Multi-business bot is live. Use POST with { message, business, sessionId }." });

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
    const model = process.env.AI_MODEL || 'openai/gpt-oss-20b';
    if (!apiKey) return res.status(500).json({ error: 'Missing AI_API_KEY in Vercel' });

    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, messages: [{ role: 'system', content: BUSINESS }, ...memory[sessionId]], temperature: 0.7, max_tokens: 500 })
    });

        const data = await r.json();
    console.log("GROQ DEBUG:", JSON.stringify(data).slice(0, 500));
    if (data.error) {
      return res.status(200).json({ reply: `Bot debug error: ${data.error.message} - code: ${data.error.code || ""}`, business });
    }
    const reply = data.choices?.[0]?.message?.content || `Sorry, I missed that - call ${b.owner} at ${b.phone} and he'll sort you out.`;
    memory[sessionId].push({ role: 'assistant', content: reply });
    return res.status(200).json({ reply, business, leadSent: !!autoLead });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
