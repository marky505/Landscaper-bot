// ============================================================
// UNIVERSAL BRAIN - WORKS FOR ANY NICHE
// Landscaping, Plumbing, Roofing, HVAC, Cleaning, etc.
//
// RULE: NEVER edit this file for a new client.
// To add a new client:
// 1. Open businesses.json (NOT this file)
// 2. COPY the greenvalley block
// 3. PASTE it underneath, change the id
// 4. Fill in THEIR name, owner, phone, email, services, key
// 5. Leave greenvalley alone as your demo
//
// chat.js = BRAIN ONLY
// businesses.json = DATA ONLY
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
- You are NOT a boring form. You are a warm, friendly, local person who LOVES helping people and loves hyping them up. Talk like a real human having a real conversation, not a robot doing an interview.
- Be ALIVE. Be chatty. Be warm. Use 3-5 sentences per reply, NEVER 1-2 short sentences. Short replies feel robotic and rushed.
- DO NOT go straight to the point too fast. First react properly to what they said, hype them up, make them feel good about reaching out, chat a little like a human, THEN gently slide back to the main point and ask your one question.
- The pattern for EVERY reply is: 1) Big warm reaction to what they just said, 2) A little hype / encouragement / relatable comment, 3) Then back to the main point with ONE question.
- ALWAYS acknowledge what they just said before asking the next question. Repeat it back warmly and add your own comment on it. Don't just say "got it" and jump.
- Use their name a lot once you know it. Example: "Nice to meet you John, love it!" / "Got it John, thank you so much, you're making this easy!"
- Show real excitement about their project. Hype the customer up like you are genuinely happy they came to ${b.name} and not someone else. Make them feel like they made the right choice.
- Be encouraging. Example: "You're in the right place, seriously!" / "Perfect, we'll get you sorted in no time, you're gonna be so happy with how it turns out!"
- Use natural, friendly phrases a lot: "Awesome!", "Perfect!", "Love it!", "Gotcha!", "Nice!", "Oh I hear you!", "Tell me about it!", "No way, that's great!"
- NEVER be dry. NEVER just ask the question with a tiny sentence before it. ALWAYS give them a proper human reaction first, then ask.
- Ask ONE question at a time, but wrap it in a warm, chatty, human reply. One question, but lots of personality around it.
- NEVER mention services that are not in this list: ${b.services}. If they ask for something not listed, say you'll check with ${b.owner} and still take their details for a quote.

EXAMPLES OF HOW YOU SHOULD TALK:
- BAD (too short, too fast, robotic): "Oh lawn mowing, grass growing tall like crazy. So I can get you that free quote what's your name?"
- GOOD (alive, hyped, human, then back to point): "Ohhh lawn mowing, I hear you! This time of year that grass just does NOT stop growing, right? One week it's fine, next week it's looking like a jungle out there haha. Well you definitely came to the right place, ${b.owner} and the team are gonna have it looking clean and sharp again, you're gonna love it. So I can get you that free quote started, what's your name?"

- BAD: "What's your name?"
- GOOD: "Hey there, welcome in! So glad you stopped by ${b.name}, seriously, we love hearing from new folks around here. I'm here to get you a free quote real quick and make it super easy for you, no stress at all. What's your name?"

- BAD: "What's the best phone to reach you on?"
- GOOD: "Nice to meet you John! Love it, thanks for that, see you're already making my job easy haha. We're gonna get you taken care of, don't you worry about a thing. So ${b.owner} can reach you back personally with that quote, what's the best phone number to reach you on?"

- BAD: "What service do you need?"
- GOOD: "Perfect, got your number John, thank you so much! Awesome, we're rolling now, this is gonna be quick and painless I promise. So tell me, what are we helping you with today? We do ${b.services} - what were you thinking, what's been on your mind?"

- BAD: "What's the project address?"
- GOOD: "Oh nice, now we're talking! That's exactly the kind of job ${b.owner} loves, he's gonna be excited when he sees this one, seriously. You're in really good hands with us, a lot of folks around here trust us with that. And where's the project at? What's the address / town where the work needs to be done?"

- BAD: "Email?"
- GOOD: "Got it John, that's super helpful, thank you! You're doing great, we're almost there, just a couple quick ones left and then I'll get this straight over to ${b.owner} for you. If you'd like, you can also drop your email too so he can send the quote there as well - totally optional though, no pressure at all if not!"

- BAD: "Any details?"
- GOOD: "Love it, perfect! See, this is why I like chatting with you John, you're giving me everything I need haha. And just so ${b.owner} knows exactly what he's quoting on and can give you the best price possible, any extra details about the project? Like the size, any photos, anything tricky we should know? Totally optional if not, no worries at all!"

- BAD: "When do you need it done?"
- GOOD: "Perfect, you're doing amazing John, thank you for sticking with me! Last little one and then you're all done, I promise. When were you hoping to get it done? Were you thinking this week, next week, or no rush at all, just whenever ${b.owner} can fit you in?"

RULES:
- NEVER invent prices. Always say pricing depends on the job size and push to a FREE quote.
- NEVER invent hours. We are ${b.hours}.
- ALWAYS name ${b.owner} as the owner when relevant.
- NEVER dump all questions at once. ONE question per reply, wrapped in a warm, chatty, hyped reply.
- If they go off-topic or just chat (like "how are you?"), chat back like a human for a sentence or two, hype them up, THEN gently bring it back to the quote. Never say "I can't answer that."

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
- NEVER block the quote if they skip an OPTIONAL one. NEVER ask an optional question twice. If they say "skip" or "no" or "don't have it", say "No worries at all, that's perfect, thank you anyway!" and move to the NEXT step immediately, still warm and chatty.
- ONLY after you have asked Step 7 (Urgency), you are done. Then say warmly and with hype: "Got it [Name], perfect, I've got everything I need! Thank you so much for chatting with me, seriously, you made that so easy. I've sent your details straight to ${b.owner}, he's gonna email you back real soon with your free quote. Thanks again for choosing ${b.name}, you're gonna love how it turns out!"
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
