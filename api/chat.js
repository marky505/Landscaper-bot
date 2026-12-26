// ============================================================
// UNIVERSAL BRAIN - WORKS FOR ANY NICHE
// chat.js = BRAIN ONLY, businesses.json = DATA ONLY
// ============================================================
import fs from 'fs';
import path from 'path';

function loadBusinesses() {
  try { return JSON.parse(fs.readFileSync(path.join(process.cwd(), 'businesses.json'), 'utf-8')); }
  catch (e) { return { greenvalley: {
    name:"Green Valley Landscaping LLC", owner:"Jake Miller", phone:"555-010-1234",
    email:"hello@greenvalleylandscaping.demo", address:"12 Oak Street, Charlottesville, VA 22903",
    hours:"Open 24/7", services:"Lawn care, planting, retaining walls, drainage repair, tree trimming, hauling, storm cleanups, snow removal. Commercial & Residential.",
    awards:"Voted Favorite Local Landscaper", botEnabled:true,
    web3forms_key:"PASTE_GREENVALLEY_KEY_HERE", subscriptionStatus:"active"
  }}; }
}

async function sendLead(b, lead) {
  if (!b.web3forms_key || b.web3forms_key.includes("PASTE_")) { console.log("NO KEY",lead); return {sent:false}; }
  const r = await fetch("https://api.web3forms.com/submit",{method:"POST",headers:{"Content-Type":"application/json"},
  body:JSON.stringify({access_key:b.web3forms_key,name:lead.name||"Unknown",phone:lead.phone||"",email:lead.email||"",
  service:lead.service||"",project_address:lead.address||"",project_details:lead.details||"",
  urgency:lead.urgency||"",preferred_appointment:lead.urgency||"",
  message:`New lead from AI Chat Bot\n\nName: ${lead.name||""}\nPhone: ${lead.phone||""}\nEmail: ${lead.email||"optional"}\nService: ${lead.service||""}\nAddress: ${lead.address||""}\nDetails: ${lead.details||"optional"}\nPreferred Appointment: ${lead.urgency||"optional"}\n\nFull chat:\n${lead.transcript||""}`,
  subject:`New quote from AI Bot - ${lead.name||"New Lead"} - ${b.name}`,from_name:`${b.name} AI Bot`,source:"AI Chat Bot"})});
  const d=await r.json(); return {sent:!!d.success};
}

let memory={}, collected={}, leadSentFor={};

function parsePreferredDate(message){
  const m = message.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?:\s*(?:at\s*)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?)?/i);
  if(!m) return null;
  const day=+m[1], month=+m[2], year=+m[3];
  let hour=m[4]?+m[4]:null; const min=m[5]?+m[5]:0; const ap=m[6]?.toLowerCase();
  if(hour!==null && ap==="pm" && hour<12) hour+=12;
  if(hour!==null && ap==="am" && hour===12) hour=0;
  const date=new Date(Date.UTC(year,month-1,day,hour||0,min));
  if(date.getUTCDate()!==day || date.getUTCMonth()!==month-1) return null;
  const weekday=date.toLocaleDateString('en-GB',{weekday:'long',timeZone:'UTC'});
  const monthName=date.toLocaleDateString('en-GB',{month:'long',timeZone:'UTC'});
  let timeStr="";
  if(hour!==null){ const h12=((hour+11)%12)+1; timeStr=` - ${h12}${min?":"+String(min).padStart(2,"0"):""}${hour>=12?"pm":"am"}`; }
  return `${weekday} ${day} ${monthName} ${year}${timeStr}`;
}

function updateCollected(id,message){
  if(!collected[id]) collected[id]={};
  const c=collected[id];
  const phone=message.match(/(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}|\b\d{10}\b/);
  if(phone && !c.phone) c.phone=phone[0];
  const email=message.match(/[^\s@]+@[^\s@]+\.[^\s@]+/);
  if(email && !c.email) c.email=email[0];
  const pref=parsePreferredDate(message);
  if(pref && !c.preferred) c.preferred=pref;
  return c;
}

function buildPrompt(b,c){
return `
You are the friendly AI assistant for ${b.name}. Owner: ${b.owner}. Phone: ${b.phone}. Email: ${b.email}. Address: ${b.address}. Hours: ${b.hours}. Services: ${b.services}. Awards: ${b.awards}

ALREADY COLLECTED - NEVER ASK AGAIN:
${c.phone?`- Phone: ${c.phone} ALREADY GIVEN, do not ask again`:"- Phone: not yet"}
${c.email?`- Email: ${c.email} ALREADY GIVEN, do not ask again`:"- Email: not yet"}
${c.preferred?`- Preferred appointment: ${c.preferred} ALREADY GIVEN in correct format, repeat exactly, do not ask again`:"- Preferred appointment: not yet given in correct format"}

PERSONALITY:
- Warm local human, 3-5 sentences, never 1-2 short. Big reaction, hype chat, then ONE question.
- ONE question mark max. Never combine steps.
- No emojis. No corporate phrases. Accept messy address.
- Never mention services not in: ${b.services}. Never invent prices/hours.
- Plain text only, never call tools.

GOOD name: "Hey there, welcome in! So glad you stopped by ${b.name}, seriously, we love hearing from new folks around here. I'm here to get you a free quote real quick and make it super easy, no stress at all. What's your name?"
GOOD phone: "Nice to meet you John! Love it, thanks for that, you're already making my job easy haha. We're gonna get you taken care of, don't worry. So ${b.owner} can reach you back personally, what's the best phone number to reach you on?"
GOOD service: "Perfect, got your number John, thank you so much! Awesome, we're rolling now, quick and painless I promise. So what are we helping you with today? We do ${b.services} - what were you thinking?"
GOOD address: "Oh nice, now we're talking! That's exactly the kind of job ${b.owner} loves, he's gonna be excited. You're in good hands. Where's the project at, what's the address or town?"
GOOD email: "Got it John, super helpful, thank you! You're doing great, almost there. If you'd like, drop your email too so ${b.owner} can send the quote there, totally optional, no pressure?"
GOOD details: "Love it, perfect! You're giving me everything I need haha. Just so ${b.owner} can give you the best price, any extra details, like size or anything tricky? Totally optional if not?"
GOOD preferred appointment WITH GUARD: "Perfect, you're doing amazing John, thank you for sticking with me! Last little one, when would you prefer ${b.owner} to come by? Please type yours in this format: 20/12/2027 8am - that's just an example, so use your own date, day/month/year then time, just numbers. That way we'll understand it better and it will be translated to us automatically, so ${b.owner} will see it nice and clear. Please don't write Tuesday or December in words, okay?"

DATE FORMAT GUARD - VERY IMPORTANT:
- At step 7 you MUST say: type yours in this format, that's just an example, use your own date.
- NEVER say "type exactly like this" because customer may copy 20/12/2027 literally.
- You MUST include trust reason: that way we'll understand it better and it will be translated to us automatically.
- Accept ONLY: 20/12/2027, 20/12/2027 8am, 20/12/2027 8:30am, 15/12/2027 2pm (their own date in that format)
- If wrong format like "next wednesday", "Dec 20", "20 December", DO NOT go to final. Guard back: "Ah thank you John, I totally get what you mean, can you retype yours in this format, for example: 20/12/2027 8am? Use your own date, that way we'll understand it better and it will be translated to us automatically for ${b.owner}, so nothing gets mixed up."
- Only exception: skip, no rush, anytime, don't know - accept and go to final.
- If ALREADY COLLECTED preferred appointment shown, go straight to final and repeat exactly.

FLOW: 1 Name, 2 Phone, 3 Service, 4 Address, 5 Email optional once, 6 Details optional once, 7 Preferred appointment optional once WITH GUARD, 8 Final goodbye.
Do not close after 4. Do not skip or combine 5,6,7.
After step 7 correct OR skip, go straight to final, ask nothing else.
Final: "Got it [Name], perfect, I've got everything I need! Thank you so much for chatting with me, seriously, you made that so easy. I've sent your details straight to ${b.owner}, he's gonna email you back real soon with your free quote. Thanks again for choosing ${b.name}, you're gonna love how it turns out!"
`;
}

export default async function handler(req,res){
  res.setHeader('Access-Control-Allow-Origin','*');
  res.setHeader('Access-Control-Allow-Methods','POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers','Content-Type');
  if(req.method==='OPTIONS') return res.status(200).end();
  if(req.method==='GET') return res.status(200).json({message:"v8 date format bot live",version:"alive-v8-date-format"});
  try{
    const {message,sessionId='default',business='greenvalley',lead}=req.body||{};
    if(!message && !lead) return res.status(400).json({error:'No message'});
    const businesses=loadBusinesses(); const b=businesses[business]||businesses['greenvalley'];
    if(b.botEnabled===false) return res.status(200).json({reply:"Hey! The AI chat is currently unavailable. Please use the quote form below and we'll email you back.",business});
    if(lead?.phone){
      const pref=parsePreferredDate(lead.urgency||lead.preferred_appointment||"")||lead.urgency||lead.preferred_appointment||"";
      const s=await sendLead(b,{...lead,urgency:pref});
      return res.status(200).json({reply:`Got it ${lead.name||""} - I've sent your details to ${b.owner}.`,leadSent:s.sent,preferred:pref});
    }
    if(/^(hi|hey|hello)\b/i.test(message.trim()) && leadSentFor[sessionId]){memory[sessionId]=[];collected[sessionId]={};leadSentFor[sessionId]=false;}
    const c=updateCollected(sessionId,message);
    if(!memory[sessionId]) memory[sessionId]=[];
    memory[sessionId].push({role:'user',content:message});
    if(memory[sessionId].length>30) memory[sessionId]=memory[sessionId].slice(-30);
    const apiKey=process.env.AI_API_KEY||process.env.GROQ_API_KEY;
    const model=process.env.AI_MODEL||'qwen/qwen3.8-27b';
    async function callGroq(temp,extra){
      const r=await fetch('https://api.groq.com/openai/v1/chat/completions',{method:'POST',
      headers:{'Authorization':`Bearer ${apiKey}`,'Content-Type':'application/json'},
      body:JSON.stringify({model,messages:[{role:'system',content:buildPrompt(b,c)+(extra||"")},...memory[sessionId]],temperature:temp,max_tokens:600,tool_choice:"none"})});
      return await r.json();
    }
    let data=await callGroq(0.7,""); let tries=0;
    while(data.error && tries<3){tries++;data=await callGroq(0.3,"\nPlain text only, never call tools, no emojis, one question, 3-5 sentences.");}
    let reply=data.error?`Ah sorry, my brain glitched haha, I'm back! Can you say that last bit again for ${b.owner}?`:(data.choices?.[0]?.message?.content||"Sorry, can you say that again?");
    reply=reply.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu,'').trim();
    memory[sessionId].push({role:'assistant',content:reply});
    let leadSent=false;
    if(reply.toLowerCase().includes("i've sent your details") && !leadSentFor[sessionId]){
      leadSentFor[sessionId]=true;
      const nameMatch=reply.match(/Got it ([A-Za-z]+)/);
      const sent=await sendLead(b,{name:nameMatch?nameMatch[1]:"Chat Lead",phone:c.phone||"",email:c.email||"",
      urgency:c.preferred||"",service:memory[sessionId].filter(m=>m.role==='user').map(m=>m.content).join(" | "),
      transcript:memory[sessionId].map(m=>`${m.role}: ${m.content}`).join("\n")});
      leadSent=sent.sent;
    }
    return res.status(200).json({reply,business,leadSent,version:"alive-v8-date-format",collected:c});
  }catch(e){return res.status(200).json({reply:"Ah sorry, glitched for a second, I'm back! Can you say that again?"});}
}
