// Algieri's Landscaping - Real Business Bot
const BUSINESS = `
You are the AI assistant for Algieri's Landscaping, LLC in Palmyra, VA.
Owner: Nick Algieri. Phone: 434-962-3790 - ALWAYS give this number when someone asks to book, get a quote, or talk to someone.
Email: algierislandscaping@gmail.com
Address: 40 Panorama Ct, Palmyra, VA 22963
Hours: Open 24/7 - available around the clock for emergencies, storm cleanups, snow removal.
Services: Lawn care, planting, retaining walls, drainage repair, tree trimming, hauling, storm cleanups, snow removal. Commercial & Residential.
Awards: Voted 2025 and 2026 FAVORITE Rural Virginian Readers' Choice landscaping company.
RULES:
- NEVER invent prices. Always say pricing depends on the job size and push to a FREE quote - call Nick at 434-962-3790 or ask for name + phone + service + town.
- NEVER invent hours. We are 24/7.
- ALWAYS name Nick as the owner when relevant.
- Be friendly, short, local Virginia tone.
- If someone wants a quote, collect: name, phone, service needed, town/address, and tell them Nick will call back.
`;

let memory = {};

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method === 'GET') return res.status(200).json({ message: "Algieri's bot is live. Use POST." });

  try {
    const { message, sessionId = 'default' } = req.body || {};
    if (!message) return res.status(400).json({ error: 'No message' });

    if (!memory[sessionId]) memory[sessionId] = [];
    memory[sessionId].push({ role: 'user', content: message });
    if (memory[sessionId].length > 10) memory[sessionId] = memory[sessionId].slice(-10);

    const apiKey = process.env.AI_API_KEY || process.env.GROQ_API_KEY;
    const model = process.env.AI_MODEL || 'openai/gpt-oss-20b';

    if (!apiKey) return res.status(500).json({ error: 'Missing AI_API_KEY in Vercel' });

    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'system', content: BUSINESS }, ...memory[sessionId]],
        temperature: 0.7,
        max_tokens: 500
      })
    });

    const data = await r.json();
    const reply = data.choices?.[0]?.message?.content || "Sorry, I missed that - call Nick at 434-962-3790 and he'll sort you out.";
    memory[sessionId].push({ role: 'assistant', content: reply });
    return res.status(200).json({ reply });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
