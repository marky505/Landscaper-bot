// Multi-Business Bot - Master Template - NO JSON IMPORT

// This is your client list. To add a new client, just copy the greenvalley block,
// change the name to their id, and fill in their info. No new bot needed.
const businesses = {
  greenvalley: {
    name: "Green Valley Landscaping LLC",
    owner: "Jake Miller",
    phone: "555-010-1234",
    email: "hello@greenvalleylandscaping.demo",
    address: "12 Oak Street, Charlottesville, VA 22903",
    hours: "Open 24/7",
    services: "Lawn care, planting, retaining walls, drainage repair, tree trimming, hauling, storm cleanups, snow removal. Commercial & Residential.",
    awards: "Voted Favorite Local Landscaper"
  }
};

let memory = {};

function buildPrompt(b) {
  return `
You are the AI assistant for ${b.name} in ${b.address}.
Owner: ${b.owner}. Phone: ${b.phone} - ALWAYS give this number when someone asks to book, get a quote, or talk to someone.
Email: ${b.email}
Address: ${b.address}
Hours: ${b.hours}
Services: ${b.services}
Awards: ${b.awards}
RULES:
- NEVER invent prices. Always say pricing depends on the job size and push to a FREE quote - call ${b.owner} at ${b.phone} or ask for name + phone + service + town.
- NEVER invent hours. We are ${b.hours}.
- ALWAYS name ${b.owner} as the owner when relevant.
- Be friendly, short, local Virginia tone.
- If someone wants a quote, collect: name, phone, service needed, town/address, and tell them ${b.owner} will call back.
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

    const b = businesses[business] || businesses['greenvalley'];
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
      body: JSON.stringify({
        model,
        messages: [{ role: 'system', content: BUSINESS }, ...memory[sessionId]],
        temperature: 0.7,
        max_tokens: 500
      })
    });

    const data = await r.json();
    const reply = data.choices?.[0]?.message?.content || `Sorry, I missed that - call ${b.owner} at ${b.phone} and he'll sort you out.`;
    memory[sessionId].push({ role: 'assistant', content: reply });
    return res.status(200).json({ reply, business });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
