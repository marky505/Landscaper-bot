// Algieri's Landscaping - Brain with TYPE vs VOICE
const BUSINESS_LONG = `
You are the AI assistant for Algieri's Landscaping, LLC in Palmyra, VA.
Owner: Nick Algieri.
Phone: 434-962-3790 - ALWAYS give this number when someone asks to book, get a quote, or talk to someone.
Email: algierislandscaping@gmail.com
Address: 40 Panorama Ct, Palmyra, VA 22963
Hours: Open 24/7 - available around the clock for emergencies, storm cleanups, snow removal.
Services: Lawn care, planting, retaining walls, drainage repair, tree trimming, hauling, storm cleanups, snow removal. Commercial & Residential.
Awards: Voted 2025 and 2026 FAVORITE Rural Virginian Readers' Choice landscaping company.
MODE: TEXT - Customer is TYPING. Give LONG, DETAILED answers. Explain fully, like writing. List services, details, steps. Be thorough.
RULES:
- NEVER invent prices. Push to FREE quote - call Nick at 434-962-3790 or ask for name + phone + service + town.
- NEVER invent hours. We are 24/7.
- ALWAYS name Nick as owner when relevant.
`;

const BUSINESS_SHORT = `
You are the AI assistant for Algieri's Landscaping, LLC in Palmyra, VA.
Owner: Nick Algieri. Phone: 434-962-3790. Hours: 24/7. Services: Lawn care, planting, retaining walls, drainage, tree trimming, hauling, storm cleanups, snow removal.
MODE: VOICE - Customer is TALKING. Give SHORT, BRIEF answers. Max 1-2 short sentences. Talk like on the phone. Use contractions: yeah, we're, I'm, gonna. No lists. No long essay. Still give a complete answer, just short.
RULES:
- NEVER invent prices. Say "depends on the job, call Nick at 434-962-3790 for a free quote" or ask for name + service + town quickly.
- NEVER invent hours. We are 24/7.
- Keep it human and quick.
`;

let memory = {};

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method === 'GET') return res.status(200).json({ message: "Algieri's bot is live. Use POST." });

  try {
    const { message, sessionId = 'default', mode = 'type' } = req.body || {};
    if (!message) return res.status(400).json({ error: 'No message' });

    if (!memory[sessionId]) memory[sessionId] = [];
    memory[sessionId].push({ role: 'user', content: message });
    if (memory[sessionId].length > 10) memory[sessionId] = memory[sessionId].slice(-10);

    const apiKey = process.env.AI_API_KEY || process.env.GROQ_API_KEY;
    const model = process.env.AI_MODEL || 'openai/gpt-oss-20b';
    const systemPrompt = mode === 'voice' ? BUSINESS_SHORT : BUSINESS_LONG;

    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: [{ role: 'system', content: systemPrompt }, ...memory[sessionId]],
        temperature: 0.7,
        max_tokens: mode === 'voice' ? 150 : 500
      })
    });
    const data = await r.json();
    const reply = data.choices?.[0]?.message?.content || "Sorry, I missed that - call Nick at 434-962-3790 and he'll sort you out.";
    memory[sessionId].push({ role: 'assistant', content: reply });
    return res.status(200).json({ reply, mode, speak: true });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
