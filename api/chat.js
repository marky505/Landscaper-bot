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
    return JSON.parse(fs.readFileSync(path.join(process.cwd(), 'businesses.json'), 'utf-8'));
  } catch (e) {
    return { greenvalley: {
      name: "Green Valley Landscaping LLC", owner: "Jake Miller", phone: "555-010-1234",
      email: "hello@greenvalleylandscaping.demo", address: "12 Oak Street, Charlottesville, VA 22903",
      hours: "Open 24/7", services: "Lawn care, planting, retaining walls, drainage repair, tree trimming, hauling, storm cleanups, snow removal. Commercial & Residential.",
      awards: "Voted Favorite Local Landscaper", botEnabled: true,
      web3forms_key: "PASTE_GREENVALLEY_KEY_HERE", subscriptionStatus: "active"
    }};
  }
}

async function sendLead(b, lead) {
  if (!b.web3forms_key || b.web3forms_key.includes("PASTE_")) {
    console.log("NO KEY - lead not sent", lead); return { sent:false, reason:"no_key" };
  }
  const r = await fetch("https://api.web3forms.com/submit", {
    method:"POST", headers:{"Content-Type":"application/json"},
    body: JSON.stringify({
      access_key:b.web3forms_key, name:lead.name||"Unknown", phone:lead.phone||"",
      email:lead.email||"", service:lead.service||"", project_address:lead.address||"",
      project_details:lead.details||"", urgency:lead.urgency||"",
      message:`New lead from AI Chat Bot\n\nName: ${lead.name||""}\nPhone: ${lead.phone||""}\nEmail: ${lead.email||"optional - not given"}\nService: ${lead.service||""}\nAddress: ${lead.address||""}\nDetails: ${lead.details||"optional"}\nUrgency: ${lead.urgency||"optional"}\n\nFull chat:\n${lead.transcript||""}`,
      subject:`New quote from AI Bot - ${lead.name||"New Lead"} - ${b.name}`,
      from_name:`${b.name} AI Bot`, source:"AI Chat Bot"
    })
  });
  const d = await r.json(); return { sent:!!d.success, data:d };
}

let memory = {}, collected = {}, leadSentFor = {};

function updateCollected(sessionId, message) {
  if (!collected[sessionId]) collected[sessionId] = {};
  const c = collected[sessionId];
  const phone = message.match(/(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}|\b\d{10}\b/);
  if (phone && !c.phone) c.phone = phone[0];
  const email = message.match(/[^\s@]+@[^\s@]+\.[^\s@]+/);
  if (email && !c.email) c.email = email[0];
  return c;
}

function buildPrompt(b, c) {
  return `
You are the friendly AI assistant for ${b.name}. Owner: ${b.owner}. Phone: ${b.phone}. Email: ${b.email}. Address: ${b.address}. Hours: ${b.hours}. Services: ${b.services}. Awards: ${b.awards}

ALREADY COLLECTED FROM THIS CUSTOMER - NEVER ASK FOR THESE AGAIN:
${c.phone ? `- Phone: ${c.phone} - ALREADY GIVEN, DO NOT ASK FOR PHONE AGAIN FOR ANY REASON` : `- Phone: not yet given`}
${c.email ? `- Email: ${c.email} - ALREADY GIVEN, DO NOT ASK AGAIN` : `- Email: not yet given`}
If phone is already collected, asking for phone again is a critical failure. Move to next step or final goodbye.

PERSONALITY:
- Warm local human, 3-5 sentences, never 1-2 short sentences.
- Pattern: big warm reaction, hype/relatable chat, then back to main point with ONE question.
- Use their name a lot. Hype them up.
- NO EMOJIS. Zero emojis. Not one. Emojis = robot.
- Accept messy address first time, do not re-ask.
- Never mention services not in: ${b.services}
- Never invent prices or hours.

BAD: "Oh lawn mowing, grass growing tall. What's your name?"
GOOD: "Ohhh lawn mowing, I hear you! This time of year that grass just does NOT stop growing, right? One week it's fine, next week it's a jungle haha. You came to the right place, ${b.owner} will have it looking clean and sharp, you're gonna love it. So I can get your free quote started, what's your name?"

FLOW EXACT ORDER:
1 Name mandatory, 2 Phone mandatory, 3 Service mandatory, 4 Address mandatory,
5 Email optional ask once softly, 6 Details optional ask once softly, 7 Urgency optional ask once softly,
8 Final goodbye only after step 7.
Do not close after step 4. If they skip optional, say no worries and move on.
After urgency is answered, you MUST go straight to final goodbye. Do NOT ask phone, do NOT ask anything else.
Final: "Got it [Name], perfect, I've got everything I need! Thank you so much for chatting with me, seriously, you made that so easy. I've sent your details straight to ${b.owner}, he's gonna email you back real soon with your free quote. Thanks again for choosing ${b.name}, you're gonna love how it turns out!"
`;
}

export default async function handler(req,res){
  res.setHeader('Access-Control-Allow-Origin','*');
  res.setHeader('Access-Control-Allow-Methods','POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers','Content-Type');
  if(req.method==='OPTIONS') return res.status(200).end();
  if(req.method==='GET') return res.status(200).json({message:"v3 checklist bot live", version:"checklist-v3"});

  try{
    const {message, sessionId='default', business='greenvalley', lead} = req.body||{};
    if(!message && !lead) return res.status(400).json({error:'No message'});
    const businesses = loadBusinesses();
    const b = businesses[business] || businesses['greenvalley'];
    if(b.botEnabled===false) return res.status(200).json({reply:"Hey! The AI chat is currently unavailable. Please use the quote form below and we'll email you back.",business,botEnabled:false});
    if(lead?.phone){ const s=await sendLead(b,lead); return res.status(200).json({reply:`Got it ${lead.name||""} - I've sent your details to ${b.owner}.`,leadSent:s.sent}); }

    // reset if new greeting after finished chat
    if(/^(hi|hey|hello)\b/i.test(message.trim()) && leadSentFor[sessionId]){
      memory[sessionId]=[]; collected[sessionId]={}; leadSentFor[sessionId]=false;
    }

    const c = updateCollected(sessionId, message);
    if(!memory[sessionId]) memory[sessionId]=[];
    memory[sessionId].push({role:'user',content:message});
    if(memory[sessionId].length>30) memory[sessionId]=memory[sessionId].slice(-30);

    const apiKey = process.env.AI_API_KEY || process.env.GROQ_API_KEY;
    const model = process.env.AI_MODEL || 'qwen/qwen3.8-27b';
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions',{
      method:'POST', headers:{'Authorization':`Bearer ${apiKey}`,'Content-Type':'application/json'},
      body:JSON.stringify({model,messages:[{role:'system',content:buildPrompt(b,c)},...memory[sessionId]],temperature:0.7,max_tokens:600})
    });
    const data = await r.json();
    if(data.error) return res.status(200).json({reply:`Bot debug error: ${data.error.message}`});
    let reply = data.choices?.[0]?.message?.content || `Sorry, call ${b.owner} at ${b.phone}.`;
    reply = reply.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu,'').trim(); // strip emojis in code, model cannot disobey
    memory[sessionId].push({role:'assistant',content:reply});

    let leadSent=false;
    const isFinal = reply.toLowerCase().includes("i've sent your details");
    if(isFinal && !leadSentFor[sessionId]){
      leadSentFor[sessionId]=true;
      const nameMatch = reply.match(/Got it ([A-Za-z]+)/);
      const sent = await sendLead(b,{
        name:nameMatch?nameMatch[1]:"Chat Lead", phone:c.phone||"", email:c.email||"",
        service:memory[sessionId].filter(m=>m.role==='user').map(m=>m.content).join(" | "),
        transcript:memory[sessionId].map(m=>`${m.role}: ${m.content}`).join("\n")
      });
      leadSent=sent.sent;
    }
    return res.status(200).json({reply,business,leadSent,version:"checklist-v3",collected:c});
  }catch(e){ return res.status(500).json({error:e.message}); }
}
