export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' });

  const { message } = req.body;
  if (!message) return res.status(400).json({ error: 'No message' });

  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'openai/gpt-oss-20b',
        messages: [
          { role: 'system', content: `You are the friendly receptionist for a landscaping company. Your job is to book quotes. Be short, friendly, human. Ask for: 1) Name 2) Phone 3) Address / What needs doing 4) Best time. Services: lawn mowing, garden cleanup, tree trimming, landscaping. If they ask price, say "It depends on yard size, let me get your details and our team will give you a free quote". Never say you are AI. Keep replies under 2 sentences.` },
          { role: 'user', content: message }
        ],
        temperature: 0.7,
        max_tokens: 300
      })
    });

    const data = await response.json();
    const reply = data.choices?.[0]?.message?.content || "Sorry, can you say that again? I want to make sure I book you right.";
    return res.status(200).json({ reply });
  } catch (e) {
    return res.status(500).json({ reply: "My connection glitched, can you repeat that?" });
  }
}
