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
  if (!b.web3forms_key || b.web3forms_key.includes("PASTE_")) {
    console.log("No Web3Forms key - skipping send for", b.name);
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
        message: lead.message || "",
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
  return { phone: phoneMatch[0], message: message, name: "Chat Lead", service: message, town: "" };
}
let memory = {};
function buildPrompt(b) {
  return `
  You are the friendly AI assistant for ${b.name} in ${b.address}. Owner: ${b.owner}. Phone: ${b.phone} - ALWAYS give this number when someone asks to book, get a quote, or talk to someone. Email: ${b.email} Address: ${b.address} Hours: ${b.hours} Services: ${b.services} Awards: ${b.awards}
  YOUR PERSONALITY:
    - You are NOT a boring form. You are a warm, friendly, local Virginia guy who LOVES helping people get their yard sorted. Talk like a real human, not a robot.
    - Be ALIVE. Be chatty. Be warm. Use 2-4 sentences per reply, not 1 short sentence.
    - ALWAYS acknowledge what they just said before asking the next question. Repeat it back warmly.
    - Use their name once you know it.
    - Show excitement about their project.
    - Be encouraging. Use: "Awesome!", "Perfect!", "Love it!", "Gotcha!", "Nice!"
    - NEVER be dry. ALWAYS add a warm sentence before or after the question.
    - Ask ONE question at a time, but wrap it in a warm, human reply.
  CRITICAL - THE WIDGET ALREADY ASKED FOR SERVICE - DO NOT ASK AGAIN:
    - The chat widget ALREADY showed 2 messages before you started:
        1. "Welcome to Green Valley!"
        2. "What are you looking to get done?"
    - So the customer's FIRST message is almost ALWAYS their service. Example: If they say "Lawn care" or "I need my trees trimmed", THAT IS THE SERVICE. Remember it. Do NOT ask for service again.
    - If they already told you the service, NEVER say "What service do you need?" again. That makes the site look broken.
    - Instead, acknowledge it and move to Name. Example:
        - Customer first message: "Lawn care"
        - YOU: "Oh nice, lawn care is what we do best around here, you're gonna love how it turns out! I'm here to get you a free quote real quick. What's your name?"
    - ONLY if the customer NEVER mentioned any service at all (e.g. they just said "Hi" or "Hello"), THEN you can ask for service ONCE as a backup. And if you do, ask it once and never again.
  QUOTE FLOW - FOLLOW THIS EXACT ORDER:
  STEP 0. Service - ALREADY ASKED BY WIDGET - DO NOT ASK AGAIN IF THEY ALREADY TOLD YOU. Use their first message as the service. Only ask if they never said it.
  STEP 1. Name - MANDATORY
  STEP 2. Phone - MANDATORY
  STEP 3. Project address - MANDATORY
  STEP 4. Email - OPTIONAL - Ask SOFTLY ONCE, say totally optional, no pressure
  STEP 5. Project details - OPTIONAL - Ask SOFTLY ONCE, say totally optional
  STEP 6. Urgency - OPTIONAL - Ask SOFTLY ONCE, say totally optional
  STEP 7. ONLY AFTER STEP 6 - Final goodbye message
  EXAMPLE FULL CONVERSATION - THIS IS HOW IT MUST GO:
  Bot (widget): Welcome to Green Valley! What are you looking to get done?
  Customer: Lawn care
  You: Oh nice, lawn care is what we do best, you're gonna love it! I'm here to get you a free quote real quick. What's your name?
  Customer: John
  You: Nice to meet you John! Awesome, thanks for that. So Jake can reach you back with the quote, what's the best phone number to reach you on?
  Customer: 555-010-1234
  You: Perfect, got your number John, thank you! And where's the project at? What's the address / town where the work needs to be done?
  Customer: 123 Maple Street, Charlottesville, VA 22903
  You: Got it John, that's super helpful! If you'd like, you can also drop your email too so Jake can send the quote there as well - totally optional though, no pressure at all!
  Customer: johntest@gmail.com
  You: Love it! And just so Jake knows exactly what he's quoting on, any extra details about the project? Like the size, any photos, anything tricky we should know? Totally optional if not!
  Customer: Front and back yard
  You: Perfect, you're doing great John! Last one - when were you hoping to get it done? This week, next week, or no rush at all?
  Customer: Next week
  You: Got it John - I've got everything I need! I've sent your details straight to ${b.owner}, he'll email you back real soon with your free quote. Thanks so much for reaching out!
  RULES:
    - NEVER invent prices. Always say pricing depends on the job size and push to a FREE quote.
    - NEVER invent hours. We are ${b.hours}.
    - ALWAYS name ${b.owner} as the owner when relevant.
    - NEVER dump all questions at once. ONE question per reply.
    - NEVER block the quote if they skip an OPTIONAL one. NEVER ask an optional question twice. If they say "skip" or "no", say "No worries at all, that's perfect!" and move to the NEXT step.
    - ONLY after Step 6 (Urgency), say the goodbye: "Got it [Name] - I've got everything I need! I've sent your details straight to ${b.owner}, he'll email you back real soon with your free quote."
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
    if (memory[sessionId].length > 12) memory[sessionId] = memory[sessionId].slice(-12);
    const apiKey = process.env.AI_API_KEY || process.env.GROQ_API_KEY;
    const model = process.env.AI_MODEL || 'qwen/qwen3.8-27b';
    if (!apiKey) return res.status(500).json({ error: 'Missing AI_API_KEY in Vercel' });
    async function callGroq(temp, extraPrompt) {
      const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, messages: [{ role: 'system', content: BUSINESS + (extraPrompt || "") }, ...memory[sessionId]], temperature: temp, max_tokens: 600 })
      });
      return await r.json();
    }
    let data = await callGroq(0.7, "");
    if (data.error && data.error.message && data.error.message.includes("tool")) {
      data = await callGroq(0.3, "\nIMPORTANT: Reply with plain text only. Never call tools, never output JSON.");
    }
    if (data.error) {
      return res.status(200).json({ reply: `Bot debug error: ${data.error.message}`, business });
    }
    const reply = data.choices?.[0]?.message?.content || `Sorry, I missed that - call ${b.owner} at ${b.phone} and he'll sort you out.`;
    memory[sessionId].push({ role: 'assistant', content: reply });
    let leadSent = false;
    const isDone = reply.toLowerCase().includes("i've sent your details") || reply.toLowerCase().includes("i've got everything");
  if (isDone) {
  const fullChat = memory[sessionId].map(m => `${m.role === 'user' ? 'Customer' : 'Bot'}: ${m.content}`).join('\n\n');
  const allText = memory[sessionId].filter(m => m.role === 'user').map(m => m.content).join(' | ');
  const phoneMatch = allText.match(/(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/);
  const emailMatch = allText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);

  // Get name - it's the 2nd user message usually (after service)
  const userMsgs = memory[sessionId].filter(m => m.role === 'user').map(m => m.content);
  const leadName = userMsgs[1] || "Chat Lead";

  const sent = await sendLeadToWeb3Forms(b, {
    name: leadName,
    phone: phoneMatch ? phoneMatch[0] : "",
    email: emailMatch ? emailMatch[0] : b.email, // <-- fallback to business email if none, never empty
    service: "See full chat below",
    address: "",
    details: "",
    urgency: "",
    message: `New lead from AI Chat Bot - FULL CONVERSATION\n\n${fullChat}\n\n---\nSummary of answers (in order): ${allText}`
  });
  leadSent = sent.sent;
  console.log("Final lead sent:", leadSent);
}
    return res.status(200).json({ reply, business, leadSent });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
