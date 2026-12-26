// ============================================================
// UNIVERSAL BRAIN - MERGED + SELLING + ALIVE 3-4 SENTENCES
// chat.js = BRAIN ONLY, businesses.json = DATA ONLY
// ============================================================
import fs from 'fs';
import path from 'path';
function loadBusinesses(){try{return JSON.parse(fs.readFileSync(path.join(process.cwd(),'businesses.json'),'utf-8'));}catch(e){return{greenvalley:{name:"Green Valley Landscaping LLC",owner:"Jake Miller",phone:"555-010-1234",email:"hello@greenvalleylandscaping.demo",address:"12 Oak Street, Charlottesville, VA 22903",hours:"Open 24/7",services:"Lawn care, planting, retaining walls, drainage repair, tree trimming, hauling, storm cleanups, snow removal. Commercial & Residential.",awards:"Voted Favorite Local Landscaper",botEnabled:true,web3forms_key:"PASTE_GREENVALLEY_KEY_HERE",subscriptionStatus:"active"}};}}
async function sendLeadToWeb3Forms(b,lead){
  if(!b.web3forms_key||b.web3forms_key.includes("PASTE_"))return{sent:false,reason:"no_key"};
  try{const f=new URLSearchParams();
  f.append("access_key",b.web3forms_key);f.append("name",lead.name||"Unknown");f.append("phone",lead.phone||"");f.append("email",lead.email||"");
  f.append("service",lead.service||"");f.append("Project address",lead.address||lead.town||"");f.append("Project details",lead.details||"");
  f.append("Preferred appointment",lead.preferred_appointment||"");
  f.append("Town","");f.append("City area","");f.append("City/Area","");f.append("Preferred date","");f.append("Preferred time","");f.append("Urgency",lead.urgent?"URGENT":"");
  f.append("project_details","");f.append("project_address","");f.append("message",lead.message||"");f.append("source","AI Chat Bot");
  f.append("subject",`${lead.urgent?"URGENT - ":""}New quote from AI Bot - ${lead.name||"New Lead"} - ${b.name}`);
  f.append("from_name",`${b.name} AI Bot`);f.append("botcheck","");
  const r=await fetch("https://api.web3forms.com/submit",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded","Accept":"application/json, text/html, */*","User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36","Referer":"https://greenvalleylandscaping.com/","Origin":"https://greenvalleylandscaping.com"},body:f.toString()});
  const text=await r.text();let d;try{d=JSON.parse(text);}catch(e){return{sent:false,reason:"HTML:"+text.slice(0,100)};}
  return{sent:!!d.success,reason:d.message||""};}catch(e){return{sent:false,reason:e.message};}
}
function parseLeadBlock(r){const m=r.match(/\[LEAD([^\]]+)\]/);if(!m)return null;const g=k=>{const mm=m[1].match(new RegExp(k+`=([^|]+)`,'i'));return mm?mm[1].trim():"";};return{name:g("name"),phone:g("phone"),email:g("email"),service:g("service"),town:g("city"),address:g("city"),details:g("project"),preferred_date:g("date"),preferred_time:g("time")};}
function isGreeting(t){return["hi","hello","hey","yo","hi there","hello there","hey there","good morning","good afternoon","good evening","hi!"].includes(t.toLowerCase().trim());}
function isServiceText(t,b){const l=t.toLowerCase();return(b?.services||"").toLowerCase().split(/[^a-z]+/).filter(w=>w.length>3).some(w=>l.includes(w))||["lawn","mow","tree","trim","plant","wall","drainage","haul","storm","clean","snow","yard"].some(w=>l.includes(w));}
function isCityText(t){return /\d+\s*[a-z]+\s*(st|rd|ave|dr|ct|ln|street|road|lane)\b/i.test(t)||t.toLowerCase().includes("charlot")||t.toLowerCase().includes("county")||/\b\d{5}\b/.test(t);}
function isDateText(t){return /\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}/.test(t);}
function isTimeText(t){return["morning","afternoon","evening","anytime"].some(x=>t.toLowerCase().includes(x))||/\d\s*(am|pm)/i.test(t);}
function isUrgentText(t){return["emergency","urgent","asap","tree fell","fell on","on my house","flooding","flood","storm damage","dangerous","leaning"].some(x=>t.toLowerCase().includes(x));}
function parsePreferredDate(msg){const m=msg.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?:\s*(?:at\s*)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?)?/i);if(!m)return null;const day=+m[1],mo=+m[2],yr=+m[3];let h=m[4]?+m[4]:null;const min=m[5]?+m[5]:0,ap=m[6]?.toLowerCase();if(h!==null&&ap==="pm"&&h<12)h+=12;if(h!==null&&ap==="am"&&h===12)h=0;const d=new Date(Date.UTC(yr,mo-1,day,h||0,min));if(d.getUTCDate()!==day)return null;let t="";if(h!==null)t=` - ${((h+11)%12)+1}${min?":"+String(min).padStart(2,"0"):""}${h>=12?"pm":"am"}`;return `${d.toLocaleDateString('en-GB',{weekday:'long',timeZone:'UTC'})} ${day} ${d.toLocaleDateString('en-GB',{month:'long',timeZone:'UTC'})} ${yr}${t}`;}
function upcomingDates(){const n=new Date(),l=[];for(let i=0;i<14;i++){const d=new Date(n);d.setDate(n.getDate()+i);l.push(`${i===0?"Today":i===1?"Tomorrow":""} ${d.toLocaleDateString('en-GB',{weekday:'long'})} = ${String(d.getDate()).padStart(2,"0")}/${String(d.getMonth()+1).padStart(2,"0")}/${d.getFullYear()}`.trim());}return l.join("\n");}
function extractFromHistory(h,b){
  const users=h.filter(m=>m.role==='user').map(m=>m.content),full=h.map(m=>m.content).join(' | ');
  const emails=full.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g)||[],phones=full.match(/\d[\d\s().-]{6,}\d/g)||[];
  let service="",name="",city="",date="",time="",details="",left=[];
  for(const msg of users){const t=msg.trim();
    if(isGreeting(t)||t.includes("@")||t.includes("?"))continue;
    if(t.replace(/\D/g,"").length>=7&&t.length<20&&!isDateText(t))continue;
    if(isDateText(t)){date=parsePreferredDate(t)||t;if(isTimeText(t))time=t;continue;}
    if(isCityText(t)){city=t;continue;}
    if(isServiceText(t,b)&&!service&&t.length<60){service=t;continue;}
    left.push(t);}
  if(left.length){const f=left[0];if(f.length<40&&!/\d/.test(f))name=f;else details=f;}
  if(left.length>1&&!details)details=left.slice(1).join(" ");
  return{name,service,phone:phones.at(-1)?.trim()||"",email:emails.at(-1)||"",town:city,address:city,details,preferred_date:date,preferred_time:time,urgent:isUrgentText(full)};
}
function cleanReply(reply){
  if(reply.toLowerCase().includes("i've sent your details"))return reply;
  const markers=["Got it! If you’d like","Got it! If you'd like","Got it. When would you","Got it! When would you"];
  let cut=-1;for(const mk of markers){const i=reply.indexOf(mk);if(i>40&&(cut===-1||i<cut))cut=i;}
  if(cut>40)reply=reply.slice(0,cut).trim();
  return reply;
}
let memory={},sentSessions=new Set();
function buildPrompt(b){
return `You are friendly AI receptionist for ${b.name} in ${b.address}. Owner: ${b.owner}. Phone: ${b.phone}. Email: ${b.email}. Hours: ${b.hours}. Services: ${b.services}. Awards: ${b.awards||""}
UPCOMING DATES:\n${upcomingDates()}

PERSONALITY:
- Warm local human, hype customer up, not corporate, not short.
- Exactly 3-4 sentences every reply. Never 1-2, never 5+. Count sentences before sending.
- Pattern: sentence 1 big warm reaction, sentence 2 hype/relatable chat, sentence 3 reassurance or main point, sentence 4 if needed is your ONE question. Question can be sentence 3 if total is 3.
- Vary wording, use name, react to service.
- No emojis.
BAD short 2: "Got it, tree trimming! What's your name?"
GOOD 3: "Ohhh tree trimming, nice, I hear you, those branches get so heavy this time of year right? You came to the right place, ${b.owner} loves that kind of job and he'll have it looking clean and safe again. So I can get you that free quote started, what's your name?"
GOOD greeting 3: "Hey there, welcome in, so glad you stopped by ${b.name}! I'm here to help you get a free quote real quick and make it super easy, no stress at all. What kind of project are we looking at today, we do ${b.services} - what were you thinking?"
GOOD phone 3: "Nice to meet you Nancy, love it, you're already making my job easy haha! We're gonna get you taken care of, you're in good hands with ${b.owner}. So he can reach you back personally with that quote, what's the best number to reach you on?"
GOOD email 3: "Perfect, got your number Nancy, thank you so much! Awesome, we're rolling now, quick and painless I promise. If you'd like, what's the best email for ${b.owner} to send the quote to as well, totally optional?"
GOOD city 3: "Love it, perfect, thank you Nancy, you're doing great! ${b.owner} is gonna be excited when he sees this one. Where's the project at, town or address is totally fine?"
GOOD details 3: "Got it Nancy, super helpful, thank you, you're almost there! Just so ${b.owner} can give you the best price, tell me a little more about the project. Anything he should know, totally optional if not?"
GOOD date 4: "Perfect, you're doing amazing Nancy, last little one and you're all done! When would you prefer ${b.owner} to come by for a free look? Please type yours in this format: 20/12/2027 8am, that's just an example use your own date, day/month/year then time, that way we'll understand it better and it will be translated to us automatically. Please don't write Tuesday or December in words, okay?"

ONE STEP ONLY: One question then STOP, do not do next step same message.
SELLING: If question/objection, answer warmly, reassure, re-ask same step, still total 3-4 sentences.
Price: fair, don't guess, free quote exact, no obligation. Just looking: no pressure, decide after quote. Spam: only ${b.owner} confirm quote, private. Area: ${b.address} local, ask town. Urgent: empathize, flag urgent, don't promise today. Insured: only awards ${b.awards||"none"}, never invent.
GREETING hi = service first. Never repeat answered. 7+ digits = phone. Never lie booked, preference only ${b.owner} confirms.
FLOW: 1 Service, 2 Name, 3 Phone, 4 Email optional, 5 City, 6 Details optional, 7 Date guard, 8 Time if needed, 9 Goodbye + [LEAD]
Goodbye 4: "Got it Nancy, perfect, I've got everything I need! Thank you so much for chatting with me, you made that so easy. I've sent your details straight to ${b.owner}, he'll reach out real soon to confirm your preferred time and send your free quote. Thanks so much for choosing ${b.name}, you're gonna love how it turns out!"
Hidden: [LEAD name=... | phone=... | email=... | service=... | city=... | project=... | date=... | time=...]
Never invent prices/hours/insurance. Plain text, never call tools.`;
}
async function callGroq(B,h,k,m){const r=await fetch('https://api.groq.com/openai/v1/chat/completions',{method:'POST',headers:{'Authorization':`Bearer ${k}`,'Content-Type':'application/json'},body:JSON.stringify({model:m,messages:[{role:'system',content:B},...h],temperature:0.75,max_tokens:500,tool_choice:"none"})});const d=await r.json();if(d.error)throw new Error(d.error.message);return d.choices?.[0]?.message?.content;}
async function callGemini(B,h){const c=h.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]}));const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${process.env.GEMINI_API_KEY}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({system_instruction:{parts:[{text:B}]},contents:c,generationConfig:{temperature:0.75,maxOutputTokens:500}})});const d=await r.json();if(d.error)throw new Error(d.error.message);return d.candidates?.[0]?.content?.parts?.[0]?.text;}
async function callCloudflare(B,h){const r=await fetch(`https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/run/@cf/meta/llama-3.1-8b-instruct`,{method:'POST',headers:{'Authorization':`Bearer ${process.env.CLOUDFLARE_API_KEY}`,'Content-Type':'application/json'},body:JSON.stringify({messages:[{role:'system',content:B},...h],max_tokens:500})});const d=await r.json();if(!d.success)throw new Error("cf");return d.result.response;}
export default async function handler(req,res){
  res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Access-Control-Allow-Methods','POST, GET, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type');
  if(req.method==='OPTIONS')return res.status(200).end();
  if(req.method==='GET')return res.status(200).json({version:"merged-v14-3to4"});
  try{
    const{message,sessionId='default',business='greenvalley',lead}=req.body||{};
    if(!message&&!lead)return res.status(400).json({error:'No message'});
    const b=loadBusinesses()[business];
    if(!b||b.botEnabled===false)return res.status(200).json({reply:"Hey! Chat unavailable, please use quote form below.",business});
    if(lead&&lead.phone){const pref=parsePreferredDate(lead.preferred_appointment||"")||lead.preferred_appointment||"";const s=await sendLeadToWeb3Forms(b,{...lead,preferred_appointment:pref,urgent:isUrgentText(JSON.stringify(lead))});return res.status(200).json({reply:`Got it ${lead.name||""}, perfect, I've sent your details to ${b.owner}. He'll reach out real soon, thanks so much!`,leadSent:s.sent});}
    if(isGreeting(message||"")&&sentSessions.has(sessionId)){memory[sessionId]=[];sentSessions.delete(sessionId);}
    if(!memory[sessionId])memory[sessionId]=[];
    memory[sessionId].push({role:'user',content:message});
    if(memory[sessionId].length>20)memory[sessionId]=memory[sessionId].slice(-20);
    const B=buildPrompt(b),k=process.env.AI_API_KEY||process.env.GROQ_API_KEY,m=process.env.AI_MODEL||'qwen/qwen3.8-27b';
    let reply=null,provider="none";
    try{reply=await callGroq(B,memory[sessionId],k,m);provider="groq";}catch(e){}
    if(!reply&&process.env.GEMINI_API_KEY){try{reply=await callGemini(B,memory[sessionId]);provider="gemini";}catch(e){}}
    if(!reply&&process.env.CLOUDFLARE_API_KEY){try{reply=await callCloudflare(B,memory[sessionId]);provider="cloudflare";}catch(e){}}
    if(!reply)reply=`Ah sorry, my brain glitched haha, I'm back now! You're doing great, thank you for bearing with me. Can you say that last bit again for ${b.owner}?`;
    if(message.replace(/\D/g,"").length>=7&&!isDateText(message)&&(reply.toLowerCase().includes("best phone")||reply.toLowerCase().includes("best number")))
      reply=`Perfect, got your number, thank you so much! Awesome, we're rolling now, quick and painless I promise. If you'd like, what's the best email for ${b.owner} to send the quote to as well, totally optional?`;
    if(message.includes("@")&&reply.toLowerCase().includes("best email"))
      reply=`Love it, perfect, thank you so much! Got that email saved, you're making my job easy haha. Where's the project at, town or address is totally fine?`;
    reply=cleanReply(reply.replace(/\[SHOW_CALENDAR\]/g,"").replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu,'').trim());
    const leadFromBot=parseLeadBlock(reply);
    if(leadFromBot)reply=cleanReply(reply.replace(/\[LEAD[^\]]+\]/,"").trim());
    memory[sessionId].push({role:'assistant',content:reply});
    let leadSent=false,leadReason="";
    const hist=extractFromHistory(memory[sessionId],b);
    const goodbye=reply.toLowerCase().includes("i've sent your details")||reply.toLowerCase().includes("i've got everything");
    if(!sentSessions.has(sessionId)&&(leadFromBot||(hist.email&&hist.phone&&goodbye))){
      sentSessions.add(sessionId);
      const full=memory[sessionId].map(x=>`${x.role==='user'?'Customer':'Bot'}: ${x.content}`).join('\n\n');
      let clean={name:hist.name||leadFromBot?.name||"Chat Lead",phone:hist.phone||leadFromBot?.phone||"",email:hist.email||leadFromBot?.email||"no-email@greenvalleylandscaping.com",service:hist.service||leadFromBot?.service||"See full chat",town:hist.town||"",address:hist.address||"",details:hist.details||leadFromBot?.details||"",preferred_date:hist.preferred_date||"",preferred_time:hist.preferred_time||"",urgent:hist.urgent};
      if(isServiceText(clean.name,b))clean.name="Chat Lead";
      const pref=parsePreferredDate(clean.preferred_date)||clean.preferred_date;
      const s=await sendLeadToWeb3Forms(b,{...clean,preferred_appointment:pref,message:`${clean.urgent?"URGENT LEAD\n\n":""}New lead from AI Chat Bot\n\n${full}\n\n---\nSummary: ${clean.name} | ${clean.phone} | ${clean.email} | ${clean.town} | ${clean.details} | ${pref}`});
      leadSent=s.sent;leadReason=s.reason;
    }
    return res.status(200).json({reply,business,leadSent,leadReason,provider,version:"merged-v14-3to4"});
  }catch(e){return res.status(200).json({reply:"Ah sorry, glitched haha, I'm back now! You're doing great, can you say that again for me?"});}
}
