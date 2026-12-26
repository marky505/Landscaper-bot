// ============================================================
// UNIVERSAL BRAIN - MERGED OLD EMAIL ENGINE + NEW DATE GUARD
// chat.js = BRAIN ONLY, businesses.json = DATA ONLY
// ============================================================
import fs from 'fs';
import path from 'path';

function loadBusinesses(){
  try{return JSON.parse(fs.readFileSync(path.join(process.cwd(),'businesses.json'),'utf-8'));}
  catch(e){return{greenvalley:{name:"Green Valley Landscaping LLC",owner:"Jake Miller",phone:"555-010-1234",email:"hello@greenvalleylandscaping.demo",address:"12 Oak Street, Charlottesville, VA 22903",hours:"Open 24/7",services:"Lawn care, planting, retaining walls, drainage repair, tree trimming, hauling, storm cleanups, snow removal. Commercial & Residential.",awards:"Voted Favorite Local Landscaper",botEnabled:true,web3forms_key:"PASTE_GREENVALLEY_KEY_HERE",subscriptionStatus:"active"}};}
}
async function sendLeadToWeb3Forms(b,lead){
  if(!b.web3forms_key||b.web3forms_key.includes("PASTE_"))return{sent:false,reason:"no_key"};
  try{
    const formData=new URLSearchParams();
    formData.append("access_key",b.web3forms_key);formData.append("name",lead.name||"Unknown");
    formData.append("phone",lead.phone||"");formData.append("email",lead.email||"");
    formData.append("service",lead.service||lead.message||"");
    formData.append("Project address",lead.address||lead.town||"");
    formData.append("Project details",lead.details||lead.project_details||"");
    formData.append("Preferred appointment",lead.preferred_appointment||`${lead.preferred_date||""} - ${lead.preferred_time||""}`.trim());
    formData.append("Town","");formData.append("City area","");formData.append("City/Area","");
    formData.append("Preferred date","");formData.append("Preferred time","");formData.append("Urgency","");
    formData.append("project_details","");formData.append("project_address","");
    formData.append("message",lead.message||"");formData.append("source","AI Chat Bot");
    formData.append("subject",`New quote from AI Bot - ${lead.name||"New Lead"} - ${b.name}`);
    formData.append("from_name",`${b.name} AI Bot`);formData.append("botcheck","");
    const r=await fetch("https://api.web3forms.com/submit",{method:"POST",
      headers:{"Content-Type":"application/x-www-form-urlencoded","Accept":"application/json, text/html, */*",
      "User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Referer":"https://greenvalleylandscaping.com/","Origin":"https://greenvalleylandscaping.com"},body:formData.toString()});
    const text=await r.text();let data;try{data=JSON.parse(text);}catch(e){return{sent:false,reason:"HTML: "+text.slice(0,100)};}
    return{sent:!!data.success,data,reason:data.message||JSON.stringify(data)};
  }catch(e){return{sent:false,reason:e.message};}
}
function parseLeadBlock(reply){const m=reply.match(/\[LEAD([^\]]+)\]/);if(!m)return null;const inner=m[1];const get=k=>{const mm=inner.match(new RegExp(k+`=([^|]+)`,'i'));return mm?mm[1].trim():"";};return{name:get("name"),phone:get("phone"),email:get("email"),service:get("service"),town:get("city"),address:get("city"),details:get("project"),preferred_date:get("date"),preferred_time:get("time")};}
function isGreeting(t){return["hi","hello","hey","yo","hi there","hello there","hey there","good morning","good afternoon","good evening","hi!"].includes(t.toLowerCase().trim());}
function isServiceText(t,b){const l=t.toLowerCase();const words=(b?.services||"").toLowerCase().split(/[^a-z]+/).filter(w=>w.length>3);return words.some(w=>l.includes(w))||["lawn","mow","tree","trim","plant","wall","drainage","haul","storm","clean","snow","mulch","landscap","yard","garden"].some(w=>l.includes(w));}
function isCityText(t){const l=t.toLowerCase();return /\d+\s*[a-z]+\s*(st|rd|ave|dr|ct|ln|street|road|avenue|drive|lane)\b/i.test(t)||l.includes("charlot")||l.includes("crozet")||l.includes("county")||/\bva\b|\b\d{5}\b/.test(l);}
function isDateText(t){return /\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}/.test(t)||["monday","tuesday","wednesday","thursday","friday","saturday","sunday","tomorrow","next week"].some(d=>t.toLowerCase().includes(d));}
function isTimeText(t){return["morning","afternoon","evening","no preference","anytime"].some(x=>t.toLowerCase().includes(x))||/\d{1,2}(:\d{2})?\s*(am|pm)/i.test(t);}
function parsePreferredDate(message){
  const m=message.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?:\s*(?:at\s*)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?)?/i);if(!m)return null;
  const day=+m[1],month=+m[2],year=+m[3];let hour=m[4]?+m[4]:null;const min=m[5]?+m[5]:0,ap=m[6]?.toLowerCase();
  if(hour!==null&&ap==="pm"&&hour<12)hour+=12;if(hour!==null&&ap==="am"&&hour===12)hour=0;
  const date=new Date(Date.UTC(year,month-1,day,hour||0,min));
  if(date.getUTCDate()!==day||date.getUTCMonth()!==month-1)return null;
  const wd=date.toLocaleDateString('en-GB',{weekday:'long',timeZone:'UTC'}),mn=date.toLocaleDateString('en-GB',{month:'long',timeZone:'UTC'});
  let t="";if(hour!==null){const h12=((hour+11)%12)+1;t=` - ${h12}${min?":"+String(min).padStart(2,"0"):""}${hour>=12?"pm":"am"}`;}
  return `${wd} ${day} ${mn} ${year}${t}`;
}
function upcomingDates(){const now=new Date(),lines=[];for(let i=0;i<14;i++){const d=new Date(now);d.setDate(now.getDate()+i);lines.push(`${i===0?"Today":i===1?"Tomorrow":""} ${d.toLocaleDateString('en-GB',{weekday:'long'})} = ${String(d.getDate()).padStart(2,"0")}/${String(d.getMonth()+1).padStart(2,"0")}/${d.getFullYear()}`.trim());}return lines.join("\n");}
function extractFromHistory(history,b){
  const userMsgs=history.filter(m=>m.role==='user').map(m=>m.content),fullText=history.map(m=>m.content).join(' | ');
  const emails=fullText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g)||[],phones=fullText.match(/\d[\d\s().-]{6,}\d/g)||[];
  let service="",name="",city="",date="",time="",details="",leftover=[];
  for(const msg of userMsgs){const trim=msg.trim();
    if(isGreeting(trim)||trim.includes("@"))continue;
    if(trim.replace(/\D/g,"").length>=7&&trim.length<20&&!isDateText(trim))continue;
    if(isDateText(trim)&&!isCityText(trim)){date=parsePreferredDate(trim)||trim;if(isTimeText(trim))time=trim;continue;}
    if(isTimeText(trim)&&trim.length<30){time=trim;continue;}
    if(isCityText(trim)){city=trim;continue;}
    if(isServiceText(trim,b)&&!service){service=trim;continue;}
    leftover.push(trim);}
  if(leftover.length>0){const f=leftover[0];if(f.length<40&&!/\d/.test(f))name=f;else if(!details)details=f;}
  if(leftover.length>1&&!details)details=leftover.slice(1).join(" ");
  return{name,service,phone:phones.length?phones[phones.length-1].trim():"",email:emails.length?emails[emails.length-1]:"",town:city,address:city,details,preferred_date:date,preferred_time:time};
}

// NEW: chop second step if model rushes and does two steps in one message
function cleanReply(reply){
  if(reply.toLowerCase().includes("i've sent your details"))return reply;
  const markers=[
    "Got it! If you’d like","Got it! If you'd like","Got it. When would you","Got it! When would you",
    "Perfect. Tell me a little more","Got it! Where's the project","Got it. Where's the project",
    "Just let me know when you’re ready","Just let me know when you're ready"
  ];
  // if a marker appears after position 40, it's a second step, cut there
  let cut=-1;
  for(const mk of markers){const idx=reply.indexOf(mk);if(idx>40&&(cut===-1||idx<cut))cut=idx;}
  if(cut>40)reply=reply.slice(0,cut).trim();
  // also cut after first question if there's a whole second question after it, except date guard explanation
  const firstQ=reply.indexOf("?");
  if(firstQ>0){
    const after=reply.slice(firstQ+1).trim();
    const isGuard=after.toLowerCase().includes("translated to us automatically")||after.toLowerCase().includes("just a preference");
    if(after.length>30&&after.includes("?")&&!isGuard){
      reply=reply.slice(0,firstQ+1).trim();
    }
  }
  return reply;
}

let memory={},sentSessions=new Set();
function buildPrompt(b){
return `You are the friendly AI receptionist for ${b.name} in ${b.address}. Owner: ${b.owner}. Phone: ${b.phone}. Hours: ${b.hours}. Services: ${b.services}. Awards: ${b.awards||""}
TODAY / UPCOMING DATES:\n${upcomingDates()}
If customer asks when next Wednesday etc is, answer exact number, then ask type it in format.

PERSONALITY: Warm chatty receptionist, vary replies, react to what they say, 2-3 sentences. No emojis, no corporate.
ONE STEP ONLY - CRITICAL: Ask ONE question then STOP. Do not say Got it after your own question. Do not do next step in same message. Do not answer yourself. Wait for customer.
BAD: "What's the best email? Totally optional. Got it! If you'd like us to email..."
BAD: "Tell me a little more? Totally optional. Got it. When would you prefer..."
GOOD: "Perfect! What's the best email for ${b.owner} to send the quote to? Totally optional, no pressure."
Then STOP.

GREETING: Hi/Hello alone is not service/name. Ask service first.
NEVER REPEAT question already answered. Any 7+ digits = phone.
NEVER LIE booked/appointment set. Preference only, ${b.owner} confirms.
NAMES: Capitalize, never service as name.
SMART FIXES: messy address clean, triming->trimming, gmal->gmail only.

FLOW:
1 Service, 2 Name, 3 Phone, 4 Email optional, 5 City/Address, 6 Project details optional, 7 Preferred date guard no calendar, 8 Time only if date had no time, 9 Goodbye + hidden [LEAD...]
Date guard wording: "Please type yours in this format: 20/12/2027 8am - that's just an example, use your own date, day/month/year then time, just numbers. That way we'll understand it better and it will be translated to us automatically. Please don't write Tuesday or December in words, okay? Just a preference, ${b.owner} will confirm after."
If wrong format, guard back. If skip/no rush, accept.
Goodbye: "Got it [Name], I've got everything I need! I've sent your details straight to ${b.owner}, he'll reach out real soon to confirm your preferred time and send your free quote. Thanks so much for choosing ${b.name}!"
Then hidden line: [LEAD name=... | phone=... | email=... | service=... | city=... | project=... | date=... | time=...]
Never invent prices/hours. Plain text, never call tools.`;
}
async function callGroq(B,h,k,model){const r=await fetch('https://api.groq.com/openai/v1/chat/completions',{method:'POST',headers:{'Authorization':`Bearer ${k}`,'Content-Type':'application/json'},body:JSON.stringify({model,messages:[{role:'system',content:B},...h],temperature:0.65,max_tokens:350,tool_choice:"none"})});const d=await r.json();if(d.error)throw new Error(d.error.message);return d.choices?.[0]?.message?.content;}
async function callGemini(B,h){const contents=h.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]}));const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${process.env.GEMINI_API_KEY}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({system_instruction:{parts:[{text:B}]},contents,generationConfig:{temperature:0.65,maxOutputTokens:350}})});const d=await r.json();if(d.error)throw new Error(d.error.message);return d.candidates?.[0]?.content?.parts?.[0]?.text;}
async function callCloudflare(B,h){const r=await fetch(`https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/run/@cf/meta/llama-3.1-8b-instruct`,{method:'POST',headers:{'Authorization':`Bearer ${process.env.CLOUDFLARE_API_KEY}`,'Content-Type':'application/json'},body:JSON.stringify({messages:[{role:'system',content:B},...h],max_tokens:350})});const d=await r.json();if(!d.success)throw new Error(JSON.stringify(d.errors));return d.result.response;}

export default async function handler(req,res){
  res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Access-Control-Allow-Methods','POST, GET, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type');
  if(req.method==='OPTIONS')return res.status(200).end();
  if(req.method==='GET')return res.status(200).json({message:"v11 live",version:"merged-v11-one-step"});
  try{
    const{message,sessionId='default',business='greenvalley',lead}=req.body||{};
    if(!message&&!lead)return res.status(400).json({error:'No message'});
    const businesses=loadBusinesses(),b=businesses[business];
    if(!b||b.botEnabled===false)return res.status(200).json({reply:"Hey! The AI chat is currently unavailable. Please use the quote form below and we'll email you back.",business,botEnabled:false});
    if(lead&&lead.phone){const pref=parsePreferredDate(lead.preferred_appointment||lead.urgency||"")||lead.preferred_appointment||"";const sent=await sendLeadToWeb3Forms(b,{...lead,preferred_appointment:pref,message:message||lead.message});return res.status(200).json({reply:`Got it ${lead.name||""} - I've sent your details to ${b.owner}.`,business,leadSent:sent.sent,leadReason:sent.reason});}
    if(isGreeting(message||"")&&sentSessions.has(sessionId)){memory[sessionId]=[];sentSessions.delete(sessionId);}
    const BUSINESS=buildPrompt(b);
    if(!memory[sessionId])memory[sessionId]=[];
    memory[sessionId].push({role:'user',content:message});
    if(memory[sessionId].length>20)memory[sessionId]=memory[sessionId].slice(-20);
    const apiKey=process.env.AI_API_KEY||process.env.GROQ_API_KEY,model=process.env.AI_MODEL||'qwen/qwen3.8-27b';
    let reply=null,usedProvider="none";
    try{reply=await callGroq(BUSINESS,memory[sessionId],apiKey,model);usedProvider="groq";}catch(e){}
    if(!reply&&process.env.GEMINI_API_KEY){try{reply=await callGemini(BUSINESS,memory[sessionId]);usedProvider="gemini";}catch(e){}}
    if(!reply&&process.env.CLOUDFLARE_API_KEY){try{reply=await callCloudflare(BUSINESS,memory[sessionId]);usedProvider="cloudflare";}catch(e){}}
    if(!reply)reply=`Ah sorry, my brain glitched haha, I'm back! Can you say that last bit again for ${b.owner}?`;
    const lastUser=message||"";
    if(lastUser.replace(/\D/g,"").length>=7&&!isDateText(lastUser)&&(reply.toLowerCase().includes("best phone")||reply.toLowerCase().includes("best number"))){
      reply=`Got it, ${lastUser.trim()} - perfect, thanks so much! What's the best email for ${b.owner} to send the quote to? Totally optional, no pressure.`;
    }
    if(lastUser.includes("@")&&reply.toLowerCase().includes("best email")){
      reply=`Love it, perfect, thank you! Got that email saved. Where's the project at, town or address is fine?`;
    }
    reply=reply.replace(/\[SHOW_CALENDAR\]/g,"").replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu,'').trim();
    const leadFromBot=parseLeadBlock(reply);
    if(leadFromBot)reply=reply.replace(/\[LEAD[^\]]+\]/,"").trim();
    reply=cleanReply(reply);
    memory[sessionId].push({role:'assistant',content:reply});
    let leadSent=false,leadReason="";
    const hist=extractFromHistory(memory[sessionId],b);
    const botSaidGoodbye=reply.toLowerCase().includes("i've sent your details")||reply.toLowerCase().includes("i've got everything");
    const shouldSend=!sentSessions.has(sessionId)&&(!!leadFromBot||(hist.email&&hist.phone&&botSaidGoodbye));
    if(shouldSend){
      sentSessions.add(sessionId);
      const fullChat=memory[sessionId].map(m=>`${m.role==='user'?'Customer':'Bot'}: ${m.content}`).join('\n\n');
      let clean={name:hist.name||leadFromBot?.name||"Chat Lead",phone:hist.phone||leadFromBot?.phone||"",email:hist.email||leadFromBot?.email||"no-email@greenvalleylandscaping.com",service:hist.service||leadFromBot?.service||"See full chat",town:hist.town||leadFromBot?.town||"",address:hist.address||leadFromBot?.address||hist.town||"",details:hist.details||leadFromBot?.details||"",preferred_date:hist.preferred_date||leadFromBot?.preferred_date||"",preferred_time:hist.preferred_time||leadFromBot?.preferred_time||""};
      if(isServiceText(clean.name,b))clean.name="Chat Lead";
      if(clean.details===clean.address)clean.details="";
      const pref=parsePreferredDate(clean.preferred_date)||clean.preferred_date;
      const sent=await sendLeadToWeb3Forms(b,{...clean,preferred_appointment:pref,message:`New lead from AI Chat Bot - FULL CONVERSATION\n\n${b.owner} - if any detail looks off, call to confirm. Phone is most reliable.\n\n${fullChat}\n\n---\nSummary: Name=${clean.name} | Phone=${clean.phone} | Email=${clean.email} | City=${clean.town} | Project=${clean.details} | Preferred=${pref} ${clean.preferred_time}`});
      leadSent=sent.sent;leadReason=sent.reason;
    }
    return res.status(200).json({reply,business,leadSent,leadReason,showCalendar:false,provider:usedProvider,version:"merged-v11-one-step"});
  }catch(e){return res.status(200).json({reply:"Ah sorry, glitched for a second, I'm back! Can you say that again?"});}
}
