// ============================================================
// v16.1 BOSS FREEZE - EVERYTHING IN
// chat.js BRAIN, businesses.json DATA
// ============================================================
import fs from 'fs';
import path from 'path';
function loadBusinesses(){try{return JSON.parse(fs.readFileSync(path.join(process.cwd(),'businesses.json'),'utf-8'));}catch(e){return{greenvalley:{name:"Green Valley Landscaping LLC",owner:"Jake Miller",phone:"555-010-1234",email:"hello@greenvalleylandscaping.demo",address:"12 Oak Street, Charlottesville, VA 22903",hours:"Open 24/7",services:"Lawn care, planting, retaining walls, drainage repair, tree trimming, hauling, storm cleanups, snow removal. Commercial & Residential.",awards:"Voted Favorite Local Landscaper",botEnabled:true,web3forms_key:"PASTE_GREENVALLEY_KEY_HERE",subscriptionStatus:"active"}};}}
async function sendLead(b,lead){
  if(!b.web3forms_key||b.web3forms_key.includes("PASTE_"))return{sent:false,reason:"no_key"};
  try{const f=new URLSearchParams();
  f.append("access_key",b.web3forms_key);f.append("name",lead.name||"Unknown");f.append("phone",lead.phone||"");f.append("email",lead.email||"");
  f.append("service",lead.service||"");f.append("Project address",lead.address||"");f.append("Project details",lead.details||"");
  f.append("Preferred appointment",lead.preferred_appointment||"");
  ["Town","City area","City/Area","Preferred date","Preferred time","project_details","project_address"].forEach(k=>f.append(k,""));
  f.append("Urgency",lead.urgent?"URGENT":"");f.append("message",lead.message||"");f.append("source","AI Chat Bot");
  f.append("subject",`${lead.urgent?"URGENT - ":""}New quote from AI Bot - ${lead.name} - ${b.name}`);
  f.append("from_name",`${b.name} AI Bot`);f.append("botcheck","");
  const r=await fetch("https://api.web3forms.com/submit",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded","Accept":"application/json, text/html, */*","User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36","Referer":"https://greenvalleylandscaping.com/","Origin":"https://greenvalleylandscaping.com"},body:f.toString()});
  const t=await r.text();let d;try{d=JSON.parse(t);}catch(e){return{sent:false,reason:t.slice(0,80)};}
  return{sent:!!d.success,reason:d.message||""};}catch(e){return{sent:false,reason:e.message};}
}
const isGreeting=t=>["hi","hello","hey","yo","hi there","hello there","hey there","good morning","good afternoon","hi!"].includes(t.toLowerCase().trim());
const isSkip=t=>["skip","no","nope","none","no thanks","rather not","don't have","dont have","anytime","no rush","whenever"].some(x=>t.toLowerCase().trim()===x);
const isQuestion=t=>t.includes("?")||["how much","expensive","price","cost","spam","why do you need","just looking","not sure","do you come","do you serve","insured","licensed","how soon","are you open","what services"].some(x=>t.toLowerCase().includes(x));
const isDateText=t=>/\d{1,2}(st|nd|rd|th)?[\/\-]\d{1,2}[\/\-]\d{2,4}/i.test(t);
const isUrgent=t=>["emergency","urgent","asap","tree fell","fell on","on my house","flooding","storm damage","dangerous"].some(x=>t.toLowerCase().includes(x));
function parseDate(msg){
  const m=msg.match(/(\d{1,2})(?:st|nd|rd|th)?[\/\-](\d{1,2})[\/\-](\d{2,4})(?:\s*(?:at\s*)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?)?/i);
  if(!m)return null;const day=+m[1],mo=+m[2];let yr=+m[3];if(yr<100)yr+=2000;
  let h=m[4]?+m[4]:null;const min=m[5]?+m[5]:0,ap=m[6]?.toLowerCase();
  if(h!==null&&ap==="pm"&&h<12)h+=12;if(h!==null&&ap==="am"&&h===12)h=0;
  const d=new Date(Date.UTC(yr,mo-1,day,h||0,min));
  if(d.getUTCDate()!==day||d.getUTCMonth()!==mo-1)return null;
  return `${d.toLocaleDateString('en-GB',{weekday:'long',timeZone:'UTC'})} ${day} ${d.toLocaleDateString('en-GB',{month:'long',timeZone:'UTC'})} ${yr}${h!==null?` - ${((h+11)%12)+1}${min?":"+String(min).padStart(2,"0"):""}${h>=12?"pm":"am"}`:""}`;
}
function upcoming(){const n=new Date(),l=[];for(let i=0;i<14;i++){const d=new Date(n);d.setDate(n.getDate()+i);const s=[11,12,13].includes(d.getDate())?"th":d.getDate()%10===1?"st":d.getDate()%10===2?"nd":d.getDate()%10===3?"rd":"th";l.push(`${d.toLocaleDateString('en-GB',{weekday:'long'})} ${d.getDate()}${s}/${String(d.getMonth()+1).padStart(2,"0")}/${String(d.getFullYear()).slice(2)}`);}return l.join("\n");}
function getState(history,b){
  const users=history.filter(m=>m.role==='user').map(m=>m.content.trim());
  const state={service:"",name:"",phone:"",email:"",city:"",details:"",date:"",step:"service"};
  const full=users.join(" | ");
  state.email=(full.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/)||[])[0]||"";
  for(const u of users){if(!isDateText(u)&&u.replace(/\D/g,"").length>=7&&u.length<25)state.phone=u;}
  for(const u of users){if(isDateText(u))state.date=parseDate(u)||u;}
  const answers=users.filter(u=>!isGreeting(u)&&!isQuestion(u));
  const queue=answers.filter(u=>u!==state.phone&&!u.includes("@")&&!isDateText(u));
  if(queue[0])state.service=queue[0];
  if(queue[1])state.name=queue[1].replace(/^(i am|i'm|my name is)\s+/i,"").trim();
  if(state.phone&&queue[2])state.city=isSkip(queue[2])?"":queue[2];
  if(state.phone&&queue[3])state.details=isSkip(queue[3])?"":queue[3];
  state.urgent=isUrgent(full);
  if(!state.service)state.step="service";
  else if(!state.name)state.step="name";
  else if(!state.phone)state.step="phone";
  else if(!queue[2]&&!state.email){
    const asked=history.some(m=>m.role==='assistant'&&m.content.toLowerCase().includes("email"));
    state.step=(asked&&answers.some(u=>isSkip(u)))?"city":"email";
  }
  else if(!queue[2])state.step="city";
  else if(!queue[3])state.step="details";
  else if(!state.date)state.step="date";
  else state.step="done";
  return state;
}
const cap=s=>s?s.charAt(0).toUpperCase()+s.slice(1):s;
const firstName=s=>cap((s||"").split(" ")[0]);
function template(step,b,st){
  const n=firstName(st.name),owner=b.owner;
  const T={
    service:`Hey there, welcome in, so glad you stopped by ${b.name}! I'm here to help you get a free quote real quick and make it super easy, no stress at all. May I ask what kind of project you had in mind please, we do ${b.services}?`,
    name:`Ohhh ${st.service.toLowerCase()}, nice, I hear you, that kind of job can get out of hand fast right? You came to the right place, ${owner} loves that work and he'll have it looking right again. So I can get your free quote started for you, may I have your name please?`,
    phone:`Nice to meet you ${n}, love it, you're already making my job easy haha! We're gonna get you taken care of, you're in good hands with ${owner}. So he can reach you back personally with your quote, may I have your best number please?`,
    email:`Perfect, thank you so much ${n}, awesome, we're rolling now! Quick and painless I promise, you're doing great. If you'd like the quote sent by email too, could I please have your best email, totally optional?`,
    city:`Love it, perfect, thank you ${n}, you're doing great! ${owner} is gonna be excited when he sees this one. May I ask where the project is please, town or address is totally fine?`,
    details:`Got it ${n}, super helpful, thank you, you're almost there! Just so ${owner} can give you the best price, may I ask a little more about the project please? Anything he should know, totally optional if not?`,
    date:`Perfect, you're doing amazing ${n}, last little one and you're all done! May I ask when you'd prefer ${owner} to come by for a free look please? Please type yours in this format: Monday 15th/03/27 7am, that's just an example, use your own day and date and time, 7am or 7pm, that way we'll understand it better and it will be translated to us automatically in your submitted quote. Just a preference please, ${owner} will confirm after, okay?`,
    dateGuard:`Ah thank you ${n}, I appreciate that, I just want to make sure I get it exactly right for ${owner}! Could I please ask you to type it in this format: Monday 15th/03/27 7am, that's just an example, use your own day and date and time, 7am or 7pm? That way we'll understand it better and it will be translated to us automatically in your submitted quote, just a preference and ${owner} will confirm after.`,
    done:`Got it ${n}, perfect, I've got everything I need, thank you so much! You made that so easy, seriously, you're a star. I've sent your details straight to ${owner}, he'll reach out real soon to confirm your preferred time and send your free quote. Thanks so much for choosing ${b.name}, you're gonna love how it turns out!`
  };
  return T[step]||T.service;
}
function buildPrompt(b,st){
return `You are friendly AI receptionist for ${b.name}, ${b.address}. Owner ${b.owner}, phone ${b.phone}, hours ${b.hours}, services ${b.services}, awards ${b.awards||"none"}.
Customer asked question/objection. Answer warmly exactly 3-4 sentences, hype, polite persuasive, then re-ask current step: ${st.step}. Use may I / could I please.
Price: fair, don't guess, free quote exact, no obligation. Just looking: no pressure, decide after quote. Spam: only ${b.owner} confirm, private. Area: ${b.address} local. Urgent: flag urgent, don't promise today. Insured: only awards, never invent.
Upcoming dates format Monday 15th/03/27:\n${upcoming()}
Never invent prices/hours/insurance. No emojis. Plain text.`;
}
async function callGroq(B,h,k,m){const r=await fetch('https://api.groq.com/openai/v1/chat/completions',{method:'POST',headers:{'Authorization':`Bearer ${k}`,'Content-Type':'application/json'},body:JSON.stringify({model:m,messages:[{role:'system',content:B},...h],temperature:0.7,max_tokens:400,tool_choice:"none"})});const d=await r.json();if(d.error)throw new Error(d.error.message);return d.choices?.[0]?.message?.content;}
async function callGemini(B,h){const c=h.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]}));const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${process.env.GEMINI_API_KEY}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({system_instruction:{parts:[{text:B}]},contents:c,generationConfig:{temperature:0.7,maxOutputTokens:400}})});const d=await r.json();if(d.error)throw new Error(d.error.message);return d.candidates?.[0]?.content?.parts?.[0]?.text;}
async function callCloudflare(B,h){const r=await fetch(`https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/run/@cf/meta/llama-3.1-8b-instruct`,{method:'POST',headers:{'Authorization':`Bearer ${process.env.CLOUDFLARE_API_KEY}`,'Content-Type':'application/json'},body:JSON.stringify({messages:[{role:'system',content:B},...h],max_tokens:400})});const d=await r.json();if(!d.success)throw new Error("cf");return d.result.response;}
let memory={},sentSessions=new Set();
export default async function handler(req,res){
  res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Access-Control-Allow-Methods','POST, GET, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type');
  if(req.method==='OPTIONS')return res.status(200).end();
  if(req.method==='GET')return res.status(200).json({version:"v16.1-boss-freeze"});
  try{
    const{message,sessionId='default',business='greenvalley',lead}=req.body||{};
    if(!message&&!lead)return res.status(400).json({error:'No message'});
    const b=loadBusinesses()[business];
    if(!b||b.botEnabled===false)return res.status(200).json({reply:"Hey! Chat unavailable, please use quote form below.",business});
    if(lead&&lead.phone){
      const pref=parseDate(lead.preferred_appointment||lead.urgency||"")||lead.preferred_appointment||"";
      const msg=`New lead from quote form\n\n${b.owner} - if any detail looks off or you want anything clarified, please call the lead to confirm, phone is most reliable.\n\nSummary: ${lead.name||""} | ${lead.phone} | ${lead.email||""} | ${lead.address||lead.town||""} | ${lead.details||""} | Preferred: ${pref}`;
      const s=await sendLead(b,{...lead,preferred_appointment:pref,message:msg,urgent:isUrgent(JSON.stringify(lead))});
      return res.status(200).json({reply:`Got it ${lead.name||""}, perfect, thank you so much! I've sent your details to ${b.owner}, he'll reach out real soon. Thanks for choosing ${b.name}!`,leadSent:s.sent});
    }
    if(isGreeting(message)&&sentSessions.has(sessionId)){memory[sessionId]=[];sentSessions.delete(sessionId);}
    if(!memory[sessionId])memory[sessionId]=[];
    memory[sessionId].push({role:'user',content:message});
    if(memory[sessionId].length>24)memory[sessionId]=memory[sessionId].slice(-24);
    const st=getState(memory[sessionId],b);
    let reply,provider="code";
    const awaitingDate=st.step==="date";
    const triedDate=awaitingDate&&!isDateText(message)&&!isQuestion(message)&&!isSkip(message)&&message.length>2&&memory[sessionId].some(m=>m.role==='assistant'&&m.content.includes("15th/03/27"));
    if(isSkip(message)&&awaitingDate){st.date="No preference";st.step="done";reply=template("done",b,st);}
    else if(triedDate){reply=template("dateGuard",b,st);}
    else if(isQuestion(message)&&st.step!=="done"){
      const B=buildPrompt(b,st),k=process.env.AI_API_KEY||process.env.GROQ_API_KEY,m=process.env.AI_MODEL||'qwen/qwen3.8-27b';
      try{reply=await callGroq(B,memory[sessionId],k,m);provider="groq";}catch(e){}
      if(!reply&&process.env.GEMINI_API_KEY){try{reply=await callGemini(B,memory[sessionId]);provider="gemini";}catch(e){}}
      if(!reply&&process.env.CLOUDFLARE_API_KEY){try{reply=await callCloudflare(B,memory[sessionId]);provider="cloudflare";}catch(e){}}
      if(!reply)reply=template(st.step,b,st);
      reply=reply.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu,'').trim();
    }else{reply=template(st.step,b,st);}
    memory[sessionId].push({role:'assistant',content:reply});
    let leadSent=false,leadReason="";
    if(st.step==="done"&&!sentSessions.has(sessionId)){
      sentSessions.add(sessionId);
      const full=memory[sessionId].map(x=>`${x.role==='user'?'Customer':'Bot'}: ${x.content}`).join('\n\n');
      const clean={name:cap(st.name)||"Chat Lead",phone:st.phone,email:st.email||"no-email@greenvalleylandscaping.com",service:st.service,address:st.city,details:st.details,preferred_appointment:st.date,urgent:st.urgent};
      const msg=`${clean.urgent?"URGENT LEAD\n\n":""}New lead from AI Chat Bot - proof of conversation below\n\n${b.owner} - if any detail looks off or you want anything clarified, please call the lead to confirm, phone is most reliable.\n\nFULL CONVERSATION:\n${full}\n\n---\nSummary: ${clean.name} | ${clean.phone} | ${clean.email} | ${clean.address} | ${clean.details} | Preferred: ${clean.preferred_appointment}`;
      const s=await sendLead(b,{...clean,message:msg});
      leadSent=s.sent;leadReason=s.reason;
    }
    return res.status(200).json({reply,business,leadSent,leadReason,provider,step:st.step,version:"v16.1-boss-freeze"});
  }catch(e){return res.status(200).json({reply:"Ah sorry, glitched haha, I'm back now! You're doing great, may I ask you to say that again please?"});}
}
