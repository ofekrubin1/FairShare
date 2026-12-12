import './styles.css';
import { configured, login, logout, watchAuth, getHouseholdId, clearHousehold, createHousehold, joinWithCode, subscribe,
  saveEvent, deleteEvent, saveConfig, setRole, removeMember, rotateCode, saveEvents, deleteEvents } from './firebase.js';

{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const isoL=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const isoU=t=>{const d=new Date(t);return d.getUTCFullYear()+'-'+pad(d.getUTCMonth()+1)+'-'+pad(d.getUTCDate())};
const dayN=s=>{const[y,m,d]=s.split('-').map(Number);return Date.UTC(y,m-1,d)/864e5};
const addD=(s,n)=>isoU((dayN(s)+n)*864e5);
const TODAY=isoL(new Date());
const yr=s=>+s.slice(0,4);
const wdF=new Intl.DateTimeFormat('he',{weekday:'short',timeZone:'UTC'});
const fmt=s=>{const[y,m,d]=s.split('-');return wdF.format(new Date(dayN(s)*864e5))+' '+(+d)+'.'+(+m)+'.'+y.slice(2)};
const until=s=>{const n=dayN(s)-dayN(TODAY);return n===0?'היום':n===1?'מחר':n===-1?'אתמול':n>0?'בעוד '+n+' ימים':'לפני '+(-n)+' ימים'};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const APP_URL=location.origin;
const ORD=['ראשון','שני','שלישי','רביעי','חמישי','שישי','שביעי','שמיני'];

/* ev:false = gathering at the end of the day itself (break fast); otherwise the evening before.
   parts: evenings of one holiday that each have their own rotation (o = days after the first one, fn = full name).
   nights: Hanukkah, where any of 8 candles can be logged and the rotation is per holiday. */
const HOL=[
{k:'rh',n:'ראש השנה',m:'Tishri',d:1,r:'alt',parts:[{l:'ערב ראשון',o:0},{l:'ערב שני',o:1}]},
{k:'yk',n:'יום כיפור',sub:'שבירת הצום',m:'Tishri',d:10,r:'alt',ev:false},
{k:'suk',n:'סוכות',m:'Tishri',d:15,r:'alt',parts:[{l:'ערב סוכות',fn:'סוכות',o:0},{l:'שמחת תורה',fn:'שמחת תורה',o:7,r:'none'}]},
{k:'han',n:'חנוכה',m:'Kislev',d:25,r:'none',nights:8},
{k:'pur',n:'פורים',m:['Adar','Adar II'],d:14,r:'none'},
{k:'pes',n:'פסח',m:'Nisan',d:15,r:'alt',parts:[{l:'ליל הסדר',fn:'פסח · ליל הסדר',o:0},{l:'שביעי של פסח',fn:'שביעי של פסח',o:6}]},
{k:'atz',n:'יום העצמאות',m:'Iyar',d:5,r:'none'},
{k:'shav',n:'שבועות',m:'Sivan',d:6,r:'alt'}];
const HM=Object.fromEntries(HOL.map(h=>[h.k,h]));
const CATS=[{k:'hol',n:'חג'},{k:'shab',n:'שבת'},{k:'wed',n:'חתונה'},{k:'bday',n:'יום הולדת'},{k:'fam',n:'אירוע אחר'}];
/* 'oth' was a separate category in older versions; it is now part of 'fam' (אירוע אחר). */
const CM={...Object.fromEntries(CATS.map(c=>[c.k,c.n])),oth:'אירוע אחר'};
const COLORS=['#2563eb','#e8731a','#0f9d8a','#c0347a','#7c4dcc','#b8860b'];
const RULES=[['alt','מתחלף כל שנה'],['A','תמיד אצל א׳'],['B','תמיד אצל ב׳'],['none','לא בסבב']];
const STAT=[['invited','הוזמנו'],['yes','אישרנו הגעה'],['no','לא מגיעים']];
const ROLES={admin:'מנהל',edit:'עריכה',view:'צפייה בלבד'};
const partOf=(k,n)=>HM[k]?.parts?.[(n||1)-1];
const nightLab=(k,n)=>partOf(k,n)?.l||(k==='han'?'נר '+ORD[(n||1)-1]:'');
const hasN=k=>Boolean(HM[k]?.parts||HM[k]?.nights);
const nCount=k=>HM[k]?.parts?.length||HM[k]?.nights||1;
const holName=(k,n)=>{const p=partOf(k,n);return p?(p.fn||HM[k].n+' · '+p.l):(HM[k]?.n||'חג')+(k==='han'?' · '+nightLab(k,n):'')};
/* Older versions stored שביעי של פסח and שמחת תורה as holidays of their own. */
const LEGACY={pes7:['pes',2],st:['suk',2]};
const normEv=e=>!e?e:e.cat==='hol'&&LEGACY[e.hol]?{...e,hol:LEGACY[e.hol][0],n:LEGACY[e.hol][1]}:e.cat==='oth'?{...e,cat:'fam'}:e;
const isFri=d=>Boolean(d)&&new Date(dayN(d)*864e5).getUTCDay()===5;
const evening=(k,date)=>HM[k]?.ev===false?date:addD(date,-1);
const whenTxt=(k,date)=>fmt(evening(k,date))+' בערב';

/* Hebrew calendar: holiday dates computed by the browser, 5 years back and 12 ahead */
const OCC=[];
try{
const hf=new Intl.DateTimeFormat('en-u-ca-hebrew',{day:'numeric',month:'long',timeZone:'UTC'});
const Y0=yr(TODAY)-5,Y1=yr(TODAY)+12;
for(let t=Date.UTC(Y0,0,1);t<Date.UTC(Y1,0,1);t+=864e5){
const p=hf.formatToParts(new Date(t));const m=p.find(x=>x.type==='month').value,d=+p.find(x=>x.type==='day').value;
for(const h of HOL){if(h.d===d&&(Array.isArray(h.m)?h.m.includes(m):h.m===m)){let tt=t;
if(h.k==='atz'){const w=new Date(t).getUTCDay();if(w===5)tt-=864e5;else if(w===6)tt-=2*864e5;else if(w===1)tt+=864e5}
(h.parts||[{o:0}]).forEach((pt,i)=>OCC.push({k:h.k,n:i+1,date:isoU(tt+pt.o*864e5),d0:isoU(tt)}))}}}
OCC.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
}catch(e){}

/* ---------- state ---------- */
const DEF={fam:{A:{n:'משפחה א׳',c:COLORS[0]},B:{n:'משפחה ב׳',c:COLORS[1]}},rules:{},code:'',demo:false};
/* phase: boot (auth unknown) · out (landing) · loading · onboard (signed in, no household yet) · ready */
let cfg=structuredClone(DEF),EV={},MEM={},authUser=null,me=null,hid=null,phase='boot',tab='home',ready=false,unsub=null,stale=false;
let LF={cat:'all',hol:'all',wed:'up',view:'list'},colOpen=null,shMore=1;
try{const s=JSON.parse(localStorage.getItem('sv-ui')||'null');if(s){tab=['home','log','set'].includes(s.tab)?s.tab:tab;Object.assign(LF,s.lf||{})}}catch(e){}
const saveUI=()=>{try{localStorage.setItem('sv-ui',JSON.stringify({tab,lf:LF}))}catch(e){}};
const showLand=()=>{const out=phase==='out';document.body.classList.toggle('out',out);if(out)setTimeout(landLoop,300)};

/* role: admin (created the board), edit (partner), view (wider family) */
const role=()=>MEM[me]?.role||null;
const isAdmin=()=>role()==='admin';
const ro=()=>role()==='view';
const needJoin=()=>phase==='onboard';

const evs=()=>Object.values(EV);
/* Each evening of a multi-evening holiday has its own rule (key k_n); older boards stored one rule per holiday. */
/* Hanukkah: the family gathering night (a candle the family picks) is the evening that rotates; the other candles are only logged. */
const hanN=()=>Math.min(8,Math.max(1,+cfg.hanN||1));
function syncHan(){const n=hanN();for(const o of OCC)if(o.k==='han'){o.n=n;o.date=addD(o.d0,n-1)}OCC.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0)}
const rule=(k,n)=>{if(HM[k]?.nights)return(n||1)===hanN()?(cfg.rules?.[k]||HM[k].r):'none';const p=partOf(k,n);return(p&&cfg.rules?.[k+'_'+(n||1)])||p?.r||cfg.rules?.[k]||HM[k].r};
const fam=h=>cfg.fam?.[h]||DEF.fam[h];
const short=h=>fam(h).n.replace(/^משפחת\s+/,'');
const other=h=>h==='A'?'B':'A';
const hName=(h,e)=>h==='A'||h==='B'?fam(h).n:h==='home'?'בבית':h==='oth'?(e?.place||'אחר'):'?';
const atName=(h,e)=>h==='home'?'בבית':h==='A'||h==='B'?'אצל '+fam(h).n:hName(h,e);
const hCol=h=>h==='A'||h==='B'?fam(h).c:h==='home'?'var(--home)':h==='oth'?'var(--oth)':'#999';
const title=e=>e.cat==='hol'?holName(e.hol,e.n):e.cat==='shab'?'שבת':(e.title||CM[e.cat]);
const byDate=(a,b)=>a.date<b.date?-1:a.date>b.date?1:0;
const nOf=e=>e.n||1;

function actual(k,n,date){
return evs().find(e=>e.cat==='hol'&&e.hol===k&&nOf(e)===n&&Math.abs(dayN(e.date)-dayN(date))<=3)}
function predict(k,n,date){
const r=rule(k,n);
if(r==='A'||r==='B')return{h:r,why:'לפי ההגדרות: תמיד אצל '+fam(r).n};
if(r==='none')return null;
const prev=evs().filter(e=>e.cat==='hol'&&e.hol===k&&nOf(e)===n&&(e.host==='A'||e.host==='B')&&dayN(e.date)<dayN(date)-3).sort(byDate).pop();
if(!prev)return{h:null,why:'אין עדיין היסטוריה לחג הזה'};
const cnt=OCC.filter(o=>o.k===k&&o.n===n&&dayN(o.date)>dayN(prev.date)+3&&dayN(o.date)<=dayN(date)+3).length;
return{h:cnt%2?other(prev.host):prev.host,why:'ב־'+yr(prev.date)+' הייתם אצל '+fam(prev.host).n};
}
function status(o){const a=actual(o.k,o.n,o.date);if(a)return{h:a.host,e:a,done:true};const p=predict(o.k,o.n,o.date);return p?{...p,done:false}:null}

/* ---------- storage (Firestore) ---------- */
function applyCfg(){syncHan();document.documentElement.style.setProperty('--A',fam('A').c);document.documentElement.style.setProperty('--B',fam('B').c)}
function fixCfg(c){const d=structuredClone(DEF);c=c||{};return{...d,...c,fam:{A:{...d.fam.A,...(c.fam?.A||{})},B:{...d.fam.B,...(c.fam?.B||{})}},rules:{...(c.rules||{})}}}
function failWrite(err){console.error(err);toast(err?.code==='permission-denied'?'אין לך הרשאה לבצע את השינוי':'השמירה נכשלה, נסו שוב')}
async function putEv(e){EV[e.id]=e;render();try{await saveEvent(hid,e)}catch(err){failWrite(err)}}
async function delEv(id){delete EV[id];render();try{await deleteEvent(hid,id)}catch(err){failWrite(err)}}
function putCfg(part){cfg={...cfg,...part};applyCfg();render();saveConfig(hid,part).catch(failWrite)}
function setMode(){$('#mode').textContent=phase==='ready'&&ro()?'צפייה בלבד':stale?'לא מחובר':'';document.body.classList.toggle('ro',ro());document.body.classList.toggle('gate',phase!=='ready')}

function stop(){unsub?.();unsub=null;EV={};MEM={};cfg=structuredClone(DEF);hid=null;ready=false;stale=false;applyCfg()}
function boot(){
if(!configured)$('#lerr').textContent='האפליקציה עוד לא מחוברת ל־Firebase. ההוראות נמצאות בקובץ README.';
watchAuth(async u=>{
authUser=u;me=u?.uid||null;stop();
if(!u){phase='out';showLand();render();return}
phase='loading';showLand();render();
let h=null;try{h=await getHouseholdId(u.uid)}catch(e){console.error(e)}
if(!h){phase='onboard';render();return}
openBoard(h);
});
}
function openBoard(h){
unsub?.();hid=h;phase='loading';render();
const got={h:false,e:false,m:false};
const done=()=>{if(got.h&&got.e&&got.m&&phase==='loading'){phase='ready';ready=true;render()}};
unsub=subscribe(h,{
onHousehold:(d,cache)=>{if(d)cfg=fixCfg(d);applyCfg();if(!cache)got.h=true;done();if(ready)render()},
onEvents:(o,cache)=>{for(const id in o)o[id]=normEv(o[id]);EV=o;if(!cache)got.e=true;done();if(ready)render()},
onMembers:(o,cache)=>{MEM=o;if(!cache){got.m=true;if(!o[me]){removed();return}}done();if(ready)render()},
onError:err=>{console.error(err);if(err?.code==='permission-denied')removed();else{stale=true;setMode()}}
});
}
async function removed(){if(phase==='onboard')return;stop();phase='onboard';render();try{await clearHousehold(me)}catch(e){}toast('אינך משתתף/ת יותר בלוח הזה')}

/* ---------- views ---------- */
function upcoming(months){const end=addD(TODAY,months*30);return OCC.filter(o=>o.date>=TODAY&&o.date<=end)}
const tracked=()=>upcoming(14).filter(o=>rule(o.k,o.n)!=='none');
function heroHTML(){
if(!ready||needJoin())return'';
const o=tracked()[0];
if(!o)return'<div class="hero"><small>אין חגים בסבב בשנה הקרובה</small></div>';
const h=HM[o.k],st=status(o);
const past=OCC.filter(x=>x.k===o.k&&x.n===o.n&&x.date<o.date).slice(-4);
const strip=past.map(x=>{const a=actual(x.k,x.n,x.date);const lab=a?(a.host==='A'||a.host==='B'?short(a.host):hName(a.host,a)):'לא ידוע';return'<span'+(a?'':' class="unk"')+'><b style="--c:'+(a?hCol(a.host):'var(--line)')+'">'+esc(lab)+'</b>'+yr(x.date)+'</span>'}).join('');
const days=dayN(evening(o.k,o.date))-dayN(TODAY);
const cd=days<=1?'<div class="cd"><b>'+(days<=0?'הערב':'מחר')+'</b></div>':'<div class="cd"><b>'+days+'</b><span>ימים</span></div>';
let btns='';
const dd='data-k="'+o.k+'" data-n="'+o.n+'" data-d="'+o.date+'"';
if(st?.done)btns='<span class="saved">נשמר ביומן</span><button class="btn ghost edit-only" data-a="edit" data-id="'+esc(st.e.id)+'">שינוי</button>';
else if(st?.h)btns='<button class="btn edit-only" data-a="confirm" '+dd+' data-h="'+st.h+'">לאשר: '+esc(atName(st.h))+'</button><button class="btn ghost edit-only" data-a="occ" '+dd+'>בחירה אחרת</button>';
else btns='<button class="btn edit-only" data-a="occ" '+dd+'>לבחור איפה נהיה</button>';
return'<div class="hero" style="--c:'+(st?.h?hCol(st.h):'var(--acc)')+'"><div class="hhead"><div><span class="kick">החג הבא</span><h2>'+h.n+'</h2><div class="when">'+(h.parts?nightLab(o.k,o.n)+' · ':h.sub?h.sub+' · ':'')+whenTxt(o.k,o.date)+'</div></div>'+cd+'</div>'+
'<div class="hbox"><div class="hlab">'+(st?.done?'התכנון שנקבע':'לפי הסבב')+'</div>'+
'<div class="host"><i></i>'+(st?.h?esc(atName(st.h,st.e)):'עוד לא ידוע')+'</div>'+
(st?.done?'':'<div class="why">'+esc(st?.why||'')+'</div>')+'</div>'+
(past.some(x=>actual(x.k,x.n,x.date))?'<div class="hlab">בשנים הקודמות</div><div class="strip">'+strip+'</div>':'')+'<div class="hbtns">'+btns+'</div></div>';
}
function friday(){const w=new Date(dayN(TODAY)*864e5).getUTCDay();return w===5?TODAY:w===6?addD(TODAY,-1):addD(TODAY,5-w)}
function occRow(o){const s=status(o)||{h:null,done:false,none:true};
return'<button class="row" data-a="occ" data-k="'+o.k+'" data-n="'+o.n+'" data-d="'+o.date+'" style="--c:'+hCol(s.h)+'"'+(ro()?' disabled':'')+'><i class="dot'+(s.done?'':' p')+'"></i><span class="t"><b>'+holName(o.k,o.n)+'</b><span>'+whenTxt(o.k,o.date)+' · <em>'+(s.h?esc(atName(s.h,s.e)):s.none?'עוד לא נקבע':'עוד לא ידוע')+'</em></span></span>'+(s.done?'<span class="pill yes">נקבע</span>':s.none?'<span class="pill">לא בסבב</span>':'<span class="pill">צפוי</span>')+'</button>'}
function homeHTML(){
const fr=friday(),cur=evs().find(e=>e.cat==='shab'&&e.date===fr);
const Y=yr(TODAY),sh=evs().filter(e=>e.cat==='shab'&&yr(e.date)===Y&&e.date<=TODAY);
const cnt={A:0,B:0,home:0,oth:0};sh.forEach(e=>cnt[e.host]=(cnt[e.host]||0)+1);
const tot=sh.length||1;
const first=tracked()[0];
const fc=upcoming(14).filter(o=>o!==first).slice(0,6);
const weds=evs().filter(e=>e.cat==='wed'&&e.date>=TODAY).sort(byDate).slice(0,3);
return(cfg.demo?'<p class="demo">מוצגים נתוני דוגמה. אפשר למחוק אותם במסך ההגדרות.</p>':'')+
'<section><div class="sh"><h3>השבת הקרובה</h3><small>'+fmt(fr)+'</small></div><div class="card pad"><div class="quick">'+
['A','B','home'].map(h=>'<button '+(ro()?'disabled ':'')+'style="--c:'+hCol(h)+'" aria-pressed="'+(cur?.host===h)+'" data-a="shab" data-h="'+h+'" data-d="'+fr+'" title="'+esc(hName(h))+'"><i></i>'+esc(h==='home'?'בבית':short(h))+'</button>').join('')+'</div>'+
(sh.length?'<div class="bal">'+['A','B','home','oth'].filter(h=>cnt[h]).map(h=>'<div style="--c:'+hCol(h)+';width:'+(cnt[h]/tot*100)+'%"></div>').join('')+'</div><div class="legend"><span>שבתות ב־'+Y+':</span>'+['A','B','home'].map(h=>'<span><b style="--c:'+hCol(h)+'">'+esc(h==='home'?'בבית':short(h))+'</b> '+(cnt[h]||0)+'</span>').join('')+'</div>':'')+'</div></section>'+
'<section><div class="sh"><h3>החגים הבאים</h3><button class="link" data-a="table">טבלת כל השנים</button></div><div class="card">'+(fc.length?fc.map(occRow).join(''):'<p class="note">אין עוד חגים בסבב בשנה הקרובה</p>')+'</div></section>'+
'<section><div class="sh"><h3>חתונות קרובות</h3><button class="link" data-a="weds">כל החתונות</button></div><div class="card">'+(weds.length?weds.map(rowHTML).join(''):'<p class="note" style="margin:12px 0">אין חתונות קרובות</p>')+'</div></section>';
}
function rowHTML(e){
const st=e.cat==='wed'&&e.date>=TODAY?STAT.find(s=>s[0]===(e.status||'invited')):null;
const when=e.cat==='hol'?whenTxt(e.hol,e.date):fmt(e.date);
const ex=[when];if(e.venue)ex.push(e.venue);if(e.cat==='wed'&&e.gift)ex.push('מתנה ₪'+Number(e.gift).toLocaleString('he'));if(e.note)ex.push(e.note);
const who=e.cat==='hol'||e.cat==='shab'?atName(e.host,e):(e.host==='oth'?hName('oth',e):'צד '+hName(e.host,e));
return'<button class="row" data-a="edit" data-id="'+esc(e.id)+'" style="--c:'+hCol(e.host)+'"><i class="dot'+(e.date>TODAY?' p':'')+'"></i><span class="t"><b>'+esc(title(e))+'</b><span><em>'+esc(who)+'</em> · '+esc(ex.join(' · '))+'</span></span>'+
(st?'<span class="pill '+st[0]+'">'+st[1]+'</span>':e.date>TODAY?'<span class="pill plan">מתוכנן</span>':'')+'</button>';
}
function chip(a,v,cur,label,c){return'<button type="button" class="chip'+(c?' fam':'')+'" '+(c?'style="--c:'+c+'" ':'')+'data-a="'+a+'" data-v="'+v+'" aria-pressed="'+(String(cur)===String(v))+'">'+(c?'<i></i>':'')+label+'</button>'}
function logHTML(){
let h='<div class="seg">'+[['list','כל האירועים'],['table','טבלת חגים']].map(([v,n])=>'<button data-a="lview" data-v="'+v+'" aria-pressed="'+(LF.view===v)+'">'+n+'</button>').join('')+'</div>';
if(LF.view==='table')return h+tableHTML();
h+='<div class="ftabs" role="tablist">'+[['all','הכל'],...CATS.map(c=>[c.k,c.n])].map(([k,n])=>'<button role="tab" data-a="fcat" data-v="'+k+'" aria-selected="'+(LF.cat===k)+'">'+n+'</button>').join('')+'</div>';
if(LF.cat==='hol')h+='<div class="fsub"><select class="in" id="fhol" aria-label="איזה חג"><option value="all">כל החגים</option>'+HOL.map(x=>'<option value="'+x.k+'"'+(LF.hol===x.k?' selected':'')+'>'+x.n+'</option>').join('')+'</select></div>';
if(LF.cat==='wed')h+='<div class="fsub"><div class="seg sm">'+[['up','עתידיות'],['arc','ארכיון']].map(([v,n])=>'<button data-a="fwed" data-v="'+v+'" aria-pressed="'+(LF.wed===v)+'">'+n+'</button>').join('')+'</div></div>';
let L=evs().filter(e=>(LF.cat==='all'||e.cat===LF.cat||(LF.cat==='fam'&&e.cat==='oth'))&&(LF.cat!=='hol'||LF.hol==='all'||e.hol===LF.hol));
if(LF.cat==='wed')L=L.filter(e=>LF.wed==='up'?e.date>=TODAY:e.date<TODAY);
L.sort(byDate);if(!(LF.cat==='wed'&&LF.wed==='up'))L.reverse();
const shCut=addD(TODAY,-30*shMore),oldSh=L.filter(e=>e.cat==='shab'&&e.date<shCut).length;if(oldSh)L=L.filter(e=>!(e.cat==='shab'&&e.date<shCut));
const more=oldSh?'<button class="btn ghost more" data-a="shmore">תצוגה ישנה יותר</button>':'';
if(!L.length)return h+(more?'<div class="empty">אין שבתות בחודש האחרון</div>'+more:'<div class="empty">אין רישומים שמתאימים לסינון</div>');
if(LF.cat==='wed'&&LF.wed==='arc'){const g=L.reduce((s,e)=>s+(+e.gift||0),0);if(g)h+='<p class="note">סה״כ מתנות בארכיון: ₪'+g.toLocaleString('he')+'</p>'}
let out='',y=null;
for(const e of L){if(yr(e.date)!==y){if(y!==null)out+='</div>';y=yr(e.date);out+='<div class="ylab">'+y+'</div><div class="card">'}out+=rowHTML(e)}
return h+out+'</div>'+more;
}
function tableHTML(){
const Y=yr(TODAY),ys=[Y-3,Y-2,Y-1,Y,Y+1];
const lab=(h,e)=>esc(h==='A'||h==='B'?short(h):hName(h,e));
const rows=HOL.flatMap(h=>h.nights?[{h,n:hanN()}]:Array.from({length:h.parts?.length||1},(_,i)=>({h,n:i+1})));
return'<section><div class="card scroll"><table><thead><tr><th>חג</th>'+ys.map(y=>'<th>'+y+'</th>').join('')+'</tr></thead><tbody>'+
rows.map(({h,n})=>'<tr><td>'+(h.parts||h.nights?holName(h.k,n):h.n)+'</td>'+ys.map(y=>{const o=OCC.find(o=>o.k===h.k&&o.n===n&&yr(o.date)===y);if(!o)return'<td>–</td>';const a=actual(h.k,n,o.date);
if(a)return'<td><span class="tag'+(a.date>TODAY?' p':'')+'" style="--c:'+hCol(a.host)+'">'+lab(a.host,a)+'</span></td>';
if(o.date>=TODAY){const p=predict(h.k,n,o.date);if(p?.h)return'<td><span class="tag p" style="--c:'+hCol(p.h)+'">'+lab(p.h)+'</span></td>'}
return'<td style="color:var(--mut)">–</td>'}).join('')+'</tr>').join('')+'</tbody></table></div><p class="note">מלא: היינו שם · מקווקו: צפוי לפי הסבב</p></section>';
}
function shareText(){return'הצטרפות ל־FairShare של המשפחה שלנו, כדי לראות איפה אנחנו בכל חג ואירוע.\nקוד הצטרפות: '+cfg.code+'\n'+APP_URL}
function invHTML(){const c=cfg.code;
return'<div class="inv"><div class="ivh"><b>קוד הצטרפות</b> · מצטרפים עם הרשאת צפייה</div>'+
(c?'<div class="ivr"><span class="code">'+esc(c)+'</span><a class="btn sm wa" target="_blank" rel="noopener" href="https://wa.me/?text='+encodeURIComponent(shareText())+'">וואטסאפ</a><button class="btn sm ghost" data-a="copycode">העתקה</button>'+(isAdmin()?'<button class="btn sm ghost" data-a="mkcode" title="קוד חדש" aria-label="קוד חדש">↻</button>':'')+'</div>':'<div class="ivr"><button class="btn sm" data-a="mkcode">יצירת קוד</button></div>')+'</div>';
}
function memHTML(){
const rank={admin:0,edit:1,view:2};
const ids=Object.keys(MEM).sort((a,b)=>(b===cfg.owner)-(a===cfg.owner)||(rank[MEM[a].role]??3)-(rank[MEM[b].role]??3));
const adm=isAdmin();
return ids.map(id=>{const m=MEM[id];const nm=(m.name||m.email||'משתתף/ת')+(id===me?' (את/ה)':'');
const sub=[m.name&&m.email?m.email:'',m.at?'הצטרף/ה ב־'+fmt(m.at):''].filter(Boolean).join(' · ');
const ctl=adm&&id!==me&&id!==cfg.owner?'<select class="in" data-role="'+esc(id)+'" aria-label="הרשאה">'+['admin','edit','view'].map(r=>'<option value="'+r+'"'+(m.role===r?' selected':'')+'>'+ROLES[r]+'</option>').join('')+'</select><button class="x" data-a="rmmem" data-id="'+esc(id)+'" aria-label="הסרה">✕</button>':'<span class="pill">'+esc(ROLES[m.role]||'')+'</span>';
return'<div class="mem"><span class="nm">'+esc(nm)+'<span>'+esc(sub)+'</span></span>'+ctl+'</div>'}).join('');
}
function setHTML(){
const r=role(),isAdmin=r==='admin',u=authUser||{};
const ruleRows=HOL.flatMap(h=>Array.from({length:h.parts?.length||1},(_,i)=>({h,n:i+1})));
const ruleSel=(h,n)=>{const key=h.parts?h.k+'_'+n:h.k;return'<select class="in" data-rule="'+key+'" aria-label="'+esc(holName(h.k,n))+'" '+(ro()?'disabled':'')+'>'+RULES.map(([v,t])=>'<option value="'+v+'"'+(rule(h.k,n)===v?' selected':'')+'>'+t.replace('א׳',esc(short('A'))).replace('ב׳',esc(short('B')))+'</option>').join('')+'</select>'};
const famRow=h=>'<div class="famrow"><button class="cdot" style="--c:'+fam(h).c+'" data-a="colopen" data-v="'+h+'" aria-label="צבע של '+esc(fam(h).n)+'" aria-expanded="'+(colOpen===h)+'" '+(ro()?'disabled':'')+'></button><input class="in" id="fn-'+h+'" value="'+esc(fam(h).n)+'" aria-label="שם המשפחה" '+(ro()?'disabled':'')+'></div>'+
(colOpen===h&&!ro()?'<div class="swpop">'+COLORS.map(c=>'<button style="--c:'+c+'" aria-label="צבע" aria-pressed="'+(fam(h).c===c)+'" data-a="col" data-h="'+h+'" data-v="'+c+'"></button>').join('')+'</div>':'');
return'<section><div class="acct card"><span class="av">'+esc((u.displayName||u.email||'?').trim()[0]||'?')+'</span><span class="nm">'+esc(u.displayName||'')+'<span>'+esc(u.email||'')+' · '+esc(ROLES[r]||'')+'</span></span><button class="link" data-a="logout">התנתקות</button></div></section>'+
'<section><div class="sh"><h3>שתי המשפחות</h3></div><div class="card">'+famRow('A')+famRow('B')+'</div></section>'+
'<section><div class="sh"><h3>סבב החגים</h3></div><div class="card">'+ruleRows.map(({h,n})=>'<div class="rule"><span>'+(h.parts?holName(h.k,n):h.n)+'</span>'+(h.nights?ruleSel(h,hanN())+'</div>'+(rule(h.k,hanN())!=='none'?'<div class="rule sub"><span>באיזה נר נפגשים?</span><select class="in" data-hann="1" aria-label="באיזה נר נפגשים" '+(ro()?'disabled':'')+'>'+Array.from({length:8},(_,i)=>'<option value="'+(i+1)+'"'+(hanN()===i+1?' selected':'')+'>נר '+ORD[i]+'</option>').join('')+'</select>':'<div class="rule sub"><p class="rnote">אפשר לקבוע נר מפגש משפחתי שעובר בסבב</p>'):ruleSel(h,n))+'</div>').join('')+'</div></section>'+
'<section><div class="sh"><h3>שיתוף והרשאות</h3></div><div class="card">'+memHTML()+(isAdmin||r==='edit'?invHTML():'')+'</div>'+
'<p class="note">אחרי שמישהו מצטרף, בוחרים לו הרשאה: מנהל (מנהל משתתפים), עריכה (מוסיף ומשנה) או צפייה בלבד.</p></section>'+
'<div class="foot edit-only">'+[evs().length?'':'<button class="link" data-a="demo">טעינת נתוני דוגמה</button>',isAdmin?'<label class="link" tabindex="0">ייבוא מהגרסה הקודמת<input type="file" id="imp" accept=".json,application/json" hidden></label>':'',isAdmin?'<button class="link dz" data-a="wipe">מחיקת כל הנתונים</button>':''].filter(Boolean).join('<span aria-hidden="true">·</span>')+'</div>';
}
function onboardHTML(){const n=(authUser?.displayName||'').split(' ')[0];
return'<div class="card pad" style="margin-top:30px"><h3 style="font-size:26px">'+(n?'שלום '+esc(n)+'!':'ברוכים הבאים!')+'</h3><p>כדי להתחיל, פותחים לוח משפחתי חדש, או מצטרפים ללוח קיים עם קוד שקיבלתם.</p>'+
'<button class="btn" data-a="create" style="width:100%">פתיחת לוח חדש למשפחה שלנו</button>'+
'<form id="joinf" style="margin-top:22px;border-top:1px solid var(--line);padding-top:4px"><label class="f" for="j-code">יש לי קוד הצטרפות</label><input class="in" id="j-code" autocomplete="off" autocapitalize="characters" style="letter-spacing:4px;direction:ltr;text-align:right" maxlength="6"><p class="err" id="j-err" hidden></p><div class="acts"><button class="btn ghost" type="submit">הצטרפות</button></div></form>'+
'<div class="btns" style="margin-top:8px"><button class="link" data-a="logout">התנתקות</button></div></div>'}
function emptyHTML(){return'<div class="empty" style="padding-top:40px"><h3>עוד אין רישומים</h3><p>מתחילים מהגדרת שמות שתי המשפחות, או טוענים נתוני דוגמה כדי לראות איך זה נראה.</p><div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap" class="edit-only"><button class="btn" data-a="demo">טעינת נתוני דוגמה</button><button class="btn ghost" data-a="tab" data-v="set">הגדרת משפחות</button></div></div>'}
function render(){
setMode();document.body.dataset.tab=tab;
$('#hero').innerHTML=tab==='home'&&phase==='ready'?heroHTML():'';
document.querySelectorAll('nav button[data-v]').forEach(b=>b.setAttribute('aria-current',b.dataset.v===tab?'page':'false'));
if(phase==='out'||phase==='boot')return;
if(phase==='loading'){$('#view').innerHTML='<p class="empty">טוען נתונים…</p>';return}
if(document.activeElement?.closest?.('#view input'))return;
if(phase==='onboard'){$('#view').innerHTML=onboardHTML();return}
$('#view').innerHTML=tab==='home'?(evs().length?homeHTML():emptyHTML()):tab==='log'?logHTML():setHTML();
}
const top0=()=>{$('#scr').scrollTop=0};

/* ---------- add / edit sheet ---------- */
let F=null;
function nearestOcc(k){return OCC.find(x=>x.k===k&&(HM[k].nights||x.n===1)&&dayN(x.d0)>=dayN(TODAY)-10)?.d0||TODAY}
function holDate(){F.date=addD(nearestOcc(F.hol),partOf(F.hol,F.n)?partOf(F.hol,F.n).o:(F.n||1)-1)}
function openForm(e){F=e?{...e,err:''}:{id:null,cat:'hol',hol:(tracked()[0]||{}).k||'rh',n:1,date:'',host:'',place:'',title:'',gift:'',status:'invited',note:'',err:''};if(!F.date){if(F.cat==='hol')holDate();else F.date=TODAY}drawForm()}
function drawForm(){
if(!F){$('#ovl').innerHTML='';return}
const fut=F.date>TODAY,isHol=F.cat==='hol',isShab=F.cat==='shab',named=!isHol&&!isShab;
const err=f=>F.err===f||(f==='date'&&F.err==='fri')?'<p class="err">'+({host:named?'בחרו מאיזה צד':'בחרו איפה הייתם',title:'כתבו שם לאירוע',date:'בחרו תאריך',fri:'זה לא יום שישי. לשבת בוחרים את יום שישי של אותו סוף שבוע'}[F.err])+'</p>':'';
let h='<div class="ov" data-a="close"><form class="sheet" id="frm" role="dialog" aria-label="אירוע"><div style="display:flex;justify-content:space-between;align-items:center"><h2>'+(F.id?'עריכה':'אירוע חדש')+'</h2><button type="button" class="btn ghost" data-a="close" aria-label="סגירה">✕</button></div>';
h+='<label class="f">מה?</label><div class="chips row1">'+CATS.map(c=>chip('fc',c.k,F.cat,c.n)).join('')+'</div>';
if(isHol){h+='<label class="f">איזה חג?</label><div class="chips">'+HOL.map(x=>chip('fh',x.k,F.hol,x.n)).join('')+'</div>';
if(hasN(F.hol))h+='<label class="f">'+(F.hol==='han'?'איזה נר?':'איזה ערב?')+'</label><div class="chips">'+Array.from({length:nCount(F.hol)},(_,i)=>chip('fn',i+1,F.n||1,F.hol==='han'?'נר '+(i+1):nightLab(F.hol,i+1))).join('')+'</div>';
h+='<p class="note">'+whenTxt(F.hol,F.date)+'</p>';
if(!F.id&&!F.host){const p=predict(F.hol,F.n||1,F.date);if(p?.h)h+='<p class="note">לפי הסבב: '+esc(atName(p.h))+'</p>'}}
if(named)h+='<label class="f" for="f-title">'+(F.cat==='wed'?'של מי החתונה?':'מה האירוע?')+'</label><input class="in" id="f-title" value="'+esc(F.title)+'" placeholder="'+(F.cat==='wed'?'למשל: נועה ואיתי':'למשל: ברית לאחיין')+'">'+err('title');
if(!isHol)h+='<label class="f" for="f-date">תאריך'+(isShab?' (יום שישי)':'')+'</label><input class="in" type="date" id="f-date" value="'+esc(F.date)+'">'+err('date');
if(named)h+='<label class="f" for="f-venue">'+(F.cat==='wed'?'איפה החתונה?':'איפה האירוע?')+' <span style="opacity:.7">(לא חובה)</span></label><input class="in" id="f-venue" value="'+esc(F.venue||'')+'" placeholder="'+(F.cat==='wed'?'למשל: אולמי הגן, ראשון לציון':'למשל: בבית של סבתא')+'">';
{const hs=['A','B','home','oth'].filter(x=>!(named&&x==='home'));
h+='<label class="f">'+(named?'מאיזה צד?':'איפה?')+'</label><div class="hostpick" style="--n:'+hs.length+'">'+hs.map(x=>'<button type="button" class="chip fam" style="--c:'+hCol(x)+'" data-a="fho" data-v="'+x+'" aria-pressed="'+(F.host===x)+'" title="'+esc(hName(x))+'"><i></i><span>'+esc(x==='A'||x==='B'?short(x):x==='oth'?'אחר':hName(x))+'</span></button>').join('')+'</div>'+err('host')}
if(F.host==='oth')h+='<input class="in" id="f-place" style="margin-top:10px" value="'+esc(F.place)+'" placeholder="'+(named?'למשל: חברים מהעבודה':'אצל מי / איפה?')+'">';
if(F.cat==='wed'){if(fut)h+='<label class="f">סטטוס</label><div class="chips">'+STAT.map(([v,n])=>chip('fst',v,F.status||'invited',n)).join('')+'</div>';
h+='<label class="f" for="f-gift">מתנה (₪, לא חובה)</label><input class="in" id="f-gift" inputmode="numeric" value="'+esc(F.gift)+'">'}
h+='<div class="acts">'+(F.id?'<button type="button" class="btn danger" data-a="del">מחיקה</button>':'')+'<button class="btn" type="submit">שמירה</button></div></form></div>';
const y=$('.sheet')?.scrollTop||0;$('#ovl').innerHTML=h;$('.sheet').scrollTop=y;
}
function readForm(){for(const k of ['title','date','place','gift','venue']){const el=$('#f-'+k);if(el)F[k]=el.value.trim()}}

/* ---------- toast ---------- */
let tt;function toast(m,act){$('#tmsg').textContent=m;const b=$('#tact');b.hidden=!act;b.onclick=()=>{act();$('#toast').style.display='none'};$('#toast').style.display='flex';clearTimeout(tt);tt=setTimeout(()=>$('#toast').style.display='none',4000)}

/* ---------- demo data ---------- */
async function loadDemo(){
const out=[];let i=0;const add=e=>out.push({id:'demo'+(i++),ts:Date.now(),n:1,place:'',title:'',gift:'',note:'',status:'',...e});
const start={rh:'A',yk:'B',suk:'B',pes:'B',shav:'A'},second={rh:'B',pes:'A'};
for(const k in start){let h=start[k],h2=second[k];for(const o of OCC.filter(o=>o.k===k&&o.n===1&&o.date>='2022-09-01'&&o.date<=TODAY)){add({cat:'hol',hol:k,date:o.date,host:h});if(h2){add({cat:'hol',hol:k,n:2,date:addD(o.date,HM[k].parts[1].o),host:h2});h2=other(h2)}h=other(h)}}
for(const o of OCC.filter(o=>o.k==='han'&&o.d0>='2024-01-01'&&o.d0<=TODAY)){add({cat:'hol',hol:'han',n:1,date:o.d0,host:'home'});add({cat:'hol',hol:'han',n:5,date:addD(o.d0,4),host:'B'})}
const pat=['A','B','home','A','B','A','home','B','A','B','home','A','B','A','home','B'];
let f=friday();if(f>TODAY)f=addD(f,-7);pat.forEach((h,j)=>add({cat:'shab',date:addD(f,-7*j),host:h}));
[['נועה ואיתי','2025-06-12','A','',600],['שירה ודניאל','2025-10-23','oth','חברים מהעבודה',500],['מאיה ועומר','2026-08-27','B','',800]].forEach(([t,d,h,p,g])=>add({cat:'wed',title:t,date:d,host:h,place:p,gift:g}));
[['יעל ורועי','2027-01-14','A','','yes'],['תמר ואלון','2027-03-04','oth','חברים מהצבא','invited'],['הדס ויונתן','2027-05-20','B','','invited']].forEach(([t,d,h,p,s])=>add({cat:'wed',title:t,date:d,host:h,place:p,status:s}));
add({cat:'fam',title:'ברית לאחיין',date:'2026-02-18',host:'A'});
add({cat:'fam',title:'בר מצווה לבן הדוד',date:'2026-11-05',host:'B'});
add({cat:'bday',title:'יום הולדת 60 לאבא',date:'2026-07-09',host:'A'});
putCfg({fam:{A:{n:'משפחת כהן',c:COLORS[0]},B:{n:'משפחת לוי',c:COLORS[1]}},demo:true});
out.forEach(e=>EV[e.id]=e);render();
try{await saveEvents(hid,out);toast('נטענו '+out.length+' רישומים לדוגמה')}catch(err){failWrite(err)}
}
async function wipe(){const ids=Object.keys(EV);EV={};putCfg({fam:structuredClone(DEF.fam),rules:{},demo:false});
try{await deleteEvents(hid,ids);toast('כל הנתונים נמחקו')}catch(err){failWrite(err)}}
async function join(code){const er=$('#j-err');er.hidden=true;
try{const r=await joinWithCode(authUser,code);openBoard(r.hid);toast('הצטרפת! מנהל הלוח יכול לתת לך הרשאת עריכה')}
catch(e){console.error(e);er.hidden=false;er.textContent=e.message==='bad-code'?'הקוד לא נכון. בדקו אותו ונסו שוב.':'ההצטרפות נכשלה. אם כבר הצטרפת ללוח הזה בעבר, בקשו מהמנהל להסיר אותך ולהצטרף מחדש.'}}
const KEYS=['cat','hol','n','date','host','place','venue','title','gift','status','note','ts'];
async function importFile(f){
try{const d=JSON.parse(await f.text());
const list=(Array.isArray(d.events)?d.events:[]).filter(e=>e&&typeof e.id==='string'&&/^\d{4}-\d\d-\d\d$/.test(e.date||'')&&CM[e.cat]).map(e=>{const o={id:e.id.replace(/[^\w-]/g,'_')};for(const k of KEYS)if(e[k]!==undefined)o[k]=e[k];return normEv(o)});
if(d.cfg){const c=fixCfg(d.cfg);putCfg({fam:c.fam,rules:c.rules})}
list.forEach(e=>EV[e.id]=e);render();await saveEvents(hid,list);toast('יובאו '+list.length+' רישומים')}
catch(e){console.error(e);toast('הקובץ לא תקין')}}

/* ---------- landing animation ---------- */
const SV='http://www.w3.org/2000/svg';
{
const hs=(x,id,col)=>'<g id="'+id+'" class="hs" transform="translate('+x+' 0)"><circle class="halo" cx="60" cy="180" r="74" fill="url(#halo)"/>'+
'<rect x="76" y="112" width="13" height="30" rx="2" fill="#c98f7d"/>'+
'<rect x="12" y="148" width="96" height="80" rx="6" fill="#fff4ea"/><rect x="72" y="148" width="36" height="80" fill="#f4dcc8"/>'+
'<path d="M2 156 Q0 150 6 146 L55 108 Q60 104 65 108 L114 146 Q120 150 118 156 Z" fill="'+col+'"/><path d="M60 105 L114 146 Q120 150 118 156 L60 156Z" fill="#000" opacity=".07"/>'+
'<path class="w" d="M60 140 c-6 -5 -11 -9 -7 -13 c3 -3 6 -1 7 1 c1 -2 4 -4 7 -1 c4 4 -1 8 -7 13z"/>'+
'<rect class="w" x="22" y="166" width="24" height="22" rx="6"/><rect class="w" x="76" y="166" width="24" height="22" rx="6"/>'+
'<path d="M48 228 V206 a12 12 0 0 1 24 0 V228Z" fill="#8a3a22"/><circle cx="67" cy="217" r="1.6" fill="#ffcf66"/>'+
'<circle cx="14" cy="224" r="9" fill="#3f7a5e"/><circle cx="24" cy="226" r="7" fill="#2f5d48"/><circle cx="16" cy="219" r="2" fill="#ffb3c4"/><circle cx="106" cy="224" r="8" fill="#3f7a5e"/><circle cx="104" cy="219" r="2" fill="#ffd36b"/></g>';
$('#houses').innerHTML=hs(20,'hA','#8eaae0')+hs(260,'hB','#f2a67e');
const vh=(x,y,s,t,w)=>'<g transform="translate('+x+' '+y+') scale('+s+')">'+(t==='t'
?'<rect x="-10" y="-14" width="20" height="28" fill="'+w+'"/><rect x="4" y="-14" width="6" height="28" fill="#000" opacity=".06"/><path d="M-12.5 -13 L0 -23.5 L12.5 -13Z" fill="#e07a5a"/><path d="M0 -23.5 L12.5 -13 L0 -13Z" fill="#a9503a" opacity=".45"/><path d="M-12.5 -13 H12.5" stroke="#c4654a" stroke-width="1"/><rect x="-7" y="-9" width="4" height="4.5" rx=".6" fill="#8fb6d1"/><rect x="2.5" y="-9" width="4" height="4.5" rx=".6" fill="#8fb6d1"/><rect x="-1.5" y="-4" width="3.4" height="6" fill="#b77a55"/>'
:'<rect x="-11" y="-16" width="22" height="30" fill="'+w+'"/><rect x="4" y="-16" width="7" height="30" fill="#000" opacity=".06"/><rect x="-12" y="-17.6" width="24" height="2.2" rx=".6" fill="#e6dccf"/><path d="M-9 -17.6 L-5 -23 L1 -23 L-3 -17.6Z" fill="#35577d"/><path d="M-8.4 -18.4 L-4.6 -22.2" stroke="#7fa6cf" stroke-width=".6"/><rect x="2" y="-24.5" width="8" height="4" rx="2" fill="#f4f4f4" stroke="#bdbdbd" stroke-width=".5"/><path d="M4 -20.5 V-17.6 M8 -20.5 V-17.6" stroke="#9a9a9a" stroke-width=".6"/><rect x="-8" y="-12" width="5" height="4.5" rx=".6" fill="#8fb6d1"/><rect x="2.5" y="-12" width="5" height="4.5" rx=".6" fill="#8fb6d1"/><rect x="-8" y="-5" width="5" height="4" rx=".6" fill="#8fb6d1"/><path d="M-9 -7.4 h7" stroke="#e6dccf" stroke-width=".8"/>')+'</g>';
const olive=(x,y,s)=>'<g transform="translate('+x+' '+y+') scale('+s+')"><path d="M-1 0 q-1 -6 1 -9 q2 3 1 9z" fill="#8a6a4a"/><circle cx="-5" cy="-11" r="5.5" fill="#8fae78"/><circle cx="4" cy="-12" r="6" fill="#86a86f"/><circle cx="0" cy="-16" r="5.5" fill="#9dbc86"/><circle cx="-2" cy="-17" r="2.4" fill="#b3cf9c"/></g>';
const cyp=(x,y,s)=>'<g transform="translate('+x+' '+y+') scale('+s+')"><rect x="-1.2" y="-3" width="2.4" height="6" fill="#7a5a3e"/><path d="M0 -30 C5 -20 6 -8 0 -2 C-6 -8 -5 -20 0 -30Z" fill="#4f8f5a"/><path d="M-1 -27 C-3 -18 -3 -10 -1 -5" stroke="#6fb07a" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>';
const tower=(x,y,s)=>'<g transform="translate('+x+' '+y+') scale('+s+')"><path d="M-5 0 L-3 -16 M5 0 L3 -16 M-4.4 -5 L4.4 -10 M4.4 -5 L-4.4 -10" stroke="#a89f8f" stroke-width="1.1"/><rect x="-7" y="-26" width="14" height="10" rx="2" fill="#e8e1d3"/><rect x="2" y="-26" width="5" height="10" rx="1" fill="#000" opacity=".07"/><path d="M-7.5 -26 L0 -30.5 L7.5 -26Z" fill="#cfc6b5"/><path d="M-7 -21 h14" stroke="#d3cbbb" stroke-width=".7"/></g>';
/* A gentle hill with a few houses in perspective: farther ones are smaller and paler. */
{const hy=x=>188-38*Math.exp(-(((x-226)/74)**2));
const pts=[];for(let x=104;x<=330;x+=4)pts.push(x+' '+hy(x).toFixed(1));
const hill='<path d="M104 200 L'+pts.join(' L')+' L330 200Z" fill="#b3d897"/><path d="M'+pts.slice(8,30).join(' L')+'" stroke="#d3ecbd" stroke-width="1.6" fill="none"/>';
const hh=(x,d,sc,roof,wall,op)=>{const b=hy(x)+d;return[b,'<g transform="translate('+x+' '+b.toFixed(1)+') scale('+sc+')" opacity="'+op+'">'+
'<rect x="-13" y="-14" width="26" height="14" fill="'+wall+'"/><rect x="5" y="-14" width="8" height="14" fill="#000" opacity=".06"/>'+
'<path d="M-15.5 -13 L-8 -21.5 L8 -21.5 L15.5 -13Z" fill="'+roof+'"/><path d="M2 -21.5 L8 -21.5 L15.5 -13 L6 -13Z" fill="#000" opacity=".12"/>'+
'<rect x="-9.5" y="-10" width="4.5" height="4.5" rx=".6" fill="#9cc0d8"/><rect x="5.5" y="-10" width="4.5" height="4.5" rx=".6" fill="#9cc0d8"/>'+
'<path d="M-2.2 0 V-6.5 a2.2 2.2 0 0 1 4.4 0 V0Z" fill="#b07a5e"/></g>']};
const tree=(x,d,sc,k)=>{const b=hy(x)+d;return[b,k==='c'?cyp(x,b,sc):olive(x,b,sc)]};
const items=[hh(219,2,.38,'#e39a7c','#f7f1e8',.78),hh(241,4,.4,'#d98a6c','#f7f1e8',.8),
hh(197,8,.5,'#df8665','#fbf5ec',.9),hh(262,10,.52,'#e07a5a','#fbf5ec',.92),
hh(231,19,.7,'#e07a5a','#fffaf2',1),hh(178,16,.6,'#d9805f','#fffaf2',.96),
tree(230,0,.3,'c'),tree(207,4,.34,'o'),tree(252,9,.4,'c'),tree(283,16,.46,'o'),tree(162,12,.46,'c'),tree(212,20,.5,'o')];
items.sort((a,b)=>a[0]-b[0]);
$('#vFront').innerHTML=hill+items.map(i=>i[1]).join('');
$('#vBack').innerHTML='';}
$('#trees').innerHTML=cyp(148,200,.8)+cyp(178,199,.7)+olive(214,214,.9)+cyp(250,216,1.05);
}
const SEQ=['ראש השנה','סוכות','חנוכה','שבת','פורים','פסח','שבועות','שבת'];
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const X={A:80,B:320},sleep=ms=>new Promise(r=>setTimeout(r,ms));
let lRun=false,lSide='A',lPos=X.B,lI=0,lYear=yr(TODAY);const lCnt={A:0,B:0};
function landNames(){$('#nmA').textContent=short('A');$('#nmB').textContent=short('B')}
function hearts(side){const fx=$('#fx');for(let i=0;i<3;i++){const p=document.createElementNS(SV,'path');p.setAttribute('d','M0 0 c-5 -4 -9 -7 -6 -11 c2.5 -2.5 5 -1 6 1 c1 -2 3.5 -3.5 6 -1 c3 4 -1 7 -6 11z');p.setAttribute('fill',['#ff6f8e','#ffd36b','#fff'][i]);fx.appendChild(p);const x=X[side]-20+i*20;
p.animate([{transform:'translate('+x+'px,150px) scale(.4)',opacity:0},{transform:'translate('+(x+(i-1)*6)+'px,120px) scale(1)',opacity:1,offset:.3},{transform:'translate('+(x+(i-1)*12)+'px,80px) scale(1.1)',opacity:0}],{duration:1500,delay:i*180,easing:'ease-out'}).finished.then(()=>p.remove())}}
async function landLoop(){
if(lRun)return;lRun=true;
while(document.body.classList.contains('out')){
const cpl=$('#cpl'),to=X[lSide],h=SEQ[lI%SEQ.length];
if(lI&&lI%SEQ.length===0)lYear++;
$('#hA').classList.remove('on');$('#hB').classList.remove('on');
$('#capH').textContent='';
const face=x=>{$('#dogf').style.transform=x<163?'scaleX(-1)':'scaleX(1)'};face(lPos);const iv=setInterval(()=>face(new DOMMatrix(getComputedStyle(cpl).transform).e),150);setTimeout(()=>{clearInterval(iv);face(to)},RM?0:2650);
if(!RM){cpl.classList.remove('idle');await cpl.animate([{transform:'translate('+lPos+'px,236px)'},{transform:'translate('+to+'px,236px)'}],{duration:2600,easing:'ease-in-out',fill:'forwards'}).finished;cpl.classList.add('idle')}
else{cpl.setAttribute('transform','translate('+to+' 236)');await sleep(600)}
lPos=to;
$('#h'+lSide).classList.add('on');if(!RM)hearts(lSide);
$('#capH').textContent=h;
await sleep(2200);
lSide=other(lSide);lI++;
}
lRun=false;
}

/* ---------- events ---------- */
document.addEventListener('click',ev=>{
const t=ev.target.closest('[data-a]');if(!t)return;const a=t.dataset.a,v=t.dataset.v;
if(a==='close'){if(t.classList.contains('ov')&&ev.target!==t)return;F=null;drawForm();return}
if(a==='login'){if(!configured){toast('האפליקציה עוד לא מחוברת ל־Firebase');return}t.disabled=true;login().catch(e=>{console.error(e);if(e?.code!=='auth/popup-closed-by-user'&&e?.code!=='auth/cancelled-popup-request')toast('ההתחברות לא הצליחה, נסו שוב')}).finally(()=>{t.disabled=false});return}
if(a==='logout'){logout();return}
if(a==='create'){t.disabled=true;createHousehold(authUser,{fam:structuredClone(DEF.fam),rules:{},demo:false}).then(h=>{tab='set';saveUI();openBoard(h);toast('הלוח נפתח! מתחילים מהשמות של שתי המשפחות')}).catch(err=>{t.disabled=false;failWrite(err)});return}
if(needJoin())return;
if(a==='tab'){tab=v;saveUI();render();top0();return}
if(a==='lview'){LF.view=v;saveUI();render();return}
if(a==='fcat'){LF.cat=v;LF.hol='all';shMore=1;saveUI();render();return}
if(a==='shmore'){shMore+=3;render();return}
if(a==='fhol'){LF.hol=v;saveUI();render();return}
if(a==='fwed'){LF.wed=v;saveUI();render();return}
if(a==='weds'){tab='log';LF={...LF,view:'list',cat:'wed',wed:'up'};saveUI();render();top0();return}
if(a==='table'){tab='log';LF.view='table';saveUI();render();top0();return}
if(a==='copycode'){navigator.clipboard?.writeText(shareText()).then(()=>toast('ההזמנה הועתקה'),()=>toast('ההעתקה נחסמה בדפדפן'));return}
if(ro())return;
if(a==='new'){openForm();return}
if(a==='edit'){openForm(EV[t.dataset.id]);return}
if(a==='occ'){const k=t.dataset.k,n=+t.dataset.n||1,d=t.dataset.d,e=actual(k,n,d);if(e)openForm(e);else{const p=predict(k,n,d);openForm({id:null,cat:'hol',hol:k,n,date:d,host:p?.h||'',place:'',title:'',gift:'',status:'',note:''})}return}
if(a==='confirm'){const e={id:uid(),ts:Date.now(),cat:'hol',hol:t.dataset.k,n:+t.dataset.n||1,date:t.dataset.d,host:t.dataset.h,place:'',title:'',gift:'',note:'',status:''};putEv(e);toast('נשמר ביומן',()=>delEv(e.id));return}
if(a==='shab'){const d=t.dataset.d,cur=evs().find(e=>e.cat==='shab'&&e.date===d);putEv(cur?{...cur,host:t.dataset.h,place:''}:{id:uid(),ts:Date.now(),cat:'shab',date:d,host:t.dataset.h,place:'',title:'',gift:'',note:'',status:''});toast('נשמר: שבת '+atName(t.dataset.h));return}
if(a==='colopen'){colOpen=colOpen===v?null:v;render();return}
if(a==='col'){colOpen=null;putCfg({fam:{...cfg.fam,[t.dataset.h]:{...fam(t.dataset.h),c:v}}});return}
if(a==='mkcode'){if(!isAdmin())return;rotateCode(hid,cfg.code).then(()=>toast('נוצר קוד חדש. הקוד הקודם כבר לא עובד')).catch(failWrite);return}
if(a==='rmmem'){removeMember(hid,t.dataset.id).then(()=>toast('המשתתף הוסר')).catch(failWrite);return}
if(a==='demo'){loadDemo();return}
if(a==='wipe'){F=null;$('#ovl').innerHTML='<div class="ov" data-a="close"><div class="sheet"><h2>למחוק הכל?</h2><p>כל הרישומים וההגדרות יימחקו לכל המשתתפים. אי אפשר לבטל.</p><div class="acts"><button class="btn ghost" data-a="close">ביטול</button><button class="btn danger" data-a="wipeok">מחיקה</button></div></div></div>';return}
if(a==='wipeok'){$('#ovl').innerHTML='';wipe();return}
if(!F)return;
readForm();F.err='';
if(a==='fc'){const was=F.cat;F.cat=v;if(v==='hol'){F.n=1;holDate()}else if(v==='shab'){if(new Date(dayN(F.date)*864e5).getUTCDay()!==5)F.date=friday()}else if(was==='hol'&&!F.id){F.date=TODAY}if(v!=='wed')F.gift='';if(v==='hol'||v==='shab')F.title='';if(F.host==='home'&&!['hol','shab'].includes(v))F.host='';drawForm()}
else if(a==='fh'){F.hol=v;F.n=1;holDate();if(!F.id)F.host='';drawForm()}
else if(a==='fn'){F.n=+v;holDate();drawForm()}
else if(a==='fho'){F.host=v;drawForm()}
else if(a==='fst'){F.status=v;drawForm()}
else if(a==='del'){const old=EV[F.id];F=null;drawForm();delEv(old.id);toast('נמחק',()=>putEv(old))}
});
document.addEventListener('submit',ev=>{ev.preventDefault();
if(ev.target.id==='joinf'){join($('#j-code').value);return}
if(!F)return;readForm();
const named=!['hol','shab'].includes(F.cat);
F.err=named&&!F.title?'title':!F.date?'date':F.cat==='shab'&&!isFri(F.date)?'fri':!F.host?'host':'';
if(F.err){drawForm();$('.sheet .err')?.scrollIntoView({block:'center'});return}
const {err,...rest}=F;
const e={...rest,id:F.id||uid(),ts:F.ts||Date.now(),hol:F.cat==='hol'?F.hol:'',n:F.cat==='hol'?(F.n||1):1,place:F.host==='oth'?F.place:'',venue:named?(F.venue||''):'',gift:F.gift?String(F.gift).replace(/[^\d.]/g,''):'',status:F.cat==='wed'?(F.status||'invited'):''};
const isNew=!F.id;F=null;drawForm();putEv(e);toast(isNew?'נשמר: '+title(e):'העדכון נשמר')});
document.addEventListener('change',ev=>{const t=ev.target;
if(t.id==='fhol'){LF.hol=t.value;saveUI();render();return}
if(t.id==='f-date'&&F){readForm();const bad=F.cat==='shab'&&!isFri(F.date);if(bad!==(F.err==='fri')){F.err=bad?'fri':'';drawForm()}return}
if(t.id==='imp'&&t.files?.[0]){importFile(t.files[0]);t.value='';return}
if(t.dataset.rule){putCfg({rules:{...cfg.rules,[t.dataset.rule]:t.value}});return}
if(t.dataset.hann){putCfg({hanN:+t.value});return}
if(t.dataset.role){const id=t.dataset.role;t.blur();setRole(hid,id,t.value).then(()=>toast('ההרשאה עודכנה')).catch(failWrite);return}
const m=t.id?.match(/^fn-(A|B)$/);if(m&&t.value.trim()&&t.value.trim()!==fam(m[1]).n){const n=t.value.trim();t.blur();putCfg({fam:{...cfg.fam,[m[1]]:{...fam(m[1]),n}}})}});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&$('#ovl').innerHTML){F=null;drawForm()}});

if('serviceWorker' in navigator&&import.meta.env.PROD)navigator.serviceWorker.register('/sw.js').catch(()=>{});
boot();
}
