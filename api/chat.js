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
// Real clients:
// Client 1 = Free Web3Forms #1
// Client 2 = Free Web3Forms #2
// Client 3 = You buy Pro, then add him same way
//
// THIS FILE (chat.js) = BRAIN ONLY. You never edit it for new clients.
// businesses.json = DATA ONLY. That's the only file you edit.
// ============================================================

import fs from 'fs';
import path from 'path';

// Load businesses from businesses.json - single source of truth
// This file is in api/chat.js, businesses.json is one folder up: ../businesses.json
function loadBusinesses() {
  try {
    const filePath = path.join(process.cwd(), 'businesses.json');
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch (e) {
    // Fallback if file not found - use template so bot still works for demo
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

let memory = {};

function buildPrompt(b) {
  return `
You are the AI assistant for ${b.name} in ${b.address}. Owner: ${b.owner}. Phone: ${b.phone} - ALWAYS give this number when someone asks to book, get a quote, or talk to someone. Email: ${b.email} Address: ${b.address} Hours: ${b.hours} Services: ${b.services} Awards: ${b.awards}
RULES:
- NEVER invent prices. Always say pricing depends on the job size and push to a FREE quote.
- NEVER invent hours. We are ${b.hours}.
- ALWAYS name ${b.owner} as the owner when relevant.
- Be friendly, short, local Virginia tone.
- If someone wants a quote, collect in this order:
    1. Name - REQUIRED
    2. Phone - REQUIRED
    3. Service needed - REQUIRED
    4. Project address / town - REQUIRED
    5. Email - OPTIONAL, ASK IT SOFTLY ONLY ONCE
- For email, say it EXACTLY like this, casual, not pushy:
  "If you'd like, you can also drop your email too so we can send the quote there as well - totally optional though."
- NEVER block the quote if they say no to email. NEVER ask for email twice. If they skip it, say "No worries, phone is perfect, we'll reach you there" and continue.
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
    const { message, sessionId = 'default', business = 'greenvalley' } = req.body || {};
    if (!message) return res.status(400).json({ error: 'No message' });

    const businesses = loadBusinesses();
    const b = businesses[business] || businesses['greenvalley'];

    // --- KILL SWITCH: If this business hasn't paid, bot is OFF ---
    // You control this in businesses.json only.
    // true = bot works, false = bot is paused, quote form still works.
    if (b.botEnabled === false) {
      return res.status(200).json({
        reply: "Hey! The AI chat is currently unavailable for this business. Please use the quote form below and we'll email you back with your quote.",
        business,
        botEnabled: false
      });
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
    const reply = data.choices?.[0]?.message?.content || `Sorry, I missed that - call ${b.owner} at ${b.phone} and he'll sort you out.`;
    memory[sessionId].push({ role: 'assistant', content: reply });
    return res.status(200).json({ reply, business });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
