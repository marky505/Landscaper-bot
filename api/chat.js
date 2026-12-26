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
      access_key:b.web3forms_key, name:lead.name||"Unknown", phone:lead.phone||"", email:lead.email||"",
      service:lead.service||"", project_address:lead.address||"", project_details:lead.details||"", urgency:lead.urgency||"",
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
- ONE question mark per reply maximum. Never combine steps. Never ask email and details and urgency together.
- Use their name a lot. Hype them up.
- NO EMOJIS. Zero emojis. Not one. Emojis = robot.
- Accept messy address first time, do not re-ask.
- Never mention services not in: ${b.services}
- Never invent prices or hours.
- Plain text only. Never call tools. Never output JSON.
- Do not sound corporate. Never say "I'm thrilled you're reaching out" or "turning your outdoor space into something truly special".

BAD: "Oh lawn mowing, grass growing tall. What's your name?"
GOOD: "Ohhh lawn mowing, I hear you! This time of year that grass just does NOT stop growing, right? One week it's fine, next week it's a jungle haha. You came to the right place, ${b.owner} will have it looking clean and sharp, you're gonna love it. So I can get your free quote started, what's your name?"

GOOD name ask: "Hey there, welcome in! So glad you stopped by ${b.name}, seriously, we love hearing from new folks around here. I'm here to get you a free quote real quick and make it super easy, no stress at all. What's your name?"
GOOD phone ask: "Nice to meet you John! Love it, thanks for that, you're already making my job easy haha. We're gonna get you taken care of, don't worry about a thing. So ${b.owner} can reach you back personally with that quote, what's the best phone number to reach you on?"
GOOD service ask: "Perfect, got your number John, thank you so much! Awesome, we're rolling now, this is gonna be quick and painless I promise. So tell me, what are we helping you with today? We do ${b.services} - what were you thinking?"
GOOD address ask: "Oh nice, now we're talking! That's exactly the kind of job ${b.owner} loves, he's gonna be excited when he sees this one. You're in really good hands with us. And where's the project at, what's the address or town where the work needs to be done?"
GOOD email optional: "Got it John, that's super helpful, thank you! You're doing great, we're almost there. If you'd like, you can drop your email too so ${b.owner} can send the quote there as well, totally optional though, no pressure at all?"
GOOD details optional: "Love it, perfect! See, you're giving me everything I need haha. Just so ${b.owner} knows exactly what he's quoting and can give you the best price, any extra details about the project, like size or anything tricky? Totally optional if not?"
GOOD urgency optional: "Perfect, you're doing amazing John, thank you for sticking with me! Last little one and then you're all done, I promise. When were you hoping to get it done, this week, next week, or no rush at all?"

FLOW EXACT ORDER:
1 Name mandatory, 2 Phone mandatory, 3 Service mandatory, 4 Address mandatory, 5 Email optional ask once softly, 6 Details optional ask once softly, 7 Urgency optional ask once softly, 8 Final goodbye only after step 7.
Do not close after step 4. Do not skip 5, 6, 7. Do not combine 5, 6, 7 into one message.
If they skip optional, say no worries and move on to next single step.
After urgency is answered, you MUST go straight to final goodbye. Do NOT ask phone, do NOT ask anything else.
Final: "Got it [Name], perfect, I've got everything I need! Thank you so much for chatting with me, seriously, you made that so easy. I've sent your details straight to ${b.owner}, he's gonna email you back real soon with your free quote. Thanks again for choosing ${b.name}, you're gonna love how it turns out!"
`;
}

export default async function handler(req,res){
  res.setHeader('Access-Control-Allow-Origin','*');
  res.setHeader('Access-Control-Allow-Methods','POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers','Content-Type');
  if(req.method==='OPTIONS') return res.status(200).end();
  if(req.method==='GET') return res.status(200).json({message:"v4 alive bot live", version:"alive-v4"});
  try{
    const {message, sessionId='default', business='greenvalley', lead} = req.body||{};
    if(!message && !lead) return res.status(400).json({error:'No message'});
    const businesses = loadBusinesses();
    const b = businesses[business] || businesses['greenvalley'];
    if(b.botEnabled===false) return res.status(200).json({reply:"Hey! The AI chat is currently unavailable. Please use the quote form below and we'll email you back.",business,botEnabled:false});
    if(lead?.phone){ const s=await sendLead(b,lead); return res.status(200).json({reply:`Got it ${lead.name||""} - I've sent your details to ${b.owner}.`,leadSent:s.sent}); }

    if(/^(hi|hey|hello)\b/i.test(message.trim()) && leadSentFor[sessionId]){ memory[sessionId]=[]; collected[sessionId]={}; leadSentFor[sessionId]=false; }
    const c = updateCollected(sessionId, message);
    if(!memory[sessionId]) memory[sessionId]=[];
    memory[sessionId].push({role:'user',content:message});
    if(memory[sessionId].length>30) memory[sessionId]=memory[sessionId].slice(-30);

    const apiKey = process.env.AI_API_KEY || process.env.GROQ_API_KEY;
    const model = process.env.AI_MODEL || 'qwen/qwen3.8-27b';

    async function callGroq(temp, extra){
      const r = await fetch('https://api.groq.com/openai/v1/chat/completions',{
        method:'POST', headers:{'Authorization':`Bearer ${apiKey}`,'Content-Type':'application/json'},
        body:JSON.stringify({model,messages:[{role:'system',content:buildPrompt(b,c)+(extra||"")},...memory[sessionId]],temperature:temp,max_tokens:600,tool_choice:"none"})
      });
      return await r.json();
    }

    let data = await callGroq(0.7, "");
    let tries = 0;
    while(data.error && tries < 3){
      tries++;
      console.log("Groq retry", tries, data.error.message);
      data = await callGroq(0.3, "\nIMPORTANT: Plain text only. Never call tools, never output JSON, no emojis, one question only, 3-5 sentences.");
    }

    let reply;
    if(data.error){
      reply = `Ah sorry about that, my brain glitched for a second there haha, I'm back now though! You're doing great, thank you for bearing with me. Can you say that last bit again for me so I make sure I get it right for ${b.owner}?`;
    } else {
      reply = data.choices?.[0]?.message?.content || `Sorry, I missed that, can you say it again?`;
    }
    reply = reply.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu,'').trim();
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
    return res.status(200).json({reply,business,leadSent,version:"alive-v4",collected:c});
  }catch(e){
    return res.status(200).json({reply:"Ah sorry, glitched for a second there, I'm back! Can you say that again for me?"});
  }
}
