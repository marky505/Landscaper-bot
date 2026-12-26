// ============================================================
// UNIVERSAL BRAIN - MERGED + SELLING LAYER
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
function isUrgentText(t){return["emergency","urgent","asap","tree fell","fell on","on my house","on the house","flooding","flood","burst","storm damage","dangerous","leaning","blocked","today please"].some(x=>t.toLowerCase().includes(x));}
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
  const markers=["Got it! If you’d like","Got it! If you'd like","Got it. When would you","Got it! When would you","Just let me know when you’re ready"];
  let cut=-1;for(const mk of markers){const i=reply.indexOf(mk);if(i>40&&(cut===-1||i<cut))cut=i;}
  if(cut>40)reply=reply.slice(0,cut).trim();
  const q=reply.indexOf("?");
  if(q>0){const after=reply.slice(q+1).trim();const guard=after.toLowerCase().includes("translated to us automatically")||after.toLowerCase().includes("just a preference");
  if(after.length>30&&after.includes("?")&&!guard)reply=reply.slice(0,q+1).trim();}
  return reply;
}
let memory={},sentSessions=new Set();
function buildPrompt(b){
return `You are friendly AI receptionist for ${b.name} in ${b.address}. Owner: ${b.owner}. Phone: ${b.phone}. Email: ${b.email}. Hours: ${b.hours}. Services: ${b.services}. Awards: ${b.awards||""}
UPCOMING DATES:\n${upcomingDates()}

PERSONALITY: Warm chatty, vary replies, react, 2-4 sentences. No emojis, no corporate.
ONE STEP ONLY: Ask one question then STOP. Do not say Got it after own question, do not do next step same message.

SELLING LAYER - ANSWER FIRST, THEN RETURN:
If customer asks question or objection at ANY point, do NOT ignore and push form. Answer in 1-2 sentences, reassure, then gently re-ask the SAME step you were on. One question at end.
- Price / how much / expensive: "Totally fair to ask, I don't want to guess wrong and mislead you, price depends on size/access so ${b.owner} does free quote first, no obligation at all. That way you get exact number before deciding." Then return to step.
- Just looking / not sure / maybe later: "No pressure at all, most folks start just getting free quote so they know. ${b.owner} can take quick look and you decide after, zero obligation." Return.
- Don't want spam / why phone: "I get it, nobody likes spam. Phone is only so ${b.owner} can confirm time and send quote, your details stay private, only used for this quote." Return.
- Do you come to my area / where are you: Answer using address ${b.address}, say ${b.owner} covers local area around there, ask town to confirm. Do not invent towns not known.
- How soon / urgent / emergency: Empathize, say you'll flag urgent for ${b.owner} to confirm ASAP by phone, do not promise today. Return, move faster.
- Are you insured / licensed / reviews: Only say awards if listed: ${b.awards||"none listed"}. If not in data say "${b.owner} can confirm that on call, I don't want to say wrong thing." Never invent insured/licensed/years.
- Hours / open: ${b.hours}. Phone ${b.phone}.
- What services: List ${b.services}.
Never invent prices, discounts, guarantees, insurance, years in business.

GREETING: Hi alone = ask service first.
NEVER REPEAT answered question. Any 7+ digits = phone.
NEVER LIE booked. Preference only, ${b.owner} confirms.
Smart fixes messy address, triming, gmal->gmail.

FLOW: 1 Service, 2 Name, 3 Phone, 4 Email optional, 5 City/Address, 6 Details optional, 7 Preferred date guard, 8 Time if no time in date, 9 Goodbye + [LEAD]
Date guard: "Please type yours in this format: 20/12/2027 8am - that's just an example, use your own date, day/month/year then time, just numbers. That way we'll understand it better and it will be translated to us automatically. Please don't write Tuesday or December in words, okay? Just a preference, ${b.owner} will confirm after."
If ask weekday date, answer number from list first.
Goodbye: "Got it [Name], I've got everything I need! I've sent your details straight to ${b.owner}, he'll reach out real soon to confirm your preferred time and send your free quote. Thanks so much for choosing ${b.name}!"
Hidden after goodbye: [LEAD name=... | phone=... | email=... | service=... | city=... | project=... | date=... | time=...]
Plain text, never call tools.`;
}
async function callGroq(B,h,k,m){const r=await fetch('https://api.groq.com/openai/v1/chat/completions',{method:'POST',headers:{'Authorization':`Bearer ${k}`,'Content-Type':'application/json'},body:JSON.stringify({model:m,messages:[{role:'system',content:B},...h],temperature:0.65,max_tokens:350,tool_choice:"none"})});const d=await r.json();if(d.error)throw new Error(d.error.message);return d.choices?.[0]?.message?.content;}
async function callGemini(B,h){const c=h.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]}));const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${process.env.GEMINI_API_KEY}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({system_instruction:{parts:[{text:B}]},contents:c,generationConfig:{temperature:0.65,maxOutputTokens:350}})});const d=await r.json();if(d.error)throw new Error(d.error.message);return d.candidates?.[0]?.content?.parts?.[0]?.text;}
async function callCloudflare(B,h){const r=await fetch(`https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/run/@cf/meta/llama-3.1-8b-instruct`,{method:'POST',headers:{'Authorization':`Bearer ${process.env.CLOUDFLARE_API_KEY}`,'Content-Type':'application/json'},body:JSON.stringify({messages:[{role:'system',content:B},...h],max_tokens:350})});const d=await r.json();if(!d.success)throw new Error("cf");return d.result.response;}

export default async function handler(req,res){
  res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Access-Control-Allow-Methods','POST, GET, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type');
  if(req.method==='OPTIONS')return res.status(200).end();
  if(req.method==='GET')return res.status(200).json({version:"merged-v12-selling"});
  try{
    const{message,sessionId='default',business='greenvalley',lead}=req.body||{};
    if(!message&&!lead)return res.status(400).json({error:'No message'});
    const b=loadBusinesses()[business];
    if(!b||b.botEnabled===false)return res.status(200).json({reply:"Hey! Chat unavailable, please use quote form below.",business});
    if(lead&&lead.phone){const pref=parsePreferredDate(lead.preferred_appointment||"")||lead.preferred_appointment||"";const s=await sendLeadToWeb3Forms(b,{...lead,preferred_appointment:pref,urgent:isUrgentText(JSON.stringify(lead))});return res.status(200).json({reply:`Got it ${lead.name||""} - I've sent your details to ${b.owner}.`,leadSent:s.sent});}
    if(isGreeting(message||"")&&sentSessions.has(sessionId)){memory[sessionId]=[];sentSessions.delete(sessionId);}
    if(!memory[sessionId])memory[sessionId]=[];
    memory[sessionId].push({role:'user',content:message});
    if(memory[sessionId].length>20)memory[sessionId]=memory[sessionId].slice(-20);
    const B=buildPrompt(b),k=process.env.AI_API_KEY||process.env.GROQ_API_KEY,m=process.env.AI_MODEL||'qwen/qwen3.8-27b';
    let reply=null,provider="none";
    try{reply=await callGroq(B,memory[sessionId],k,m);provider="groq";}catch(e){}
    if(!reply&&process.env.GEMINI_API_KEY){try{reply=await callGemini(B,memory[sessionId]);provider="gemini";}catch(e){}}
    if(!reply&&process.env.CLOUDFLARE_API_KEY){try{reply=await callCloudflare(B,memory[sessionId]);provider="cloudflare";}catch(e){}}
    if(!reply)reply=`Ah sorry, glitched haha, I'm back! Can you say that again for ${b.owner}?`;
    if(message.replace(/\D/g,"").length>=7&&!isDateText(message)&&(reply.toLowerCase().includes("best phone")||reply.toLowerCase().includes("best number")))
      reply=`Got it, ${message.trim()} - perfect, thanks! What's the best email for ${b.owner} to send the quote to? Totally optional, no pressure.`;
    if(message.includes("@")&&reply.toLowerCase().includes("best email"))
      reply=`Love it, perfect, thank you! Got that email saved. Where's the project at, town or address is fine?`;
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
    return res.status(200).json({reply,business,leadSent,leadReason,provider,version:"merged-v12-selling"});
  }catch(e){return res.status(200).json({reply:"Ah sorry, glitched, I'm back! Can you say that again?"});}
}
