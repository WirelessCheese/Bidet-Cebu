const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const CITY=['Cebu City','Mandaue','Lapu-Lapu','Talisay'];
// approximate positions, only for finding your way around
const MARKS=[['IT Park',10.3304,123.9067],['Ayala Center',10.3178,123.905],['SM City',10.3111,123.9181],['SM Seaside',10.2813,123.8795],['Fuente Osmeña',10.3098,123.8935],['Carbon Market',10.2921,123.899],['USC Talamban',10.3528,123.913],['USC Downtown',10.2997,123.899],['Capitol',10.3169,123.8908]];
const KIND={spray:'Bidet hose',built:'Built into toilet',tabo:'Tabo only',none:'No bidet'};
const ACCESS={free:'Free for anyone',customer:'Customers only',paid:'Pay to use'};
// Three quick choices, which people can skip. They count toward the score like the ones below.
const QUICK=[['flush','Does it flush?','Flush',{5:'Good',3:'Weak',1:'Broken'}],['sink','Sink water?','Sink water',{5:'Good',3:'Weak',1:'None'}]];
const RATE=[['pressure','Bidet pressure','Trickle','Power wash'],['clean','Cleanliness','Avoid','Spotless'],['cond','Bidet condition','Broken or leaking','Like new']];
const TICK=[['soap','Soap'],['sanitizer','Hand sanitizer'],['napkin','Sanitary napkins'],['lock','Door locks']];
// Where the tissue is. Saved as two answers: tissue (in the stall) and tissueout (outside it).
const PAPER={1:'In the stall',2:'Outside',3:'None'};
// Older ratings only had one Tissue tick, so 4 is "ticked, but not where" and 5 is "not ticked", which often meant it was outside.
const paperOf=h=>h?.tissueout?2:h?.tissue===true?(h.tissueout===false?1:4):h?.tissue===false?(h.tissueout===false?3:5):null;
// For PWDs: whether this CR works for them (pwd), and whether there's a separate PWD CR nearby (pwdcr). A place can have both.
const FORPWD={pwd:'Grab bars, wide space',pwdcr:'Separate PWD CR',none:'None seen'};
const pwdFrom=h=>{const a=['pwd','pwdcr'].filter(k=>h?.[k]);return a.length?a:h?.pwd===false&&h.pwdcr===false?['none']:[]};
// Older ratings only had the first one, and leaving it empty said nothing.
const pwdVote=(r,k)=>{const v=r.map(x=>x.has).filter(h=>h&&(h.pwdcr!=null||k==='pwd'&&h.pwd)).map(h=>!!h[k]),y=v.filter(Boolean).length;return v.length?y*2===v.length?v[0]:y*2>v.length:null};
// Only asked where it makes sense.
const asks=(k,type)=>k==='napkin'?['Women','All-gender','PWD'].includes(type):true;
const WHO={any:'Any CR',Women:'Women’s',Men:'Men’s','All-gender':'Unisex'};
const TYPE={Men:'Men',Women:'Women','All-gender':'Unisex',PWD:'PWD','':'Not sure'};
// The signs on the door. Unisex is half of each.
const MAN='<circle cx="10" cy="4" r="3"/><path d="M6.4 8h7.2a2.6 2.6 0 0 1 2.6 2.6V18a1.3 1.3 0 0 1-2.6 0v-6.2H13v16.7a1.35 1.35 0 0 1-2.7 0V19h-.6v9.5a1.35 1.35 0 0 1-2.7 0V11.8h-.6V18a1.3 1.3 0 0 1-2.6 0v-7.4A2.6 2.6 0 0 1 6.4 8z"/>';
const WOMAN='<circle cx="10" cy="4" r="3"/><path d="M7 8h6a2.4 2.4 0 0 1 2.3 1.7l2.2 7.2a1.25 1.25 0 0 1-2.4.7l-1.7-5.6h-.3L16 21.5h-3v7a1.2 1.2 0 0 1-2.4 0v-7H9.4v7a1.2 1.2 0 0 1-2.4 0v-7H4l2.9-9.5h-.3l-1.7 5.6a1.25 1.25 0 0 1-2.4-.7l2.2-7.2A2.4 2.4 0 0 1 7 8z"/>';
const SIGN={Men:MAN,Women:WOMAN,'All-gender':`<svg width="9.5" height="32" viewBox="0 0 9.5 32">${MAN}</svg><svg x="10.5" width="9.5" height="32" viewBox="10.5 0 9.5 32">${WOMAN}</svg>`,
  PWD:'<circle cx="8" cy="4.5" r="2.8"/><path d="M8 10v8.5h7l2.8 7M8 13.5h5.5M5.4 15.6a6.6 6.6 0 1 0 8.6 8.6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'};
const sign=(type,h=22)=>SIGN[type]?`<svg class="sign" width="${h*.625}" height="${h}" viewBox="0 0 20 32" fill="currentColor" aria-hidden="true">${SIGN[type]}</svg>`:'';
const LAYOUT={private:'Private room',shared:'Shared','':'Not sure'};
const YESNO={yes:'Yes',no:'No','':'Not sure'};
const canUrinal=(type,layout)=>layout==='shared'&&(type==='Men'||type==='All-gender');
const yn=b=>b===true?'yes':b===false?'no':'',bool=v=>v==='yes'?true:v==='no'?false:null;
const labels=m=>[m.layout&&LAYOUT[m.layout],m.urinals===true&&'Urinals',m.urinals===false&&'No urinals'].filter(Boolean);
// Each kind of report only offers reasons that make sense for it.
const REASON={photo:{nude:'Nudity or sexual',gore:'Blood or gore',poop:'Actual poop',person:'Shows a person',gross:'Other gross stuff',wrong:'Wrong place or CR',spam:'Spam or fake',other:'Something else'},
  review:{words:'Flagged by the word filter',spam:'Fake or spam',gross:'Rude or inappropriate',wrong:'About a different CR',other:'Something else'},
  spot:{closed:'Closed or doesn’t exist',wrong:'Pin or name is wrong',spam:'Fake or a joke',gross:'Rude or inappropriate',other:'Something else'}};
// Ranks and how many CRs each one takes. Which ratings count is decided in the database.
const RANKS=[[1,'Utot Rookie'],[5,'Tubol Warrior'],[10,'Tabo Master'],[20,'Kalibangon Commander'],[35,'LBM Survivor'],[50,'Certified Libanger'],[100,'Libang Legend']];
const rankNo=n=>RANKS.filter(x=>n!=null&&+n>=x[0]).length,rankName=n=>RANKS[rankNo(n)-1]?.[1]||'';
const rankOf=x=>x.anon||!x.author?'':rankName(revs.find(r=>!r.anon&&r.author===x.author)?.points);
const FIL=[['bidet','Has a bidet'],['open','Open now'],['strong','Strong water'],['clean','Clean'],['free','Free'],['pwd','PWD'],['private','Private room'],['photo','Has photo']];
const VERSION='0.24.7';
let user=null,geo=[],me=null,watch=null,follow=false,best=null,timer=null,errors=[],spots=[],rooms=[],revs=[],pics=[],reps=[],busy=false,ready=false;
let S={view:'list',id:null,room:null,q:'',fil:[],near:false,draft:null,prof:null};

/* people */
const TINT=['#00687a','#a35f00','#b5301c','#6a3fa0','#2f6b3a','#8a2f62'];
const PICS={
  initial:'',
  drop:'<path d="M20 7c6 8 10 13 10 18a10 10 0 0 1-20 0c0-5 4-10 10-18z"/>',
  tabo:'<path d="M8 13h17v13a5 5 0 0 1-5 5h-7a5 5 0 0 1-5-5zM25 14h9v4h-9z"/>',
  duck:'<path d="M9 22c4 2 7 1 9-1-3-2-4-4-4-7a6 6 0 0 1 12-1l5 2-5 3c0 2 5 3 5 7 0 5-5 8-11 8S9 29 9 22z"/>',
  roll:'<path fill-rule="evenodd" d="M12 9h16v17h4v6H18a6 6 0 0 1-6-6zM17 13v4h6v-4z"/>',
  plunger:'<path d="M18 6h4v15h-4zM11 31c0-6 3-10 9-10s9 4 9 10z"/>',
};
const PICNAME={initial:'First letter',drop:'Water drop',tabo:'Tabo',duck:'Rubber duck',roll:'Tissue roll',plunger:'Plunger'};
function face(avatar,name,size=32){
  const[k,c]=(avatar||'drop-0').split('-');
  return`<svg class="face" width="${size}" height="${size}" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="${TINT[c]||TINT[0]}"/><g fill="#fff">${k==='initial'?`<text x="20" y="27" text-anchor="middle" font-size="20" font-weight="700">${esc((name||'?')[0].toUpperCase())}</text>`:PICS[k]||PICS.drop}</g></svg>`;
}
// Anonymous ratings get a nickname from the rating's own random id, so it says nothing about the person.
const NICK=['Tabo','Bidet','Drip','Splash','Flusher','Faucet','Plunger','Bubble','Puddle','Sprinkler','Soap','Bucket'];
const nick=id=>'Anonymous '+NICK[parseInt(String(id).slice(0,8),16)%NICK.length];
function who(r){
  if(r.anon)return`${face('drop-'+parseInt(String(r.id).slice(9,13),16)%6)}<b>${nick(r.id)}</b>${r.mine?'<small>you</small>':user?.admin&&r.author?`<small>${esc(r.author)}, only admins see this</small>`:''}`;
  return`${face(r.avatar,r.author)}${r.author?`<button class="name" data-user="${esc(r.author)}">${esc(r.author)}</button>`:'<b>Early tester</b>'}${tag(r.badge)}${r.mine?'<small>you</small>':''}`;
}
const tag=b=>b==='admin'?'<span class="tag">Admin</span>':b==='trusted'?'<span class="tag trust">Trusted</span>':'';
const hosed=k=>k==='spray'||k==='built';
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
// What most people saw there. The newest rating decides a tie, and people who skipped the question don't count.
const have=r=>Object.fromEntries(TICK.map(([k])=>{const v=r.map(x=>x.has?.[k]).filter(x=>x!=null),y=v.filter(Boolean).length;return[k,v.length?y*2===v.length?v[0]:y*2>v.length:null]}).filter(x=>x[1]!=null));
// Clear answers count before the older ones. The most common wins, and the newest decides a tie.
function most1(r,of){
  const v=r.map(x=>of(x.has)).filter(Boolean),w=v.some(n=>n<4)?v.filter(n=>n<4):v,n=k=>w.filter(y=>y===k).length;
  return w.reduce((a,b)=>n(b)>n(a)?b:a,w[0]??null);
}
// A heads-up to read before going in.
// Only for CRs with just a tabo: whether there's a faucet in the stall to fill it.
const REFILL={1:'In the stall',2:'At the sink outside'};
const refillOf=h=>h?.tabofill===true?1:h?.tabofill===false?2:null;
const tips=t=>[t.refill===2?'<b>No faucet in the stall.</b> Fill the tabo at the sink before you go in.':'',paperTip(t)].filter(Boolean).map(x=>`<p class="tip">${x}</p>`).join('');
const paperTip=t=>t.paper===2?'<b>Tissue is outside the stall.</b> Grab some before you go in.':t.paper===5?'<b>No tissue in the stall.</b> Look for some before you go in.':t.paper===3?(t.kind==='none'?'<b>No tissue and no bidet.</b> Bring your own tissue.':'<b>No tissue here.</b>'):'';
// Scores for one CR.
function stat(m){
  const r=m.r||revs.filter(x=>x.room===m.id).sort((a,b)=>b.at-a.at),last=r[0]||{};
  const f=k=>avg(r.map(x=>x[k]).filter(Number.isFinite));
  return {r,type:m.type,have:have(r),paper:most1(r,paperOf),refill:last.kind==='tabo'?most1(r.filter(x=>x.kind==='tabo'),refillOf):null,pwd:m.type==='PWD'?null:pwdVote(r,'pwd'),pwdcr:m.type==='PWD'?null:pwdVote(r,'pwdcr'),spot:m.spot,layout:m.layout,kind:last.kind,access:last.access,fee:last.fee,pressure:f('pressure'),clean:f('clean'),cond:f('cond'),flush:f('flush'),sink:f('sink'),jammed:r.find(x=>x.flush)?.flush===1,pics:pics.filter(p=>p.room===m.id).length,
    score:avg(r.map(x=>avg([...RATE,...QUICK].map(k=>x[k[0]]).filter(Number.isFinite))).filter(Number.isFinite))};
}
// Which CRs count for the choice in the first filter. Unisex ones are open to everyone, and unclear ones stay in.
const who0=()=>{const w=pref('who','any');return WHO[w]?w:'any'};
const suits=t=>{const w=who0();return w==='any'||t===w||t==='All-gender'||t==='PWD'||!t};
// A place shows the average of its CRs, or only the ones that suit your choice.
const inSpot=id=>rooms.filter(m=>m.spot===id);
// For the order only: a few ratings aren't much proof, so those places start closer to the middle.
const fair=(score,n)=>score==null?-1:(score*n+3.5*3)/(n+3);
function sum(s){
  const every=inSpot(s.id).map(stat),fit=every.filter(t=>suits(t.type)),all=fit.length?fit:every,kinds=Object.keys(KIND).filter(k=>all.some(t=>t.kind===k));
  const score=avg(all.map(t=>t.score).filter(x=>x!=null)),votes=all.reduce((n,t)=>n+t.r.length,0);
  return {all,fair:fair(score,votes),fits:!every.length||!!fit.length,jammed:all.length>0&&all.every(t=>t.jammed),n:all.length,kinds,kind:kinds[0],pics:all.reduce((n,t)=>n+t.pics,0),score};
}
const roomName=m=>[m.place,m.type&&(m.type==='All-gender'?'Unisex CR':m.type+'’s CR').replace('PWD’s','PWD')].filter(Boolean).join(' · ')||'CR';
/* opening hours, in minutes after midnight */
const hm=m=>{const h=Math.floor(m/60)%24,x=m%60;return(h%12||12)+(x?':'+String(x).padStart(2,'0'):'')+(h<12?' AM':' PM')};
const inPH=s=>s.lat>4&&s.lat<21.5&&s.lng>116&&s.lng<127;
// True, false, or null when it can't tell. Far from here, this device's clock says nothing about the place.
function openNow(s,at=new Date()){
  if(s.opens==null)return null;if(s.opens===0&&s.closes===1440)return true;
  const far1=meters(s.lat,s.lng);if(!inPH(s)&&(far1==null||far1>300000))return null;
  const n=inPH(s)?(at.getUTCHours()*60+at.getUTCMinutes()+480)%1440:at.getHours()*60+at.getMinutes();
  return s.opens<s.closes?n>=s.opens&&n<s.closes:n>=s.opens||n<s.closes;
}
// Days when malls here open late, close early or don't open at all.
function holiday(s,at=new Date()){
  if(!inPH(s))return false;const d=new Date(+at+288e5),y=d.getUTCFullYear(),k=(d.getUTCMonth()+1)*100+d.getUTCDate();if([1224,1225,1231,101].includes(k))return true;
  // Easter Sunday, to find Maundy Thursday to Black Saturday.
  const g=y%19,c=y/100|0,h=(c-(c>>2)-((8*c+13)/25|0)+19*g+15)%30,i=h-(h/28|0)*(1-(29/(h+1)|0)*((21-g)/11|0)),j=(y+(y>>2)+i+2-c+(c>>2))%7,l=i-j,m=3+((l+40)/44|0),e=Date.UTC(y,m-1,l+28-31*(m>>2)),n=(e-Date.UTC(y,d.getUTCMonth(),d.getUTCDate()))/864e5;
  return n>=1&&n<=3;
}
const beenBy=s=>closeTo(s)||wasAt(s.id),ownHours=s=>s.mine||user?.admin||revs.some(r=>r.mine&&r.badge==='trusted');
function hoursLine(s){
  if(s.opens==null)return`<p class="hours"><button class="quiet" data-hours="${esc(s.id)}">Add opening hours</button></p>`;
  const o=openNow(s),all=s.opens===0&&s.closes===1440,fix=!ownHours(s)&&user&&beenBy(s)?` <button class="quiet" data-hours="${esc(s.id)}">Wrong? Fix it</button>`:'';
  if(holiday(s)&&o!==false)return`<p class="hours"><b class="isshut">Holiday hours may be different.</b> Usually ${all?'open 24 hours':hm(s.opens)+' to '+hm(s.closes)}${fix}</p>`;
  return`<p class="hours">${all?'<b class="isopen">Open 24 hours</b>':o==null?`Open ${hm(s.opens)} to ${hm(s.closes)}`:o?`<b class="isopen">Open now</b> until ${hm(s.closes)}`:`<b class="isshut">Closed now</b>, ${holiday(s)?'usually ':''}opens ${hm(s.opens)}${holiday(s)?'. Holiday hours may be different.':''}`}${fix}</p>`;
}
const newId=()=>crypto.randomUUID?.()||'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16));
// Settings stay on this device.
const pref=(k,d)=>{try{return localStorage.getItem('bidet-'+k)||d}catch{return d}};
const setPref=(k,v)=>{try{localStorage.setItem('bidet-'+k,v)}catch{}};
function theme(){const t=pref('theme','auto');t==='auto'?document.documentElement.removeAttribute('data-theme'):document.documentElement.setAttribute('data-theme',t)}
// Shown wherever there's no bidet, so nobody finds out too late. The score itself is about how clean it is.
const dry=t=>(t.jammed||t.flush===1&&t.r===undefined?'<span class="tag jam">Flush broken</span> ':'')+(t.kind==='none'?'<span class="tag dry">No bidet</span> ':''),washes=t=>t.kind==='none'?'':KIND[t.kind];
const col=t=>t.score==null?'#b7c5ca':t.score>=4?'#35c5dc':t.score>=2.75?'#ffb52e':'#ff7a66';
const num=n=>n==null?'–':n.toFixed(1);
const inside=(x,y,p)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const[a,b]=p[i],[d,e]=p[j];if((b>y)!==(e>y)&&x<(d-a)*(y-b)/(e-b)+a)c=!c}return c};
const area=(lat,lng)=>{const g=geo.find(g=>g[2].some(p=>inside(lng,lat,p)));return g?g[1]+', '+CITY[g[0]]:''};
const onMap=(a,o)=>Math.abs(a)<=85&&Math.abs(o)<=180;
// Metro Cebu shows the barangay. Everywhere else uses the area saved with the place.
const areaOf=s=>area(s.lat,s.lng)||s.area||'';
const meters=(a,o)=>me?L.latLng(a,o).distanceTo([me.lat,me.lng]):null;
const far=m=>m==null?'':m<950?Math.max(10,Math.round(m/10)*10)+' m away':(m/1000).toFixed(m<1e5?1:0)+' km away';
const oops=(where,e)=>{errors.push(new Date().toLocaleTimeString()+' '+where+': '+(e?.message||e));errors=errors.slice(-8);console.error(where,e)};
addEventListener('error',e=>oops('page',e.message));addEventListener('unhandledrejection',e=>oops('page',e.reason));
// Messages can be closed. Good news goes away by itself, problems stay until they're read.
let msgTimer;
function say(t,brief){
  clearTimeout(msgTimer);const m=$('msg');m.getAnimations?.().forEach(a=>a.cancel());
  if(t&&sheet==='peek')setSheet('half');$('msgtext').textContent=t||'';m.hidden=!t;if(t)$('panel').scrollTop=0;
  if(t&&brief)msgTimer=setTimeout(hush,4500);
}
const note=t=>say(t,true);
function hush(){
  clearTimeout(msgTimer);const m=$('msg');if(m.hidden)return;
  if(still.matches||!m.animate)return say('');
  m.style.overflow='hidden';const h=m.offsetHeight;
  m.animate([{height:h+'px',opacity:1},{height:h+'px',opacity:0,offset:.4},{height:0,opacity:0,paddingBlock:0,marginBottom:0}],{duration:460,easing:'ease-in-out'}).onfinish=()=>{m.style.overflow='';say('')};
}

/* the sheet on phones: drag the handle, or tap it */
let sheet='half';
const setSheet=m=>{sheet=m;document.body.dataset.sheet=m;$('sheet').style.height=''};
setSheet('half');
{
  const g=$('grip'),el=$('sheet');let from=null,moved=false;
  g.addEventListener('pointerdown',e=>{from={y:e.clientY,h:el.offsetHeight,t:e.timeStamp};moved=false;g.setPointerCapture(e.pointerId)});
  g.addEventListener('pointermove',e=>{
    if(!from)return;const d=from.y-e.clientY;if(!moved&&Math.abs(d)<6)return;
    moved=true;el.classList.add('drag');el.style.height=Math.max(90,Math.min(innerHeight-74,from.h+d))+'px';
  });
  const end=e=>{
    if(!from)return;const d=from.y-e.clientY,speed=d/Math.max(1,e.timeStamp-from.t),h=el.offsetHeight/innerHeight;from=null;el.classList.remove('drag');if(!moved)return;
    const up={peek:'half',half:'full',full:'full'},down={full:'half',half:'peek',peek:'peek'};
    setSheet(speed>.5?up[sheet]:speed<-.5?down[sheet]:h>.72?'full':h>.32?'half':'peek');
  };
  g.addEventListener('pointerup',end);g.addEventListener('pointercancel',end);
  g.addEventListener('click',()=>{if(moved){moved=false;return}setSheet(sheet==='half'?'full':'half')});
}
/* motion: everything here answers a tap, and is off if the phone asks for less motion */
const still=matchMedia('(prefers-reduced-motion:reduce)');
const pop=(el,delay=0,big=1.08)=>{if(el&&!still.matches)el.animate?.([{scale:1},{scale:.88,offset:.28},{scale:big,offset:.62},{scale:.98,offset:.82},{scale:1}],{duration:340,delay,easing:'ease-out'})};
// Buttons are often redrawn by the tap itself, so pop the new copy of the same button.
document.addEventListener('click',e=>{
  const b=e.target.closest('button,.acts a');if(!b||b.id==='grip'||b.classList.contains('extras'))return;last=b;
  const d=Object.entries(b.dataset)[0],key=b.id?'#'+b.id:d&&`[data-${d[0]}="${CSS.escape(d[1])}"]`,vouched=b.dataset.vouch&&b.getAttribute('aria-pressed')==='false';
  requestAnimationFrame(()=>{const x=b.isConnected?b:key&&document.querySelector(key);pop(x);if(x&&vouched&&x.getAttribute('aria-pressed')==='true')splash(x)});
},true);
document.addEventListener('change',e=>{
  const l=e.target.closest('.seg label,.tick label,.pick label');if(!l)return;
  const all=l.closest('.drops')?[...l.parentElement.children]:null;
  if(all)all.slice(0,all.indexOf(l)+1).forEach((x,i)=>pop(x.querySelector('svg'),i*45,1.2));else pop(l);
});
// Safari only shows the pressed look if something listens for touches.
document.addEventListener('touchstart',()=>{},{passive:true});
let entering;
function enter(){const b=$('body');b.classList.remove('in');void b.offsetWidth;b.classList.add('in');clearTimeout(entering);entering=setTimeout(()=>b.classList.remove('in'),900)}
// A little splash when a rating is saved, or a smaller one around a button.
function splash(at){
  if(still.matches)return;
  const w=document.createElement('div');w.className='splash';if(at){const q=at.getBoundingClientRect();w.style.cssText=`inset:auto;left:${q.left+q.width/2}px;top:${q.top+q.height/2}px;zoom:1;--k:.45`}w.setAttribute('aria-hidden','true');
  w.innerHTML=Array.from({length:16},(_,i)=>`<i style="--x:${Math.round(Math.cos(i/16*6.283)*(90+i%3*50))}px;--y:${Math.round(Math.sin(i/16*6.283)*(90+i%4*40))}px;--s:${14+i%4*6}px"></i>`).join('');
  document.body.append(w);setTimeout(()=>w.remove(),1000);
}

/* map */
const HOME=[10.313,123.902];
const map=L.map('map',{zoomControl:false,minZoom:3,maxZoom:19,worldCopyJump:true,zoomSnap:0,scrollWheelZoom:false}).setView(HOME,14);
/* moving the map: it glides there, so you can see where you're going */
let gliding=null,roll=null;
function glide(at,z){
  const c=L.latLng(at),here=map.getCenter(),px=map.project(here,Math.min(z,map.getZoom())).distanceTo(map.project(c,Math.min(z,map.getZoom()))),dz=Math.abs(z-map.getZoom());
  stopRoll();
  if(px<1&&dz<.01)return;
  if(still.matches||document.hidden||map.getSize().x<60||map.getSize().y<60){gliding=null;map.setView(c,z,{animate:false});return}
  gliding=null;map.flyTo(c,z,{duration:Math.min(1.5,.45+dz*.11+Math.min(px,2500)/4500)});gliding=[c,z];
}
// Arrived, or the person moved the map themselves.
map.on('moveend dragstart',()=>{gliding=null});
// Jump to the end if something needs the final position now.
function land(){if(!gliding)return;const[c,z]=gliding;gliding=null;map.stop();map.setView(c,z,{animate:false})}
// The mouse wheel zooms continuously, not one step at a time. Same for two fingers on a laptop.
function stopRoll(){if(!roll)return;cancelAnimationFrame(roll.id);roll=null;map._moveEnd(true)}
$('map').addEventListener('pointerdown',stopRoll,true);
$('map').addEventListener('wheel',e=>{
  e.preventDefault();
  const step=-e.deltaY*(e.deltaMode===1?33:e.deltaMode===2?400:1)*(e.ctrlKey&&Math.abs(e.deltaY)<50?.012:.0055),lim=z=>Math.max(map.getMinZoom(),Math.min(map.getMaxZoom(),z));
  if(!roll){gliding=null;map.stop();map._moveStart(true,false);roll={z:map.getZoom(),goal:map.getZoom(),t:performance.now()};roll.id=requestAnimationFrame(rolling)}
  roll.goal=lim(roll.goal+Math.max(-1,Math.min(1,step)));
  // Zoom around the mouse, or around the pin while placing one.
  roll.p=S.view==='place'?map.getSize().divideBy(2):map.mouseEventToContainerPoint(e);roll.at=map.containerPointToLatLng(roll.p);
},{passive:false});
function rolling(t){
  const w=roll;if(!w)return;const left=w.goal-w.z,done=Math.abs(left)<.004;
  w.z=done||still.matches?w.goal:w.z+left*(1-Math.exp(-Math.min(50,Math.max(1,t-w.t))/85));w.t=t;
  map._move(map.unproject(map.project(w.at,w.z).subtract(w.p).add(map.getSize().divideBy(2)),w.z),w.z);
  if(done){roll=null;map._moveEnd(true)}else w.id=requestAnimationFrame(rolling);
}
L.control.zoom({position:'bottomright'}).addTo(map);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,keepBuffer:4,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(map);
const pins=L.layerGroup().addTo(map),dot=L.layerGroup().addTo(map);
const spotName=()=>{if(S.view!=='place')return;const c=map.getCenter();const a=area(c.lat,c.lng);$('where').textContent=a;$('where').hidden=!a};
map.on('move',spotName);
// The pin lifts while you move the map and lands when you stop.
map.on('movestart',()=>$('aim').classList.add('up'));map.on('moveend',()=>$('aim').classList.remove('up'));
const landed=new Map();
new ResizeObserver(()=>map.invalidateSize()).observe($('mapbox'));
// Pins too close to tap apart become one bubble with how many places are in it.
const NEAR=46;
function bunch(list){
  const z=map.getZoom();if(z>=map.getMaxZoom())return list.map(s=>[s]);
  // Together stays together a little longer, so nothing flickers right at the edge.
  const cell=NEAR*1.2,grid=new Map(),out=[],was=s=>{const w=spotAt.get(s.id);return w?.many?w.ll:null};
  for(const s of list){
    const p=map.project([s.lat,s.lng],z),x=Math.floor(p.x/cell),y=Math.floor(p.y/cell),w=was(s);let hit=null,min=cell;
    for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const g of grid.get((x+i)+','+(y+j))||[]){const d=p.distanceTo(g.p);if(d<min&&(d<NEAR||(w&&w===was(g[0])))){min=d;hit=g}}
    if(hit)hit.push(s);else{const g=[s];g.p=p;out.push(g);const k=x+','+y;grid.has(k)?grid.get(k).push(g):grid.set(k,[g])}
  }
  return out;
}
// What's on the map now, so only what changed moves.
let items=[],shownPins=new Map(),spotAt=new Map();
function drawPins(){
  const dim=S.view==='place',on=S.view!=='list'&&!dim&&spots.find(s=>s.id===S.id);
  // The one you're looking at always keeps its own pin.
  items=(dim?spots:shown()).filter(s=>s!==on).map(s=>[s,sum(s)]);items.on=on?[on,sum(on)]:null;items.dim=dim;arrange();
}
const bit=el=>el?.getElement()?.firstElementChild;
// Moves pins across the map itself, so they stay on course even while it's zooming.
let moving=[];
const ease=t=>t<.5?4*t*t*t:1-(2-2*t)**3/2;
function travel(m,from,to,ms,done){moving=moving.filter(x=>x.m!==m);m.setLatLng(from);moving.push({m,from:L.latLng(from),to:L.latLng(to),t0:performance.now(),ms,done});if(moving.length===1)requestAnimationFrame(step)}
function step(now){
  const ended=[];
  for(const x of moving){
    const t=Math.max(0,Math.min(1,(now-x.t0)/x.ms)),e=ease(t);
    if(!map._animatingZoom)x.m.setLatLng([x.from.lat+(x.to.lat-x.from.lat)*e,x.from.lng+(x.to.lng-x.from.lng)*e]);
    if(t===1)ended.push(x);
  }
  moving=moving.filter(x=>!ended.includes(x));for(const x of ended){x.m.setLatLng(x.to);x.done?.()}
  if(moving.length)requestAnimationFrame(step);
}
function arrange(){
  const info=new Map(items.map(([s,t])=>[s.id,t])),list=items.map(x=>x[0]),move=!still.matches&&spotAt.size>0;
  const groups=items.dim?list.map(s=>[s]):bunch(list),next=new Map(),at=new Map();
  if(items.on){groups.push([items.on[0]]);info.set(items.on[0].id,items.on[1])}
  for(const g of groups){
    const many=g.length>1,big=!many&&items.on?.[0]===g[0],t=many?null:info.get(g[0].id),ll=many?L.latLngBounds(g.map(s=>[s.lat,s.lng])).getCenter():L.latLng(g[0].lat,g[0].lng);
    const key=many?'+'+g.map(s=>s.id).sort().join():[g[0].id,big,items.dim,g[0].name,g[0].lat,g[0].lng,col(t),t.kind==='none',num(t.score)].join('|');
    g.forEach(s=>at.set(s.id,{ll,many}));
    const had=shownPins.get(key);if(had){next.set(key,had);shownPins.delete(key);continue}
    // Coming out of a bubble, slide from there. Otherwise a new pin drops in.
    const from=move&&!many&&spotAt.get(g[0].id),out=from&&from.many;
    const m=many?bubble(g,ll):pin(g[0],t,big,items.dim,!out);next.set(key,m);
    if(out){travel(m,from.ll,ll,430);bit(m)?.animate?.([{scale:.6,opacity:.5},{scale:1.06,opacity:1,offset:.7},{scale:1}],{duration:430,easing:'ease-out'})}
    // The pins arrive first, then become the bubble.
    else if(many&&move)bit(m)?.animate?.([{scale:.7,opacity:0},{scale:.9,opacity:1,offset:.3},{scale:1.1,offset:.65},{scale:1}],{duration:340,delay:g.some(s=>spotAt.get(s.id)?.many===false)?210:0,fill:'backwards',easing:'ease-out'});
  }
  for(const m of shownPins.values()){
    const to=move&&m.spot&&at.get(m.spot),el=bit(m);
    if(to?.many&&el?.animate){m.getElement().style.pointerEvents='none';m.setZIndexOffset(-500);travel(m,m.getLatLng(),to.ll,290,()=>m.remove());el.animate([{scale:1},{scale:.82}],{duration:290,easing:'ease-in-out',fill:'forwards'})}
    else m.remove();
  }
  shownPins=next;spotAt=at;
}
// A little splash of drops with how many places are in it. Always light blue, so it can't be mistaken for a rating.
// iPhones cut off anything outside the picture's own edges while it moves, so leave room around it for the badge and shadow.
const roomy=(w,W,H)=>{const k=w/W;return`width="${(W+24)*k}" height="${(H+24)*k}" viewBox="-12 -12 ${W+24} ${H+24}" style="margin:${-12*k}px;transform-origin:50% ${(H+12)/(H+24)*100}%"`};
const SHAPE='M20 1C28 12 38 21 38 32a18 18 0 0 1-36 0C2 21 12 12 20 1z';
function bubble(g,ll){
  const n=g.length,w=n>99?64:n>9?58:52,h=w*56/60,name=n+' places here. Tap to zoom in.',back=a=>`<path d="${SHAPE}" transform="translate(10 3) rotate(${a} 20 50)" fill="#1795b0" stroke="#fff" stroke-width="2.5"/>`;
  return L.marker(ll,{title:name,alt:name,zIndexOffset:500,icon:L.divIcon({className:'pin many',iconSize:[w,h],iconAnchor:[w/2,h],html:`<svg ${roomy(w,60,56)}>${back(-27)}${back(27)}<path d="${SHAPE}" transform="translate(10 3)" fill="#7fe0ee" stroke="#fff" stroke-width="2.5"/><text x="30" y="${n>99?41:43}" style="font-size:${n>99?16:n>9?20:23}px">${n>999?'999+':n}</text></svg>`})}).on('click',()=>split(L.latLngBounds(g.map(s=>[s.lat,s.lng])))).addTo(pins);
}
// Zooms in until they fit between the search bar and the list.
function split(b){
  const top=innerWidth<680?130:50,bottom=50,max=map.getMaxZoom(),z=Math.min(max,Math.max(map.getZoom()+1,Math.min(max,map.getBoundsZoom(b,false,L.point(90,top+bottom)))));
  glide(map.unproject(map.project(b.getCenter(),z).subtract([0,(top-bottom)/2]),z),z);
}
function pin(s,t,big,dim,drop){
  const w=big?48:36,h=w*1.3,fall=drop&&landed.get(s.id)!==big;landed.set(s.id,big);
  const m=L.marker([s.lat,s.lng],{interactive:!dim,opacity:dim?.55:1,title:s.name+(t.kind==='none'?', no bidet':''),alt:s.name+(t.kind==='none'?', no bidet':''),zIndexOffset:big?1000:0,icon:L.divIcon({className:'pin',iconSize:[w,h],iconAnchor:[w/2,h],html:`<svg${fall?' class="fall"':''} ${roomy(w,40,52)}><path d="M20 1C28 12 38 21 38 32a18 18 0 0 1-36 0C2 21 12 12 20 1z" fill="${col(t)}" stroke="#fff" stroke-width="2.5"/><path d="M9 31c0-5 3-10 6-13" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="3" stroke-linecap="round"/><text x="21" y="39">${num(t.score)}</text>${t.kind==='none'?'<g class="nodrop"><circle cx="33" cy="11" r="9.5"/><path d="M33 5c2.6 3.4 4.4 5.3 4.4 7.9a4.4 4.4 0 0 1-8.8 0C28.6 10.3 30.4 8.4 33 5z"/><path d="M27.5 5.5l11 11"/></g>':''}</svg>`})}).on('click',()=>open(s.id)).addTo(pins);m.spot=s.id;return m;
}
// Regroup while zooming too, not only at the end.
let regrouped=0;
map.on('zoom',()=>{const n=performance.now();if(n-regrouped>90){regrouped=n;arrange()}});map.on('zoomend',arrange);
/* GPS */
function locate(){
  if(!navigator.geolocation)return say('This browser can’t share your location.');
  // Phones start with a rough guess and improve. Keep the best reading: up to 12 seconds to look around, 45 to place a pin.
  follow=true;best=null;$('find').textContent='Finding you…';
  if(S.view==='place')$('acc').textContent='Finding you. Hold still for a few seconds…';
  clearTimeout(timer);timer=setTimeout(()=>{if(best)settle();else timer=setTimeout(settle,20000)},S.view==='place'?45000:12000);
  if(watch!=null)navigator.geolocation.clearWatch(watch);
  watch=navigator.geolocation.watchPosition(p=>{
    const now={lat:p.coords.latitude,lng:p.coords.longitude,acc:p.coords.accuracy};
    if(follow&&best&&now.acc>=best.acc)return;
    // Afterwards, a rougher reading only counts if it shows you've really moved.
    now.t=Date.now();if(!follow&&me&&now.acc>me.acc&&(L.latLng(now).distanceTo(me)<=now.acc||now.t-me.t<10000))return;
    me=now;
    dot.clearLayers();
    L.circle([me.lat,me.lng],{radius:me.acc,color:'#1769e0',stroke:false,fillOpacity:.12,interactive:false}).addTo(dot);
    L.marker([me.lat,me.lng],{interactive:false,keyboard:false,zIndexOffset:-1000,icon:L.divIcon({className:'here',iconSize:[20,20]})}).addTo(dot);
    if(follow){best=now;found();if(now.acc<=5)settle()}
  },e=>{
    oops('gps',e);if(e.code!==1&&best)return;clearTimeout(timer);
    navigator.geolocation.clearWatch(watch);watch=null;follow=false;S.near=false;$('find').textContent='Find me';chips();
    say(e.code===1?'Location is blocked for this site. Allow it in your browser’s site settings, and check that location is on for your phone.':'Couldn’t get your location. Move near a window or outside, then try again.');
  },{enableHighAccuracy:true,timeout:20000,maximumAge:0});
}
function found(){
  say('');glide([me.lat,me.lng],S.view==='place'?19:16);
  if(S.view==='place')$('acc').textContent='Accurate to about '+Math.round(me.acc)+' m, and still improving. You can carry on if the pin looks right.';else fresh();
}
function settle(){
  if(!follow)return;
  follow=false;clearTimeout(timer);$('find').textContent='Find me';
  if(S.view==='place'&&best)$('acc').textContent='Accurate to about '+Math.round(best.acc)+' m. '+(best.acc>20?'That’s rough, so check the pin.':'Move the map if the pin is off.');
}
// Moving the map yourself always wins over GPS.
map.on('dragstart',()=>{settle();});
/* names of buildings and shops near the pin, from OpenStreetMap */
let picked=null,names={at:null,list:[]},look=null,asking=0;
const near0=()=>{const c=map.getCenter().wrap();return names.list.map(x=>[x,c.distanceTo(x)]).filter(x=>x[1]<130).sort((a,b)=>a[1]-b[1]).slice(0,8)};
function showNames(){
  const el=$('names');if(!el)return;const a=near0(),c=map.getCenter().wrap(),have=map.getZoom()<16||S.mv?[]:around(c,30).slice(0,3),taken=have.map(([x])=>plain(x.name));
  const rest=a.filter(([x])=>!taken.includes(plain(x.name)));
  el.innerHTML=(have.length?`<b>Already on Libang here. Tap to rate it.</b><div class="chips wrap">${have.map(([x])=>`<button data-pick="${esc(x.id)}">${esc(x.name)}</button>`).join('')}</div>`:'')
    +(rest.length?`<b>At one of these? Tap to move the pin there.</b><div class="chips wrap">${rest.map(([x])=>`<button data-name="${names.list.indexOf(x)}" aria-pressed="${picked?.name===x.name}">${esc(x.name)}</button>`).join('')}</div>`:'');
}
async function findNames(){
  if(S.view!=='place'||map.getZoom()<16)return;const c=map.getCenter().wrap(),id=++asking;
  if(names.at&&c.distanceTo(names.at)<60)return;
  try{
    const d=await(await fetch(`https://photon.komoot.io/reverse?lat=${c.lat.toFixed(5)}&lon=${c.lng.toFixed(5)}&radius=0.2&limit=40`,{signal:AbortSignal.timeout?.(9000)})).json();if(id!==asking)return;
    const seen=new Set(),good=/^(amenity|shop|tourism|leisure|office|building|healthcare)$/;
    names={at:c,list:(d.features||[]).filter(f=>good.test(f.properties?.osm_key)).map(f=>({name:String(f.properties.name||'').trim().slice(0,80),lat:f.geometry?.coordinates?.[1],lng:f.geometry?.coordinates?.[0]})).filter(x=>x.name&&Number.isFinite(x.lat)&&Number.isFinite(x.lng)&&!seen.has(x.name)&&seen.add(x.name))};
    showNames();
  }catch(e){oops('names',e)}
}
map.on('moveend',()=>{
  if(S.view!=='place')return;if(picked&&!gliding&&map.getCenter().distanceTo(picked)>40)picked=null;
  showNames();clearTimeout(look);look=setTimeout(findNames,900);
});
function pickName(i){settle();const x=names.list[i];glide([x.lat,x.lng],19);picked=x;showNames();say('')}
function here(later){
  // Still zooming in: let them see where the pin ends up first.
  const early=gliding&&map.getZoom()<16;settle();land();if(early)return;
  // Too far out to place a pin properly, so zoom in first.
  if(map.getZoom()<16){glide(map.getCenter(),18);$('acc').textContent='Zoomed in so you can put the pin exactly on the CR.';return}
  const c=map.getCenter().wrap();
  if(later===true)return keepSpot(c);
  if(S.mv){const id=S.mv;return act(async()=>store.moveSpot(id,+c.lat.toFixed(6),+c.lng.toFixed(6),await lookUp(c.lat,c.lng)),()=>{open(id);note('Pin moved.')},'move')}
  go('form',{draft:{...blank,name:picked?.name||'',isNew:true,newRoom:true,lat:+c.lat.toFixed(6),lng:+c.lng.toFixed(6),near:closeTo(c)}});
}
/* being there: only this device remembers it, and only for a week */
// Each account on a shared phone keeps its own list.
const mineKey=k=>k+'-'+(user?.username||'guest');
function carry(from,to){
  for(const k of['here','spots','went','rank']){
    const a=pref(k+'-'+from,null);if(a==null)continue;
    if(k==='rank')setPref(k+'-'+to,a);else try{setPref(k+'-'+to,JSON.stringify([...JSON.parse(pref(k+'-'+to,'[]')),...JSON.parse(a)]))}catch{}
    try{localStorage.removeItem('bidet-'+k+'-'+from)}catch{}
  }
}
const WEEK=7*864e5,read1=k=>{try{const x=JSON.parse(pref(mineKey(k),'[]'));return Array.isArray(x)?x:[]}catch{return[]}},write1=(k,x)=>setPref(mineKey(k),JSON.stringify(x));
const visits=()=>read1('here').filter(v=>Date.now()-v.t<WEEK),wasAt=id=>visits().some(v=>v.spot===id),kept1=id=>visits().some(v=>v.spot===id&&!v.asked);
const close=(at,x)=>L.latLng(at.lat,at.lng).distanceTo([x.lat,x.lng])-Math.min(at.acc||0,100)<=200;
const closeTo=x=>!!me&&Date.now()-(me.t||0)<180000&&close(me,x);
const addVisit=(id,asked=false)=>write1('here',[...visits().filter(v=>v.spot!==id),{spot:id,t:Date.now(),asked}]);
const ratedAt=id=>revs.some(r=>r.mine&&rooms.find(m=>m.id===r.room)?.spot===id);
const hereBtn=s=>ratedAt(s.id)?'':kept1(s.id)?'<span class="ishere">✓ Saved</span>':closeTo(s)?`<button data-here="${esc(s.id)}">Rate later</button>`:'';
// Never brings up the location question by itself.
const allowed=async()=>!!me||watch!=null||(await navigator.permissions?.query({name:'geolocation'}).catch(()=>null))?.state==='granted';
// "Rate later" only shows while you're at the place, so look when one is opened.
async function lookNear(){
  const id=S.id,s=spots.find(x=>x.id===id);if(!s||closeTo(s))return;
  try{if(await allowed()){await askWhere();if(S.id===id&&closeTo(s)&&['detail','room'].includes(S.view))fresh()}}catch{}
}
// Keeps the better reading, unless the last one is over two minutes old.
function gotFix(p){const at={lat:p.coords.latitude,lng:p.coords.longitude,acc:p.coords.accuracy,t:Date.now()};if(!me||at.acc<=me.acc||at.t-(me.t||0)>120000)me=at;return at}
const askWhere=()=>new Promise((ok,no)=>navigator.geolocation?navigator.geolocation.getCurrentPosition(p=>ok(gotFix(p)),no,{enableHighAccuracy:true,timeout:15000,maximumAge:0}):no(new Error('no location')));
async function imHere(id){
  const b=last,html=b?.textContent,s=spots.find(x=>x.id===id);if(!s)return;
  if(!closeTo(s)){
    if(b){b.disabled=true;b.textContent='Checking…'}
    let at;try{at=await askWhere()}catch(e){oops('here',e);if(b?.isConnected){b.disabled=false;b.textContent=html}return say(e.code===1?'Location is blocked for this site. Allow it in your browser’s settings, then try again.':'Couldn’t get your location. Move near a window or outside, then try again.')}
    if(!close(at,s)){if(b?.isConnected){b.disabled=false;b.textContent=html}return say(`You seem to be ${far(L.latLng(at.lat,at.lng).distanceTo([s.lat,s.lng]))} from ${s.name}. Tap this while you’re there.`.replace(' away from',' from'))}
  }
  if(S.view==='form')return thereNow();
  addVisit(id);fresh();note('Saved. Finish your rating from the list any time this week.');
}
function thereNow(){
  const same=!unsaved();S.draft.near=true;if(same)started=JSON.stringify(S.draft);
  $('nearbox')?.replaceWith(Object.assign(document.createElement('p'),{className:'card',textContent:'✓ You’re there, so this counts for your rank.'}));
}
// If location is already allowed, check quietly instead of asking.
function quietCheck(id){
  const d=S.draft,s=spots.find(x=>x.id===id);if(!s||d.near)return;
  allowed().then(async ok=>{if(!ok)return;const at=await askWhere();if(S.draft===d&&S.view==='form'&&close(at,s))thereNow()}).catch(()=>{});
}
/* spots saved to finish later, only on this device */
const laters=()=>read1('spots');
function keepSpot(c){
  const near=closeTo(c);write1('spots',[...laters(),{id:newId(),name:picked?.name||'',lat:+c.lat.toFixed(6),lng:+c.lng.toFixed(6),near,t:Date.now()}].slice(-20));
  go('list',{id:null,room:null,draft:null});note('Saved on this device. Finish it from the list when you’re free.');
}
const finish=id=>{const x=laters().find(x=>x.id===id);if(x&&gate({act:'later',id}))go('form',{id:null,room:null,draft:{...blank,name:x.name,isNew:true,newRoom:true,lat:x.lat,lng:x.lng,near:x.near&&Date.now()-x.t<WEEK,later:id}})};
const minis=L.layerGroup().addTo(map);
function drawLaters(){
  minis.clearLayers();if(!['list','detail','room'].includes(S.view))return;
  for(const x of laters())L.marker([x.lat,x.lng],{title:'Saved for later',alt:'Saved for later',icon:L.divIcon({className:'pin mini',iconSize:[34,44],iconAnchor:[17,44],html:'<svg width="34" height="44" viewBox="0 0 40 52"><path d="M20 1C28 12 38 21 38 32a18 18 0 0 1-36 0C2 21 12 12 20 1z" fill="#fff" stroke="#00687a" stroke-width="3" stroke-dasharray="5 4"/><text x="20" y="40" style="fill:#00687a">?</text></svg>'})}).on('click',()=>finish(x.id)).addTo(minis);
}
// Small reminders on top of the list: unfinished spots, places you said you were at, and where the emergency button sent you.
function todo(){
  const out=[],rated=ratedAt,card=(t,p,btn,k,id)=>out.push(`<div class="card nag"><b>${t}</b>${p?`<p>${p}</p>`:''}<div class="acts">${btn}<button class="quiet" data-forget="${k}" data-id="${esc(id)}">${k==='spots'?'Remove':'No thanks'}</button></div></div>`);
  const w=read1('went').find(w=>Date.now()-w.t<864e5),ws=w&&spots.find(s=>s.id===w.spot);
  if(ws&&!rated(ws.id)&&Date.now()-w.t>WAIT)card('Did you make it?',`Tell others how the CR at ${esc(ws.name)} was.`,`<button class="go" data-todo="${esc(ws.id)}">Yes, rate it</button>`,'went',ws.id);
  for(const x of laters())card('Finish adding '+(x.name?esc(x.name):'your saved spot'),'Saved '+day(x.t)+'. Only you can see it.',`<button class="go" data-finish="${esc(x.id)}">Finish it</button>`,'spots',x.id);
  for(const v of visits()){const s=spots.find(s=>s.id===v.spot);if(s&&s!==ws&&!v.asked&&!rated(s.id))card(`How was the CR at ${esc(s.name)}?`,'',`<button class="go" data-todo="${esc(s.id)}">Rate it</button>`,'here',s.id)}
  return out.slice(0,3).join('');
}
const WAIT=60000;
function forget(k,id){
  if(k==='here')write1('here',visits().map(v=>v.spot===id?{...v,asked:true}:v));else if(k==='went')write1('went',[]);else write1('spots',laters().filter(x=>x.id!==id));
  const y=$('panel').scrollTop;draw();$('panel').scrollTop=y;
}
const toRate=id=>{const a=inSpot(id);a.length===1?rate(a[0].id):a.length?go('pick',{id,room:null,draft:null}):open(id)};
/* list */
function shown(){
  const q=S.q.trim().toLowerCase(),f=S.fil;
  // One CR has to match every filter, not a mix of different CRs.
  const ok=t=>(!f.includes('bidet')||hosed(t.kind))&&(!f.includes('strong')||t.pressure>=4)&&(!f.includes('clean')||t.clean>=4)&&(!f.includes('free')||t.access==='free')&&(!f.includes('private')||t.layout==='private')&&(!f.includes('photo')||t.pics)&&(!f.includes('pwd')||t.type==='PWD'||t.pwd||t.pwdcr);
  const all=spots.map(s=>[s,sum(s)]);
  // When the scores shown are the same, places with a bidet go first, even if the other one has more ratings.
  for(const[,t]of all)if(t.kind==='none'){const same=all.filter(([,o])=>o.kind!=='none'&&num(o.score)===num(t.score)).map(([,o])=>o.fair);if(same.length)t.fair=Math.min(t.fair,Math.min(...same)-.0001)}
  return all.filter(([s,t])=>t.fits&&(!f.includes('open')||openNow(s))&&(!q||(s.name+' '+areaOf(s)).toLowerCase().includes(q))&&(!f.length||t.all.some(ok)))
    .sort(([a,x],[b,y])=>S.near&&me?meters(a.lat,a.lng)-meters(b.lat,b.lng):y.fair-x.fair).map(x=>x[0]);
}
const chips=()=>{const w=who0();$('chips').innerHTML=`<select id="who" aria-label="Which CRs to show"${w==='any'?'':' class="on"'}>${Object.entries(WHO).map(([v,n])=>`<option value="${v}"${v===w?' selected':''}>${n}</option>`).join('')}</select><button data-act="nearest" aria-pressed="${S.near}">Nearest</button>`+FIL.map(([k,n])=>`<button data-fil="${k}" aria-pressed="${S.fil.includes(k)}">${n}</button>`).join('');ends()};
/* arrows and mouse wheel for the filters, since a mouse can't swipe */
function ends(){const c=$('chips'),max=c.scrollWidth-c.clientWidth;$('chipbar').dataset.more=max<4?'':(c.scrollLeft>3?'l':'')+(c.scrollLeft<max-3?'r':'')}
$('chips').addEventListener('scroll',ends,{passive:true});new ResizeObserver(ends).observe($('chips'));document.fonts?.ready.then(ends);
let chipTo=0,chipAt=-1e9;
$('chips').addEventListener('wheel',e=>{
  const c=$('chips'),d=Math.abs(e.deltaY)>Math.abs(e.deltaX)?e.deltaY*(e.deltaMode?30:1):0,base=e.timeStamp-chipAt<300?chipTo:c.scrollLeft,to=Math.max(0,Math.min(c.scrollWidth-c.clientWidth,base+d));
  if(d&&Math.abs(to-c.scrollLeft)>1){e.preventDefault();chipTo=to;chipAt=e.timeStamp;c.scrollTo({left:to,behavior:still.matches?'auto':'smooth'})}
},{passive:false});
for(const[id,d]of[['chipl',-1],['chipr',1]])$(id).addEventListener('click',()=>$('chips').scrollBy({left:d*$('chips').clientWidth*.65,behavior:still.matches?'auto':'smooth'}));
const cam='<svg class="cam" width="22" height="22" viewBox="0 0 24 24" role="img" aria-label="Has photos"><path fill="currentColor" fill-rule="evenodd" d="M8 5l1.5-2h5L16 5h4a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm4 3a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z"/></svg>';
const TYPE1={Men:'Men’s',Women:'Women’s','All-gender':'Unisex',PWD:'PWD'};
// Long lists show 20 places at a time. The map still has them all.
let most=20;
function list(){
  const a=shown();
  if(!ready)return'<p><small>Loading CRs…</small></p>';
  if(!spots.length)return`<div class="empty"><h2>No CRs marked yet</h2><p>Be the first. Pick a CR you know, drop a pin on it, then rate the water pressure and how clean it is.</p><button class="go" data-act="add">Mark the first one</button></div>`;
  if(!a.length)return`<div class="empty"><h2>Nothing matches</h2><p>Try a different search or turn off a filter.</p><button data-act="clear">Clear filters</button></div>`;
  // Places with the same name also show where the CR is, so people can tell them apart.
  const named={};for(const s of spots){const n=plain(s.name);named[n]=(named[n]||0)+1}
  return a.slice(0,most).map(s=>{const t=sum(s),spot=named[plain(s.name)]>1?inSpot(s.id).map(m=>m.place).find(Boolean):'';return`<button class="row" data-open="${esc(s.id)}"><span class="sc" style="--c:${col(t)}">${num(t.score)}</span><span class="grow"><b>${esc(s.name)}</b><small>${dry(t)}${esc([far(meters(s.lat,s.lng)),t.n>1?t.n+' CRs':washes(t),t.n===1&&who0()!=='any'&&(TYPE1[t.all[0].type]||'Type not sure'),openNow(s)===false&&'Closed now',areaOf(s)].filter(Boolean).join(' · '))}</small>${spot?`<small class="spotat">${esc(spot)}</small>`:''}</span>${t.pics?cam:''}</button>`}).join('')+(a.length>most?`<button class="wide" data-act="more">Show more (${a.length-most} left)</button>`:'');
}
const flag='<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M3 1h1.6v1H13l-2 3.5L13 9H4.6v6H3z"/></svg>';
const badge=t=>`<span class="sc" style="--c:${col(t)}">${num(t.score)}</span>`;
const roomRow=(m,act)=>{const t=stat(m);return`<button class="row" ${act}="${esc(m.id)}">${badge(t)}<span class="grow"><b>${sign(m.type,19)}${esc(roomName(m))}</b><small>${dry(t)}${esc([...labels(m),washes(t),t.r.length+(t.r.length===1?' rating':' ratings')].filter(Boolean).join(' · '))}</small></span>${t.pics?cam:''}</button>`};
// Looks up the area's name once, when a place outside Metro Cebu is added.
async function lookUp(lat,lng){
  if(area(lat,lng))return'';
  try{
    const a=(await(await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&accept-language=en&lat=${lat}&lon=${lng}`,{signal:AbortSignal.timeout?.(4000)})).json()).address||{};
    const near=a.suburb||a.city_district||a.village||a.neighbourhood,city=a.city||a.town||a.municipality||a.county||a.state;
    return[...new Set([near,city,a.country_code==='ph'?'':a.country])].filter(Boolean).join(', ').slice(0,120);
  }catch(e){oops('area',e);return''}
}
const day=t=>new Date(t).toLocaleDateString('en-PH',{month:'short',day:'numeric',year:'numeric'});
const canDrop=(x,posts)=>user?.admin||(x.mine&&posts.every(p=>p.mine));
// Opens and closes smoothly, so the page doesn't jump when the space goes away.
let folding=false;
function fold(el,open,done){
  if(still.matches||!el)return done?.();
  const box=$('panel'),b=box.getBoundingClientRect(),h=el.offsetHeight,y=box.scrollTop,ms=open?560:500,t0=performance.now();
  // Scroll together with it: down far enough to see the menu, or gently back up as it closes.
  const top=document.querySelector('[data-act=tools]').getBoundingClientRect().top-b.top-12,to=open?y+Math.max(0,Math.min(top,el.getBoundingClientRect().bottom-b.bottom+20)):Math.min(y,box.scrollHeight-h-box.clientHeight);
  folding=true;el.style.overflow='hidden';
  const f=now=>{
    const t=Math.max(0,Math.min(1,(now-t0)/ms)),e=ease(t),v=open?e:1-e;
    if(!el.isConnected){folding=false;return}
    el.style.height=h*v+'px';el.style.paddingBlock=6*Math.min(1,v*3)+'px';el.style.opacity=Math.min(1,v*1.5);box.scrollTop=y+(to-y)*e;
    if(t<1)return requestAnimationFrame(f);
    folding=false;if(open)el.style.cssText='';done?.();
  };f(t0);
}
function foldTools(){
  if(folding)return;S.sure=null;
  if(!S.tools){S.tools=true;const y=$('panel').scrollTop;draw();$('panel').scrollTop=y;return fold(document.querySelector('.manage'),true)}
  const b=document.querySelector('[data-act=tools]');b.textContent='Edit';b.setAttribute('aria-expanded','false');
  fold(document.querySelector('.manage'),false,()=>{const y=$('panel').scrollTop;S.tools=false;draw();$('panel').scrollTop=y});
}
// Everything for fixing or removing things sits behind one button.
const manage=(tools,first='')=>!tools&&!first?'':`<div class="acts">${first}${tools?`<button data-act="tools" aria-expanded="${!!S.tools}">${S.tools?'Close editing':'Edit'}</button>`:''}</div>${tools&&S.tools?`<div class="manage">${tools}</div>`:''}`;
const roomTools=m=>`${m.mine||user?.admin?`<button data-edit="room" data-id="${esc(m.id)}">Edit CR details</button>`:''}${user?.admin&&inSpot(m.spot).length>1?`<button data-merge="room" data-id="${esc(m.id)}">Merge with another CR</button>`:''}`;
const hoursOf=(s,after)=>({id:s.id,after,mode:s.opens===0&&s.closes===1440?'all':'set',open:clock(s.opens??600),close:clock(s.closes===1440&&s.opens?0:s.closes===1440||s.closes==null?1260:s.closes)});
const clock=m=>String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
// A guess from the name. It only decides which button comes first, and a person still has to tap it.
const allDay=n=>/\b(7-?\s?eleven|7-?11|shell|petron|caltex|phoenix|seaoil|gas(oline)? station|uncle john|ministop|hospital|24\s?\/\s?7|24 hours)\b/i.test(n);
function hours(){
  const s=spots.find(x=>x.id===S.hr.id),h=S.hr;if(!s)return room();
  if(s.opens==null&&!h.other){
    const two=[['600-1260','10 AM to 9 PM'],['0-1440','Open 24 hours']];if(allDay(s.name))two.reverse();
    return`<h2 class="t">${h.after?'Rating saved. When':'When'} is ${esc(s.name)} open?</h2><p>This helps people find a CR that’s open right now.</p>
<div class="stack">${two.map(([v,n],i)=>`<button${i?'':' class="go"'} data-set="${v}">${n}</button>`).join('')}<button data-act="otherhours">Other times</button></div>
<p class="unsure">Not sure? <a href="https://www.google.com/search?q=${encodeURIComponent([s.name,areaOf(s),'opening hours'].filter(Boolean).join(' '))}" target="_blank" rel="noopener">Check on Google</a></p>
<div class="stack"><button class="quiet" data-act="hourskip">${h.after?'Skip':'Cancel'}</button></div>`;
  }
  return`<form id="hform"><h2 class="t">Opening hours</h2><p class="card"><b>${esc(s.name)}</b></p>
<fieldset><legend>When can people use the CR?</legend><div class="seg two">${[['set','Set times'],['all','Open 24 hours']].map(([v,n])=>`<label><input type="radio" name="hmode" id="hmode-${v}" value="${v}"${h.mode===v?' checked':''}>${n}</label>`).join('')}</div></fieldset>
<div class="times" id="times"${h.mode==='all'?' hidden':''}><label class="f">Opens<input type="time" id="hopen" value="${h.open}"></label><label class="f">Closes<input type="time" id="hclose" value="${h.close}"></label></div>
<small>Use the usual hours. For a mall, that’s when the mall is open.</small>
<div class="acts"><button class="go">Save hours</button><button type="button" data-act="hourskip">${h.after?'Skip':'Cancel'}</button>${s.opens==null||!ownHours(s)?'':'<button type="button" class="quiet" data-act="nohours">Remove hours</button>'}</div></form>`;
}
function saveHours(none){
  const h=S.hr,min=t=>{const m=/^(\d\d):(\d\d)/.exec(t);return m?+m[1]*60+ +m[2]:null};let o=null,c=null;
  if(none!==true){if(h.mode==='all'){o=0;c=1440}else{o=min(h.open);c=min(h.close);if(o==null||c==null)return say('Fill in both times.');if(o===c)return say('The opening and closing times are the same. If it never closes, choose Open 24 hours.');if(c===0)c=1440;if(o===0&&c===1440)c=1439}}
  putHours(o,c);
}
const putHours=(o,c)=>{const s=spots.find(x=>x.id===S.hr.id);act(()=>store.setHours(s.id,o,c,beenBy(s)),()=>{afterHours();note(o==null?'Hours removed.':'Hours saved. Thanks!')},'hours')};
// After adding a new place, the photo step comes next.
function afterHours(){
  const h=S.hr,room=S.room;if(h.after&&!pics.some(p=>p.room===room&&p.mine))return go('photo',{room,after:true});
  room?openRoom(room):undo();
}
function detail(){
  const s=spots.find(x=>x.id===S.id);if(!s)return'<p>This place was removed.</p><button data-act="back">Back to the list</button>';
  const t=sum(s),rs=inSpot(s.id).sort((a,b)=>{const x=stat(a),y=stat(b);return fair(y.score,y.r.length)-fair(x.score,x.r.length)}),posts=[...rs,...rs.flatMap(m=>[...revs,...pics].filter(p=>p.room===m.id))];
  return`<button data-act="back">Back to the list</button>
<div class="head">${badge(t)}<div><h2>${esc(s.name)}</h2>${dry(t)}<small>${esc([areaOf(s),far(meters(s.lat,s.lng))].filter(Boolean).join(' · '))}</small></div></div>
<div class="acts trio"><a href="https://www.google.com/maps/dir/?api=1&destination=${+s.lat},${+s.lng}" target="_blank" rel="noopener">Directions</a><button data-act="share">${G.share} Share</button>${hereBtn(s)}</div>${hoursLine(s)}
${rs.length===1?roomBody(rs[0]):rs.length?`<h3>${rs.length} CRs here</h3>${rs.map(m=>roomRow(m,'data-room')).join('')}`:'<p>No CRs listed here yet.</p>'}
${manage((rs.length===1?roomTools(rs[0]):'')+(s.mine||user?.admin?`<button data-edit="spot" data-id="${esc(s.id)}">Edit name</button><button data-move="${esc(s.id)}">Move pin</button>`:'')+(s.opens!=null&&ownHours(s)?`<button data-hours="${esc(s.id)}">Edit opening hours</button>`:'')+(user?.admin&&spots.length>1?'<button data-merge="spot">Merge with another place</button>':'')+(canDrop(s,posts)?ask('spot',s.id,'Delete this place','Yes, delete it with everything in it'):''),'<button data-act="newroom">Add another CR here</button>')}
${s.mine||user?.admin?'':`<p class="wrong"><button class="flag" data-rep="spot" data-id="${esc(s.id)}">${flag}Report this place</button></p>`}`;
}
function room(){
  const m=rooms.find(x=>x.id===S.room),s=m&&spots.find(x=>x.id===m.spot);
  if(!s)return'<p>This CR was removed.</p><button data-act="back">Back to the list</button>';
  return`<button data-open="${esc(s.id)}">Back to ${esc(s.name)}</button><div class="head">${badge(stat(m))}<div><h2>${sign(m.type,26)}${esc(roomName(m))}</h2>${dry(stat(m))}<small>${esc(s.name)}</small></div></div><div class="acts"><button data-act="share">${G.share} Share this CR</button>${hereBtn(s)}</div>${roomBody(m,true)}`;
}
const vouchBtn=r=>r.mine?(r.vouches?`<small class="vn">${r.vouches} ${r.vouches==1?'person vouches':'people vouch'} for this</small>`:''):`<button class="vouch" data-vouch="${esc(r.id)}" aria-pressed="${!!r.vouched}">${r.vouched?'Vouched':'Vouch'}${r.vouches?' · '+r.vouches:''}</button>`;
async function vouch(id){
  const r=revs.find(x=>x.id===id);if(!r||busy)return;if(!gate({act:'open',id:r.room}))return;
  const on=!r.vouched;busy=true;r.vouched=on;r.vouches=+r.vouches+(on?1:-1);fresh();
  try{await store.vouch(id,on)}catch(e){r.vouched=!on;r.vouches+=on?-1:1;fresh();oops('vouch',e);say(why(e).replace('That didn’t save','That didn’t work'))}
  busy=false;
}
/* profiles */
// Opens right away with what's already on the phone, then fills in the rest when it arrives.
const known=new Map();
const getUser=async name=>{const p=await store.profile(name);if(p)known.set(name,p);else known.delete(name);return p};
function draft1(name){
  const mine=name===user?.username,r=revs.filter(x=>!x.anon&&x.author===name),l=r[0];
  if(!mine&&!l)return null;
  return{username:name,mine,wait:true,avatar:mine?user.avatar:l.avatar,badge:mine&&user.admin?'admin':l?.badge,points:mine?user.points:l.points,vouches:r.reduce((n,x)=>n+ +x.vouches,0)};
}
async function openUser(name,again){
  const now=again?null:known.get(name)||draft1(name);
  if(now){if($('ranks').open)$('ranks').close();go('person',{person:now})}
  const here=()=>S.view==='person'&&S.person===now,shown=Date.now();
  try{
    const[p]=await Promise.all([getUser(name),refresh()]);
    if(now){
      if(!here())return;
      if(!p){go('list',{id:null,room:null});return say('That profile isn’t there anymore.')}
      // Let the opening animation finish first.
      const left=700-(Date.now()-shown);if(left>0)await new Promise(r=>setTimeout(r,left));if(!here())return;
      const y=$('panel').scrollTop;S.person=p;$('body').classList.remove('in');draw();$('panel').scrollTop=y;return;
    }
    if(!p)return say('That profile isn’t there anymore.');
    if($('ranks').open)$('ranks').close();go('person',{person:p});
  }catch(e){oops('profile',e);if(!now||here())say(now?'The rest of this profile couldn’t be loaded. Check your internet and try again.':'That profile couldn’t be loaded. Check your internet and try again.')}
}
function rankCard(n){
  const next=RANKS[rankNo(n)];
  return`<div class="card ranks"><b>${next?'Next rank: '+next[1]:'You’re at the very top'}</b><div class="bar"><i style="--w:${next?n/next[0]*100:100}%"></i><b>${n}${next?'/'+next[0]:''}</b></div></div>`;
}
function ranks(){
  const on=user?.points==null?0:rankNo(user.points);
  $('ranksbody').innerHTML=`<h2>How ranks work</h2><p>Rate CRs to rank up.</p><ol>${RANKS.map(([k,t],i)=>`<li${i===on-1?' class="on"':''}><b>${t}</b><span>${k} ${k===1?'CR':'CRs'}</span></li>`).join('')}</ol>
<ul><li><b>Rate it while you’re there.</b> No time? Tap <b>Rate later</b> before you leave, then finish at home.</li><li><b>Rated from home?</b> It counts once someone vouches for it.</li><li><b>Anonymous ratings</b> don’t count.</li></ul>
<small><b>Rate later</b> only shows when you’re near the CR and location is on. Up to 5 CRs a day and 3 in one place. Vouches from accounts under a week old don’t count yet.</small>`;
  popRanks('How ranks work','Got it');
}
// Ranks and Top raters share one pop-up.
function popRanks(name,done){const d=$('ranks');d.setAttribute('aria-label',name);d.querySelector('.go').textContent=done;if(!d.open)d.showModal();d.scrollTop=0;track()}
/* Top raters. Only linked from your own profile, and only once a few people have points. */
const manyRaters=()=>user?.admin||new Set(revs.filter(r=>!r.anon&&r.points>0).map(r=>r.author)).size>=3;
const nth=n=>n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]||'th'),crs=n=>`${n} ${+n===1?'CR':'CRs'}`;
let topAsk=0;
async function topRaters(month=true){
  const ask=++topAsk;let list;
  try{list=await store.topRaters(month)}catch(e){oops('top raters',e);return say('Top raters couldn’t be loaded. Check your internet and try again.')}
  if(ask!==topAsk||!user||S.view!=='person')return;
  const me=list.find(r=>r.mine),top=list.slice(0,10),name=new Date().toLocaleDateString('en-PH',{month:'long',timeZone:'Asia/Manila'});
  $('ranksbody').innerHTML=`<h2>Top raters</h2><div class="when"><button data-act="topmonth" aria-pressed="${month}">${name}</button><button data-act="topall" aria-pressed="${!month}">All time</button></div>
${user.hide_rank?'<p>You’re not on here because your rank is hidden. You can change that in Settings.</p>':me?(top.includes(me)?'':`<p><b>You’re ${nth(+me.place)}</b> with ${crs(me.points)}.</p>`):top.length?'<p>Rate a CR while you’re there to get on here.</p>':''}
${top.length?`<ol class="tops">${top.map(r=>`<li><button data-user="${esc(r.username)}"${r.mine?' class="on"':''}><i>${r.place}</i>${face(r.avatar,r.username)}<span><b>${esc(r.username)}</b><small>${rankName(r.total)}</small></span><b>${crs(r.points)}</b></button></li>`).join('')}</ol>`:`<p>${month?`Nobody has rated a CR in ${name} yet. First place is open.`:'Nobody is on here yet.'}</p>`}
<small>Counts the same ratings as ranks. Anonymous ratings don’t count.</small>`;
  popRanks('Top raters','Close');
}
function person(){
  const p=S.person,mine=p.mine,list=revs.filter(r=>mine?r.mine:!r.anon&&r.author===p.username).sort((a,b)=>b.at-a.at),named=list.filter(r=>!r.anon).length;
  const step=(n,of,t)=>`<div class="bar"><span>${t}</span><i style="--w:${Math.min(100,n/of*100)}%"></i><b>${n}/${of}</b></div>`;
  return`<button data-act="undo">Back</button><div class="head" style="margin-top:12px">${face(p.avatar,p.username,64)}<div><h2>${esc(p.username)}</h2>${tag(p.badge)}${rankName(p.points)||(mine&&p.points!=null)?`<div class="rk"><b>${rankName(p.points)||'No rank yet'}</b><button data-act="ranks" aria-label="How ranks work">?</button>${mine&&manyRaters()?'<button class="toplink" data-act="topmonth">Top raters</button>':''}</div>`:''}<small style="display:block">${p.wait?'&nbsp;':'Joined '+new Date(p.joined).toLocaleDateString('en-PH',{month:'long',year:'numeric'})}</small></div></div>
<p>${named} ${named===1?'rating':'ratings'} · ${p.vouches} ${p.vouches==1?'vouch':'vouches'}</p>
${mine&&p.points!=null?rankCard(+p.points):''}
${!p.wait&&(mine||user?.admin&&p.trust!==false)&&!p.badge?`<div class="card"><b>${mine?'Your way':'Progress'} to Trusted</b>${step(p.people,5,'People')}${step(p.ratings,3,'Ratings')}${step(p.places,3,'Places')}<small>Counts vouches on named ratings, from people who joined at least a week ago and have rated a CR themselves.</small></div>`:''}
${!p.wait&&user?.admin&&p.badge!=='admin'?`<div class="card" style="margin-top:12px"><b>Trusted badge</b><div class="when">${[['auto',null,'By vouches'],['yes',true,'Always'],['no',false,'Never']].map(([v,t,n])=>`<button data-trust="${v}" aria-pressed="${(p.trust??null)===t}">${n}</button>`).join('')}</div><small>${p.trust===true?'They have it because you gave it to them.':p.trust===false?'They can’t get it, even with enough vouches.':p.badge?'They earned it from vouches.':'They get it once enough people vouch for them.'}</small></div><div class="acts" style="margin:12px 0 0">${ask('ban',p.username,'Block this person','Yes, block them and remove everything they posted')}</div>`:''}
<h3>Ratings</h3>${list.length?list.map(r=>{const m=rooms.find(x=>x.id===r.room),s=spots.find(x=>x.id===m?.spot);return s?`<button class="row" data-room="${esc(m.id)}">${badge(stat({id:null,r:[r]}))}<span class="grow"><b>${esc(s.name)}</b><small>${dry(r)}${esc([roomName(m),day(r.at),r.vouches?r.vouches+(r.vouches==1?' vouch':' vouches'):'',r.anon&&'anonymous, only you see it here'].filter(Boolean).join(' · '))}</small>${r.text?`<span class="q">${esc(r.text)}</span>`:''}</span></button>`:''}).join(''):'<p>No ratings yet.</p>'}`;
}
function got(t){
  const names=v=>TICK.filter(([k])=>t.have[k]===v&&asks(k,t.type)).map(([,n],i)=>i?n.toLowerCase():n).join(', '),yes=[t.paper===1?'Tissue in the stall':t.paper===4?'Tissue':'',names(true),t.pwd?'PWD friendly':''].filter(Boolean).map((n,i)=>i&&!/^PWD/.test(n)?n[0].toLowerCase()+n.slice(1):n).join(', '),own=rooms.some(m=>m.spot===t.spot&&m.type==='PWD'),no=[names(false),t.pwd===false&&t.pwdcr===false&&!own?'anything for PWDs':''].filter(Boolean).join(', ').replace(/^a/,'A'),near=t.pwdcr&&!own;
  return`<div class="got">${yes||no||t.paper||near?(yes?`<p><b>Has:</b> ${yes}</p>`:'')+(no?`<p class="no"><b>Not seen:</b> ${no}</p>`:'')+(near?`<p class="pwdnear">${sign('PWD',19)}There’s also a separate PWD CR here.</p>`:''):'<small>No one has said what’s here yet.</small>'}</div>`;
}
const ago=t=>{const d=Math.floor((new Date().setHours(0,0,0,0)-new Date(t).setHours(0,0,0,0))/864e5+.01);return d<1?'today':d<2?'yesterday':d<14?d+' days ago':d<60?Math.floor(d/7)+' weeks ago':d<730?Math.floor(d/30.4)+' months ago':Math.floor(d/365)+' years ago'};
// The last time someone rated it or said it's still true. People who rated it this week aren't asked.
function stillGood(m,t){
  if(!m.checked)return'';const mine=t.r.find(r=>r.mine),n=+m.doubts,ask1=!mine||Date.now()-mine.at>WEEK;
  return`<div class="still">${n?`<b class="isshut">${n===1?'1 person says':n+' people say'} this has changed</b>`:''}<small>Last checked ${ago(m.checked)}</small>${ask1?`<div><span>Is this still true?</span><button data-chk="1" data-id="${esc(m.id)}" aria-pressed="${m.my_check===true}">Yes</button><button data-chk="0" data-id="${esc(m.id)}" aria-pressed="${m.my_check===false}">Not anymore</button></div>`:''}</div>`;
}
const checkRoom=(id,good)=>{if(gate({act:'open',id}))act(()=>store.checkRoom(id,good),()=>{fresh();note(good?'Thanks for checking!':'Thanks. If you know what changed, rate this CR to update it.')},'check')};
const quickOf=n=>n>=4?5:n>=2?3:1;
function roomBody(m,titled){
  const t=stat(m),mine=t.r.find(x=>x.mine),id=esc(m.id),others=[...revs,...pics].filter(p=>p.room===m.id);
  const fact=[KIND[t.kind],ACCESS[t.access]&&ACCESS[t.access]+(t.access==='paid'&&t.fee?' (₱'+t.fee+')':'')].filter(Boolean).join(' · ');
  return`${titled?'':`<h3>${sign(m.type)}${esc(roomName(m))}</h3>`}${labels(m).length?`<p class="labs">${labels(m).map(x=>`<span>${x}</span>`).join('')}</p>`:''}<p>${esc(fact)}</p>${tips(t)}
${RATE.map(([k,n])=>t[k]==null?'':`<div class="bar"><span>${n}</span><i style="--w:${t[k]*20}%"></i><b>${num(t[k])}</b></div>`).join('')}
${QUICK.some(([k])=>t[k]!=null)?`<p class="quick">${QUICK.filter(([k])=>t[k]!=null).map(([k,,n,o])=>`<span>${n}: <b${t[k]<2?' class="isshut"':''}>${o[quickOf(t[k])].toLowerCase()}</b></span>`).join('')}</p>`:''}
${got(t)}
${stillGood(m,t)}
<div class="acts"><button class="go" data-rate="${id}">${mine?'Edit my rating':'Rate this CR'}</button><button data-photo="${id}">Add a photo</button></div>
${strip(m)}
<h3>${t.r.length} ${t.r.length===1?'rating':'ratings'}</h3>${t.r.some(r=>!r.mine)?'<small>Been here too? Vouch for ratings that are accurate.</small>':''}
${t.r.map(r=>`<div class="rev"><div class="by">${who(r)}</div><small>${esc([rankOf(r),day(r.at)].filter(Boolean).join(' · '))}</small>${r.text?`<p>${esc(r.text)}</p>`:''}<small>${esc([...RATE.filter(k=>Number.isFinite(r[k[0]])).map(k=>k[1]+' '+r[k[0]]),...QUICK.filter(k=>r[k[0]]).map(k=>k[2]+' '+k[3][r[k[0]]].toLowerCase())].join(' · '))}</small><div class="does">${vouchBtn(r)}<span class="end">${r.mine||user?.admin?'':`<button class="flag" data-rep="review" data-id="${esc(r.id)}">${flag}Report</button>`}${r.mine||user?.admin?ask('rev',r.id,'Delete','Yes, delete this rating'):''}</span></div></div>`).join('')}
${titled?manage(roomTools(m)+(canDrop(m,others)?ask('room',m.id,'Delete this CR','Yes, delete this CR'):'')):''}`;
}
/* photos */
const urls={},open1=new Set(),shut=new Set();
// The photo sits on a blurred copy of itself, so any shape fills the frame.
const shotOf=id=>`<i class="blur" style="background-image:url(${urls[id]})"></i><img src="${urls[id]}" alt="Toilet and bidet">`;
const frame=(id,key)=>`<div class="ph">${urls[id]?shotOf(id):`<span data-load="${esc(id)}">Loading…</span>`}<button class="veil" data-hide="${esc(key)}">Hide</button></div>`;
const iffy=p=>p.hidden||reps.some(x=>x.target===p.id);
const peek=new Set();
const seen=(key,mode)=>!shut.has(key)&&(mode==='always'||open1.has(key));
const roomPics=id=>pics.filter(p=>p.room===id).sort((a,b)=>b.at-a.at);
function strip(m){
  const a=roomPics(m.id),mode=pref('photos','ask');if(!a.length)return'';
  if(mode==='never')return`<p><small>${a.length} ${a.length===1?'photo':'photos'} hidden by your settings.</small></p>`;
  if(!seen(m.id,mode))return`<button class="reveal" data-show="${esc(m.id)}">${cam}<span>Tap to see ${a.length===1?'the photo':a.length+' photos'}</span><small>These are real toilet photos.</small></button>`;
  return`<div class="strip" tabindex="0" aria-label="Photos, newest first">${a.map(p=>`<figure>${iffy(p)?`<div class="ph off"><span>${user?.admin?'Reported. Check it from your Reports page.':'Hidden after reports'}</span></div>`:frame(p.id,m.id)}
<figcaption><div class="by">${who(p)}</div><small>${esc([rankOf(p),day(p.at)].filter(Boolean).join(' · '))}${p.near?' · Posted nearby':''}${p.hidden?' · hidden after reports':''}</small>${p.mine||user?.admin?ask('pic',p.id,'Delete photo','Yes, delete it'):''}${p.mine?'':`<button class="flag" data-rep="photo" data-id="${esc(p.id)}">${flag}Report photo</button>`}</figcaption></figure>`).join('')}</div>${a.length>1?'<small>Newest first. Swipe for more.</small>':''}`;
}
const eye=new IntersectionObserver(es=>es.forEach(async e=>{
  if(!e.isIntersecting)return;const el=e.target,p=pics.find(x=>x.id===el.dataset.load);eye.unobserve(el);if(!p)return;
  try{urls[p.id]??=await store.photo(p.path);el.outerHTML=shotOf(p.id)}
  catch(x){oops('photo',x);el.textContent='This photo couldn’t be loaded.'}
}),{rootMargin:'200px'});
// Shrinks the photo. Redrawing it also drops the location and camera details phones add.
// Safari can't make WebP by itself, so it borrows a converter the first time a photo is added.
let maker;
async function toWebp(c,q){
  const b=await new Promise(r=>c.toBlob(r,'image/webp',q/100));if(b?.type==='image/webp')return b;
  try{
    maker??=import('./webp.js?v=0.7').then(m=>m.default({noInitialRun:true,locateFile:()=>new URL('webp.wasm?v=0.7',document.baseURI).href}));
    const d=c.getContext('2d').getImageData(0,0,c.width,c.height),o={quality:q,target_size:0,target_PSNR:0,method:4,sns_strength:50,filter_strength:60,filter_sharpness:0,filter_type:1,partitions:0,segments:4,pass:1,show_compressed:0,preprocessing:0,autofilter:0,partition_limit:0,alpha_compression:1,alpha_filtering:1,alpha_quality:100,lossless:0,exact:0,image_hint:0,emulate_jpeg_size:0,thread_level:0,low_memory:0,near_lossless:100,use_delta_palette:0,use_sharp_yuv:0};
    const out=(await maker).encode(d.data,d.width,d.height,o);if(!out)throw new Error('empty');
    return new Blob([out],{type:'image/webp'});
  }catch(e){maker=null;oops('webp',e);return new Promise(r=>c.toBlob(r,'image/jpeg',q/100+.05))}
}
// Looks at the photo on this device before it's sent, and stops obvious nudity. If the checker can't load, the photo goes through.
let judge;
const addScript=(src,integrity)=>new Promise((ok,no)=>{const x=document.createElement('script');Object.assign(x,{src,integrity,crossOrigin:'anonymous',onload:ok,onerror:()=>no(new Error('checker script'))});document.head.append(x)});
let brain;
const getBrain=()=>brain??=addScript('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js','sha384-vE8hbVJ4lezako5rlvE7bY0BVzWlFhZncPlckrqNwcUQpVtgbENTgZ8TBbnPjZre').catch(e=>{brain=null;throw e});
const getJudge=()=>judge??=getBrain().then(()=>tf.loadLayersModel('check/model.json')).catch(e=>{judge=null;throw e});
let finder;
const getFinder=()=>finder??=getBrain().then(()=>import('./check/face.js?v=0.9')).then(async F=>{await F.nets.tinyFaceDetector.loadFromUri('check');return F}).catch(e=>{finder=null;throw e});
// Blurs every face it finds, on posters too, since it can't tell those from real people. Returns how many.
async function hideFaces(c){
  try{
    const run=(async()=>{
      const F=await getFinder(),find=async(inputSize,scoreThreshold)=>(await F.detectAllFaces(c,new F.TinyFaceDetectorOptions({inputSize,scoreThreshold}))).map(d=>d.box);
      // The small size mistakes some toilets for faces, so it has to be very sure.
      return[...await find(800,.5),...await find(416,.9)];
    })();
    const boxes=await Promise.race([run,new Promise((_,no)=>setTimeout(()=>no(new Error('face finder too slow')),20000))]),x=c.getContext('2d'),t=document.createElement('canvas');
    for(const b of boxes){
      const w=b.width*1.5,h=b.height*1.7,l=b.x+b.width/2-w/2,u=b.y+b.height/2-h*.55;
      t.width=6;t.height=7;t.getContext('2d').drawImage(c,l,u,w,h,0,0,6,7);
      x.save();x.beginPath();x.ellipse(l+w/2,u+h/2,w/2,h/2,0,0,7);x.clip();x.imageSmoothingEnabled=true;x.drawImage(t,l,u,w,h);x.restore();
    }
    return boxes.length;
  }catch(e){oops('face check',e);return 0}
}
async function rude(blob){
  try{
    const run=(async()=>{
      const m=await getJudge(),i=await createImageBitmap(blob),c=document.createElement('canvas');c.width=c.height=224;c.getContext('2d').drawImage(i,0,0,224,224);
      const out=tf.tidy(()=>m.predict(tf.browser.fromPixels(c).toFloat().div(255).expandDims(0))),d=await out.data();out.dispose();
      return d[1]+d[3]>.85;
    })();
    return await Promise.race([run,new Promise((_,no)=>setTimeout(()=>no(new Error('checker too slow')),20000))]);
  }catch(e){oops('photo check',e);return false}
}
// A fingerprint of how the photo looks: whether each spot is brighter than the one beside it. The same photo gives nearly the same one even after resizing.
function look1(c){
  try{
    const a=document.createElement('canvas'),b=document.createElement('canvas'),x=a.getContext('2d'),y=b.getContext('2d',{willReadFrequently:true});a.width=136;a.height=128;b.width=17;b.height=16;
    x.imageSmoothingQuality=y.imageSmoothingQuality='high';x.drawImage(c,0,0,136,128);y.drawImage(a,0,0,17,16);
    const d=y.getImageData(0,0,17,16).data,g=i=>d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11;let s='',n=0,flat=0,k=0;
    for(let r=0;r<16;r++)for(let q=0;q<16;q++){const e=g(r*17+q)-g(r*17+q+1);if(Math.abs(e)<1)flat++;n=n*2+(e>0?1:0);if(++k%4===0){s+=n.toString(16);n=0}}
    return flat>90?null:s;
  }catch(e){oops('print',e);return null}
}
// Writes the place on the photo, so a copy posted somewhere else gives itself away. One line people can read, and a faint pattern everywhere else.
function stamp(c,place){
  const x=c.getContext('2d'),w=c.width,h=c.height,m=Math.min(w,h),name=place.length>34?place.slice(0,33).trim()+'…':place,text='Libang · '+name;
  x.save();x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';
  const f=Math.max(11,m*.03),font=n=>`800 ${n}px Nunito,sans-serif`;x.font=font(f);
  const step=x.measureText(text).width+f*2.2,row=f*4.2,d=Math.hypot(w,h)/2;
  x.translate(w/2,h/2);x.rotate(-.42);x.lineWidth=f*.09;
  for(let y=-Math.ceil(d/row)*row,i=0;y<=d;y+=row,i++)for(let q=-Math.ceil(d/step)*step-(i%2?step/2:0);q<=d+step;q+=step){x.strokeStyle='rgba(0,0,0,.05)';x.strokeText(text,q,y);x.fillStyle='rgba(255,255,255,.065)';x.fillText(text,q,y)}
  x.setTransform(1,0,0,1,0,0);let n=m*.042;x.font=font(n);const long=x.measureText(text).width;if(long>w*.8){n*=w*.8/long;x.font=font(n)}
  // The height depends on the place, so a copied photo usually shows both names instead of one on top of the other.
  const at=h*(.36+[...place].reduce((v,ch)=>(v*31+ch.codePointAt(0))>>>0,7)%7*.055);x.lineWidth=n*.16;x.strokeStyle='rgba(0,0,0,.22)';x.strokeText(text,w/2,at);x.fillStyle='rgba(255,255,255,.62)';x.fillText(text,w/2,at);
  x.restore();
}
async function shrink(file,place){
  const src=URL.createObjectURL(file),i=new Image();
  try{
    i.src=src;await i.decode();
    // Keep the best quality that lands near 150 KB. If none does, the last one is still clean.
    let blob;
    const k=Math.min(1,1280/Math.max(i.naturalWidth,i.naturalHeight)),c=document.createElement('canvas');
    c.width=Math.max(1,Math.round(i.naturalWidth*k));c.height=Math.max(1,Math.round(i.naturalHeight*k));
    const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.imageSmoothingQuality='high';x.drawImage(i,0,0,c.width,c.height);
    const print=look1(c),faces=await hideFaces(c),bad=await rude(c);stamp(c,place||'CR');
    for(const q of[75,68,60]){blob=await toWebp(c,q);if(blob.size<=150000)break}
    if(blob.size<1000000){blob.faces=faces;blob.print=print;blob.rude=bad;return blob}
    throw new Error('Photo is too big');
  }finally{URL.revokeObjectURL(src)}
}
function photo(){
  const m=rooms.find(x=>x.id===S.room),s=spots.find(x=>x.id===m?.spot),p=S.pic,d=s&&meters(s.lat,s.lng);if(!s)return room();
  return`<h2 class="t">${S.after?'Rating saved. Add a photo?':'Add a photo'}</h2><p>${S.after?'Photos help people know what to expect.':'Make sure this is the right CR:'}</p>
<p class="card"><b>${esc(s.name)}</b><br>${esc(roomName(m))}</p>
${d>300?`<p><b>You seem to be ${far(d)}.</b> That’s fine if you took the photo earlier. Just check it’s this CR.</p>`:''}
${p?`<div class="ph mine${p.done?'':' soon'}"><i class="blur" style="background-image:url(${p.url})"></i><img src="${p.url}" alt="Your photo"><span>Getting your photo ready…</span></div><fieldset><legend>Post as</legend>${postAs(p.anon)}</fieldset>`:'<p>One clean shot of the toilet and bidet together. Flushed, empty stall, <b>no people</b>. Any faces get blurred, and the place’s name goes on the photo so it can’t be reused somewhere else.</p>'}
<div class="stack">${p?'<button class="go" data-act="post">Post photo</button>':''}<label class="btn${p?'':' go'}"><input type="file" id="file" accept="image/*">${p?'Choose a different photo':'Add a photo'}</label><button class="quiet" data-act="skip">${S.after?'Skip':'Cancel'}</button></div>`;
}
const postAs=on=>`<div class="seg two"><label><input type="radio" name="anon" id="anon-0" value="0"${on?'':' checked'}>${esc(user?.username)}</label><label><input type="radio" name="anon" id="anon-1" value="1"${on?' checked':''}>Anonymous</label></div>`;
const dropPic=()=>{if(S.pic)URL.revokeObjectURL(S.pic.url);S.pic=null};
// Posting carries on by itself, so nobody has to wait on the photo screen.
let jobs=[];
function pill(){
  const el=$('job'),bad=jobs.filter(j=>j.bad),n=jobs.length-bad.length;el.hidden=!jobs.length;el.classList.toggle('bad',!!bad.length);
  el.innerHTML=bad.length?`<span>${bad.length===1?'A photo':bad.length+' photos'} didn’t post</span><button data-act="retry">Try again</button><button data-act="drop">Discard</button>`:`<i></i><span>${n===1?'Posting your photo…':`Posting ${n} photos…`}</span>`;
}
function post(){
  if(!S.pic)return;const at1=spots.find(s=>s.id===rooms.find(x=>x.id===S.room)?.spot),j={...S.pic,room:S.room,near:!!at1&&(closeTo(at1)||wasAt(at1.id))};S.pic=null;jobs.push(j);openRoom(j.room);pill();runJob(j);
}
async function runJob(j){
  j.bad=false;pill();const end=()=>{jobs=jobs.filter(x=>x!==j);URL.revokeObjectURL(j.url);pill()};
  let blob;try{blob=await j.ready}catch(e){end();return say('That photo couldn’t be read. Try a different one.')}
  if(blob.rude){end();return say(RUDE)}
  try{
    const m=rooms.find(x=>x.id===j.room),s=spots.find(x=>x.id===m?.spot);await store.addPhoto(j.room,j.anon,blob,blob.print||null,j.near||!!(s&&(closeTo(s)||(j.gps&&close(j.gps,s)))));
    // The photo's own location stays on this device. Only "was there" is sent.
    if(j.gps&&s&&close(j.gps,s)){addVisit(s.id,true);if(revs.some(r=>r.mine&&r.room===j.room))await store.markNear(j.room).catch(e=>oops('near',e))}
    open1.add(j.room);shut.delete(j.room);end();await refresh();if(!['form','same','home','photo'].includes(S.view))note(blob.faces?'Photo posted. We blurred a face, so nobody can be recognized.':'Photo posted. Thanks!');rankUp(true);
  }catch(e){oops('photo',e);if(/TOO_MANY|SAME_PHOTO|BLOCKED|SIGN_IN|NO_USERNAME|JWT/.test(e?.message||e)){end();return say(why(e))}j.bad=true;pill()}
}
const RUDE='That doesn’t look like a photo of a CR, so it can’t be posted. If it really is one, try again from another angle.';
addEventListener('beforeunload',e=>{if(jobs.length)e.preventDefault()});
// Where a photo was taken, if the phone left that in the file. Read here and never sent.
async function takenAt(file){
  try{
    const v=new DataView(await file.slice(0,262144).arrayBuffer());if(v.getUint16(0)!==0xffd8)return null;
    let o=2;while(o+4<v.byteLength&&v.getUint8(o)===0xff){
      const mark=v.getUint8(o+1),len=v.getUint16(o+2);
      if(mark===0xe1&&v.getUint32(o+4)===0x45786966){
        const t=o+10,le=v.getUint16(t)===0x4949,u16=p=>v.getUint16(t+p,le),u32=p=>v.getUint32(t+p,le),find=(d,tag)=>{for(let i=0,n=u16(d);i<n;i++)if(u16(d+2+i*12)===tag)return d+2+i*12;return null};
        const g=find(u32(4),0x8825);if(g==null)return null;const d=u32(g+8),deg=(tag,ref,neg)=>{const e=find(d,tag),r=find(d,ref);if(e==null||r==null)return NaN;const p=u32(e+8),x=i=>u32(p+i*8)/(u32(p+i*8+4)||1);return(x(0)+x(1)/60+x(2)/3600)*(String.fromCharCode(v.getUint8(t+r+8))===neg?-1:1)};
        const lat=deg(2,1,'S'),lng=deg(4,3,'W');return Number.isFinite(lat)&&Number.isFinite(lng)&&(lat||lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180?{lat,lng,acc:0}:null;
      }
      if(mark===0xda)break;o+=2+len;
    }
  }catch{}
  return null;
}
function choose(f){
  const where1=spots.find(s=>s.id===rooms.find(m=>m.id===S.room)?.spot)?.name;
  const pic={url:URL.createObjectURL(f),anon:S.pic?.anon||false};
  pic.ready=(async()=>{pic.gps=await takenAt(f);return shrink(f,where1)})();
  dropPic();S.pic=pic;say('');draw();
  pic.ready.then(b=>{
    if(S.pic!==pic)return;if(b.rude){dropPic();draw();return say(RUDE)}
    // Show it the way it'll be posted.
    pic.done=true;const was=pic.url,box=document.querySelector('.ph.mine');pic.url=URL.createObjectURL(b);if(box){box.classList.remove('soon');box.querySelector('img').src=pic.url;box.querySelector('.blur').style.backgroundImage=`url(${pic.url})`}URL.revokeObjectURL(was);
    if(b.faces)say('We blurred a face in your photo, so nobody can be recognized.');
  },e=>{oops('photo',e);if(S.pic===pic){dropPic();draw();say('That photo couldn’t be read. Try a different one.')}});
}
/* moving up a rank */
async function rankUp(ask){
  try{if(ask){const u=await store.me();if(u?.username)user=u}}catch(e){return oops('rank',e)}
  if(user?.points==null)return;
  const k='rank-'+user.username,now=rankNo(user.points),was=pref(k,null);setPref(k,now);
  if(now>(was==null?ask?Math.max(0,now-1):now:+was))cheer(RANKS[now-1]);
}
let cheerT;
function cheer([n,name]){
  const el=$('cheer');clearTimeout(cheerT);el.innerHTML=`<small>You ranked up!</small><b>${name}</b><span>${n===1?'Your first CR counts':n+' CRs and counting'}</span>`;el.hidden=true;void el.offsetWidth;el.hidden=false;splash();cheerT=setTimeout(()=>el.hidden=true,4500);
}
/* finding the right place and CR */
const plain=s=>s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g,'');
const spotRow=(s,act,from)=>`<button class="row" ${act}="${esc(s.id)}">${badge(sum(s))}<span class="grow"><b>${esc(s.name)}</b><small>${esc([from!=null?far(from).replace('away','from your pin'):'',areaOf(s)].filter(Boolean).join(' · '))}</small></span></button>`;
const around=(d,m)=>spots.map(s=>[s,L.latLng(d.lat,d.lng).distanceTo([s.lat,s.lng])]).filter(x=>x[1]<=m).sort((a,b)=>a[1]-b[1]);
function pick(){
  const s=spots.find(x=>x.id===S.id);return`<h2 class="t">Which CR did you use?</h2><p>${esc(s.name)}</p>${inSpot(s.id).map(m=>roomRow(m,'data-rate')).join('')}
<div class="acts"><button class="go" data-act="newroom">It’s not listed</button><button data-act="cancel">Cancel</button></div>`;
}
const twins=d=>{const n=plain(d.name);return n.length<3?[]:around(d,600).filter(([s])=>{const o=plain(s.name);return o.length>2&&(o.includes(n)||n.includes(o))})};
// Only a nudge, since plenty of real places have these words in their name.
const homey=n=>/\b(house|home|bahay|balay|residence)\b/i.test(n);
function home(){return`<h2 class="t">Is this someone’s home?</h2><p>You’re adding <b>${esc(S.draft.name)}</b>. Libang is public, so anyone could see it and go there. Please only add places anyone can visit.</p>
<div class="stack"><button class="go" data-act="cancel">It’s a home, don’t add it</button><button data-act="public">It’s a public place, add it</button></div>`}
function same(){return`<h2 class="t">Is this the same place?</h2><p>You’re adding <b>${esc(S.draft.name)}</b>. This is already on the map nearby:</p>
${twins(S.draft).map(([s,d])=>spotRow(s,'data-same',d)).join('')}<div class="acts"><button class="go" data-act="differs">No, it’s a different place</button></div>`}
/* reports, editing, merging, settings */
function report(){return`<form id="rform"><h2 class="t">What’s wrong with this ${S.rep.kind==='spot'?'place':S.rep.kind==='review'?'rating':'photo'}?</h2>
<fieldset><legend>Reason</legend><div class="seg one">${Object.entries(REASON[S.rep.kind]).filter(([k])=>k!=='words').map(([k,n])=>`<label><input type="radio" name="reason" id="reason-${k}" value="${k}">${n}</label>`).join('')}</div></fieldset>
<small>Reports are private. The person won’t know who reported them.</small><div class="acts" style="margin:0"><button class="go">Send report</button><button type="button" data-act="undo">Cancel</button></div></form>`}
function reports(){
  return`<button data-act="back">Back to the list</button><h2 class="t" style="margin-top:12px">Reports</h2>${reps.length?reps.map(r=>{
    const what={spot:'place',photo:'photo',review:'rating'}[r.kind],s=spots.find(x=>x.id===r.spot),m=rooms.find(x=>x.id===r.room),k=r.kind==='spot'?'spot':r.kind==='photo'?'pic':'rev',v=revs.find(x=>x.id===r.target),p=pics.find(x=>x.id===r.target);
    return`<div class="rev"><b>${{spot:'Place',photo:'Photo',review:'Rating'}[r.kind]} at ${esc(s?.name||'a removed place')}</b><small>${esc([m&&roomName(m),r.hidden&&'hidden from everyone for now'].filter(Boolean).join(' · '))}</small>
<p class="labs whys">${r.reasons.map(x=>`<span${/nude|gore|poop/.test(x)?' class="hot"':''}>${esc(REASON[r.kind][x]||x)}</span>`).join('')}</p>${+r.people?`<small>Reported by ${r.people} ${r.people==1?'person':'people'}</small>`:''}
${p?(open1.has(p.id)&&!shut.has(p.id)?`<div class="${peek.has(p.id)?'':'fog'}">${frame(p.id,p.id)}</div>${peek.has(p.id)?'':`<button class="quiet" data-clear="${esc(p.id)}">Show it clearly</button>`}`:`<div class="ph off"><span>Photo not shown${r.reasons.some(x=>/nude|gore|poop/.test(x))?'. You can delete it without looking.':''}</span></div><button class="quiet" data-show="${esc(p.id)}">Show it blurred</button>`):''}
${v?`<div class="by" style="margin-top:8px">${who(v)}</div>${v.text?`<p>${esc(v.text)}</p>`:''}`:''}${p?`<div class="by" style="margin-top:8px">${who(p)}</div>`:''}
<div class="acts"><button class="go" data-keep="${esc(r.target)}">${r.hidden?'Put '+what+' back':'Keep '+what}</button>${ask(k,r.target,p?'Delete without looking':'Delete '+what,'Yes, delete it')}${(v||p)?.author&&!(v||p).mine&&(v||p).badge!=='admin'?ask('ban',(v||p).author,'Block this person','Yes, block them and remove everything they posted'):''}${m?`<button class="quiet" data-room="${esc(m.id)}">Go to this CR</button>`:s?`<button class="quiet" data-open="${esc(s.id)}">Go to this place</button>`:''}</div><small>${r.hidden?'Putting it back':'Keeping it'} closes the report.</small></div>`}).join(''):'<p>Nothing to check right now.</p>'}`;
}
async function openBans(done){
  try{S.bans=await store.bans();go('bans',{bans:S.bans});if(done)note(done)}catch(e){oops('bans',e);say('That list couldn’t be loaded. Check your internet and try again.')}
}
function bans(){return`<button data-act="back">Back to the list</button><h2 class="t">Blocked people</h2>${S.bans.length?S.bans.map(b=>`<div class="rev"><b>${esc(b.username)}</b><small>Blocked ${day(b.at)}</small><button data-unblock="${esc(b.username)}">Unblock</button></div>`).join('')+'<p><small>Unblocking lets them post again. It doesn’t bring back what was removed.</small></p>':'<p>You haven’t blocked anyone.</p>'}`}
function edit(){
  const e=S.ed;return`<form id="eform"><h2 class="t">${e.kind==='spot'?'Edit name':'Edit CR details'}</h2>${e.kind==='spot'?`<label class="f">Name of the place<input type="text" id="ename" maxlength="80" value="${esc(e.name)}"></label>`:placeIn('e',e.place)+typeIn('e',e.type)+layoutIn('e',e.type,e.layout,e.urinals)}
<div class="acts" style="margin:0"><button class="go" id="esave">Save</button><button type="button" data-act="undo">Cancel</button></div></form>`;
}
const placeIn=(p,place)=>`<label class="f">Where is the CR? (optional)<input type="text" id="${p}place" maxlength="140" value="${esc(place)}" placeholder="3rd floor, beside the food court"></label>`;
const typeIn=(p,type)=>`<fieldset><legend>Which CR did you use?</legend><div class="seg signs">${Object.entries(TYPE).map(([v,n])=>`<label><input type="radio" name="${p}type" id="${p}type-${v||'none'}" value="${v}"${type===v?' checked':''}>${sign(v,38)}<span>${n}</span></label>`).join('')}</div><div class="ends"><span>Men’s and women’s are separate? Pick only the one you used. The other can be added as its own CR.</span></div></fieldset>`;
const typeOf=d=>d.newRoom?d.type:rooms.find(x=>x.id===d.room)?.type;
const paperIn=d=>`<fieldset><legend>Where’s the tissue? (optional)</legend><div class="seg quickseg">${Object.entries(PAPER).slice(0,3).map(([v,n])=>`<label><input type="radio" name="paper" id="paper-${v}" value="${v}"${d.paper===+v?' checked':''}>${n}</label>`).join('')}</div></fieldset>`;
const refillIn=d=>`<fieldset id="refillbox"${d.kind==='tabo'?'':' hidden'}><legend>Where do you fill the tabo? (optional)</legend><div class="seg two quickseg">${Object.entries(REFILL).map(([v,n])=>`<label><input type="radio" name="refill" id="refill-${v}" value="${v}"${d.refill===+v?' checked':''}>${n}</label>`).join('')}</div></fieldset>`;
const gotIn=d=>`<fieldset id="pwdbox"${typeOf(d)==='PWD'?' hidden':''}><legend>Anything for PWDs? (optional)</legend><div class="tick has">${Object.entries(FORPWD).map(([k,n])=>`<label><input type="checkbox" name="forpwd" id="forpwd-${k}" value="${k}"${d.forpwd.includes(k)?' checked':''}>${n}</label>`).join('')}</div></fieldset><fieldset id="gotbox"><legend>Tap everything it has (optional)</legend><div class="tick has">${TICK.map(([k,n])=>`<label${asks(k,typeOf(d))?'':' hidden'}><input type="checkbox" name="has" id="has-${k}" value="${k}"${d.got.includes(k)?' checked':''}>${n}</label>`).join('')}<label><input type="checkbox" name="has" id="has-none" value="none"${d.got.includes('none')?' checked':''}>None of these</label></div></fieldset>`;
// Remembers "looked, but saw nothing" separately from "skipped it".
const gotFrom=has=>{if(!has)return[];const a=TICK.map(k=>k[0]).filter(k=>has[k]);return a.length?a:TICK.some(([k])=>has[k]===false)?['none']:[]};
const radios=(name,o,on)=>Object.entries(o).map(([v,n])=>`<label><input type="radio" name="${name}" id="${name}-${v||'none'}" value="${v}"${on===v?' checked':''}>${n}</label>`).join('');
const layoutIn=(p,type,layout,urinals,known)=>`${known?'':`<fieldset><legend>Private or shared? (optional)</legend><div class="seg">${radios(p+'layout',{...LAYOUT,private:'Private'},layout)}</div><div class="ends"><span>Private is one person at a time. Shared has several cubicles.</span></div></fieldset>`}
<fieldset id="ubox"${canUrinal(type,layout)?'':' hidden'}><legend>Are there urinals? (optional)</legend><div class="seg">${radios(p+'urinals',YESNO,urinals)}</div></fieldset>`;
function merge(){
  const g=S.mg,isSpot=g.kind==='spot',me0=isSpot?spots.find(x=>x.id===g.id):rooms.find(x=>x.id===g.id);if(!me0)return detail();
  const opts=isSpot?around(me0,1e7).filter(([s])=>s.id!==g.id).slice(0,12).map(([s,d])=>[s,s.name,d]):inSpot(me0.spot).filter(m=>m.id!==g.id).map(m=>[m,roomName(m)]);
  const to=opts.find(o=>o[0].id===g.to);
  if(to)return`<h2 class="t">Merge these?</h2><p>Everything in <b>${esc(isSpot?me0.name:roomName(me0))}</b> moves into <b>${esc(to[1])}</b>, then <b>${esc(isSpot?me0.name:roomName(me0))}</b> is removed. This can’t be undone.</p><p>If someone rated both, their newer rating is kept.</p><div class="acts"><button class="go" data-act="domerge">Merge them</button><button data-act="undo">Cancel</button></div>`;
  return`<h2 class="t">Merge into which ${isSpot?'place':'CR'}?</h2><p>Pick the one to keep.</p>${opts.map(([x,,d])=>isSpot?spotRow(x,'data-to',d).replace('from your pin','away'):roomRow(x,'data-to')).join('')}<div class="acts"><button data-act="undo">Cancel</button></div>`;
}
const MAIL='libang.app@gmail.com';
function settings(){
  const seg=(k,o,d)=>`<div class="seg">${Object.entries(o).map(([v,n])=>`<label><input type="radio" name="set-${k}" id="set-${k}-${v}" value="${v}"${pref(k,d)===v?' checked':''}>${n}</label>`).join('')}</div>`;
  return`<button data-act="back">Back to the list</button><h2 class="t" style="margin-top:12px">Settings</h2><form>
<fieldset><legend>Look</legend>${seg('theme',{auto:'Auto',light:'Light',dark:'Dark'},'auto')}<div class="ends"><span>Auto follows your device.</span></div></fieldset>
<fieldset><legend>Toilet photos</legend>${seg('photos',{ask:'Ask first',always:'Always show',never:'Never show'},'ask')}</fieldset></form>
<p><small>These are saved on this device only.</small></p>${user?.points==null?'':`<fieldset><legend>My rank beside my name</legend><div class="seg two">${[['yes','Show'],['no','Hide']].map(([v,n])=>`<label><input type="radio" name="showrank" id="showrank-${v}" value="${v}"${(v==='no')===!!user.hide_rank?' checked':''}>${n}</label>`).join('')}</div><div class="ends"><span>If it’s hidden, only you can see it, on your profile.</span></div></fieldset>`}${asApp()?'':'<h3>Use it like an app</h3><button data-act="installhelp">Put Libang on your home screen</button>'}
<h3>Something wrong, or an idea?</h3><p>Tell us what happened. A screenshot helps a lot.</p><div class="acts"><a href="mailto:${MAIL}?subject=${encodeURIComponent('Libang feedback')}&body=${encodeURIComponent('\n\n\n(So we can find the problem: Libang '+VERSION+', '+navigator.userAgent+')')}">Send feedback</a></div><p><small>No email app here? Write to ${MAIL}.</small></p>`;
}
/* putting Libang on the home screen */
const UA=navigator.userAgent,isIOS=/iPhone|iPad|iPod/.test(UA)||(/Macintosh/.test(UA)&&navigator.maxTouchPoints>1);
// Browsers inside chat apps can't install anything, and Google won't let people sign in there.
const chatApp=(UA.match(/Messenger|MessengerForiOS|FBAN|FBAV|Instagram|BytedanceWebview|musical_ly|TikTok|Viber|Line\//)||[])[0];
const insideName=!chatApp?'':/Mess/.test(chatApp)||/MessengerForiOS|Orca/.test(UA)?'Messenger':/FBA/.test(chatApp)?'Facebook':/Insta/.test(chatApp)?'Instagram':/Byte|musical|Tik/.test(chatApp)?'TikTok':/Viber/.test(chatApp)?'Viber':'another app';
const asApp=()=>matchMedia('(display-mode:standalone)').matches||navigator.standalone===true;
let offer=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();offer=e;if(S.view==='install')draw()});
addEventListener('appinstalled',()=>{offer=null;if(S.view==='install')draw();note('Libang is installed. Look for it with your other apps.')});
const gi=d=>`<svg class="gi" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${d}</g></svg>`;
const G={share:gi('<path d="M12 15V3m0 0L8 7m4-4 4 4M7 11H5v10h14V11h-2"/>'),dots:gi('<path stroke-width="4" d="M5 12h.01M12 12h.01M19 12h.01"/>'),vdots:gi('<path stroke-width="4" d="M12 5v.01M12 12v.01M12 19v.01"/>'),lines:gi('<path d="M4 7h16M4 12h16M4 17h16"/>'),down:gi('<path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/>'),page:gi('<path d="M4 7h16M4 12h16M4 17h10"/>'),more:gi('<path d="m5 9 7 7 7-7"/>'),plus:gi('<path d="M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM12 8v8m-4-4h8"/>')};
const HOW={
  iphone:['iPhone',[['Safari',[`Tap ${G.page} at the left of the address bar. On some iPhones it’s ${G.dots} instead.`,`Tap ${G.share} <b>Share</b>. Older iPhones show this button right away, so start here.`,`Tap ${G.more} <b>View More</b>, or scroll down if you don’t see it.`,`Tap ${G.plus} <b>Add to Home Screen</b>.`,'Leave <b>Open as Web App</b> on, then tap <b>Add</b>.']],
    ['Chrome',[`Tap ${G.share} in the address bar.`,`Tap ${G.more} <b>View More</b> or scroll down.`,`Tap ${G.plus} <b>Add to Home Screen</b>, then <b>Add</b>.`]]],'The app starts signed out, even if you’re signed in on Safari. Sign in once inside it.'],
  android:['Android',[['Chrome',[`Tap ${G.vdots} at the top right.`,'Tap <b>Add to Home screen</b>.','Tap <b>Install</b>.']],
    ['Brave',[`Tap ${G.vdots}.`,'Tap <b>Install and create shortcut</b>.','Tap <b>Install</b>.','Tap <b>Add to home screen</b>.']],
    ['Samsung Internet',[`Tap ${G.down} in the address bar, then <b>Install</b>.`,`No icon there? Tap ${G.lines} at the bottom right, then <b>Add page to</b>, then <b>Home screen</b>.`]],
    ['Other browsers',[`Open the menu and look for <b>Install</b>, <b>Add to Home screen</b> or <b>Add to</b>. This includes Huawei Browser, Opera and Firefox.`,'Not there? Open Libang in Chrome.']]],''],
  computer:['Computer',[['Chrome or Edge',[`Click ${G.down} <b>Install</b> at the right end of the address bar.`,'Click <b>Install</b> again to confirm.']],
    ['Safari on Mac',['In the menu bar, click <b>File</b>.','Click <b>Add to Dock</b>. This needs macOS Sonoma or newer.']],
    ['Opera or Firefox',['Bookmark Libang instead, or open it in Chrome or Edge to install it.']]],'Your phone is more accurate at finding where you are.'],
};
const outside=()=>chatApp?`<div class="card"><b>First, open Libang in ${isIOS?'Safari':'Chrome'}</b><p>You’re inside ${insideName} right now. ${S.view==='signin'?'Google doesn’t allow signing in from here.':'It can’t add apps to your phone.'} Tap its menu ${G.dots} and choose <b>Open in browser</b>, or copy the link and paste it in ${isIOS?'Safari':'Chrome'}.</p><div class="acts"><button data-act="copylink">Copy link</button></div></div>`:'';
// Opens on the steps for the browser they're using. Brave says it's Chrome, but has its own marker.
const myWay={iphone:()=>/CriOS/.test(UA)?1:0,android:()=>/SamsungBrowser/.test(UA)?2:/OPR|Opera|Firefox|HuaweiBrowser|EdgA|HarmonyOS|OpenHarmony/i.test(UA)?3:navigator.brave?1:0,computer:()=>/OPR|Firefox/.test(UA)?2:/Safari/.test(UA)&&!/Chrome|Chromium/.test(UA)?1:0};
function install(){
  const mine=isIOS?'iphone':/Android|HarmonyOS|OpenHarmony/i.test(UA)?'android':'computer',now=S.os||mine,[,ways,note]=HOW[now],at=S.way??(now===mine?myWay[mine]():0),steps=ways[at][1];
  if(asApp())return'<button data-act="back">Back to the list</button><h2 class="t">You’re all set</h2><p>You’re using Libang as an app already.</p>';
  return`<button data-act="back">Back to the list</button><h2 class="t">Put Libang on your home screen</h2><p>It opens full screen like an app. It’s free, takes almost no space, and updates by itself.</p>
${outside()}${offer?'<button class="go wide" data-act="install">Install Libang</button><p><small>Or follow the steps below.</small></p>':''}
<div class="seg os" role="group" aria-label="Your device">${Object.entries(HOW).map(([k,[n]])=>`<button data-os="${k}" aria-pressed="${k===now}">${n}</button>`).join('')}</div>
<h3>Which browser?</h3><div class="ways" role="group" aria-label="Your browser">${ways.map(([n],i)=>`<button data-way="${i}" aria-pressed="${i===at}">${n}</button>`).join('')}</div>
${steps.length>1?`<ol class="steps">${steps.map(x=>`<li><span>${x}</span></li>`).join('')}</ol>`:`<p>${steps[0]}</p>`}${note?`<p class="card">${note}</p>`:''}`;
}
// A delete button that asks once more before doing anything.
const ask=(kind,id,label,yes)=>S.sure===kind+id?`<span class="acts"><button class="bad" data-del="${kind}" data-id="${esc(id)}">${yes}</button><button data-act="keep">Cancel</button></span>`:`<button class="bad" data-sure="${esc(kind+id)}">${label}</button>`;
function signin(){return`<div class="empty"><h2>Sign in to add or rate</h2><p>Browsing stays open to everyone. You’ll pick a username next, so your real name never shows.</p>${outside()}
<div class="stack"><button class="go" data-with="google">Continue with Google</button><button class="go" data-with="github">Continue with GitHub</button><button data-act="cancel">Not now</button></div>
<p style="margin-top:16px"><small>We use your account only to sign you in, and other users never see your email. <a href="privacy.html">Privacy policy</a></small></p></div>`}
function account(){
  const p=S.prof,first=!user?.username,[k,c]=p.avatar.split('-');
  return`<form id="pform" novalidate><h2 style="font-size:24px">${first?'Pick a username':'Your account'}</h2>
<div class="head" id="prev" style="margin:0">${face(p.avatar,p.username,56)}<b>${esc(p.username||'Your username')}</b></div>
<label class="f">Username<input type="text" id="uname" maxlength="20" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off" value="${esc(p.username)}" placeholder="3 to 20 letters, numbers or _"></label>
${first?'<small>This shows on your ratings. You can still post any rating as anonymous.</small>':''}
<fieldset><legend>Avatar</legend><div class="pick">${Object.keys(PICS).map(x=>`<label title="${PICNAME[x]}"><input type="radio" name="pic" id="pic-${x}" value="${x}" aria-label="${PICNAME[x]}"${x===k?' checked':''}>${face(x+'-'+c,p.username,44)}</label>`).join('')}</div></fieldset>
<fieldset><legend>Color</legend><div class="pick">${TINT.map((t,i)=>`<label><input type="radio" name="tint" id="tint-${i}" value="${i}" aria-label="Color ${i+1}"${i==c?' checked':''}><span class="tint" style="background:${t}"></span></label>`).join('')}</div></fieldset>
<div class="acts" style="margin:0"><button class="go" id="psave">${first?'Continue':'Save changes'}</button>${first?'':'<button type="button" data-act="back">Back</button>'}</div></form>
<div class="acts" style="border-top:1px solid var(--line);padding-top:16px">${first?'<button data-act="signout">Sign out</button>':''}${first?'':ask('me','','Delete my account','Yes, delete my account and ratings')}</div>
${user?.admin?'<p>You’re an admin. You can edit, merge or delete anything from its page. Tap a username to manage Trusted.</p><div class="card"><b>Backups</b><p>'+(kept?(kept.saved_at?'Last download: '+day(kept.saved_at):'No download yet')+'<br>'+(+kept.copies?'Automatic copies: '+kept.copies+', newest '+day(kept.latest):'No automatic copies yet'):'')+'</p><div class="acts"><button data-act="backup">Download backup</button><label class="btn"><input type="file" id="zipfile" accept=".zip,application/zip">Put photos back</label></div></div><p><small>The download has every place, CR, rating, report and photo, but no emails. It shows who wrote anonymous ratings, so keep it private.</small></p>':''}`;
}
function place(){return`<h2 class="t">${S.mv?'Move '+esc(spots.find(x=>x.id===S.mv)?.name):'Put the pin on the CR'}</h2><p style="margin:0 0 12px">Move the map under the pin, or let your phone find you.</p>
<button class="go" data-act="mine" style="width:100%">Use my location</button><p id="acc" style="margin:4px 0 12px"><small>Best when you’re standing at the CR.</small></p>
<div id="names"></div>
<div class="acts"><button class="go" data-act="here">${S.mv?'Move pin here':'Use this spot'}</button><button data-act="cancel">Cancel</button></div>${S.mv?'':'<p class="keep"><button data-act="keepspot">Save it for later</button><small>In a hurry? Only you will see it, on this device.</small></p>'}
${map.getCenter().distanceTo(HOME)>60000?'':`<h3>Jump to an area</h3><div class="chips">${MARKS.map((m,i)=>`<button data-go="${i}">${esc(m[0])}</button>`).join('')}</div>`}
<label class="f" style="margin-top:18px">Or paste coordinates from Google Maps<input type="text" id="xy" inputmode="text" autocomplete="off" placeholder="10.3178, 123.9050"></label>
<small>In Google Maps, press and hold on the building to see its coordinates.</small>`}
const DROP='<svg width="52" height="62" viewBox="0 0 40 48" aria-hidden="true"><path d="M20 2C27 12 37 20 37 30a17 17 0 0 1-34 0C3 20 13 12 20 2z"/></svg>';
// Only offered when it would change something.
const nearBox=(d,s)=>user?.points==null||d.near||(s?wasAt(s.id)||closeTo(s):false)||!s?'':`<div class="card" id="nearbox"><b>Are you there now?</b><p>Ratings you make there count for your rank.</p><div class="acts"><button type="button" data-here="${esc(s.id)}">Yes, check my location</button></div></div>`;
// Shows or hides questions gently: the old one fades away, the rest glides to its new place, and the new one fades in.
function swap(list,also){
  list=list.filter(([el,on])=>el&&(el.hidden||!!el.bye)===on);const box=list[0]?.[0].parentElement;
  if(!list.length||still.matches||!box.animate||!box.offsetHeight){for(const[el,on]of list)el.hidden=!on;also?.();return}
  const kids=()=>[...box.children].filter(k=>!k.hidden&&!k.bye),top=k=>k.getBoundingClientRect().top,was=new Map(kids().map(k=>[k,top(k)])),x=box.closest('#extras'),h=x?.offsetHeight;
  const go={duration:320,easing:'cubic-bezier(.25,.8,.3,1)'},fresh1=[];
  for(const k of box.children){k.move?.cancel();k.move=null}
  for(const[el,on]of list){
    if(on){el.bye?.cancel();el.bye=null;el.style.cssText='';el.hidden=false;fresh1.push(el);continue}
    const y=el.offsetTop,w=el.offsetWidth,l=el.offsetLeft;el.gone=[y,l,w];
  }
  for(const[el,on]of list)if(!on){
    const[y,l,w]=el.gone;el.style.cssText=`position:absolute;top:${y}px;left:${l}px;width:${w}px;pointer-events:none`;
    const f=el.bye=el.animate([{opacity:1},{opacity:0}],{duration:110,easing:'ease-out',fill:'forwards'});f.onfinish=()=>{if(el.bye!==f)return;el.hidden=true;el.bye=null;f.cancel();el.style.cssText=''};
  }
  also?.();
  for(const k of kids()){
    if(fresh1.includes(k)){k.move=k.animate([{opacity:0,transform:'translateY(-8px)'},{opacity:1,transform:'none'}],{duration:240,delay:90,easing:'ease-out',fill:'backwards'});continue}
    const d=(was.get(k)??top(k))-top(k);if(Math.abs(d)>.5)k.move=k.animate([{transform:`translateY(${d}px)`},{transform:'none'}],go);
  }
  if(x&&x.offsetHeight!==h)x.animate([{height:h+'px'},{height:x.offsetHeight+'px'}],go);
}
// The questions people can skip are rolled up at first, and unroll like a sheet of paper. It only stays open for the rating it was opened in.
let unrolled=null;
// Phones throw away a tap if the page is still gliding or the finger slips a little, so this heading listens for the finger itself.
let press=null,fed=-1e9,glideAt={y:0,t:0,v:0,was:0};
$('panel').addEventListener('scroll',()=>{const y=$('panel').scrollTop,t=performance.now();const v=Math.abs(y-glideAt.y)/Math.max(1,t-glideAt.t);glideAt={y,t,v,was:t-glideAt.t<100?glideAt.v:0}},{passive:true});
document.addEventListener('touchstart',e=>{
  const b=e.touches.length===1&&e.target.closest?.('button.extras'),f=e.touches[0];
  // Still moving fast means they only meant to stop it. The sheet's own opening and closing also moves the page, so that doesn't count.
  const n=performance.now(),gliding=n-fed>700&&n-glideAt.t<100&&Math.min(glideAt.v,glideAt.was)>.5;
  press=b&&!gliding?{b,x:f.clientX,y:f.clientY,t:performance.now()}:null;
},{passive:true});
document.addEventListener('touchmove',e=>{const f=e.touches[0];if(press&&Math.hypot(f.clientX-press.x,f.clientY-press.y)>14)press=null},{passive:true});
document.addEventListener('touchcancel',()=>{press=null},{passive:true});
document.addEventListener('touchend',e=>{
  const w=press;press=null;if(!w||!w.b.isConnected||performance.now()-w.t>800)return;
  if(e.cancelable)e.preventDefault();fed=performance.now();
  if(document.activeElement?.matches('input,textarea'))document.activeElement.blur();
  extras(w.b.getAttribute('aria-expanded')!=='true');
},{passive:false});
function extras(on){
  const x=$('extras'),b=document.querySelector('button.extras'),c=x.querySelector('.curl'),from=x.hidden?0:x.offsetHeight;unrolled=on?S.draft:null;
  for(const e of[x,c])e.getAnimations?.().forEach(a=>a.cancel());b.setAttribute('aria-expanded',on);
  if(still.matches||!x.animate){x.hidden=!on;return}
  x.hidden=false;const o={duration:on?460:300,easing:'cubic-bezier(.35,.6,.25,1)'},full=x.offsetHeight;
  x.animate([{height:from+'px'},{height:(on?full:0)+'px'}],o).onfinish=()=>{x.hidden=!on};
  // The rolled part gets thinner as the sheet comes out, and thicker as it goes back.
  const thick={height:'34px',opacity:1},thin={height:'10px',opacity:0};c.animate(on?[thick,{height:'18px',opacity:1,offset:.75},thin]:[thin,{height:'20px',opacity:1,offset:.2},thick],o);
}
function form(){
  const d=S.draft,opt=(k,o)=>Object.entries(o).map(([v,n])=>`<label><input type="radio" name="${k}" id="${k}-${v}" value="${v}"${d[k]===v?' checked':''}>${n}</label>`).join('');
  const m=rooms.find(x=>x.id===d.room),s=spots.find(x=>x.id===d.spot),open1=unrolled===d;
  return`<form id="form" novalidate><h2 class="t">${d.isNew?'Rate the new place':'Rate '+esc(s?.name)}</h2>
${d.isNew?`<label class="f">Name of the place<input type="text" id="name" maxlength="80" value="${esc(d.name)}" placeholder="Mall, café or building"></label>`:''}
${d.newRoom?placeIn('',d.place)+typeIn('',d.type):`<p class="card">${esc([roomName(m),...labels(m)].join(' · '))}</p>`}
<fieldset><legend>What do you wash with?</legend><div class="seg two">${opt('kind',KIND)}</div><div class="ends"><span>A bidet hose hangs beside the toilet and you hold the sprayer. Built in means it sprays from the seat or bowl.</span></div></fieldset>
${refillIn(d)}
${RATE.map(([k,n,lo,hi])=>`<fieldset data-r="${k}"${k!=='clean'&&d.kind&&!hosed(d.kind)?' hidden':''}><legend>${n}</legend><div class="seg drops">${[1,2,3,4,5].map(i=>`<label><input type="radio" name="${k}" id="${k}-${i}" value="${i}"${d[k]===i?' checked':''}>${DROP}<span>${i}</span></label>`).join('')}</div><div class="ends"><span>${lo}</span><span>${hi}</span></div></fieldset>`).join('')}
${paperIn(d)}
<div class="roll"><button type="button" class="extras" data-act="extras" aria-expanded="${open1}" aria-controls="extras"><span><b>Add more details</b><small>Optional, but it really helps the next person.</small></span><svg width="20" height="20" viewBox="0 0 16 16" aria-hidden="true"><path d="m3 6 5 5 5-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
<div id="extras"${open1?'':' hidden'}><div class="sheet">${d.newRoom||!m?.layout?layoutIn('',d.newRoom?d.type:m?.type,d.layout,d.urinals):canUrinal(m.type,m.layout)&&m.urinals==null?layoutIn('',m.type,m.layout,d.urinals,true):''}
${QUICK.map(([k,q,,o])=>`<fieldset><legend>${q} (optional)</legend><div class="seg quickseg">${[5,3,1].map(v=>`<label><input type="radio" name="${k}" id="${k}-${v}" value="${v}"${d[k]===v?' checked':''}>${o[v]}</label>`).join('')}</div></fieldset>`).join('')}
${gotIn(d)}
<label class="f">Who can use it?<select id="access">${Object.entries(ACCESS).map(([v,n])=>`<option value="${v}"${d.access===v?' selected':''}>${n}</option>`).join('')}</select></label>
<label class="f" id="feebox"${d.access==='paid'?'':' hidden'}>Fee in pesos<input type="number" id="fee" min="0" max="999" inputmode="numeric" value="${esc(d.fee)}"></label>
<label class="f">Comment (optional)<textarea id="text" rows="3" maxlength="400">${esc(d.text)}</textarea></label></div><i class="curl"></i></div></div>
${nearBox(d,s)}<fieldset><legend>Post as</legend>${postAs(d.anon)}<div class="ends"><span>Anonymous ratings show a random nickname and don’t count for your rank. Only the app’s admin can see who posted them.</span></div></fieldset>
<div class="acts" style="margin:0"><button class="go" id="save">Save rating</button><button type="button" data-act="cancel">Cancel</button></div></form>`;
}
/* who's here: checking takes a moment, so show the face from last time instead of "Sign in" */
let account0='checking',waiting=null;
const signedBefore=()=>{try{return Object.keys(localStorage).some(k=>/^sb-.+-auth-token$/.test(k))}catch{return false}};
const lastFace=()=>{try{return JSON.parse(pref('me','null'))}catch{return null}};
function meButton(){
  const b=$('me'),hold=account0!=='ready'&&signedBefore(),who=user?.username?user:hold?lastFace():null;
  b.innerHTML=who?face(who.avatar,who.username,34)+(reps.length?'<i class="dot"></i>':''):hold?'<i class="blank"></i>':G.lines;
  b.className=who||hold?'pic':'pic bare';b.setAttribute('aria-label',reps.length&&who?'Menu, new reports':'Menu');if($('menu').open)menuBody();
}
// True if it's too early to say whether they're signed in. What they tapped is remembered and carried out after.
function tooSoon(then){
  if(user||account0==='ready'||!signedBefore())return false;
  if(account0==='checking'){waiting=then;say('One moment, getting your account…')}else say('Your account couldn’t be reached. Check your internet and reload.');
  return true;
}
/* the menu behind your avatar, so nothing useful sits under a long list */
function menuBody(){
  const it=(act,t)=>`<button data-act="${act}">${t}</button>`,me1=user?.username,late=!user&&account0!=='ready'&&signedBefore();
  $('menubody').innerHTML=(me1?`<button class="self" data-user="${esc(me1)}">${face(user.avatar,me1,40)}<span><b>${esc(me1)}</b><small>My profile</small></span></button>${it('editme','Edit account')}${user.admin?it('reports',`Reports (${reps.length})${reps.length?'<i class="dot"></i>':''}`)+it('bans','Blocked people'):''}`
    :late?`<p>${account0==='checking'?'One moment, getting your account…':'Your account couldn’t be reached. Check your internet and reload.'}</p>`:'<button class="go" data-act="signin">Sign in</button>')
    +'<hr>'+it('sharesite','Share Libang')+(asApp()?'':it('installhelp','Get the app'))+it('settings','Settings')+(user?.admin?it('debug','Copy debug info'):'')+(me1?it('signout','Sign out'):'')
    +`<div class="foot"><small id="ver">Version ${VERSION}</small><a href="privacy.html">Privacy</a><a href="credits.html">Credits</a></div>`;
}
// Goes back into your avatar, the same way it came out. It closes at once,
// and what shrinks after that is only for show, so taps go right through it.
let leaving=null;
// Dims the page itself instead of using a real pop-up. Safari darkens the clock and address bar along with those, and is slow to undo it.
const dim=on=>{$('dim').hidden=!on;document.querySelector('main').inert=on};
const offMenu=()=>{$('menu').close();dim(false)};
function shutMenu(){
  const d=$('menu'),m=$('menubody');if(!d.open||leaving)return;
  if(still.matches)return offMenu();
  const q=$('me').getBoundingClientRect(),r=m.getBoundingClientRect(),mid=(a,b)=>(a+b)/2;
  // Lands right on top of your avatar.
  const end=`translate(${(mid(q.left,q.right)-mid(r.left,r.right))*.1}px,${(mid(q.top,q.bottom)-mid(r.top,r.bottom))*.1}px) scale(.1)`;
  const moves=[];leaving=()=>{leaving=null;d.close();d.classList.remove('out');moves.forEach(x=>x.cancel())};
  d.classList.add('out');offMenu();d.show();document.activeElement?.blur();track();
  // The words go first, so the box stays solid while it shrinks instead of turning into tiny text over the map.
  moves.push(...[...m.children].map(x=>x.animate([{opacity:1},{opacity:0}],{duration:70,fill:'forwards'})));
  const a=m.animate([{opacity:1,transform:'none'},{opacity:1,offset:.9},{opacity:0,transform:end}],{duration:300,easing:'cubic-bezier(.35,.15,.25,1)',fill:'forwards'});
  moves.push(a);a.onfinish=()=>{leaving?.();pop($('me'),0,1.12)};
}
function menu(){
  leaving?.();
  const d=$('menu'),r=$('me').getBoundingClientRect();menuBody();
  d.style.top=r.bottom+10+'px';d.style.left=Math.max(12,r.right-Math.min(300,innerWidth-24))+'px';const m=$('menubody');m.style.maxHeight=innerHeight-r.bottom-24+'px';
  m.style.transformOrigin=`${r.left+r.width/2-parseFloat(d.style.left)}px ${-10-r.height/2}px`;
  dim(true);d.show();m.scrollTop=0;track();
  if(!still.matches)m.animate([{opacity:0,transform:'scale(.06)'},{opacity:1,offset:.3},{opacity:1,transform:'none'}],{duration:320,easing:'cubic-bezier(.2,1.25,.4,1)'});
  // Have your profile ready by the time it's tapped.
  if(user?.username)getUser(user.username).catch(()=>{});
}
function draw(){
  const v=S.view;document.body.dataset.view=v;document.body.classList.toggle('placing',v==='place');document.body.classList.toggle('rating',!['list','detail','room','place'].includes(v));
  $('tools').hidden=v!=='list'||!spots.length;$('add').hidden=!['list','detail','room'].includes(v);$('me').hidden=$('add').hidden;meButton();$('aim').toggleAttribute('hidden',v!=='place');$('where').hidden=true;$('find').hidden=v==='place';$('sos').hidden=v!=='list'||!spots.length;$('sosman').innerHTML=sign(who0()==='any'?'Men':who0(),24);
  chips();$('body').innerHTML=(v==='list'&&ready?top1():'')+{list,detail,room,place,pick,same,home,hours,form,person,photo,report,reports,bans,edit,merge,settings,install,signin,account}[v]();drawPins();drawLaters();
  // The way back sits beside the handle, outside the part that scrolls.
  const old=$('body').firstElementChild,up=$('up'),has=old?.matches('button')&&/^Back/.test(old.textContent);
  for(const x of Object.keys(up.dataset))delete up.dataset[x];
  up.hidden=!has;if(has){Object.assign(up.dataset,old.dataset);up.setAttribute('aria-label',old.textContent);old.remove()}
  document.querySelectorAll('[data-load]').forEach(x=>eye.observe(x));spotName();
}
const go=(v,o)=>{settle();if(v!=='photo')dropPic();S={...S,sure:null,tools:false,...o,view:v};if(o?.draft)started=JSON.stringify(o.draft);say('');draw();$('panel').scrollTop=0;enter();track();if(v==='detail'||v==='room')lookNear()};
/* The phone's own Back button. The browser keeps one step for each level: list, place, CR, and anything opened on top. */
let base={v:'list'},deep=history.state?.d||0,moving1=false,queued=false,started='',warned=0;
const levels=()=>{const a=[{v:'list'}];if(base.v!=='list')a.push({v:'detail',id:base.id});if(base.v==='room')a.push({v:'room',id:base.id,room:base.room});if(!['list','detail','room'].includes(S.view))a.push({v:'other'});else if($('now').open||$('ranks').open||$('menu').open&&!leaving)a.push({v:'other'});return a};
const linkTo=x=>location.pathname+location.search+(x?.v==='detail'?'#place='+x.id:x?.v==='room'?'#cr='+x.room:'');
function track(){
  if(['list','detail','room'].includes(S.view))base={v:S.view,id:S.id,room:S.room};
  // Several screens can change in one go, so only write down where it ends up.
  if(!queued){queued=true;setTimeout(()=>{queued=false;record()})}
}
function record(){
  if(!ready||moving1)return;const a=levels(),top=a.length-1,url=i=>linkTo(a[i].v==='other'?a[i-1]:a[i]);
  if(top<deep){moving1=true;return history.go(top-deep)}
  history.replaceState({...a[Math.min(deep,top)],d:deep},'',url(deep));
  while(deep<top){deep++;history.pushState({...a[deep],d:deep},'',url(deep))}
}
const unsaved=()=>['form','same','home'].includes(S.view)&&S.draft&&JSON.stringify(S.draft)!==started;
addEventListener('popstate',e=>{
  if(!e.state&&followLink())return;
  deep=e.state?.d||0;if(moving1){moving1=false;return record()}
  if($('big').open){$('big').close();return record()}
  if($('menu').open&&!leaving)return shutMenu();
  if($('ranks').open)return $('ranks').close();
  if($('now').open)return $('now').close();
  if(busy)return record();
  if(unsaved()&&Date.now()-warned>8000){warned=Date.now();say('Your rating isn’t saved yet. Go back again to leave without saving.');return record()}
  warned=0;const x=e.state||{};
  if(x.v==='room'&&rooms.some(m=>m.id===x.room))openRoom(x.room);else if(x.v==='detail'&&spots.some(s=>s.id===x.id))open(x.id);else go('list',{id:null,room:null,draft:null});
});
// Opens a shared link like #place=… and leaves the list underneath it.
function followLink(){
  const m=location.hash.match(/^#(place|cr)=([0-9a-f-]{36})$/i);if(!m)return false;
  if(!history.state?.d){deep=0;history.replaceState({v:'list',d:0},'',location.pathname+location.search)}
  const id=m[2].toLowerCase(),there=m[1]==='cr'?rooms.some(x=>x.id===id):spots.some(x=>x.id===id);
  if(there)m[1]==='cr'?openRoom(id):open(id);else if(spots.length){go('list',{id:null,room:null});say('That place isn’t on Libang anymore.')}
  return true;
}
/* the emergency button */
let hurry=[],turn=0,ask1=0;
const G_MAPS='https://www.google.com/maps/';
// One CR per place, nearest first, and closed ones last. Ones you may not get into, or that people rate badly, count as farther away.
function options(at){
  return spots.map(s=>{
    const d=L.latLng(at).distanceTo([s.lat,s.lng]),fit=inSpot(s.id).filter(m=>suits(m.type)).map(m=>{const t=stat(m);return{s,m,t,d,cost:(d+150)*(t.access==='customer'?1.5:t.access==='paid'?1.2:1)*(t.jammed||t.score!=null&&t.score<2.5?2.5:1)}});
    return fit.sort((a,b)=>a.cost-b.cost||(b.t.score??0)-(a.t.score??0))[0];
  }).filter(Boolean).sort((a,b)=>(openNow(a.s)===false)-(openNow(b.s)===false)||a.cost-b.cost);
}
const dancer=()=>`<div class="dancer">${sign(who0()==='Women'?'Women':who0()==='All-gender'?'All-gender':'Men',120)}<i></i><i></i><i></i></div>`;
function nowShow(html,busy){const d=$('now');$('nowbody').innerHTML=html;d.classList.toggle('busy',!!busy);if(!d.open){d.showModal();track()}}
const elsewhere=`<a class="btn" href="${G_MAPS}search/?api=1&query=${encodeURIComponent('public restroom')}" target="_blank" rel="noopener">Search Google Maps</a>`;
function emergency(){
  navigator.vibrate?.(60);turn=0;const id=++ask1;
  if(me&&Date.now()-(me.t||0)<120000)return found1(me);
  nowShow(`${dancer()}<h2>Hold it…</h2><p>Finding the closest CR.</p>`,true);
  if(!navigator.geolocation)return lost1();
  // A quick, rough position is enough to pick the nearest one.
  navigator.geolocation.getCurrentPosition(p=>{
    const at=gotFix(p);
    if(id===ask1&&$('now').open)found1(at);
  },e=>{oops('emergency',e);if(id===ask1&&$('now').open)lost1(e.code===1)},{enableHighAccuracy:false,timeout:12000,maximumAge:120000});
}
function lost1(blocked){nowShow(`${dancer()}<h2>We can’t find you!</h2><p>${blocked?'Location is blocked for Libang. Allow it in your browser’s settings, then try again.':'Your phone didn’t share your location in time.'}</p><div class="stack"><button class="go" data-act="emergency">Try again</button>${elsewhere}</div>`)}
function found1(at){hurry=options(at);nowPick()}
// Says why it picked this one, mostly when somewhere nearer was skipped for being closed.
function whyThis({s,d}){
  if(turn||openNow(s)===false)return'';
  const near=hurry.filter(x=>x.d<d&&openNow(x.s)===false).sort((a,b)=>a.d-b.d)[0],only=openNow(s)&&hurry.length>1&&hurry.every(x=>x.s===s||openNow(x.s)===false),out=[];
  if(only)out.push('<b>This is the only one on Libang that’s open right now.</b>');else if(near&&openNow(s))out.push('<b>This is the best one that’s open right now.</b>');else if(!near&&d>1500)out.push('That’s the closest one on Libang so far.');
  if(near)out.push(`${esc(near.s.name)} is closer, but it’s closed.`);
  if(d>1500)out.push('A gas station or fast food place may be nearer.');
  return out.length?`<p>${out.join(' ')}</p>`:'';
}
function nowPick(){
  const o=hurry[turn];
  if(!o)return nowShow(`${dancer()}<h2>Nothing here yet!</h2><p>Nobody has added a CR${who0()==='any'?'':' for your filter'} yet.</p><div class="stack">${elsewhere}</div>`);
  const{s,m,t,d}=o,walk=Math.max(1,Math.round(d*1.3/80)),shut=openNow(s)===false,title=shut?'This one’s closed':d<150?'You can make it!':d<800?'Speed walk. Go!':d<3000?'Hold it. Get a ride?':'Uh oh. Hold it!';
  nowShow(`${dancer()}<h2>${title}</h2>
<div class="card near">${badge(t)}<div><b>${esc(s.name)}</b><small>${sign(m.type,16)}${esc(roomName(m))}</small><small>${dry(t)}${esc([far(d).replace(' away',''),d<3000&&'about '+walk+' min walk',ACCESS[t.access],shut?'Closed now':holiday(s)&&s.closes!==1440?'':openNow(s)&&'Open now'].filter(Boolean).join(' · '))}</small></div></div>
${shut?`<p>It ${holiday(s)?'usually ':''}opens at ${hm(s.opens)}${holiday(s)?', but holiday hours may be different':''}.</p>`:holiday(s)&&s.opens!=null&&!(s.opens===0&&s.closes===1440)?'<p><b>It’s a holiday,</b> so it may close early.</p>':''}
${tips(t)}
${whyThis(o)}
<div class="stack"><a class="btn${shut?'':' go'}" href="${G_MAPS}dir/?api=1&destination=${+s.lat},${+s.lng}${d<1500?'&travelmode=walking':''}" target="_blank" rel="noopener" data-went="${esc(s.id)}">${shut?'Go there anyway':'Take me there!'}</a>${d>1500?elsewhere:''}${hurry.length>1?`<button data-act="nownext">${turn+1<hurry.length?'Show another one':'Back to the first one'}</button>`:''}<button class="quiet" data-nowopen="${esc(s.id)}">See details</button></div>`);
}
$('ranks').addEventListener('close',()=>track());
$('menu').addEventListener('close',()=>track());
addEventListener('keydown',e=>{if(e.key==='Escape')shutMenu()});
$('dim').addEventListener('click',shutMenu);
addEventListener('resize',()=>$('menu').open&&!leaving&&offMenu());
$('ranks').addEventListener('click',e=>{if(e.target===$('ranks'))$('ranks').close()});
$('now').addEventListener('close',()=>{ask1++;track();if(S.view==='list')fresh()});
async function share(){
  const room=S.view==='room'&&rooms.find(m=>m.id===S.room),s=spots.find(x=>x.id===S.id);if(!s)return;
  const t=room?stat(room):sum(s),url=location.origin+location.pathname+(room?'#cr='+room.id:'#place='+s.id),text=(room?roomName(room)+' at ':'')+s.name+(t.score==null?'':', '+num(t.score)+' out of 5')+' on Libang';
  send(s.name,text,url,'this '+(room?'CR.':'place.'));
}
// Phones get their own share menu. Computers copy the link.
async function send(title,text,url,what){
  if(navigator.share&&matchMedia('(pointer:coarse)').matches)try{return await navigator.share({title,text,url})}catch(e){if(e.name==='AbortError')return}
  try{await navigator.clipboard.writeText(url);note('Link copied. Paste it anywhere to share '+what)}catch{say(url)}
}
const shareSite=()=>send('Libang','Find a good CR near you, and rate the ones you know','https://wirelesscheese.github.io/Bidet-Cebu/','Libang.');
function open(id){if(sheet==='peek')setSheet('half');const s=spots.find(x=>x.id===id);go('detail',{id,room:null});if(s)glide([s.lat,s.lng],Math.max(gliding?gliding[1]:map.getZoom(),14))}
// A place with a single CR shows it on the place's own page.
function openRoom(id){const m=rooms.find(x=>x.id===id);if(!m)return go('list',{id:null});open(m.spot);if(inSpot(m.spot).length>1)go('room',{room:id})}
const undo=()=>S.room?openRoom(S.room):S.id?open(S.id):go('list',{id:null});
// Adding and rating need an account. Remember what they wanted, since signing in leaves the page.
function gate(want){
  if(user?.username)return true;
  try{sessionStorage.setItem('want',JSON.stringify(want))}catch{}
  if(tooSoon(()=>user?.username?resume():user?setup():go('signin')))return false;
  user?setup():go('signin');return false;
}
const setup=()=>go('account',{prof:{username:user?.username||'',avatar:user?.avatar||'initial-0'}});
function resume(){
  let w=null;try{w=JSON.parse(sessionStorage.getItem('want'));sessionStorage.removeItem('want')}catch{}
  if(w?.act==='add')add();
  else if(w?.act==='later')laters().some(x=>x.id===w.id)?finish(w.id):go('list',{id:null,room:null});
  else if(w?.act==='rate'&&rooms.some(m=>m.id===w.id))rate(w.id);
  else if(w?.act==='newroom'&&spots.some(s=>s.id===w.id)){open(w.id);newroom()}
  else if(w?.act==='open'&&rooms.some(m=>m.id===w.id))openRoom(w.id);
  else if(w?.act==='open'&&spots.some(s=>s.id===w.id))open(w.id);
  else go('list',{id:null,room:null});
}
const add=()=>{if(gate({act:'add'})){best=picked=null;go('place',{id:null,room:null,draft:null,mv:null});showNames();findNames();
  // Find them straight away if they've already allowed it.
  if(watch!=null)locate();else navigator.permissions?.query({name:'geolocation'}).then(p=>{if(p.state==='granted'&&S.view==='place')locate()}).catch(()=>{})}};
function rate(id){
  if(!gate({act:'rate',id}))return;const m=rooms.find(x=>x.id===id),r=revs.find(x=>x.room===id&&x.mine);
  go('form',{id:m.spot,room:id,draft:{...blank,...r,got:gotFrom(r?.has),paper:paperOf(r?.has)<4?paperOf(r?.has):null,forpwd:pwdFrom(r?.has),refill:refillOf(r?.has),had:r?.has??null,fee:r?.fee??'',room:id,spot:m.spot}});quietCheck(m.spot);
}
const newroom=()=>{const id=S.id;if(gate({act:'newroom',id}))go('form',{room:null,draft:{...blank,spot:id,newRoom:true}}),quietCheck(id)};
const addPhoto=id=>{if(gate({act:'open',id})){getJudge().catch(()=>{});getFinder().catch(()=>{});allowed().then(ok=>ok&&askWhere()).catch(()=>{});go('photo',{id:rooms.find(m=>m.id===id).spot,room:id,after:false})}};
const blank={name:'',place:'',type:null,layout:'',urinals:'',kind:'',pressure:null,clean:null,cond:null,flush:null,sink:null,paper:null,refill:null,forpwd:[],had:null,access:'free',fee:'',text:'',anon:false,got:[]};
function why(e){
  const m=String(e?.message||e);
  if(/fetch|network|load failed|timed? ?out|abort/i.test(m))return'That didn’t save. Check your internet and try again.';
  if(/SIGN_IN|JWT|NO_USERNAME/.test(m))return'You’ve been signed out. Open the site in a new tab, sign in, then come back and save.';
  if(/BLOCKED/.test(m))return'This account can’t post on Libang anymore.';
  if(/BAD_WORD/.test(m))return'That name has a word that isn’t allowed. Try a different one.';
  if(/TOO_FAR/.test(m))return'You can move a pin up to 300 m. For anything farther, report the place and an admin will fix it.';
  if(/USERNAME_TAKEN/.test(m))return'That username is taken. Try another one.';
  if(/SAME_PHOTO/.test(m))return'That photo is already on Libang. Take a new one of this CR instead.';
  if(/TOO_MANY/.test(m))return'You’ve added a lot today. Try again tomorrow.';
  if(/SAME_CR/.test(m))return'That CR is already listed here. An admin can merge the two.';
  if(/decode|too big|source image/i.test(m))return'That photo couldn’t be read. Try a different one.';
  if(/NOT_ALLOWED/.test(m))return'You can’t change that. Someone else may have added to it since.';
  return'That didn’t save: '+m+'.';
}
async function save(){
  const d=S.draft;if(busy)return;
  if(d.newRoom&&d.type==null){say('Choose which CR it is. “Not sure” is fine.');return}
  if(d.isNew&&!d.name.trim()){say('Give the place a name so others can find it.');return}
  if(!d.kind){say('Choose what you wash with there.');return}
  const miss=RATE.find(([k])=>(k==='clean'||hosed(d.kind))&&!d[k]);if(miss){say('Add a score for '+miss[1].toLowerCase()+'.');return}
  const fee=String(d.fee??'').trim();
  if(d.access==='paid'&&fee&&!(/^\d+$/.test(fee)&&+fee<=999)){if($('extras')?.hidden)extras(true);say('The fee must be a whole number from 0 to 999 pesos.');return}
  if(d.isNew&&!d.public&&homey(d.name))return go('home');
  if(d.isNew&&!d.differs&&twins(d).length)return go('same');
  busy=true;let b=$('save');if(b){b.disabled=true;b.classList.add('wait');b.textContent='Saving'}
  // Keep the same ids if a save has to be tried again.
  if(d.isNew)d.spot=d.newSpot??=newId();
  if(d.newRoom)d.room??=newId();
  const r={room:d.room,kind:d.kind,clean:d.clean,pressure:null,cond:null,flush:d.flush||null,sink:d.sink||null,fee:null,access:d.access,text:d.text.trim(),anon:!!d.anon};
  if(hosed(d.kind)){r.pressure=d.pressure;r.cond=d.cond}
  if(d.access==='paid'&&+d.fee>0)r.fee=+d.fee;
  const asked=TICK.map(k=>k[0]).filter(k=>asks(k,typeOf(d))),saw=asked.filter(k=>d.got.includes(k));
  r.has=saw.length||d.got.includes('none')?Object.fromEntries(asked.map(k=>[k,saw.includes(k)])):null;
  // Skipping it keeps an older answer, unless it was a clear one that they just turned off.
  const tis=d.paper?{tissue:d.paper===1,tissueout:d.paper===2}:paperOf(d.had)>3?{tissue:d.had.tissue}:null;
  const fil=d.kind==='tabo'&&d.refill?{tabofill:d.refill===1}:null;
  const pw=typeOf(d)==='PWD'?null:d.forpwd.length?{pwd:d.forpwd.includes('pwd'),pwdcr:d.forpwd.includes('pwdcr')}:null;
  if(tis||pw||fil)r.has={...r.has,...tis,...pw,...fil};
  for(const k of['soap','lock'])r[k]=saw.includes(k);r.pwd=!!pw?.pwd;r.tissue=!!tis?.tissue;
  const at0=d.isNew?d:spots.find(x=>x.id===d.spot);r.near=!!(d.near||(at0&&(closeTo(at0)||wasAt(at0.id))));const had=user?.points;
  r.layout=d.layout||'';r.urinals=bool(d.urinals);
  try{
    const id=await store.saveRating(r,d.newRoom?{spot:d.spot,place:(d.place||'').trim(),type:d.type}:null,d.isNew?{id:d.spot,name:d.name.trim(),area:d.area??=await lookUp(d.lat,d.lng),lat:d.lat,lng:d.lng}:null);
    if(d.later)write1('spots',laters().filter(x=>x.id!==d.later));
    if(read1('went')[0]?.spot===d.spot)write1('went',[]);
    if(r.near&&d.spot)addVisit(d.spot,true);
    await refresh();
    S.draft=null;S.q='';$('q').value='';S.fil=[];busy=false;openRoom(id);splash();
    map.invalidateSize();const s=spots.find(x=>x.id===S.id);if(s)glide([s.lat,s.lng],14);
    const askHours=d.isNew&&s&&s.opens===null;
    if(askHours)go('hours',{id:s.id,room:id,hr:hoursOf(s,true)});
    else if(!pics.some(p=>p.room===id&&p.mine)){const back=S.id;go('photo',{id:back,room:id,after:true})}
    await rankUp(true);if(!r.anon&&!r.near&&had!=null&&user?.points===had&&!revs.some(x=>x.mine&&x.room===id&&+x.vouches))note('Saved. It counts for your rank once someone vouches for it.');
  }catch(e){oops('save',e);busy=false;if(S.view!=='form')go('form');b=$('save');b.disabled=false;b.classList.remove('wait');b.textContent='Save rating';say(why(e)+' Your answers are still here.')}
}
async function del(kind,id){
  if(busy)return say('Still working on the last thing. One moment.');busy=true;const stop=working();
  try{
    // Remove the photo files first. Once the entry is gone, nobody has permission to.
    const gone=pics.filter(p=>kind==='pic'?p.id===id:kind==='room'?p.room===id:kind==='spot'?inSpot(id).some(m=>m.id===p.room):kind==='ban'?p.author===id:kind==='me'&&p.mine);
    if(gone.length)await store.removeFiles(gone.map(p=>p.path));
    if(kind==='me'){await store.deleteAccount();user=null;await refresh();go('list',{id:null});note('Your account, ratings and photos are deleted.')}
    else{
      const from=S.view;kind==='ban'?await store.block(id):await store.drop(kind,id);await refresh();
      if(kind==='ban'){go(from==='reports'?'reports':'list',from==='reports'?{}:{id:null,room:null});note(id+' is blocked, and everything they posted is gone.')}else
      if(from==='reports')go('reports');else if(kind==='spot')go('list',{id:null});else if(kind==='room')open(S.id);else go(from);
    }
    stop();
  }catch(e){stop();oops('delete',e);S.sure=null;draw();say(why(e).replace('That didn’t save','That didn’t work'))}
  busy=false;
}
// Shows that something is happening on the button that was tapped, and says so if the internet is slow.
let last=null;
function working(){
  const b=last,html=b?.innerHTML,t=setTimeout(()=>say('Your internet seems slow. Still working on it, so keep this page open.'),5000);
  if(b?.isConnected&&b.matches('button')){b.disabled=true;b.classList.add('wait');b.textContent=/save/i.test(b.textContent)?'Saving':/^move/i.test(b.textContent)?'Moving':/block/i.test(b.textContent)?'Working':/delete/i.test(b.textContent)?'Deleting':/send/i.test(b.textContent)?'Sending':'One moment'}
  return()=>{clearTimeout(t);if(b?.isConnected&&b.classList.contains('wait')){b.disabled=false;b.classList.remove('wait');b.innerHTML=html}};
}
async function act(fn,done,fail){
  if(busy)return say('Still working on the last thing. One moment.');busy=true;const stop=working();try{await fn();await refresh();stop();busy=false;done()}catch(e){stop();oops(fail,e);busy=false;say(why(e).replace('That didn’t save','That didn’t work'))}
}
const saveEdit=()=>{
  const e=S.ed;if(e.kind==='spot'&&!e.name.trim())return say('The place needs a name.');
  act(()=>e.kind==='spot'?store.editSpot(e.id,e.name):store.editRoom(e.id,e.place,e.type,e.layout||'',canUrinal(e.type,e.layout)?bool(e.urinals):null),()=>{undo();note('Saved.')},'edit');
};
const sendReport=()=>{
  const w=document.querySelector('[name=reason]:checked')?.value;if(!w)return say('Choose a reason.');
  act(()=>store.report(S.rep.kind,S.rep.id,w),()=>{undo();note('Thanks. An admin will check it.')},'report');
};
async function saveProfile(){
  const p=S.prof,n=p.username.trim();if(busy)return;
  if(!/^[A-Za-z0-9_]{3,20}$/.test(n)){say('Use 3 to 20 letters, numbers or underscores, with no spaces.');return}
  busy=true;const stop=working(),first=!user?.username;
  try{const old=user?.username||'guest';await store.saveProfile(n,p.avatar);user=await store.me();if(old!==user.username)carry(old,user.username);setPref('me',JSON.stringify({username:user.username,avatar:user.avatar}));await refresh();stop();busy=false;first?resume():(go('list',{id:null}),note('Saved.'))}
  catch(e){stop();oops('profile',e);busy=false;say(why(e))}
}
/* backups: a plain zip with the data and every photo */
let kept=null;
const CRC=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^n>>>1:n>>>1;return n>>>0});
const crc=b=>{let c=-1;for(const x of b)c=CRC[(c^x)&255]^c>>>8;return(c^-1)>>>0};
function zip(files){
  const te=new TextEncoder(),out=[],dir=[];let at=0,size=0;
  const head=(sig,n)=>{const v=new DataView(new ArrayBuffer(n));v.setUint32(0,sig,true);return v};
  for(const[name,b]of files){
    const n=te.encode(name),c=crc(b),h=head(0x04034b50,30),d=head(0x02014b50,46);
    for(const[v,o]of[[h,4],[d,6]]){v.setUint16(o,20,true);v.setUint16(o+2,0x800,true);v.setUint16(o+8,0x21,true);v.setUint32(o+10,c,true);v.setUint32(o+14,b.length,true);v.setUint32(o+18,b.length,true);v.setUint16(o+22,n.length,true)}
    d.setUint16(4,20,true);d.setUint32(42,at,true);
    out.push(h,n,b);dir.push(d,n);at+=30+n.length+b.length;size+=46+n.length;
  }
  const e=head(0x06054b50,22);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,size,true);e.setUint32(16,at,true);
  return new Blob([...out,...dir,e],{type:'application/zip'});
}
async function unzip(file){
  const b=new Uint8Array(await file.arrayBuffer()),v=new DataView(b.buffer),out=[];
  let e=b.length-22;while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw new Error('not a zip');
  for(let i=v.getUint16(e+10,true),p=v.getUint32(e+16,true);i--;){
    const n=v.getUint16(p+28,true),name=new TextDecoder().decode(b.subarray(p+46,p+46+n)),len=v.getUint32(p+24,true),h=v.getUint32(p+42,true);
    if(v.getUint16(p+10,true)!==0)throw new Error('zip was repacked');
    const from=h+30+v.getUint16(h+26,true)+v.getUint16(h+28,true);out.push([name,b.slice(from,from+len)]);
    p+=46+n+v.getUint16(p+30,true)+v.getUint16(p+32,true);
  }
  return out;
}
async function backup(){
  if(busy)return;busy=true;
  try{
    say('Getting the data…');await refresh();
    const files=[['libang-backup.json',new TextEncoder().encode(JSON.stringify(await store.backup(),null,1))]],all=[...pics];let done=0,lost=0;
    const next=async()=>{for(let p;p=all.pop();){
      try{const f=await store.photoFile(p.path);files.push([`photos/${p.path}${/\./.test(p.path)?'':f.type==='image/jpeg'?'.jpg':'.webp'}`,new Uint8Array(await f.arrayBuffer())])}catch(e){lost++;oops('backup photo',e)}
      say(`Getting photos: ${++done} of ${pics.length}…`);
    }};
    await Promise.all([next(),next(),next(),next()]);
    const a=document.createElement('a'),n=new Date();
    a.href=URL.createObjectURL(zip(files));
    a.download=`libang-backup-${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}-${String(n.getDate()).padStart(2,'0')}.zip`;
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
    if(!lost){try{await store.backupDone();kept={...kept,saved_at:new Date().toISOString()}}catch(e){oops('backup note',e)}}
    busy=false;draw();
    say(lost?`Backup downloaded, but ${lost} ${lost===1?'photo':'photos'} couldn’t be included. Try again on a better connection.`:`Backup downloaded with ${pics.length} ${pics.length===1?'photo':'photos'}. Keep the file private.`);
  }catch(e){busy=false;oops('backup',e);say('The backup couldn’t be made. Check your internet and try again.')}
}
// Puts back photo files that are missing. Ones that are still there are left alone.
async function putBack(file){
  if(busy)return;busy=true;let n=0,had=0,bad=0;
  try{
    const all=await unzip(file),data=all.find(([k])=>k==='libang-backup.json'),list=all.filter(([k])=>k.startsWith('photos/'));if(!data)throw new Error('not a Libang backup');
    const known=new Set(JSON.parse(new TextDecoder().decode(data[1])).photos.map(p=>p.path));
    for(const[k,b]of list){
      say(`Checking photos: ${n+had+bad+1} of ${list.length}…`);
      const path=[k.slice(7),k.slice(7).replace(/\.(webp|jpg)$/,'')].find(x=>known.has(x));if(!path){bad++;continue}
      try{await store.putPhoto(path,new Blob([b],{type:b[0]===0xff?'image/jpeg':'image/webp'}));n++}catch(e){if(/exist|duplicate/i.test(e?.message||e))had++;else{bad++;oops('photo back',e)}}
    }
    if(n)await store.photoReady();await refresh();busy=false;draw();
    say(`${n} ${n===1?'photo':'photos'} put back. ${had} ${had===1?'was':'were'} already there.${bad?` ${bad} didn’t work.`:''}`);
  }catch(e){busy=false;oops('photos back',e);say('That file couldn’t be read. Choose the original .zip backup from Libang.')}
}
const since=t=>Math.floor((Date.now()-Date.parse(t))/864e5);
// One card at a time on top of the list: a backup or something to finish comes before the app.
const top1=()=>{const quiet=S.q||S.fil.length,cards=nag()+(quiet?'':todo());return cards||(quiet?'':appBar())};
// A slim bar about the app, only on phones. It's back on every visit. Coming back within half an hour counts as the same one.
const onPhone=isIOS||/Android|HarmonyOS|OpenHarmony/i.test(UA);
const hideApp=(ms=18e5)=>setPref('appbar',Date.now()+ms);
const appBar=()=>!onPhone||asApp()||+pref('appbar',0)>Date.now()?'':`<div class="appbar" id="appbar"><button data-act="getapp"><img src="icon-192.png" width="40" height="40" alt=""><span><b>Get the Libang app</b><small>Open it in one tap, no link to type</small></span></button><button data-act="noapp" aria-label="Close"><svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true"><path d="m3 3 10 10M13 3 3 13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button></div>`;
// Folds away, and the list slides up into its place.
function noApp(){
  hideApp();const b=$('appbar');if(!b)return;if(still.matches)return b.remove();
  const h=b.offsetHeight,m=getComputedStyle(b).marginBottom;b.style.overflow='hidden';b.style.pointerEvents='none';$('body').classList.remove('in');
  b.animate([{height:h+'px',marginBottom:m,opacity:1},{opacity:0,offset:.45},{height:0,marginBottom:0,opacity:0}],{duration:340,easing:'cubic-bezier(.4,0,.2,1)',fill:'forwards'}).onfinish=()=>b.remove();
}
const nag=()=>{
  if(!user?.admin||!kept||!revs.length||(kept.saved_at&&since(kept.saved_at)<7)||+pref('later',0)>Date.now())return'';
  return`<div class="card nag"><b>Time for a backup</b><p>${kept.saved_at?`Your last download was ${since(kept.saved_at)} days ago.`:'You haven’t downloaded one with photos yet.'}</p><div class="acts"><button class="go" data-act="backup">Download backup</button><button class="quiet" data-act="later">Tomorrow</button></div></div>`;
};
async function signInWith(p){
  try{await store.signIn(p)}catch(e){oops('sign in',e);say('Sign-in didn’t start. Check your internet and try again.')}
}
const debug=async()=>{const t=['Libang '+VERSION,'Account: '+(user?.username?'signed in'+(user.admin?' (admin)':''):user?'no username yet':'signed out'),'Places: '+spots.length+', CRs: '+rooms.length+', ratings: '+revs.length+', photos: '+pics.length,'Look: '+pref('theme','auto')+', photos: '+pref('photos','ask'),'GPS: '+(me?'on, accurate to '+Math.round(me.acc)+' m':'off'),'Animations: '+(still.matches?'turned off by this device':'on'),'Screen: '+innerWidth+'x'+innerHeight,navigator.userAgent,'Errors: '+(errors.join(' | ')||'none')].join('\n');
      try{await navigator.clipboard.writeText(t);note('Debug info copied. Paste it with what went wrong.')}catch{say(t)}};
// Only admins see the button. Anyone else can tap the version number five times if we need their details.
let taps=0;
document.addEventListener('click',e=>{taps=e.target.id==='ver'?taps+1:0;if(taps===5){taps=0;shutMenu();debug()}});
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const D=b.dataset;
  // Picking something closes it at once, so it isn't in the way of the next page.
  if(b.closest('#menu')){if(leaving)return;offMenu()}
  if(b.id==='add')return add();
  if(D.fil){S.fil=S.fil.includes(D.fil)?S.fil.filter(x=>x!==D.fil):[...S.fil,D.fil];return draw()}
  if(D.open)return open(D.open);
  if(D.room)return openRoom(D.room);
  if(D.rate)return rate(D.rate);
  if(D.photo)return addPhoto(D.photo);
  if(D.set){const[o,c]=D.set.split('-').map(Number);return putHours(o,c)}
  if(D.chk)return checkRoom(D.id,D.chk==='1');
  if(D.hours){const s=spots.find(x=>x.id===D.hours);if(s&&gate({act:'open',id:s.id}))go('hours',{hr:hoursOf(s)});return}
  if(D.here){last=b;return imHere(D.here)}
  if(D.todo)return toRate(D.todo);
  if(D.finish)return finish(D.finish);
  if(D.forget)return forget(D.forget,D.id);
  if(D.show||D.hide){
    if(D.show){open1.add(D.show);shut.delete(D.show)}else{open1.delete(D.hide);shut.add(D.hide)}
    const y=$('panel').scrollTop;draw();$('panel').scrollTop=y;return;
  }
  if(D.os){S.os=D.os;S.way=null;return draw()}
  if(D.way){S.way=+D.way;return draw()}
  if(D.move){const x=spots.find(x=>x.id===D.move);best=picked=null;go('place',{room:null,draft:null,mv:x.id});glide([x.lat,x.lng],18);return}
  if(D.clear){peek.add(D.clear);const y=$('panel').scrollTop;draw();$('panel').scrollTop=y;return}
  if(D.unblock)return act(()=>store.unblock(D.unblock),()=>openBans('Unblocked. They can post again.'),'unblock');
  if(D.pick){const has=inSpot(D.pick).length;S.id=D.pick;return has?go('pick',{draft:null}):newroom()}
  if(D.same){Object.assign(S.draft,{isNew:false,spot:D.same});S.id=D.same;return save()}
  if(D.rep){if(gate({act:'open',id:S.room||S.id}))go('report',{rep:{kind:D.rep,id:D.id}});return}
  if(D.edit){const x=(D.edit==='spot'?spots:rooms).find(x=>x.id===D.id);return go('edit',{ed:{...x,urinals:yn(x.urinals),kind:D.edit}})}
  if(D.merge)return go('merge',{mg:{kind:D.merge,id:D.id||S.id}});
  if(D.to)return go('merge',{mg:{...S.mg,to:D.to}});
  if(D.vouch)return vouch(D.vouch);
  if(D.user)return openUser(D.user);
  if(D.trust){if(e.target.closest('[aria-pressed=true]'))return;const n=S.person.username;return act(()=>store.setTrust(n,{yes:true,no:false,auto:null}[D.trust]),()=>openUser(n,true),'trust')}
  if(D.keep)return act(()=>store.keepReported(D.keep),()=>go('reports'),'keep');
  if(D.with)return signInWith(D.with);
  if(D.del)return del(D.del,D.id);
  if(D.sure){const y=$('panel').scrollTop;S.sure=D.sure;draw();$('panel').scrollTop=y;return}
  if(b.id==='msgx')return hush();
  if(D.nowopen){$('now').close();return open(D.nowopen)}
  if(b.id==='me')return user&&!user.username?setup():menu();
  if(D.name)return pickName(+D.name);
  if(D.go){const m=MARKS[D.go];return glide([m[1],m[2]],16)}
  if(b.id==='find')return locate();
  ({add,newroom,post,undo,backup,later:()=>{setPref('later',Date.now()+864e5);draw()},skip:()=>openRoom(S.room),settings:()=>go('settings'),reports:()=>go('reports',{id:null,room:null}),differs:()=>{S.draft.differs=true;save()},public:()=>{S.draft.public=true;save()},nohours:()=>saveHours(true),hourskip:()=>afterHours(),otherhours:()=>{S.hr.other=true;draw()},
    bans:()=>openBans(),signin:()=>go('signin',{id:null}),editme:()=>setup(),more:()=>{most+=20;$('body').innerHTML=list()},noapp:noApp,getapp:async()=>{hideApp();if(!offer)return go('install',{os:null,way:null});const o=offer;offer=null;await o.prompt();if(S.view==='list')noApp();if((await o.userChoice)?.outcome==='accepted')hideApp(365*864e5)},installhelp:()=>go('install',{os:null,way:null}),install:async()=>{const o=offer;offer=null;await o?.prompt();draw()},
    copylink:async()=>{const u=location.origin+location.pathname;try{await navigator.clipboard.writeText(u);note('Link copied. Paste it in '+(isIOS?'Safari.':'Chrome.'))}catch{say(u)}},domerge:()=>{const g=S.mg;act(()=>store.merge(g.kind,g.id,g.to),()=>{g.kind==='spot'?open(g.to):openRoom(g.to);say('Merged.')},'merge')},
    signout:async()=>{await store.signOut();user=null;known.clear();await refresh();go('list',{id:null})},mine:()=>locate(),nearest:()=>{S.near=!S.near;if(S.near&&!me)locate();draw()},
    debug,
back:()=>go('list',{id:null,room:null}),tools:foldTools,share,sharesite:shareSite,emergency,nownext:()=>{turn=(turn+1)%hurry.length;nowPick()},nowclose:()=>$('now').close(),clear:()=>{$('q').value='';setPref('who','any');go('list',{q:'',fil:[]})},
    extras:()=>{if(performance.now()-fed>600)extras(b.getAttribute('aria-expanded')!=='true')},cancel:()=>{S.draft=null;undo()},keep:()=>{const y=$('panel').scrollTop;S.sure=null;draw();$('panel').scrollTop=y},
    ranks,topmonth:()=>topRaters(true),topall:()=>topRaters(false),ranksclose:()=>$('ranks').close(),here,keepspot:()=>here(true),retry:()=>jobs.filter(j=>j.bad).forEach(runJob),drop:()=>{jobs=jobs.filter(j=>!j.bad);pill()}
  })[D.act]?.();
});
document.addEventListener('click',e=>{const x=e.target.closest('[data-went]');if(x)write1('went',[{spot:x.dataset.went,t:Date.now()}]);if(e.target.closest('#cheer'))$('cheer').hidden=true});
// Tapping a chosen quick answer again takes it back.
let picked1=null;
document.addEventListener('pointerdown',e=>{picked1=e.target.closest('.quickseg label')?.querySelector('input:checked')||null});
document.addEventListener('click',e=>{const i=e.target;if(i===picked1&&i.checked&&S.draft){i.checked=false;S.draft[i.name]=null}if(i.matches?.('.quickseg input'))picked1=null});
// Tap a photo to see it full screen.
document.addEventListener('click',e=>{
  const i=e.target.closest('.ph img'),d=$('big');
  if(i){d.querySelector('img').src=i.src;d.showModal()}else if(d.open&&e.target.closest('#big'))d.close();
});
// Makes saving other people's photos less casual. It can't stop screenshots.
for(const k of['contextmenu','dragstart'])document.addEventListener(k,e=>{if(e.target.closest?.('.ph img,#big img'))e.preventDefault()});
document.addEventListener('submit',e=>{e.preventDefault();({hform:saveHours,pform:saveProfile,eform:saveEdit,rform:sendReport,form:save})[e.target.id]?.()});
document.addEventListener('input',e=>{
  const t=e.target;
  if(t.id==='q'){S.q=t.value;$('body').innerHTML=list();drawPins();return}
  if(t.id==='who'){setPref('who',t.value);$('body').innerHTML=list();chips();drawPins();$('who').focus();return}
  if(t.id==='xy'){const m=t.value.match(/(-?\d+\.\d+)[,\s]+(-?\d+\.\d+)/);if(m){onMap(+m[1],+m[2])?(say(''),glide([+m[1],+m[2]],18)):say('Those coordinates don’t look right.')}return}
  if(t.name==='showrank'){const on=t.value==='yes';user.hide_rank=!on;store.showRank(on).then(refresh).catch(e=>{user.hide_rank=on;oops('rank',e);if(S.view==='settings')draw();say(why(e))});return}
  if(t.name?.startsWith('set-')){setPref(t.name.slice(4),t.value);theme();return}
  if(S.view==='edit'){if(t.id==='ename')S.ed.name=t.value;if(t.id==='eplace')S.ed.place=t.value;if(/^e(type|layout|urinals)$/.test(t.name)){S.ed[t.name.slice(1)]=t.value;swap([[$('ubox'),canUrinal(S.ed.type,S.ed.layout)]])}return}
  if(S.view==='hours'){if(t.name==='hmode'){S.hr.mode=t.value;$('times').hidden=t.value==='all'}if(t.id==='hopen')S.hr.open=t.value;if(t.id==='hclose')S.hr.close=t.value;return}
  if(S.view==='photo'){if(t.name==='anon')S.pic.anon=t.value==='1';return}
  if(S.view==='account'){
    const p=S.prof,[k,c]=p.avatar.split('-');
    if(t.id==='uname'){p.username=t.value;document.querySelector('.pick text').textContent=(t.value||'?')[0].toUpperCase()}
    if(t.name==='pic')p.avatar=t.value+'-'+c;
    if(t.name==='tint'){p.avatar=k+'-'+t.value;document.querySelectorAll('.pick circle').forEach(x=>x.setAttribute('fill',TINT[t.value]))}
    $('prev').innerHTML=face(p.avatar,p.username,56)+`<b>${esc(p.username||'Your username')}</b>`;return;
  }
  const d=S.draft;if(!d)return;
  if(t.name==='anon'){d.anon=t.value==='1';return}
  if(t.name==='has'||t.name==='forpwd'){
    const k=t.name==='has'?'got':'forpwd';d[k]=t.checked?t.value==='none'?['none']:[...d[k].filter(x=>x!=='none'),t.value]:d[k].filter(x=>x!==t.value);
    document.querySelectorAll(`[name=${t.name}]`).forEach(x=>{x.checked=d[k].includes(x.value)});return;
  }
  if(t.type==='radio')d[t.name]=['kind','type','layout','urinals'].includes(t.name)?t.value:+t.value;else d[t.id]=t.type==='checkbox'?t.checked:t.value;
  if(t.name==='type'||t.name==='layout')swap([[$('ubox'),canUrinal(d.newRoom?d.type:rooms.find(x=>x.id===d.room)?.type,d.layout)],...(t.name==='type'?[[$('pwdbox'),d.type!=='PWD']]:[])],()=>{if(t.name==='type')for(const[k]of TICK)$('has-'+k).parentElement.hidden=!asks(k,d.type)});
  if(t.name==='kind')swap([[$('refillbox'),d.kind==='tabo'],...['pressure','cond'].map(k=>[document.querySelector(`[data-r=${k}]`),hosed(d.kind)])]);
  if(t.id==='access')swap([[$('feebox'),t.value==='paid']]);
});
document.addEventListener('change',async e=>{
  if(e.target.id==='zipfile'){const z=e.target.files[0];if(z)putBack(z);return}
  const f=e.target.id==='file'&&e.target.files[0];if(f)choose(f);
});
const fresh=()=>{if(['list','detail','room'].includes(S.view)){const y=$('panel').scrollTop;draw();$('panel').scrollTop=y}};
// One at a time, so an older, slower one can't finish last and put old data back.
let inLine=Promise.resolve();
const refresh=()=>inLine=inLine.then(refresh1,refresh1);
async function refresh1(){
  try{
    const d=await store.load(user).catch(async e=>{if(!ready)throw e;await new Promise(r=>setTimeout(r,900));return store.load(user)});
    if(d)({spots,rooms,reviews:revs,photos:pics,reports:reps}=d);
    const old=d?.offline;const first=!ready;ready=true;if(d)fresh();if(first&&S.view==='list')enter();if(old)say('You seem to be offline. Showing what was saved on this device.');
  }catch(e){oops('load',e);ready=true;fresh();say('Saved CRs couldn’t be loaded. Check your internet and reload.')}
}
theme();
async function boot(){
  meButton();
  try{geo=await(await fetch('barangays.json')).json()}catch(e){oops('barangays',e)}
  draw();
  // Google and GitHub send people back here with either a code or an error in the address.
  const back=new URLSearchParams(location.search),err=back.get('error_description')||back.get('error')||new URLSearchParams(location.hash.slice(1)).get('error_description');
  try{user=await store.me();account0='ready';if(user?.username)carry('guest',user.username);if(user?.username)setPref('me',JSON.stringify({username:user.username,avatar:user.avatar}));else try{localStorage.removeItem('bidet-me')}catch{}}catch(e){account0='failed';oops('session',e)}
  meButton();
  rankUp();
  if(user?.admin)try{kept=await store.backupStatus()}catch(e){oops('backup status',e)}
  await refresh();
  if(back.has('code')||err)history.replaceState(null,'',location.pathname);
  if(err){oops('sign in',err);say('Sign-in didn’t finish: '+err)}
  else if(user&&!user.username)setup();
  else if(back.has('code')){if(user)resume();else say('Sign-in didn’t finish. Please try again in the same browser.')}
  else{
    if(!waiting)followLink();else if(account0==='ready'){say('');waiting()}else tooSoon();
  }
  waiting=null;track();
  // Pick up other people's ratings when the page is opened again.
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!busy)refresh().then(()=>{if(S.view==='list'&&(read1('went').length||!S.q&&!$('appbar')&&appBar()))fresh()})});
}
boot();
