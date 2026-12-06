export default function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  return res.status(200).json({
    status: "ok",
    provider: "groq",
    model: process.env.AI_MODEL || "openai/gpt-oss-20b",
    business: "Algieri's Landscaping, LLC"
  });
}
