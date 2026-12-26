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

// OLD EMAIL ENGINE - form encoded, exact field names, this is what landed
async function sendLeadToWeb3Forms(b,lead){
  if(!b.web3forms_key||b.web3forms_key.includes("PASTE_"))return{sent:false,reason:"no_key"};
  try{
    const formData=new URLSearchParams();
    formData.append("access_key",b.web3forms_key);
    formData.append("name",lead.name||"Unknown");
    formData.append("phone",lead.phone||"");
    formData.append("email",lead.email||"");
    formData.append("service",lead.service||lead.message||"");
    formData.append("Project address",lead.address||lead.town||"");
    formData.append("Project details",lead.details||lead.project_details||"");
    formData.append("Preferred appointment",lead.preferred_appointment||`${lead.preferred_date||""} - ${lead.preferred_time||""}`.trim());
    formData.append("Town","");formData.append("City area","");formData.append("City/Area","");
    formData.append("Preferred date","");formData.append("Preferred time","");formData.append("Urgency","");
    formData.append("project_details","");formData.append("project_address","");
    formData.append("message",lead.message||"");
    formData.append("source","AI Chat Bot");
    formData.append("subject",`New quote from AI Bot - ${lead.name||"New Lead"} - ${b.name}`);
    formData.append("from_name",`${b.name} AI Bot`);
    formData.append("botcheck","");
    const r=await fetch("https://api.web3forms.com/submit",{method:"POST",
      headers:{"Content-Type":"application/x-www-form-urlencoded","Accept":"application/json, text/html, */*",
      "User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Referer":"https://greenvalleylandscaping.com/","Origin":"https://greenvalleylandscaping.com"},
      body:formData.toString()});
    const text=await r.text(); let data;
    try{data=JSON.parse(text);}catch(e){return{sent:false,reason:"HTML: "+text.slice(0,100)};}
    return{sent:!!data.success,data,reason:data.message||JSON.stringify(data)};
  }catch(e){return{sent:false,reason:e.message};}
}

function parseLeadBlock(reply){
  const m=reply.match(/\[LEAD([^\]]+)\]/); if(!m)return null;
  const inner=m[1]; const get=k=>{const mm=inner.match(new RegExp(k+`=([^|]+)`,'i'));return mm?mm[1].trim():"";};
  return{name:get("name"),phone:get("phone"),email:get("email"),service:get("service"),town:get("city"),address:get("city"),details:get("project"),preferred_date:get("date"),preferred_time:get("time")};
}
function isGreeting(t){return["hi","hello","hey","yo","hi there","hello there","hey there","good morning","good afternoon","good evening","hi!"].includes(t.toLowerCase().trim());}
function isServiceText(t,b){
  const l=t.toLowerCase();
  const words=(b?.services||"").toLowerCase().split(/[^a-z]+/).filter(w=>w.length>3);
  return words.some(w=>l.includes(w))||["lawn","mow","tree","trim","plant","wall","drainage","haul","storm","clean","snow","mulch","landscap","yard","garden","leak","roof","pipe","hvac"].some(w=>l.includes(w));
}
function isCityText(t){const l=t.toLowerCase();return /\d+\s*[a-z]+\s*(st|rd|ave|dr|ct|ln|street|road|avenue|drive|lane)\b/i.test(t)||l.includes("charlot")||l.includes("crozet")||l.includes("county")||/\bva\b|\b\d{5}\b/.test(l);}
function isDateText(t){return /\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}/.test(t)||["monday","tuesday","wednesday","thursday","friday","saturday","sunday","tomorrow","next week"].some(d=>t.toLowerCase().includes(d));}
function isTimeText(t){return["morning","afternoon","evening","no preference","anytime"].some(x=>t.toLowerCase().includes(x))||/\d{1,2}(:\d{2})?\s*(am|pm)/i.test(t);}

function parsePreferredDate(message){
  const m=message.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?:\s*(?:at\s*)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?)?/i);
  if(!m)return null;
  const day=+m[1],month=+m[2],year=+m[3];let hour=m[4]?+m[4]:null;const min=m[5]?+m[5]:0,ap=m[6]?.toLowerCase();
  if(hour!==null&&ap==="pm"&&hour<12)hour+=12;if(hour!==null&&ap==="am"&&hour===12)hour=0;
  const date=new Date(Date.UTC(year,month-1,day,hour||0,min));
  if(date.getUTCDate()!==day||date.getUTCMonth()!==month-1)return null;
  const wd=date.toLocaleDateString('en-GB',{weekday:'long',timeZone:'UTC'});
  const mn=date.toLocaleDateString('en-GB',{month:'long',timeZone:'UTC'});
  let t="";if(hour!==null){const h12=((hour+11)%12)+1;t=` - ${h12}${min?":"+String(min).padStart(2,"0"):""}${hour>=12?"pm":"am"}`;}
  return `${wd} ${day} ${mn} ${year}${t}`;
}
function upcomingDates(){
  const now=new Date(),lines=[];
  for(let i=0;i<14;i++){const d=new Date(now);d.setDate(now.getDate()+i);
  lines.push(`${i===0?"Today":i===1?"Tomorrow":""} ${d.toLocaleDateString('en-GB',{weekday:'long'})} = ${String(d.getDate()).padStart(2,"0")}/${String(d.getMonth()+1).padStart(2,"0")}/${d.getFullYear()}`.trim());}
  return lines.join("\n");
}

function extractFromHistory(history,b){
  const userMsgs=history.filter(m=>m.role==='user').map(m=>m.content);
  const fullText=history.map(m=>m.content).join(' | ');
  const emails=fullText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g)||[];
  const phones=fullText.match(/\d[\d\s().-]{6,}\d/g)||[];
  let service="",name="",city="",date="",time="",details="",leftover=[];
  for(const msg of userMsgs){
    const trim=msg.trim();
    if(isGreeting(trim))continue;
    if(trim.includes("@"))continue;
    if(trim.replace(/\D/g,"").length>=7&&trim.length<20&&!isDateText(trim))continue;
    if(isDateText(trim)&&!isCityText(trim)){date=parsePreferredDate(trim)||trim; if(isTimeText(trim))time=trim; continue;}
    if(isTimeText(trim)&&trim.length<30){time=trim;continue;}
    if(isCityText(trim)){city=trim;continue;}
    if(isServiceText(trim,b)&&!service){service=trim;continue;}
    leftover.push(trim);
  }
  if(leftover.length>0){const f=leftover[0];if(f.length<40&&!/\d/.test(f))name=f;else if(!details)details=f;}
  if(leftover.length>1&&!details)details=leftover.slice(1).join(" ");
  return{name,service,phone:phones.length?phones[phones.length-1].trim():"",email:emails.length?emails[emails.length-1]:"",town:city,address:city,details,preferred_date:date,preferred_time:time};
}

let memory={},sentSessions=new Set();

function buildPrompt(b){
return `You are the friendly AI receptionist for ${b.name} in ${b.address}. Owner: ${b.owner}. Phone: ${b.phone}. Hours: ${b.hours}. Services: ${b.services}. Awards: ${b.awards||""}

TODAY / UPCOMING DATES:
${upcomingDates()}
If customer asks when next Wednesday etc is, answer exact number from list, then ask them type it in format with time.

PERSONALITY:
- Warm chatty receptionist, talk like real person, love helping.
- Vary replies, never same phrase every time. React to what they say.
- 2-3 sentences, sometimes 3-4 when hyping. First warm reaction, second repeat back + ask next.
- No emojis. No corporate phrases.

GREETING: If just Hi/Hello/Hey, that is NOT service or name. Say "Hey! Happy to help! What kind of project are we looking at - ${b.services} - something else?" Ask service first.
NEVER REPEAT: Check history, if name/phone/email already given never ask again. Any 7+ digits = phone, even 0000000000. If they say you already asked, say "You're right, my bad!" once and move forward.
NEVER LIE: Never say appointment set/booked/we'll email quote. Date/time is preference only, ${b.owner} will confirm by phone/text. You do not send emails, say "I've sent your details to ${b.owner}".
NAMES: Capitalize, first name fine, never blank, never service as name, never welcome back unless name just given in this chat.
SMART FIXES: Messy address repeat back clean, triming->trimming, only fix gmal/gmeil->gmail hotmal->hotmail, leave valid email alone. "no i meant X" -> "Ah got it, my bad! X, perfect!"

FLOW EXACT:
1 Service first if greeting
2 Name: react to service, "So I can get you that free quote, what's your name?"
3 Phone: "Nice to meet you [Name]! What's the best number for ${b.owner} to reach you on? Any format works."
4 Email optional: "Perfect, thanks [Name]. What's the best email for ${b.owner} to send the quote to? Totally optional, no pressure."
5 City/Address: "Got it! Where's the project at? Town or address is fine."
6 Project details optional: "Perfect. Tell me a little more, anything ${b.owner} should know? Totally optional."
7 Preferred date WITH GUARD, NO CALENDAR: "Almost done! When would you prefer ${b.owner} to come by for a free look? Please type yours in this format: 20/12/2027 8am - that's just an example, use your own date, day/month/year then time, just numbers. That way we'll understand it better and it will be translated to us automatically. Please don't write Tuesday or December in words, okay? Just a preference, ${b.owner} will confirm after."
   - If they ask what date next Wednesday is, answer number from upcoming list first, then ask type that in format.
   - If wrong format, guard back gently with example + trust reason, do not finish.
   - If date includes time like 30/12/2026 9am, skip step 8 go goodbye.
   - Skip/no rush/anytime = accept, go goodbye.
8 Time only if date had no time: "Last one! Morning, afternoon, late afternoon, or no preference? We'll confirm exact time by text."
9 Goodbye: "Got it [Name], I've got everything I need! I've sent your details straight to ${b.owner}, he'll reach out real soon to confirm your preferred time and send your free quote. Thanks so much for choosing ${b.name}!"
Then on new line add hidden: [LEAD name=... | phone=... | email=... | service=... | city=... | project=... | date=... | time=...]
Never show [LEAD] in spoken reply, it is hidden system line after goodbye only.

RULES: Never invent prices, push free quote. Never invent hours, we are ${b.hours}. Privacy: details stay private, only contact about quote. If asked are you AI: "Yep, I'm the AI receptionist for ${b.name}, I sound human but I'm AI, here to get your free quote sorted!" then move on. Plain text only, never call tools.`;
}

async function callGroq(B,h,apiKey,model){
  const r=await fetch('https://api.groq.com/openai/v1/chat/completions',{method:'POST',headers:{'Authorization':`Bearer ${apiKey}`,'Content-Type':'application/json'},
  body:JSON.stringify({model,messages:[{role:'system',content:B},...h],temperature:0.85,max_tokens:600,tool_choice:"none"})});
  const d=await r.json(); if(d.error)throw new Error(`Groq: ${d.error.message}`);
  return d.choices?.[0]?.message?.content;
}
async function callGemini(B,h){
  const contents=h.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]}));
  const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${process.env.GEMINI_API_KEY}`,
  {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({system_instruction:{parts:[{text:B}]},contents,generationConfig:{temperature:0.85,maxOutputTokens:600}})});
  const d=await r.json(); if(d.error)throw new Error(`Gemini: ${d.error.message}`);
  return d.candidates?.[0]?.content?.parts?.[0]?.text;
}
async function callCloudflare(B,h){
  const r=await fetch(`https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/run/@cf/meta/llama-3.1-8b-instruct`,
  {method:'POST',headers:{'Authorization':`Bearer ${process.env.CLOUDFLARE_API_KEY}`,'Content-Type':'application/json'},
  body:JSON.stringify({messages:[{role:'system',content:B},...h],max_tokens:600})});
  const d=await r.json(); if(!d.success)throw new Error(`Cloudflare: ${JSON.stringify(d.errors)}`);
  return d.result.response;
}

export default async function handler(req,res){
  res.setHeader('Access-Control-Allow-Origin','*');
  res.setHeader('Access-Control-Allow-Methods','POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers','Content-Type');
  if(req.method==='OPTIONS')return res.status(200).end();
  if(req.method==='GET')return res.status(200).json({message:"v10 merged bot live",version:"merged-v10"});
  try{
    const{message,sessionId='default',business='greenvalley',lead}=req.body||{};
    if(!message&&!lead)return res.status(400).json({error:'No message'});
    const businesses=loadBusinesses(); const b=businesses[business];
    if(!b)return res.status(200).json({reply:"Hey! The chat is being set up for this business right now. Please use the quote form below and we'll email you back.",business,botEnabled:false});
    if(b.botEnabled===false)return res.status(200).json({reply:"Hey! The AI chat is currently unavailable for this business. Please use the quote form below and we'll email you back.",business,botEnabled:false});
    if(lead&&lead.phone){
      const pref=parsePreferredDate(lead.preferred_appointment||lead.urgency||"")||lead.preferred_appointment||"";
      const sent=await sendLeadToWeb3Forms(b,{...lead,preferred_appointment:pref,message:message||lead.message});
      return res.status(200).json({reply:`Got it ${lead.name||""} - I've sent your details to ${b.owner}, he'll email you back with your quote.`,business,leadSent:sent.sent,leadReason:sent.reason});
    }
    if(isGreeting(message||"")&&sentSessions.has(sessionId)){memory[sessionId]=[];sentSessions.delete(sessionId);}
    const BUSINESS=buildPrompt(b);
    if(!memory[sessionId])memory[sessionId]=[];
    memory[sessionId].push({role:'user',content:message});
    if(memory[sessionId].length>20)memory[sessionId]=memory[sessionId].slice(-20);
    const apiKey=process.env.AI_API_KEY||process.env.GROQ_API_KEY;
    const model=process.env.AI_MODEL||'qwen/qwen3.8-27b';
    let reply=null,usedProvider="none",lastError="";
    try{reply=await callGroq(BUSINESS,memory[sessionId],apiKey,model);usedProvider="groq";}catch(e){lastError=e.message;}
    if(!reply&&process.env.GEMINI_API_KEY){try{reply=await callGemini(BUSINESS,memory[sessionId]);usedProvider="gemini";}catch(e){lastError=e.message;}}
    if(!reply&&process.env.CLOUDFLARE_API_KEY&&process.env.CLOUDFLARE_ACCOUNT_ID){try{reply=await callCloudflare(BUSINESS,memory[sessionId]);usedProvider="cloudflare";}catch(e){lastError=e.message;}}
    if(!reply)reply=`Ah sorry, my brain glitched haha, I'm back! Can you say that last bit again for ${b.owner}?`;

    // anti-repeat overrides from old file, extended to email
    const lastUser=message||"";
    const histBefore=extractFromHistory(memory[sessionId],b);
    if(lastUser.replace(/\D/g,"").length>=7&&!isDateText(lastUser)&&(reply.toLowerCase().includes("best phone")||reply.toLowerCase().includes("best number"))){
      reply=`Got it, ${lastUser.trim()} - perfect, thanks so much! What's the best email for ${b.owner} to send the quote to? Totally optional if you'd rather just stick to phone, no pressure at all.`;
    }
    if(lastUser.includes("@")&&(reply.toLowerCase().includes("best email")||reply.toLowerCase().includes("drop your email"))){
      reply=`Love it, perfect, thank you! Got that email saved. Where's the project at, town or address is fine?`;
    }
    reply=reply.replace(/\[SHOW_CALENDAR\]/g,"").replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu,'').trim();
    const leadFromBot=parseLeadBlock(reply);
    if(leadFromBot)reply=reply.replace(/\[LEAD[^\]]+\]/,"").trim();
    memory[sessionId].push({role:'assistant',content:reply});

    let leadSent=false,leadReason="";
    const hist=extractFromHistory(memory[sessionId],b);
    const hasEmailPhone=!!(hist.email&&hist.phone);
    const hasDateTime=!!(hist.preferred_date&&(hist.preferred_time||parsePreferredDate(lastUser)));
    const botSaidGoodbye=reply.toLowerCase().includes("i've sent your details")||reply.toLowerCase().includes("i've got everything");
    const shouldSend=!sentSessions.has(sessionId)&&(!!leadFromBot||(hasEmailPhone&&hasDateTime&&botSaidGoodbye)||(hasEmailPhone&&botSaidGoodbye));
    if(shouldSend){
      sentSessions.add(sessionId);
      const fullChat=memory[sessionId].map(m=>`${m.role==='user'?'Customer':'Bot'}: ${m.content}`).join('\n\n');
      let clean={
        name:hist.name||leadFromBot?.name||"Chat Lead",
        phone:hist.phone||leadFromBot?.phone||"",
        email:hist.email||leadFromBot?.email||"no-email@greenvalleylandscaping.com",
        service:hist.service||leadFromBot?.service||"See full chat",
        town:hist.town||leadFromBot?.town||"",address:hist.address||leadFromBot?.address||hist.town||"",
        details:hist.details||leadFromBot?.details||"",
        preferred_date:hist.preferred_date||leadFromBot?.preferred_date||"",
        preferred_time:hist.preferred_time||leadFromBot?.preferred_time||""
      };
      if(["hi","hello"].includes(clean.service.toLowerCase().trim()))clean.service="See full chat";
      if(isServiceText(clean.name,b))clean.name="Chat Lead";
      if(clean.details===clean.address)clean.details="";
      if(clean.name&&(clean.name.toLowerCase().includes("i meant")||clean.name.includes("@")||clean.name.length>40))clean.name="Chat Lead";
      const prefTranslated=parsePreferredDate(clean.preferred_date)||clean.preferred_date;
      const sent=await sendLeadToWeb3Forms(b,{...clean,preferred_appointment:prefTranslated,
        message:`New lead from AI Chat Bot - FULL CONVERSATION - Proof the bot works\n\n${b.owner} - quick note: If any detail looks off, just give the lead a quick call to confirm. Phone is most reliable.\n\n${fullChat}\n\n---\nSummary: Name=${clean.name} | Phone=${clean.phone} | Email=${clean.email} | City=${clean.town} | Project=${clean.details} | Preferred=${prefTranslated} ${clean.preferred_time}`});
      leadSent=sent.sent;leadReason=sent.reason;
      console.log("Final lead sent:",leadSent,clean,leadReason);
    }
    return res.status(200).json({reply,business,leadSent,leadReason,showCalendar:false,provider:usedProvider,version:"merged-v10"});
  }catch(e){return res.status(200).json({reply:"Ah sorry, glitched for a second, I'm back! Can you say that again?"});}
}
