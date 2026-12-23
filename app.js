const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const CITY=['Cebu City','Mandaue','Lapu-Lapu','Talisay'];
// approximate positions, only for finding your way around
const MARKS=[['IT Park',10.3304,123.9067],['Ayala Center',10.3178,123.905],['SM City',10.3111,123.9181],['SM Seaside',10.2813,123.8795],['Fuente Osmeña',10.3098,123.8935],['Carbon Market',10.2921,123.899],['USC Talamban',10.3528,123.913],['USC Downtown',10.2997,123.899],['Capitol',10.3169,123.8908]];
const KIND={spray:'Spray hose',built:'Built-in bidet',tabo:'Tabo only',none:'No bidet'};
const ACCESS={free:'Free for anyone',customer:'Customers only',paid:'Pay to use'};
const RATE=[['pressure','Water pressure','Trickle','Power wash'],['clean','Cleanliness','Avoid','Spotless'],['cond','Bidet condition','Broken or leaking','Like new']];
const TICK=[['soap','Soap'],['tissue','Tissue'],['lock','Door locks'],['pwd','PWD friendly']];
const FIL=[['bidet','Has a bidet'],['strong','Strong water'],['clean','Clean'],['free','Free']];
const VERSION='0.5';
let user=null,geo=[],me=null,watch=null,follow=false,best=null,timer=null,errors=[],spots=[],revs=[],busy=false,ready=false;
let S={view:'list',id:null,q:'',fil:[],near:false,draft:null,prof:null};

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
  return`${face(r.avatar,r.author)}<b>${esc(r.author||'Early tester')}</b>${r.mine?'<small>you</small>':''}`;
}
const hosed=k=>k==='spray'||k==='built';
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
function stat(s){
  const r=revs.filter(x=>x.spot===s.id).sort((a,b)=>b.at-a.at),last=r[0]||{};
  const m=k=>avg(r.map(x=>x[k]).filter(Number.isFinite));
  return {r,kind:last.kind,access:last.access,fee:last.fee,pressure:m('pressure'),clean:m('clean'),cond:m('cond'),
    score:avg(r.map(x=>avg(RATE.map(k=>x[k[0]]).filter(Number.isFinite))).filter(Number.isFinite))};
}
const col=t=>t.score==null||t.kind==='none'?'#5f6f75':t.score>=4?'#00687a':t.score>=2.75?'#a35f00':'#c5301a';
const num=n=>n==null?'–':n.toFixed(1);
const inside=(x,y,p)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const[a,b]=p[i],[d,e]=p[j];if((b>y)!==(e>y)&&x<(d-a)*(y-b)/(e-b)+a)c=!c}return c};
const area=(lat,lng)=>{const g=geo.find(g=>g[2].some(p=>inside(lng,lat,p)));return g?g[1]+', '+CITY[g[0]]:''};
const inCebu=(a,o)=>a>=9.4&&a<=11.4&&o>=123.2&&o<=124.2;
const meters=(a,o)=>me?L.latLng(a,o).distanceTo([me.lat,me.lng]):null;
const far=m=>m==null?'':m<950?Math.max(10,Math.round(m/10)*10)+' m away':(m/1000).toFixed(1)+' km away';
const oops=(where,e)=>{errors.push(new Date().toLocaleTimeString()+' '+where+': '+(e?.message||e));errors=errors.slice(-8);console.error(where,e)};
addEventListener('error',e=>oops('page',e.message));addEventListener('unhandledrejection',e=>oops('page',e.reason));
const say=t=>{$('msg').textContent=t||'';$('msg').hidden=!t;if(t)$('panel').scrollTop=0};

/* map */
const HOME=[10.313,123.902];
const map=L.map('map',{zoomControl:false,minZoom:8,maxZoom:19}).setView(HOME,14);
L.control.zoom({position:'bottomright'}).addTo(map);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(map);
const pins=L.layerGroup().addTo(map),dot=L.layerGroup().addTo(map);
const spotName=()=>{if(S.view!=='place')return;const c=map.getCenter();$('where').textContent=area(c.lat,c.lng)||(inCebu(c.lat,c.lng)?'Outside Metro Cebu':'Outside Cebu');
  const close=spots.filter(s=>c.distanceTo([s.lat,s.lng])<60),box=$('near');if(box)box.innerHTML=close.length?'<b>Already marked here?</b><br>'+close.map(s=>`<button data-open="${esc(s.id)}">${esc(s.name)}</button>`).join(''):''};
map.on('move',spotName);
new ResizeObserver(()=>map.invalidateSize()).observe($('mapbox'));
function drawPins(){
  pins.clearLayers();if(S.view==='place')return;
  for(const s of shown()){const t=stat(s),big=s.id===S.id&&S.view!=='list',w=big?48:36,h=w*1.3;
    L.marker([s.lat,s.lng],{title:s.name,alt:s.name,zIndexOffset:big?1000:0,icon:L.divIcon({className:'pin',iconSize:[w,h],iconAnchor:[w/2,h],html:`<svg width="${w}" height="${h}" viewBox="0 0 40 52"><path d="M20 1C28 12 38 21 38 32a18 18 0 0 1-36 0C2 21 12 12 20 1z" fill="${col(t)}" stroke="#fff" stroke-width="2"/><text x="20" y="38">${t.kind==='none'?'×':num(t.score)}</text></svg>`})}).on('click',()=>open(s.id)).addTo(pins)}
}
/* GPS */
function locate(){
  if(!navigator.geolocation)return say('This browser can’t share your location.');
  // Phones start with a rough guess and improve, so read for up to 12 seconds and keep the best.
  follow=true;best=null;$('find').textContent='Finding you…';
  if(S.view==='place')$('acc').textContent='Finding you. Hold still for a few seconds…';
  clearTimeout(timer);timer=setTimeout(()=>{if(best)settle()},12000);
  if(watch!=null)navigator.geolocation.clearWatch(watch);
  watch=navigator.geolocation.watchPosition(p=>{
    const now={lat:p.coords.latitude,lng:p.coords.longitude,acc:p.coords.accuracy};
    if(follow&&best&&now.acc>=best.acc)return;
    me=now;
    dot.clearLayers();
    L.circle([me.lat,me.lng],{radius:me.acc,color:'#1769e0',weight:1,fillOpacity:.12,interactive:false}).addTo(dot);
    L.circleMarker([me.lat,me.lng],{radius:8,color:'#fff',weight:3,fillColor:'#1769e0',fillOpacity:1,interactive:false}).addTo(dot);
    if(follow){best=now;found();if(now.acc<=5)settle()}
  },e=>{
    oops('gps',e);if(e.code!==1&&best)return;clearTimeout(timer);
    navigator.geolocation.clearWatch(watch);watch=null;follow=false;S.near=false;$('find').textContent='Find me';chips();
    say(e.code===1?'Location is blocked for this site. Allow it in your browser’s site settings, and check that location is on for your phone.':'Couldn’t get your location. Move near a window or outside, then try again.');
  },{enableHighAccuracy:true,timeout:20000,maximumAge:0});
}
function found(){
  say('');map.setView([me.lat,me.lng],S.view==='place'?19:16,{animate:false});
  if(S.view==='place')$('acc').textContent='Accurate to about '+Math.round(me.acc)+' m. Still improving, hold still…';else fresh();
}
function settle(){
  if(!follow)return;
  follow=false;clearTimeout(timer);$('find').textContent='Find me';
  if(S.view==='place'&&best)$('acc').textContent='Accurate to about '+Math.round(best.acc)+' m. '+(best.acc>25?'That’s rough. Go near a window or outside and try again, or move the map yourself.':'Move the map if the pin is off.');
}
// Moving the map yourself always wins over GPS.
map.on('dragstart',settle);
/* list */
function shown(){
  const q=S.q.trim().toLowerCase(),f=S.fil;
  return spots.filter(s=>{const t=stat(s);
    return(!q||(s.name+' '+area(s.lat,s.lng)).toLowerCase().includes(q))&&(!f.includes('bidet')||hosed(t.kind))&&(!f.includes('strong')||t.pressure>=4)&&(!f.includes('clean')||t.clean>=4)&&(!f.includes('free')||t.access==='free')})
    .sort((a,b)=>S.near&&me?meters(a.lat,a.lng)-meters(b.lat,b.lng):(stat(b).score??-1)-(stat(a).score??-1));
}
const chips=()=>{$('chips').innerHTML=`<button data-act="nearest" aria-pressed="${S.near}">Nearest</button>`+FIL.map(([k,n])=>`<button data-fil="${k}" aria-pressed="${S.fil.includes(k)}">${n}</button>`).join('')};
function list(){
  const a=shown();
  if(!ready)return'<p><small>Loading bidets…</small></p>';
  if(!spots.length)return`<div class="empty"><h2>No bidets marked yet</h2><p>Be the first. Pick a CR you know, drop a pin on it, then rate the water pressure and how clean it is.</p><button class="go" data-act="add">Mark the first one</button></div>`;
  if(!a.length)return`<div class="empty"><h2>Nothing matches</h2><p>Try a different search or turn off a filter.</p><button data-act="clear">Clear filters</button></div>`;
  return a.map(s=>{const t=stat(s);return`<button class="row" data-open="${esc(s.id)}"><span class="sc" style="background:${col(t)}">${t.kind==='none'?'×':num(t.score)}</span><span><b>${esc(s.name)}</b><small>${esc([far(meters(s.lat,s.lng)),KIND[t.kind],area(s.lat,s.lng)].filter(Boolean).join(' · '))}</small></span></button>`}).join('');
}
function detail(){
  const s=spots.find(x=>x.id===S.id);if(!s)return'<p>This place was removed.</p><button data-act="back">Back to the list</button>';
  const t=stat(s),mine=t.r.find(x=>x.mine);
  const fact=[KIND[t.kind],ACCESS[t.access]&&ACCESS[t.access]+(t.access==='paid'&&t.fee?' (₱'+t.fee+')':'')].filter(Boolean).join(' · ');
  return`<button data-act="back">Back to the list</button>
<div class="head"><span class="sc" style="background:${col(t)}">${t.kind==='none'?'×':num(t.score)}</span><div><h2>${esc(s.name)}</h2><small>${esc([area(s.lat,s.lng),far(meters(s.lat,s.lng))].filter(Boolean).join(' · '))}</small></div></div>
${s.note?`<p>${esc(s.note)}</p>`:''}<p>${esc(fact)}</p>
${RATE.map(([k,n])=>t[k]==null?'':`<div class="bar"><span>${n}</span><i style="--w:${t[k]*20}%"></i><b>${num(t[k])}</b></div>`).join('')}
<div class="acts"><button class="go" data-act="rate">${mine?'Edit my rating':'Rate this CR'}</button><a href="https://www.google.com/maps/dir/?api=1&destination=${+s.lat},${+s.lng}" target="_blank" rel="noopener">Directions</a></div>
<h3>${t.r.length} ${t.r.length===1?'rating':'ratings'}</h3>
${t.r.map(r=>`<div class="rev"><div class="by">${who(r)}</div><small>${new Date(r.at).toLocaleDateString('en-PH',{month:'short',day:'numeric',year:'numeric'})}${r.room?' · '+esc(r.room):''}</small>${r.text?`<p>${esc(r.text)}</p>`:''}<small>${esc([...RATE.filter(k=>Number.isFinite(r[k[0]])).map(k=>k[1]+' '+r[k[0]]),...TICK.filter(k=>r[k[0]]).map(k=>k[1])].join(' · '))}</small>${r.mine||user?.admin?ask('rev',r.id,'Delete rating','Yes, delete this rating'):''}</div>`).join('')}
${user?.admin||(s.mine&&t.r.every(x=>x.mine))?`<div class="acts">${ask('spot',s.id,'Delete this place','Yes, delete it and its ratings')}</div>`:''}`;
}
// A delete button that asks once more before doing anything.
const ask=(kind,id,label,yes)=>S.sure===kind+id?`<span class="acts"><button class="bad" data-del="${kind}" data-id="${esc(id)}">${yes}</button><button data-act="keep">Keep it</button></span>`:`<button class="bad" data-sure="${esc(kind+id)}">${label}</button>`;
function signin(){return`<div class="empty"><h2>Sign in to add or rate</h2><p>Browsing stays open to everyone. You’ll pick a username next, so your real name never shows.</p>
<div class="stack"><button class="go" data-with="google">Continue with Google</button><button class="go" data-with="github">Continue with GitHub</button><button data-act="cancel">Not now</button></div>
<p style="margin-top:16px"><small>We use your account only to sign you in. Your email is stored privately and never shown to other users.</small></p></div>`}
function account(){
  const p=S.prof,first=!user?.username,[k,c]=p.avatar.split('-');
  return`<form id="pform" novalidate><h2 style="font-size:24px">${first?'Pick a username':'Your account'}</h2>
<div class="head" id="prev" style="margin:0">${face(p.avatar,p.username,56)}<b>${esc(p.username||'Your username')}</b></div>
<label class="f">Username<input type="text" id="uname" maxlength="20" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off" value="${esc(p.username)}" placeholder="3 to 20 letters, numbers or _"></label>
${first?'<small>This shows on your ratings. You can still post any rating as anonymous.</small>':''}
<fieldset><legend>Avatar</legend><div class="pick">${Object.keys(PICS).map(x=>`<label title="${PICNAME[x]}"><input type="radio" name="pic" id="pic-${x}" value="${x}" aria-label="${PICNAME[x]}"${x===k?' checked':''}>${face(x+'-'+c,p.username,44)}</label>`).join('')}</div></fieldset>
<fieldset><legend>Color</legend><div class="pick">${TINT.map((t,i)=>`<label><input type="radio" name="tint" id="tint-${i}" value="${i}" aria-label="Color ${i+1}"${i==c?' checked':''}><span class="tint" style="background:${t}"></span></label>`).join('')}</div></fieldset>
<div class="acts" style="margin:0"><button class="go" id="psave">${first?'Continue':'Save changes'}</button>${first?'':'<button type="button" data-act="back">Back</button>'}</div></form>
<div class="acts" style="border-top:1px solid var(--line);padding-top:16px"><button data-act="signout">Sign out</button>${first?'':ask('me','','Delete my account','Yes, delete my account and ratings')}</div>
${user?.admin?'<small>You’re an admin: you can delete any place or rating from its page.</small>':''}`;
}
function place(){return`<button class="go" data-act="mine" style="width:100%;margin-bottom:6px">Use my location</button><p id="acc" style="margin:0 0 12px"><small>Best when you’re standing at the CR.</small></p><h2 style="font-size:24px;margin-bottom:6px">Or move the map until the pin is on the CR</h2>
<div class="chips" style="margin:10px 0">${MARKS.map((m,i)=>`<button data-go="${i}">${esc(m[0])}</button>`).join('')}</div>
<label class="f">Or paste coordinates from Google Maps<input type="text" id="xy" inputmode="text" autocomplete="off" placeholder="10.3178, 123.9050"></label>
<small>In Google Maps, press and hold on the building to see its coordinates.</small>
<div class="near" id="near"></div>
<div class="acts"><button class="go" data-act="here">Use this spot</button><button data-act="cancel">Cancel</button></div>`}
function form(){
  const d=S.draft,opt=(k,o)=>Object.entries(o).map(([v,n])=>`<label><input type="radio" name="${k}" id="${k}-${v}" value="${v}"${d[k]===v?' checked':''}>${n}</label>`).join('');
  return`<form id="form" novalidate><h2 style="font-size:24px">${d.isNew?'Rate the new place':'Rate '+esc(d.name)}</h2>
${d.isNew?`<label class="f">Name of the place<input type="text" id="name" maxlength="80" value="${esc(d.name)}" placeholder="Mall, café or building"></label>
<label class="f">How to find the CR (optional)<input type="text" id="note" maxlength="140" value="${esc(d.note)}" placeholder="3rd floor, beside the food court"></label>`:''}
<fieldset><legend>What do you wash with?</legend><div class="seg two">${opt('kind',KIND)}</div></fieldset>
${RATE.map(([k,n,lo,hi])=>`<fieldset data-r="${k}"${k!=='clean'&&d.kind&&!hosed(d.kind)?' hidden':''}><legend>${n}</legend><div class="seg">${[1,2,3,4,5].map(i=>`<label><input type="radio" name="${k}" id="${k}-${i}" value="${i}"${d[k]===i?' checked':''}>${i}</label>`).join('')}</div><div class="ends"><span>${lo}</span><span>${hi}</span></div></fieldset>`).join('')}
<fieldset><legend>What else is there?</legend><div class="tick">${TICK.map(([k,n])=>`<label><input type="checkbox" id="${k}"${d[k]?' checked':''}>${n}</label>`).join('')}</div></fieldset>
<label class="f">Who can use it?<select id="access">${Object.entries(ACCESS).map(([v,n])=>`<option value="${v}"${d.access===v?' selected':''}>${n}</option>`).join('')}</select></label>
<label class="f" id="feebox"${d.access==='paid'?'':' hidden'}>Fee in pesos<input type="number" id="fee" min="0" max="999" inputmode="numeric" value="${esc(d.fee)}"></label>
<label class="f">Which CR did you use?<select id="room">${['','Men','Women','All-gender','PWD'].map(v=>`<option value="${v}"${d.room===v?' selected':''}>${v||'Rather not say'}</option>`).join('')}</select></label>
<label class="f">Comment (optional)<textarea id="text" rows="3" maxlength="400">${esc(d.text)}</textarea></label>
<fieldset><legend>Post as</legend><div class="seg two"><label><input type="radio" name="anon" id="anon-0" value="0"${d.anon?'':' checked'}>${esc(user?.username)}</label><label><input type="radio" name="anon" id="anon-1" value="1"${d.anon?' checked':''}>Anonymous</label></div><div class="ends"><span>Anonymous ratings show a random nickname. Only the app’s admin can see who posted them.</span></div></fieldset>
<div class="acts" style="margin:0"><button class="go" id="save">Save rating</button><button type="button" data-act="cancel">Cancel</button></div></form>`;
}
function draw(){
  const v=S.view;document.body.classList.toggle('placing',v==='place');document.body.classList.toggle('rating',['form','signin','account'].includes(v));
  $('tools').hidden=v!=='list'||!spots.length;$('add').hidden=v!=='list'&&v!=='detail';$('me').hidden=$('add').hidden;$('me').innerHTML=user?.username?face(user.avatar,user.username,34):'Sign in';$('me').className=user?.username?'pic':'';$('me').setAttribute('aria-label',user?.username?'Your account':'Sign in');$('aim').toggleAttribute('hidden',v!=='place');$('where').hidden=v!=='place';$('find').hidden=v==='place';
  chips();$('body').innerHTML={list,detail,place,form,signin,account}[v]()+(v==='list'?`<div class="foot"><small>Version ${VERSION}</small><button data-act="debug">Copy debug info</button></div>`:'');drawPins();spotName();
}
const go=(v,o)=>{settle();S={...S,sure:null,...o,view:v};say('');draw();$('panel').scrollTop=0};
function open(id){const s=spots.find(x=>x.id===id);go('detail',{id});if(s)map.setView([s.lat,s.lng],Math.max(map.getZoom(),14))}
// Adding and rating need an account. Remember what they wanted, since signing in leaves the page.
function gate(want){
  if(user?.username)return true;
  try{sessionStorage.setItem('want',JSON.stringify(want))}catch{}
  user?setup():go('signin');return false;
}
const setup=()=>go('account',{prof:{username:user?.username||'',avatar:user?.avatar||'initial-0'}});
function resume(){
  let w=null;try{w=JSON.parse(sessionStorage.getItem('want'));sessionStorage.removeItem('want')}catch{}
  if(w?.act==='add')add();else if(w?.act==='rate'&&spots.some(s=>s.id===w.id)){open(w.id);rate()}else go('list',{id:null});
}
const add=()=>{if(gate({act:'add'}))go('place',{id:null})};
const rate=()=>{const id=S.id;if(!gate({act:'rate',id}))return;const s=spots.find(x=>x.id===id),m=revs.find(x=>x.spot===id&&x.mine);go('form',{draft:{...blank,...m,fee:m?.fee??'',name:s.name}})};
const blank={name:'',note:'',kind:'',pressure:null,clean:null,cond:null,access:'free',fee:'',room:'',text:'',anon:false};
function why(e){
  const m=String(e?.message||e);
  if(/fetch|network|load failed/i.test(m))return'That didn’t save. Check your internet and try again.';
  if(/SIGN_IN|JWT|NO_USERNAME/.test(m))return'You’ve been signed out. Open the site in a new tab, sign in, then come back and save.';
  if(/USERNAME_TAKEN/.test(m))return'That username is taken. Try another one.';
  if(/TOO_MANY/.test(m))return'You’ve added a lot of places today. Try again tomorrow.';
  if(/NOT_ALLOWED/.test(m))return'You can’t delete that. Someone else may have rated it since.';
  return'That didn’t save: '+m+'.';
}
async function save(){
  const d=S.draft;if(busy)return;
  if(d.isNew&&!d.name.trim()){say('Give the place a name so others can find it.');return}
  if(!d.kind){say('Choose what you wash with there.');return}
  const miss=RATE.find(([k])=>(k==='clean'||hosed(d.kind))&&!d[k]);if(miss){say('Add a score for '+miss[1].toLowerCase()+'.');return}
  const fee=String(d.fee??'').trim();
  if(d.access==='paid'&&fee&&!(/^\d+$/.test(fee)&&+fee<=999)){say('The fee must be a whole number from 0 to 999 pesos.');return}
  busy=true;$('save').disabled=true;$('save').textContent='Saving…';
  const id=d.isNew?(d.id||(d.id=(crypto.randomUUID?.()||'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16))))):S.id;
  const r={spot:id,kind:d.kind,clean:d.clean,pressure:null,cond:null,fee:null,access:d.access,room:d.room,text:d.text.trim(),anon:!!d.anon};
  if(hosed(d.kind)){r.pressure=d.pressure;r.cond=d.cond}
  if(d.access==='paid'&&+d.fee>0)r.fee=+d.fee;
  for(const[k]of TICK)r[k]=!!d[k];
  try{
    await store.saveRating(r,d.isNew?{id,name:d.name.trim(),note:d.note.trim(),lat:d.lat,lng:d.lng}:null);
    await refresh();
    S.draft=null;S.q='';$('q').value='';S.fil=[];busy=false;go('detail',{id});map.invalidateSize();map.setView([d.lat??map.getCenter().lat,d.lng??map.getCenter().lng],14);
  }catch(e){oops('save',e);busy=false;$('save').disabled=false;$('save').textContent='Save rating';say(why(e)+' Your answers are still here.')}
}
async function del(kind,id){
  if(busy)return;busy=true;
  try{
    if(kind==='me'){await store.deleteAccount();user=null;await refresh();go('list',{id:null});say('Your account and ratings are deleted.')}
    else{await(kind==='spot'?store.deleteSpot(id):store.deleteReview(id));await refresh();kind==='spot'?go('list',{id:null}):go('detail')}
  }catch(e){oops('delete',e);S.sure=null;draw();say(why(e).replace('That didn’t save','That didn’t work'))}
  busy=false;
}
async function saveProfile(){
  const p=S.prof,n=p.username.trim();if(busy)return;
  if(!/^[A-Za-z0-9_]{3,20}$/.test(n)){say('Use 3 to 20 letters, numbers or underscores, with no spaces.');return}
  busy=true;$('psave').disabled=true;const first=!user?.username;
  try{await store.saveProfile(n,p.avatar);user=await store.me();await refresh();busy=false;first?resume():(go('list',{id:null}),say('Saved.'))}
  catch(e){oops('profile',e);busy=false;$('psave').disabled=false;say(why(e))}
}
async function signInWith(p){
  try{await store.signIn(p)}catch(e){oops('sign in',e);say('Sign-in didn’t start. Check your internet and try again.')}
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const D=b.dataset;
  if(b.id==='add')return add();
  if(D.fil){S.fil=S.fil.includes(D.fil)?S.fil.filter(x=>x!==D.fil):[...S.fil,D.fil];return draw()}
  if(D.open)return open(D.open);
  if(D.with)return signInWith(D.with);
  if(D.del)return del(D.del,D.id);
  if(D.sure){const y=$('panel').scrollTop;S.sure=D.sure;draw();$('panel').scrollTop=y;return}
  if(b.id==='me')return user?setup():go('signin',{id:null});
  if(D.go){const m=MARKS[D.go];return map.setView([m[1],m[2]],16)}
  if(b.id==='find')return locate();
  ({add,rate,signout:async()=>{await store.signOut();user=null;await refresh();go('list',{id:null})},mine:()=>locate(),nearest:()=>{S.near=!S.near;if(S.near&&!me)locate();draw()},
    debug:async()=>{const t=['Bidet Cebu '+VERSION,'Account: '+(user?.username?'signed in'+(user.admin?' (admin)':''):user?'no username yet':'signed out'),'Places: '+spots.length+', ratings: '+revs.length,'GPS: '+(me?'on, accurate to '+Math.round(me.acc)+' m':'off'),'Screen: '+innerWidth+'x'+innerHeight,navigator.userAgent,'Errors: '+(errors.join(' | ')||'none')].join('\n');
      try{await navigator.clipboard.writeText(t);say('Debug info copied. Paste it to Claude with what went wrong.')}catch{say(t)}},
back:()=>{go('list',{id:null});},clear:()=>{$('q').value='';go('list',{q:'',fil:[]})},
    cancel:()=>go(S.id?'detail':'list',{draft:null}),keep:()=>{const y=$('panel').scrollTop;S.sure=null;draw();$('panel').scrollTop=y},
    here:()=>{const c=map.getCenter();if(!inCebu(c.lat,c.lng))return say('Move the pin to somewhere in Cebu first.');go('form',{draft:{...blank,isNew:true,lat:+c.lat.toFixed(6),lng:+c.lng.toFixed(6)}})}
  })[D.act]?.();
});
document.addEventListener('submit',e=>{e.preventDefault();e.target.id==='pform'?saveProfile():save()});
document.addEventListener('input',e=>{
  const t=e.target;
  if(t.id==='q'){S.q=t.value;$('body').innerHTML=list();drawPins();return}
  if(t.id==='xy'){const m=t.value.match(/(-?\d+\.\d+)[,\s]+(-?\d+\.\d+)/);if(m){inCebu(+m[1],+m[2])?(say(''),map.setView([+m[1],+m[2]],17)):say('Those coordinates are outside Cebu.')}return}
  if(S.view==='account'){
    const p=S.prof,[k,c]=p.avatar.split('-');
    if(t.id==='uname'){p.username=t.value;document.querySelector('.pick text').textContent=(t.value||'?')[0].toUpperCase()}
    if(t.name==='pic')p.avatar=t.value+'-'+c;
    if(t.name==='tint'){p.avatar=k+'-'+t.value;document.querySelectorAll('.pick circle').forEach(x=>x.setAttribute('fill',TINT[t.value]))}
    $('prev').innerHTML=face(p.avatar,p.username,56)+`<b>${esc(p.username||'Your username')}</b>`;return;
  }
  const d=S.draft;if(!d)return;
  if(t.name==='anon'){d.anon=t.value==='1';return}
  if(t.type==='radio')d[t.name]=t.name==='kind'?t.value:+t.value;else d[t.id]=t.type==='checkbox'?t.checked:t.value;
  if(t.name==='kind')for(const k of['pressure','cond'])document.querySelector(`[data-r=${k}]`).hidden=!hosed(d.kind);
  if(t.id==='access')$('feebox').hidden=t.value!=='paid';
});
const fresh=()=>{if(S.view==='list'||S.view==='detail'){const y=$('panel').scrollTop;draw();$('panel').scrollTop=y}};
async function refresh(){
  try{const d=await store.load();spots=d.spots;revs=d.reviews;ready=true;fresh()}
  catch(e){oops('load',e);ready=true;fresh();say('Saved bidets couldn’t be loaded. Check your internet and reload.')}
}
async function boot(){
  try{geo=await(await fetch('barangays.json')).json()}catch(e){oops('barangays',e)}
  draw();
  // Google and GitHub send people back here with either a code or an error in the address.
  const back=new URLSearchParams(location.search),err=back.get('error_description')||back.get('error')||new URLSearchParams(location.hash.slice(1)).get('error_description');
  try{user=await store.me()}catch(e){oops('session',e)}
  await refresh();
  if(back.has('code')||err)history.replaceState(null,'',location.pathname);
  if(err){oops('sign in',err);say('Sign-in didn’t finish: '+err)}
  else if(user&&!user.username)setup();
  else if(back.has('code')){if(user)resume();else say('Sign-in didn’t finish. Please try again in the same browser.')}
  // Pick up other people's ratings when the page is opened again.
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!busy)refresh()});
}
boot();
