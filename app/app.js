{
const T=window.TRIP,G=window.GEO,P=T.PLACES,PH=window.PHOTOS||{},D=T.DAYS;
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const ic=n=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]||''}</svg>`;
const inClaude=!!window.claude||self!==top, still=matchMedia('(prefers-reduced-motion:reduce)').matches, small=()=>innerWidth<900;
const CAT={landmark:['Landmarks','landmark','#ffb35c'],museum:['Museums','box','#c9a2ff'],food:['Food','utensils','#ff8f6b'],view:['Views','telescope','#8fd3ff'],photo:['Photo spots','camera','#ffe27a'],show:['Shows','drama','#ff85c0'],park:['Parks','trees','#7fe3a1'],lights:['Holiday lights','sparkles','#fff1b8'],shop:['Shopping','shopping-bag','#f2a6ff'],sport:['Sport','trophy','#ffa24d'],transit:['Boats and trams','ship','#5fe3dc']};
for(const id in P){P[id].id=id;P[id].at=G.at[id]}

/* ---------- saved state: one value per key, kept on this device and, inside Claude, synced to the account ---------- */
const S={done:{},got:{},book:{},pack:{},notes:{},spend:[],pins:[],home:null,budget:1300,look:'sunset',sound:true,seen:false,ts:{}};
try{Object.assign(S,JSON.parse(localStorage.getItem('gta-nyc')||'{}'))}catch{}
let push=()=>{};
const LOCAL=new Set(['look','sound','seen']);
function save(k){S.ts[k]=Date.now();store();if(!LOCAL.has(k))push(k)}
function store(){try{localStorage.setItem('gta-nyc',JSON.stringify(S))}catch{}}
(async()=>{ if(!inClaude)return; for(let i=0;i<40&&!window.claude?.use;i++)await new Promise(r=>setTimeout(r,250)); if(!window.claude?.use)return;
  try{
    const [db,user]=await Promise.all([claude.use('db'),claude.use('user')]); const uid=db&&user&&await user.id(); if(!uid)return;
    const base='data/users/'+uid, busy={}, again={}; let ready=false;
    push=async k=>{ if(!ready){return} if(busy[k]){again[k]=1;return} busy[k]=1;
      try{await db.doc(base+'/'+k).set({v:JSON.stringify(S[k]??null),t:S.ts[k]})}catch{} busy[k]=0; if(again[k]){again[k]=0;push(k)} };
    db.collection(base).onSnapshot(s=>{ let ch=false; const there={};
      for(const d of s.docs){const r=d.data(),k=d.id; there[k]=r.t; if(!(k in S)||LOCAL.has(k)||k==='ts')continue;
        if(r.t>(S.ts[k]||0)){try{S[k]=JSON.parse(r.v);S.ts[k]=r.t;ch=true}catch{}}}
      if(ch){store();refresh()}
      if(!s.metadata?.fromCache&&!ready){ready=true;for(const k in S.ts)if(!LOCAL.has(k)&&S.ts[k]>(there[k]||0))push(k)}
    });
  }catch{} })();

/* ---------- dates ---------- */
const at=s=>new Date(s+'T12:00:00Z'), fmt=(s,o)=>at(s).toLocaleDateString('en-GB',{timeZone:'UTC',...o});
const nycDay=()=>new Intl.DateTimeFormat('en-CA',{timeZone:T.tz}).format(new Date());
const todayIx=()=>D.findIndex(d=>d.d===nycDay());
const longDay=d=>fmt(d.d,{weekday:'long',day:'numeric',month:'long'});
const clock=t=>{const[h,m]=t.split(':').map(Number);return `${h%12||12}:${String(m).padStart(2,'0')} ${h<12?'am':'pm'}`};
const usd=n=>'$'+Math.round(n).toLocaleString('en-US');

/* ---------- sound ---------- */
let AC; const note=(f,t,l,v=.07,w='triangle')=>{const o=AC.createOscillator(),g=AC.createGain();o.type=w;o.frequency.value=f;g.gain.setValueAtTime(0,AC.currentTime+t);g.gain.linearRampToValueAtTime(v,AC.currentTime+t+.015);g.gain.exponentialRampToValueAtTime(.0001,AC.currentTime+t+l);o.connect(g).connect(AC.destination);o.start(AC.currentTime+t);o.stop(AC.currentTime+t+l)};
function snd(k){ if(!S.sound)return; try{AC??=new AudioContext();AC.resume();
  if(k==='tap')note(520,0,.07,.03);
  if(k==='tick'){note(660,0,.12);note(990,.07,.18)}
  if(k==='pass'){[[196,0],[247,0],[294,0],[370,.02],[220,.42],[277,.42],[330,.42],[415,.44],[294,.9],[370,.9],[440,.9],[554,.92],[740,1.0]].forEach(([f,t])=>note(f,t,t>.8?2.2:.5,.05,'sawtooth'));[98,110,147].forEach((f,i)=>note(f,i*.44,i>1?2:.5,.12))}
 }catch{} }

/* ---------- mission progress ---------- */
const key=(i,j)=>i+'-'+j, isDone=(i,j)=>!!S.done[key(i,j)], count=i=>D[i].steps.filter((_,j)=>isDone(i,j)).length, passed=i=>count(i)===D[i].steps.length;
const KEEP=Object.values(P).filter(p=>p.k), spent=(f=()=>1)=>S.spend.filter(f).reduce((a,e)=>a+e.a,0);
const km=(a,b)=>{const k=Math.PI/180,x=(b[0]-a[0])*k*Math.cos((a[1]+b[1])/2*k),y=(b[1]-a[1])*k;return Math.hypot(x,y)*6371};
const walkKm=i=>(G.routes[i]||[]).filter(l=>l.m==='walk').reduce((a,l)=>a+l.km,0);
const photo=id=>PH[id]?`background-image:url(img/${id}.jpg)`:'';
const heat=n=>`<span class="heat" role="img" aria-label="Intensity ${n} out of 5">${[1,2,3,4,5].map(i=>`<svg viewBox="0 0 24 24" class="${i<=n?'y':''}">${ICONS.star}</svg>`).join('')}</span>`;

let day=Math.max(0,todayIx()), place=null, tab='map', all=false, off=new Set(), me=null;

/* ---------- map ---------- */
const LOOKS={
 sunset:{n:'Sunset',i:'sunset',water:'#e2607f',land:'#3a1657',park:'#2b4a63',road:'#8a3f8f',main:'#ff9f78',rail:'#6b3a86',b:['#57257a','#8a3788','#e0607f','#ffb27a'],label:'#fff0e2',halo:'#2a0f45',wl:'#5a1747',sky:['#5a1f7d','#ff9d6c','#ff7a86']},
 midnight:{n:'Midnight',i:'moon',water:'#0d2350',land:'#1a0d33',park:'#123c45',road:'#3d2a66',main:'#ff3d8f',rail:'#4a3a78',b:['#2c1b52','#3d2a78','#2f7fa8','#3fe0d0'],label:'#e9dcff',halo:'#12082a',wl:'#7fb4e8',sky:['#0a0620','#5a1f7d','#3a1657']},
 day:{n:'Daylight',i:'sun',water:'#3ccad0',land:'#ffe9d2',park:'#a9dfa2',road:'#ffffff',main:'#ffb27a',rail:'#d9b9a6',b:['#ffd9bd','#ffc3a6','#ff9f94','#ff7fa0'],label:'#4a1b5c',halo:'#fff4e8',wl:'#0b6f7d',sky:['#48b9e8','#ffe9d2','#bdeef0']}
};
/* ---------- offline copy: the page downloads map parts and photos itself, so progress is visible and it resumes ---------- */
const canStore=!inClaude&&'caches'in window&&'serviceWorker'in navigator, installed=navigator.standalone===true||matchMedia('(display-mode:standalone)').matches, iphone=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const O={have:0,all:0,run:false,err:false};
async function offline(get=true){ if(!canStore||O.run)return; O.run=get;O.err=false;
  try{ await navigator.serviceWorker.ready; const c=await caches.open('grand-trip-assets'), urls=[...parts,...Object.keys(PH).map(k=>`img/${k}.jpg`)];
    const have=new Set((await c.keys()).map(r=>new URL(r.url).pathname)), todo=urls.filter(u=>!have.has(new URL(u,location.href).pathname)); O.all=urls.length;O.have=O.all-todo.length;offUI();
    if(get&&todo.length){ navigator.storage?.persist?.().catch(()=>{}); const job=async()=>{for(let u;u=todo.shift();){const r=await fetch(u);if(!r.ok)throw Error(u);if(!await c.match(u))await c.put(u,r);O.have++;offUI()}}; await Promise.all([job(),job(),job()]); if(O.have===O.all)toast('Saved. Everything now works offline') }
  }catch{O.err=true} O.run=false;offUI() }
const offHTML=()=>{const ok=O.all&&O.have>=O.all;return `<h2>Offline</h2>${iphone&&!installed?`<p style="margin-bottom:10px">To install on iPhone: in Safari tap Share, then Add to Home Screen. Open it from the new icon once on wifi and wait for this section to say it is saved.</p>`:''}<p style="color:var(--soft);margin-bottom:10px">${ok?'Saved on this device. The map, missions and photos all work with no signal.':O.err?'The download stopped. Check your connection and carry on from where it left off.':O.run?`Saving the map and photos, ${O.have} of ${O.all||'...'}. Keep the app open.`:'About 46 MB. Save it on wifi.'}</p>${ok?'':`<div class="meter" style="margin-bottom:12px"><i style="width:${O.all?O.have/O.all*100:0}%"></i></div>${O.run?'':`<button class="go" data-a="offline">${O.err?'Carry on':'Save for offline'}</button>`}`}`};
const offUI=()=>{const e=$('#off');if(e)e.innerHTML=offHTML()};
const CHUNK=1048576, parts=Array.from({length:31},(_,i)=>`map/nyc-${String(i).padStart(2,'0')}.json`), got={};
const chunk=i=>got[i]??=fetch(parts[i]).then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(j=>{const s=atob(j.data),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u.buffer}).catch(e=>{delete got[i];throw e});
const source={getKey:()=>'nyc',getBytes:async(o,l)=>{const a=Math.floor(o/CHUNK),z=Math.min(parts.length-1,Math.floor((o+l-1)/CHUNK));const bs=await Promise.all(Array.from({length:z-a+1},(_,i)=>chunk(a+i)));
  const u=new Uint8Array(l);let w=0;bs.forEach((b,i)=>{const s=i?0:o-a*CHUNK,p=new Uint8Array(b,s,Math.min(b.byteLength-s,l-w));u.set(p,w);w+=p.length});return{data:u.buffer.slice(0,w)}}};
function style(k){const c=LOOKS[k],v={source:'nyc'},w=(...s)=>['interpolate',['exponential',1.6],['zoom'],...s],txt=(size,f)=>({'text-font':[f||'Barlow Condensed Bold'],'text-size':size,'text-max-width':7});
 const ht=['coalesce',['get','height'],8], line=(id,f,col,wd,mz=0)=>({id,type:'line',...v,'source-layer':'roads',minzoom:mz,filter:f,layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':col,'line-width':wd}});
 return {version:8,sources:{nyc:{type:'vector',tiles:['nyc://{z}/{x}/{y}'],minzoom:0,maxzoom:14,attribution:'© OpenStreetMap contributors, Protomaps'},route:{type:'geojson',data:route()},boros:{type:'geojson',data:{type:'FeatureCollection',features:[['MANHATTAN',-73.968,40.787],['BROOKLYN',-73.95,40.645],['QUEENS',-73.82,40.715],['THE BRONX',-73.868,40.858],['STATEN ISLAND',-74.15,40.585]].map(([n,...c])=>({type:'Feature',properties:{n},geometry:{type:'Point',coordinates:c}}))}}},
  sky:{'sky-color':c.sky[0],'horizon-color':c.sky[1],'fog-color':c.sky[2],'sky-horizon-blend':.7,'horizon-fog-blend':.6,'fog-ground-blend':.75},
  light:{anchor:'map',color:'#ffe3cf',intensity:.42,position:[1.4,255,50]},
  layers:[{id:'bg',type:'background',paint:{'background-color':c.land}},
  {id:'earth',type:'fill',...v,'source-layer':'earth',filter:['==',['geometry-type'],'Polygon'],paint:{'fill-color':c.land}},
  {id:'park',type:'fill',...v,'source-layer':'landuse',filter:['in',['get','kind'],['literal',['park','nature_reserve','forest','wood','grass','cemetery','golf_course','garden','zoo','recreation_ground','playground','pitch','beach','national_park','protected_area','village_green','meadow','scrub','wetland']]],paint:{'fill-color':['match',['get','kind'],'beach',k==='day'?'#ffd58f':'#c97a6a',c.park]}},
  {id:'water',type:'fill',...v,'source-layer':'water',filter:['==',['geometry-type'],'Polygon'],paint:{'fill-color':c.water}},
  line('rail',['==',['get','kind'],'rail'],c.rail,w(10,.4,16,2),11),
  line('path',['==',['get','kind'],'path'],c.road,w(14,.4,18,3),14.5),
  line('minor',['==',['get','kind'],'minor_road'],c.road,w(11,.25,13,.9,16,5,19,24),11),
  line('major',['==',['get','kind'],'major_road'],k==='day'?'#fff':c.road,w(8,.4,12,1.5,16,9,19,36),8),
  line('majorin',['==',['get','kind'],'major_road'],c.main,w(11,.2,14,1,17,3),11.5),
  line('hwy',['==',['get','kind'],'highway'],c.main,w(6,.5,11,1.7,14,3.5,17,12),6),
  {id:'bld',type:'fill-extrusion',...v,'source-layer':'buildings',minzoom:12.8,paint:{'fill-extrusion-color':['interpolate',['linear'],ht,0,c.b[0],40,c.b[1],150,c.b[2],340,c.b[3]],'fill-extrusion-height':['interpolate',['linear'],['zoom'],12.8,0,13.6,ht],'fill-extrusion-base':['coalesce',['get','min_height'],0],'fill-extrusion-opacity':.9,'fill-extrusion-vertical-gradient':true}},
  {id:'rcase',type:'line',source:'route',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#1d0a35','line-width':w(10,5,16,13),'line-opacity':.75}},
  {id:'rwalk',type:'line',source:'route',filter:['==',['get','m'],'walk'],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':k==='day'?'#e0146e':'#ff4fa0','line-width':w(10,3,16,8)}},
  {id:'rride',type:'line',source:'route',filter:['!=',['get','m'],'walk'],paint:{'line-color':['match',['get','m'],'ferry','#3fe0d0','#ffd27a'],'line-width':w(10,3,16,7),'line-dasharray':[1.6,1.1]}},
  {id:'street',type:'symbol',...v,'source-layer':'roads',minzoom:15,filter:['in',['get','kind'],['literal',['major_road','minor_road']]],layout:{...txt(14),'symbol-placement':'line','text-field':['coalesce',['get','name:en'],['get','name']]},paint:{'text-color':c.label,'text-halo-color':c.halo,'text-halo-width':1.5}},
  {id:'hood',type:'symbol',...v,'source-layer':'places',minzoom:11.6,maxzoom:16,filter:['in',['get','kind'],['literal',['neighbourhood','macrohood']]],layout:{...txt(w(11,13,15,19)),'text-field':['coalesce',['get','name:en'],['get','name']],'text-padding':14},paint:{'text-color':c.label,'text-halo-color':c.halo,'text-halo-width':1.6,'text-opacity':.9}},
  {id:'boro',type:'symbol',source:'boros',maxzoom:12.6,layout:{...txt(w(9,20,12,40),'Anton'),'text-field':['get','n'],'text-letter-spacing':.04},paint:{'text-color':c.label,'text-halo-color':c.halo,'text-halo-width':2}}
 ]}}
const route=()=>({type:'FeatureCollection',features:(G.routes[day]||[]).map(l=>({type:'Feature',properties:{m:l.m},geometry:{type:'LineString',coordinates:l.c}}))});
let map, marks={}, homeMark, meMark;
function pad(){return small()?{top:150,bottom:innerHeight*sheet+124,left:40,right:78}:{top:120,left:$('#panel').offsetWidth+70,right:100,bottom:150}}
const ease=o=>still?{...o,duration:0}:o;
function frame(i=day){ if(!map)return; const pts=(G.routes[i]||[]).flatMap(l=>l.c); D[i].steps.forEach(s=>s[1]&&pts.push(P[s[1]].at)); if(!pts.length){ if(S.home)pts.push(S.home); else{map.flyTo(ease({center:small()?[-73.97,40.66]:[-73.99,40.735],zoom:small()?9.6:10.7,pitch:40,bearing:0,padding:{top:0,left:0,right:0,bottom:0}}));return} }
  const b=pts.reduce((b,p)=>b.extend(p),new maplibregl.LngLatBounds(pts[0],pts[0]));
  map.fitBounds(b,ease({padding:pad(),pitch:small()?38:52,bearing:D[i].boro==='Manhattan'&&i!==13?29:-14,maxZoom:15.6,duration:1800}))}
function fly(p,z=16.2){map.flyTo(ease({center:p,zoom:z,pitch:60,bearing:map.getBearing(),offset:small()?[0,-innerHeight*.17]:[$('#panel').offsetWidth/2,0],duration:1500}))}
function blips(){ if(!map)return; const steps={}; D[day].steps.forEach((s,j)=>{if(s[1])(steps[s[1]]??=[]).push(j)});
  const near=new Set([...(D[day].eats||[]).map(e=>e[0]),...(D[day].side||[]).map(s=>s[2])]); let n=0; const num={}; for(const id of D[day].steps.map(s=>s[1]))if(id&&!num[id])num[id]=++n;
  const list=[...Object.values(P),...S.pins.map(p=>({...p,at:p.ll,c:'photo',pin:1}))];
  for(const id in marks)if(!list.some(p=>p.id===id)){marks[id].remove();delete marks[id]}
  for(const p of list){ if(!p.at)continue; let m=marks[p.id]; if(!m){const el=document.createElement('button');el.onclick=e=>{e.stopPropagation();snd('tap');openPlace(p.id)};m=marks[p.id]=new maplibregl.Marker({element:el}).setLngLat(p.at).addTo(map)}
    const el=m.getElement(),st=steps[p.id],show=st||near.has(p.id)||(p.pin&&(all||p.d===day))||(all&&!off.has(p.c))||place===p.id;
    const cls='blip maplibregl-marker maplibregl-marker-anchor-center'+(st?' step':near.has(p.id)||p.pin?'':' dot')+(st&&st.every(j=>isDone(day,j))?' done':'')+(place===p.id?' on':'');
    if(el.className!==cls)el.className=cls; el.style.display=show?'':'none'; el.style.setProperty('--c',CAT[p.c][2]); el.setAttribute('aria-label',p.n);
    const h=`<b>${st?num[p.id]:ic(p.pin?'map-pin':CAT[p.c][1])}</b><span class="tag">${esc(p.n)}</span>`; if(el._h!==h)el.innerHTML=el._h=h }
  homeMark?.remove();homeMark=null; if(S.home){const el=document.createElement('div');el.className='blip home';el.innerHTML=`<b>${ic('house')}</b><span class="tag">Safehouse</span>`;homeMark=new maplibregl.Marker({element:el}).setLngLat(S.home).addTo(map)}
}
function initMap(){
  const pm=new pmtiles.PMTiles(source);
  maplibregl.addProtocol('nyc',async r=>{const[z,x,y]=r.url.slice(6).split('/').map(Number);const t=await pm.getZxy(z,x,y);return{data:t?t.data:new ArrayBuffer(0)}});
  map=new maplibregl.Map({container:'map',style:style(LOOKS[S.look]?S.look:'sunset'),center:[-74.012,40.69],zoom:12.2,pitch:60,bearing:20,minZoom:8.6,maxZoom:18.5,maxPitch:72,maxBounds:[[-74.75,40.3],[-73.3,41.12]],attributionControl:{compact:true},canvasContextAttributes:{antialias:true}});
  let hold; const ask=(ll,pt)=>{clearTimeout(hold);popAt(ll,pt)};
  map.on('contextmenu',e=>ask(e.lngLat,e.point));
  map.on('touchstart',e=>{clearTimeout(hold);if(e.points.length===1)hold=setTimeout(()=>ask(e.lngLat,e.point),600)});
  for(const k of ['touchend','touchmove','movestart'])map.on(k,()=>clearTimeout(hold));
  map.on('click',()=>{$('#pop').hidden=true});
  let n=0;const prog=$('#load');map.on('sourcedata',()=>{prog.style.width=Math.min(94,4+ ++n*2)+'%'});
  return new Promise(r=>{let ok=0;const f=()=>{if(!ok){ok=1;prog.style.width='100%';r()}};map.once('idle',f);map.once('load',()=>setTimeout(f,2500));setTimeout(f,12000)});
}

/* ---------- panels ---------- */
const gmap=p=>`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(p.pin?p.at.slice().reverse().join(','):p.n+', New York')}&travelmode=transit`;
const ext=(u,l,c='alt')=>`<a class="${c}" href="${esc(u)}" target="_blank" rel="noopener">${l}</a>`;
const tick=(on,act,label)=>`<button class="tick" role="checkbox" aria-checked="${!!on}" data-a="${act}" aria-label="${esc(label)}"><i>${ic('check')}</i></button>`;
const prow=(p,sub)=>`<button class="row" data-a="place:${p.id}" style="--c:${CAT[p.c][2]}"><i class="ic">${ic(p.pin?'map-pin':CAT[p.c][1])}</i><div><b>${esc(p.n)}</b><span>${esc(sub)}</span></div>${ic('chevron-right')}</button>`;
function mission(){ const d=D[day],nx=d.steps.findIndex((_,j)=>!isDone(day,j)),legs=G.routes[day]||[]; let prev=null;
  const steps=d.steps.map((s,j)=>{ let leg=''; if(s[1]&&prev&&prev!==s[1]){const l=legs.find(l=>l.k===prev+'>'+s[1]); if(l)leg=`<li class="leg ${l.m}">${l.m==='walk'?`${l.min} min walk, ${l.km} km`:l.m==='ferry'?(l.k==='ellis>seaport'?'Ferry back, then a short walk':'Ferry'):`Subway or car, ${l.km.toFixed(1)} km`}</li>`} if(s[1])prev=s[1];
    const inner=`<b>${s[0]?`<time>${clock(s[0])}</time>`:''}${esc(s[2])}</b><span>${esc(s[3])}</span>`;
    return leg+`<li class="st ${isDone(day,j)?'dn':j===nx?'next':''}">${tick(isDone(day,j),'done:'+j,s[2])}${s[1]?`<button class="tx" data-a="place:${s[1]}">${inner}</button>`:`<div class="tx">${inner}</div>`}</li>`}).join('');
  const pins=S.pins.filter(p=>p.d===day), w=walkKm(day), hm=S.home&&d.steps.find(s=>s[1]);
  return `<div class="hero" style="${photo(d.img)}"><h2>${esc(d.t)}</h2><p>${longDay(d)}, ${esc(d.area)}</p></div>
  <div class="sec"><p class="lead">${esc(d.brief)}</p>
  <div class="acts">${passed(day)?`<button class="go" data-a="cheer">${ic('trophy')}Mission passed</button>`:legs.length?`<button class="go" data-a="tour">${ic('play')}Fly the route</button>`:''}<button class="alt" data-a="frame">${ic('map')}Show on map</button></div></div>
  <div class="sec"><h3>Objectives</h3><ol class="obj">${steps}</ol>${w||hm?`<p class="credit" style="padding:8px 0 0">${w?`${w.toFixed(1)} km on foot between stops. `:''}${hm?`First stop is ${km(S.home,P[hm[1]].at).toFixed(1)} km from your safehouse in a straight line.`:''}</p>`:''}</div>
  ${d.warn?`<div class="warn">${ic('triangle-alert')}<div>${esc(d.warn)}</div></div>`:''}
  ${d.eats?.length?`<div class="sec"><h3>Eat here</h3><div class="rows">${d.eats.map(e=>prow(P[e[0]],e[1])).join('')}</div></div>`:''}
  ${d.side?.length||pins.length?`<div class="sec"><h3>Side missions</h3><div class="rows">${(d.side||[]).map(s=>s[2]?prow({...P[s[2]],n:s[0]},s[1]):`<div class="row"><i class="ic off">${ic('star')}</i><div><b>${esc(s[0])}</b><span>${esc(s[1])}</span></div></div>`).join('')}${pins.map(p=>prow({...p,c:'photo',pin:1},'Your own pin')).join('')}</div></div>`:''}
  ${d.links.length?`<div class="sec"><h3>Book and check</h3><div class="acts" style="margin-top:0">${d.links.map(l=>ext(l[1],esc(l[0])+ic('external-link'))).join('')}</div></div>`:''}
  <div class="sec"><h3><label for="note">Notes</label></h3><textarea id="note" placeholder="Booking codes, who's driving, what to bring">${esc(S.notes[day])}</textarea></div>
  ${PH[d.img]?`<p class="credit">Photo: <a href="${esc(PH[d.img][2])}" target="_blank" rel="noopener">${esc(PH[d.img][0]||'Wikimedia Commons')}, ${esc(PH[d.img][1])}</a>, recoloured</p>`:''}`}
const find=id=>P[id]||(q=>q&&{...q,at:q.ll,c:'photo',pin:1,d:'A pin you dropped on the map.'})(S.pins.find(p=>p.id===id));
function placeCard(){ const p=find(place); if(!p){place=null;return mission()}
  const days=D.map((d,i)=>[d,i]).filter(([d])=>d.steps.some(s=>s[1]===p.id)||(d.eats||[]).some(e=>e[0]===p.id)||(d.side||[]).some(s=>s[2]===p.id));
  const near=Object.values(P).filter(q=>q.id!==p.id&&q.at).map(q=>[km(p.at,q.at),q]).sort((a,b)=>a[0]-b[0]).slice(0,4).filter(x=>x[0]<2.5);
  const from=me||S.home;
  return `<div class="hero" style="${photo(p.id)}"><button class="back" data-a="back">${ic('chevron-left')}${esc(D[day].t)}</button><h2>${esc(p.n)}</h2><p>${p.pin?'Your pin':CAT[p.c][0]}${from?`, ${km(from,p.at).toFixed(1)} km from ${me?'you':'your safehouse'}`:''}</p></div>
  <div class="sec"><p class="lead">${esc(p.d)}</p><div class="acts">${ext(gmap(p),ic('navigation')+'Directions','go')}${p.u?ext(p.u,'Official site'+ic('external-link')):''}${p.pin?`<button class="alt" data-a="unpin:${p.id}">${ic('trash-2')}Delete pin</button>`:''}</div></div>
  ${p.s?`<div class="sec"><div class="row"><i class="ic" style="--c:#5fe3dc">${ic('train-front')}</i><div><b>Getting there</b><span>${esc(p.s)}</span></div></div></div>`:''}
  ${p.k?`<div class="sec"><div class="ck ${S.got[p.id]?'dn':''}">${tick(S.got[p.id],'got:'+p.id,p.e)}<div><b>${esc(p.e)}</b><span>Collectible</span></div></div></div>`:''}
  ${days.length?`<div class="sec"><h3>Part of</h3><div class="rows">${days.map(([d,i])=>`<button class="row" data-a="day:${i}"><i class="ic off"><b>${at(d.d).getUTCDate()}</b></i><div><b>${esc(d.t)}</b><span>${longDay(d)}</span></div>${ic('chevron-right')}</button>`).join('')}</div></div>`:''}
  ${near.length?`<div class="sec"><h3>Close by</h3><div class="rows">${near.map(([k,q])=>prow(q,`${k<1?Math.round(k*100)*10+' m':k.toFixed(1)+' km'} away. ${CAT[q.c][0]}`)).join('')}</div></div>`:''}
  ${PH[p.id]?`<p class="credit">Photo: <a href="${esc(PH[p.id][2])}" target="_blank" rel="noopener">${esc(PH[p.id][0]||'Wikimedia Commons')}, ${esc(PH[p.id][1])}</a>, recoloured</p>`:''}`}

const PAGES={
 missions:()=>`<h1>Missions</h1><p class="sub">${D.filter((_,i)=>passed(i)).length} of ${D.length} passed. Stars show how demanding each day is.</p><div class="posters">${D.map((d,i)=>`<button class="poster" data-a="day:${i}" style="${photo(d.img)}">${passed(i)?'<span class="stamp">Passed</span>':i===todayIx()?'<span class="stamp" style="background:var(--gold)">Today</span>':''}<h2>${esc(d.t)}</h2><p>${fmt(d.d,{weekday:'short',day:'numeric',month:'short'})}, ${esc(d.area)}</p><div class="meta"><span>${count(i)}/${d.steps.length} objectives</span>${heat(d.heat)}</div></button>`).join('')}</div>`,
 prep:()=>{const n=T.BOOK.filter(b=>S.book[b[0]]).length;return `<h1>Prep work</h1><p class="sub">${n} of ${T.BOOK.length} booked. The list runs roughly in the order things sell out.</p><div class="cols"><div><h2>Book these</h2>${T.BOOK.map(b=>`<div class="ck ${S.book[b[0]]?'dn':''}">${tick(S.book[b[0]],'book:'+b[0],b[1])}<div><b>${esc(b[1])}</b><span>${esc(b[2])}</span></div>${ext(b[3],'Open'+ic('external-link'),'lk')}</div>`).join('')}
  <h2>Pack these</h2>${T.PACK.map((b,i)=>`<div class="ck ${S.pack[i]?'dn':''}">${tick(S.pack[i],'pack:'+i,b)}<div><b>${esc(b)}</b></div></div>`).join('')}</div>
  <div>${canStore?`<div id="off">${offHTML()}</div>`:''}<h2>Safehouse</h2><p style="color:var(--soft);margin-bottom:10px">${S.home?'Set. It shows on the map and each mission tells you how far it is.':'Mark where you\'re staying. Press and hold the map (right-click on a computer) at the spot and choose the safehouse option. It stays private to you.'}</p>${S.home?`<button class="alt" data-a="nohome">${ic('trash-2')}Remove</button>`:`<button class="go" data-a="sethome">${ic('house')}Choose it on the map</button>`}
  <h2>Closed days</h2><dl>${T.CLOSED.map(c=>`<div><dt>${esc(c[0])}</dt><dd>${esc(c[1])}</dd></div>`).join('')}</dl><h2>Street smarts</h2><dl>${T.TIPS.map(c=>`<div><dt>${esc(c[0])}</dt><dd>${esc(c[1])}</dd></div>`).join('')}</dl></div></div>`},
 collect:()=>{const n=KEEP.filter(p=>S.got[p.id]).length,sec=(t,f)=>`<h2>${t}</h2><div class="loot">${KEEP.filter(f).map(p=>`<button class="card ${S.got[p.id]?'got':''}" data-a="got:${p.id}" aria-pressed="${!!S.got[p.id]}"><div class="ph" style="--c:${CAT[p.c][2]};${photo(p.id)}">${PH[p.id]?'':ic(CAT[p.c][1])}</div><div class="b"><b>${esc(p.e)}</b><span>${esc(p.n)}</span></div></button>`).join('')}</div>`;
  return `<h1>Collectibles</h1><p class="sub">${n} of ${KEEP.length} found. Tap one when you've eaten it, crossed it or photographed it.</p><div class="meter"><i style="width:${n/KEEP.length*100}%"></i></div>${sec('Eat',p=>p.c==='food')}${sec('See and shoot',p=>p.c!=='food')}`},
 stats:()=>{const tot=D.reduce((a,d)=>a+d.steps.length,0),dn=D.reduce((a,_,i)=>a+count(i),0),g=KEEP.filter(p=>S.got[p.id]).length,pc=Math.round((dn+g)/(tot+KEEP.length)*100),wk=D.reduce((a,_,i)=>a+(G.routes[i]||[]).filter(l=>{const[x,y]=l.k.split('>');return l.m==='walk'&&[x,y].every(id=>D[i].steps.some((s,j)=>s[1]===id&&isDone(i,j)))}).reduce((s,l)=>s+l.km,0),0),sp=spent();
  const bs=['Manhattan','Brooklyn','Queens','Bronx','Staten Island'].map(b=>{let t=0,k=0;D.forEach((d,i)=>{if(d.boro===b){t+=d.steps.length;k+=count(i)}});return[b,k/t*100]});
  const cats=['Food','Tickets','Transport','Shopping','Other'].map(c=>[c,spent(e=>e.c===c)]).filter(c=>c[1]);
  return `<h1>Stats</h1><div class="score"><div><div class="big">${pc}%</div><span>Trip complete</span></div><div><div class="big">${D.filter((_,i)=>passed(i)).length}/${D.length}</div><span>Missions passed</span></div><div><div class="big">${g}/${KEEP.length}</div><span>Collectibles</span></div><div><div class="big">${wk.toFixed(1)} km</div><span>Walked between stops</span></div></div>
  <div class="cols"><div><h2>Wallet</h2><p style="font-size:18px;margin-bottom:8px"><b>${usd(sp)}</b> spent of <label for="budget">your budget</label>, ${sp<=S.budget?usd(S.budget-sp)+' left':usd(sp-S.budget)+' over'}</p><div class="meter"><i style="width:${Math.min(100,sp/(S.budget||1)*100)}%"></i></div>
  <div style="max-width:190px;margin:12px 0"><input id="budget" type="number" inputmode="numeric" min="0" step="50" value="${+S.budget}"></div>
  <form class="form" id="spend"><input id="amt" type="number" inputmode="decimal" step=".01" min="0.01" placeholder="$" aria-label="Amount in dollars" required><input id="what" placeholder="What was it?" aria-label="Description" maxlength="60"><select id="cat" aria-label="Category">${['Food','Tickets','Transport','Shopping','Other'].map(c=>`<option>${c}</option>`).join('')}</select><button class="go">Add</button></form>
  ${S.spend.length?S.spend.slice().reverse().map(e=>`<div class="exp"><span>${esc(e.l||e.c)} <span style="color:var(--dim)">${fmt(/^\d{4}-\d\d-\d\d$/.test(e.d)?e.d:T.start,{day:'numeric',month:'short'})}</span></span><em>$${(+e.a).toFixed(2)}</em><button data-a="unspend:${esc(e.id)}" aria-label="Delete">${ic('trash-2')}</button></div>`).join(''):'<p style="color:var(--dim)">Nothing spent yet. The guide\'s planning range is $900-$1,700 a person, before flights.</p>'}</div>
  <div><h2>Boroughs</h2>${bs.map(b=>`<div class="bl"><span>${b[0]}</span><div class="meter"><i style="width:${b[1]}%"></i></div><em>${Math.round(b[1])}%</em></div>`).join('')}${cats.length?`<h2>Where the money went</h2>${cats.map(c=>`<div class="bl"><span>${c[0]}</span><div class="meter"><i style="width:${c[1]/sp*100}%"></i></div><em>${usd(c[1])}</em></div>`).join('')}`:''}</div></div>`}
};
const TABS=[['map','Map','map'],['missions','Missions','list-checks'],['prep','Prep','ticket'],['collect','Collect','gem'],['stats','Stats','chart-no-axes-column']];
let wx='';
function chrome(){
  $('#tabs').innerHTML=TABS.map(t=>`<button data-a="tab:${t[0]}" aria-current="${tab===t[0]}">${ic(t[2])}${t[1]}</button>`).join('');
  const now=new Date().toLocaleTimeString('en-US',{timeZone:T.tz,hour:'numeric',minute:'2-digit'});
  $('#hud').innerHTML=(wx?`<span class="wx">${esc(wx)}</span>`:'')+heat(D[day].heat)+`<span class="cash">${usd(spent())}</span><span title="Time in New York">${now}</span>`;
}
function strip(){const t=todayIx();$('#days').innerHTML=D.map((d,i)=>`<button role="tab" data-a="day:${i}" aria-selected="${i===day}" class="${i===t?'now':''}" aria-label="${longDay(d)}, ${esc(d.t)}"><span>${fmt(d.d,{weekday:'short'})}</span><b>${at(d.d).getUTCDate()}</b><div class="pg"><i style="width:${count(i)/d.steps.length*100}%"></i></div></button>`).join('')}
function centre(){const s=$('#days'),b=s.children[day];s.scrollTo({left:b.offsetLeft-s.clientWidth/2+b.offsetWidth/2,behavior:still?'auto':'smooth'})}
function detail(top){const e=$('#detail'),y=e.scrollTop;e.innerHTML=place?placeCard():mission();e.scrollTop=top?0:y}
function page(top){const e=$('#page');document.body.dataset.tab=tab;e.hidden=tab==='map';if(tab!=='map'){const y=e.scrollTop;e.innerHTML=`<div class="wrap">${PAGES[tab]()}</div>`;e.scrollTop=top?0:y}}
function tools(){$('#tools').innerHTML=[['locate','me','Find me',!!me,inClaude],['layers','all','Show every place',all],[LOOKS[S.look].i,'look','Change map look: '+LOOKS[S.look].n],['plus','in','Zoom in'],['minus','out','Zoom out'],[S.sound?'volume-2':'volume-x','sound','Sound']].filter(t=>!t[4]&&!(small()&&(t[1]==='in'||t[1]==='out'))).map(t=>`<button data-a="${t[1]}" title="${t[2]}" aria-label="${t[2]}" ${t[3]!==undefined?`aria-pressed="${t[3]}"`:''}>${ic(t[0])}</button>`).join('');
  $('#legend')?.remove(); if(all){const l=document.createElement('div');l.id='legend';l.innerHTML=Object.entries(CAT).map(([k,c])=>`<button data-a="cat:${k}" aria-pressed="${!off.has(k)}" style="--c:${c[2]}"><i>${ic(c[1])}</i>${c[0]}</button>`).join('');document.body.append(l)}}
function refresh(){chrome();strip();const a=document.activeElement;if(a?.id!=='note')detail();if(!['amt','what','budget'].includes(a?.id))page();blips()}
let tt;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),3600)}

function setDay(i){day=i;place=null;stop();map?.getSource('route')?.setData(route());chrome();strip();centre();detail(1);blips()}
function openPlace(id){stop();place=id;if(tab!=='map')setTab('map');detail(1);blips();const p=find(id);if(p?.at)fly(p.at);if(small()&&sheet<.3)setSheet(.46)}
function setTab(t){tab=t;stop();$('#pop').hidden=true;chrome();page(1)}

/* fly-through of the day's stops */
let run=0;const stop=()=>{run++};
async function tour(){const my=++run,ids=[...new Set(D[day].steps.map(s=>s[1]).filter(Boolean))];if(small())setSheet(.2);
  for(const[i,id]of ids.entries()){if(my!==run)return;place=id;blips();toast(`${i+1}. ${P[id].n}`);map.flyTo(ease({center:P[id].at,zoom:16.3,pitch:66,bearing:(29+i*38)%360,offset:small()?[0,-30]:[$('#panel').offsetWidth/2,0],duration:3000,curve:1.3}));await new Promise(r=>setTimeout(r,still?1800:4100))}
  if(my===run){place=null;blips();detail();frame()}}

function cheer(){const d=D[day],el=$('#passed'),m=spent(e=>e.d===d.d);snd('pass');el.innerHTML=`<div class="big">Mission passed</div><p>${esc(d.t)}</p><ul><li>${d.steps.length} objectives</li>${walkKm(day)?`<li>${walkKm(day).toFixed(1)} km walked</li>`:''}${m?`<li>${usd(m)} spent</li>`:''}</ul><button class="alt" autofocus>Continue</button>`;el.hidden=false;el.querySelector('button').focus()}
$('#passed').onclick=()=>{$('#passed').hidden=true};

function popAt(ll,pt){const p=$('#pop');p.hidden=false;p.style.left=Math.max(8,Math.min(innerWidth-278,pt.x-135))+'px';p.style.top=Math.max(70,Math.min(innerHeight-290,pt.y-60))+'px';p._ll=[+ll.lng.toFixed(5),+ll.lat.toFixed(5)];
  p.innerHTML=`<button class="x" data-a="nopop" aria-label="Close">${ic('x')}</button><h3>Drop something here</h3><form id="pinform" style="display:grid;gap:8px"><input id="pinname" placeholder="Name this pin" aria-label="Pin name" maxlength="50" required><button class="go">${ic('map-pin')}Add to ${esc(fmt(D[day].d,{day:'numeric',month:'short'}))}</button></form><button class="alt" data-a="homehere">${ic('house')}Make this the safehouse</button>`}

const ACT={
 offline:()=>offline(),
 tab:t=>{snd('tap');setTab(t)}, day:i=>{snd('tap');if(tab!=='map')setTab('map');setDay(+i);frame()}, place:id=>{snd('tap');openPlace(id)}, back:()=>{place=null;detail(1);blips();frame()},
 frame:()=>{if(small())setSheet(.2);frame()}, tour, cheer,
 done:j=>{const k=key(day,j),was=passed(day);if(S.done[k])delete S.done[k];else{S.done[k]=Date.now();snd('tick')}save('done');refresh();if(!was&&passed(day))setTimeout(cheer,450)},
 got:id=>{if(S.got[id])delete S.got[id];else{S.got[id]=Date.now();snd('tick');toast(`Collected: ${P[id].e}`)}save('got');refresh()},
 book:id=>{S.book[id]?delete S.book[id]:(S.book[id]=1,snd('tick'));save('book');page()}, pack:i=>{S.pack[i]?delete S.pack[i]:(S.pack[i]=1,snd('tick'));save('pack');page()},
 unspend:id=>{S.spend=S.spend.filter(e=>e.id!==id);save('spend');chrome();page()}, unpin:id=>{S.pins=S.pins.filter(p=>p.id!==id);save('pins');place=null;refresh()},
 homehere:()=>{S.home=$('#pop')._ll;save('home');$('#pop').hidden=true;refresh();toast('Safehouse set')}, nohome:()=>{S.home=null;save('home');refresh()}, sethome:()=>{setTab('map');if(small())setSheet(.2);toast(small()?'Press and hold the map where you\'re staying':'Right-click the map where you\'re staying')}, nopop:()=>{$('#pop').hidden=true},
 all:()=>{all=!all;tools();blips();if(all)toast('Showing every place in the city')}, cat:k=>{off.has(k)?off.delete(k):off.add(k);tools();blips()},
 look:()=>{const k=Object.keys(LOOKS);S.look=k[(k.indexOf(S.look)+1)%k.length];save('look');map.setStyle(style(S.look),{diff:false});tools();toast(LOOKS[S.look].n)},
 in:()=>map.zoomIn(), out:()=>map.zoomOut(), sound:()=>{S.sound=!S.sound;save('sound');tools();snd('tick')},
 me:()=>{if(!navigator.geolocation)return toast('Location isn\'t available here');toast('Finding you');navigator.geolocation.watchPosition(p=>{const first=!me;me=[p.coords.longitude,p.coords.latitude];if(!meMark){const el=document.createElement('div');el.className='blip me';el.innerHTML='<b></b>';meMark=new maplibregl.Marker({element:el}).setLngLat(me).addTo(map)}meMark.setLngLat(me);if(first){tools();if(km(me,[-73.95,40.72])<60)fly(me,15.5);else toast('You\'re not in New York yet')}},()=>toast('Allow location access to see yourself on the map'),{enableHighAccuracy:true})}
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const[a,...r]=b.dataset.a.split(':');ACT[a]?.(r.join(':'))});
document.addEventListener('submit',e=>{e.preventDefault();
  if(e.target.id==='spend'){const a=parseFloat($('#amt').value);if(!(a>0))return;const t=nycDay();S.spend.push({id:Math.random().toString(36).slice(2,9),a:Math.round(a*100)/100,l:$('#what').value.trim(),c:$('#cat').value,d:t<T.start?T.start:t>T.end?T.end:t});save('spend');snd('tick');document.activeElement.blur();refresh()}
  if(e.target.id==='pinform'){const n=$('#pinname').value.trim();if(!n)return;const p={id:'pin'+Math.random().toString(36).slice(2,9),n,ll:$('#pop')._ll,d:day};S.pins.push(p);save('pins');$('#pop').hidden=true;refresh();toast(`${n} added to ${D[day].t}`)}});
document.addEventListener('input',e=>{if(e.target.id==='note'){S.notes[day]=e.target.value;store();clearTimeout(e.target._t);const d=e.target;d._t=setTimeout(()=>save('notes'),700)}});
document.addEventListener('change',e=>{if(e.target.id==='budget'){S.budget=Math.max(0,+e.target.value||0);save('budget');setTimeout(()=>page())}});
document.addEventListener('keydown',e=>{if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;if(e.key==='Escape'){if(!$('#passed').hidden)$('#passed').hidden=true;else if(tab!=='map')setTab('map');else if(place)ACT.back()}
  if(tab==='map'&&!e.target.closest('#map')&&(e.key==='ArrowRight'||e.key==='ArrowLeft')){const n=day+(e.key==='ArrowRight'?1:-1);if(D[n])ACT.day(n)}});

/* bottom sheet on phones */
let sheet=.46;const setSheet=h=>{sheet=h;$('#panel').style.setProperty('--h',`calc(${h*100}% )`);document.body.style.setProperty('--hp',h*100+'vh')};
{const g=$('#grab');let y0,h0,moved;g.onpointerdown=e=>{y0=e.clientY;h0=$('#panel').offsetHeight;moved=0;g.setPointerCapture(e.pointerId);$('#panel').classList.add('drag')};
 g.onpointermove=e=>{if(y0==null)return;const d=y0-e.clientY;if(Math.abs(d)>5)moved=1;$('#panel').style.setProperty('--h',Math.max(90,Math.min(innerHeight*.84,h0+d))+'px')};
 g.onpointerup=g.onpointercancel=()=>{if(y0==null)return;$('#panel').classList.remove('drag');const f=$('#panel').offsetHeight/innerHeight;y0=null;setSheet(moved?[.2,.46,.8].reduce((a,b)=>Math.abs(b-f)<Math.abs(a-f)?b:a):sheet<.3?.46:sheet<.6?.8:.2)}}

/* title screen */
let snowing=true;
if(!still){const c=$('#snow'),x=c.getContext('2d');let f=[];const fit=()=>{c.width=innerWidth;c.height=innerHeight;f=Array.from({length:Math.min(130,innerWidth/8)},()=>[Math.random()*c.width,Math.random()*c.height,.8+Math.random()*2.2,Math.random()*6])};fit();addEventListener('resize',fit);
 const go=t=>{if(!snowing)return;x.clearRect(0,0,c.width,c.height);x.fillStyle='#fff6ea';x.globalAlpha=.8;x.beginPath();for(const p of f){p[1]+=p[2]*.45;p[0]+=Math.sin(t/1400+p[3])*.35;if(p[1]>c.height)p[1]=-5;x.moveTo(p[0],p[1]);x.arc(p[0],p[1],p[2],0,7)}x.fill();requestAnimationFrame(go)};requestAnimationFrame(go)}
const left=Math.round((at(T.start)-at(nycDay()))/864e5), tix=todayIx();
$('#when').textContent=left>1?`Touchdown in ${left} days`:left===1?'Touchdown tomorrow':tix>=0?`Today: ${D[tix].t}`:`${D.length} missions, five boroughs`;
const enter=()=>{$('#title').classList.add('out');setTimeout(()=>{$('#title').remove();snowing=false},900);frame();if(!S.seen){S.seen=true;save('seen')}};

setSheet(.46);chrome();strip();detail(1);tools();setInterval(chrome,20000);addEventListener('resize',tools);centre();
(async()=>{ try{await Promise.race([Promise.all(['16px Anton','600 16px "Barlow Condensed"','700 16px "Barlow Condensed"','700 16px "Barlow Condensed Bold"'].map(f=>document.fonts.load(f))),new Promise(r=>setTimeout(r,3000))])}catch{}
  try{await initMap();blips()}catch(e){console.error(e);toast('The 3D map needs WebGL, which this browser has turned off. Everything else still works.')}
  const b=$('#start');b.disabled=false;b.textContent='Start';document.querySelector('#title .bar').style.visibility='hidden';b.onclick=()=>{snd('tick');enter()};b.focus({preventScroll:true});
  if(S.seen)setTimeout(()=>$('#title')&&!$('#title').classList.contains('out')&&enter(),900);
})();
/* live weather where the network allows it; silently absent otherwise */
if(!inClaude)fetch('https://api.open-meteo.com/v1/forecast?latitude=40.75&longitude=-73.98&current=temperature_2m,precipitation,snowfall&timezone=America%2FNew_York').then(r=>r.json()).then(j=>{const c=j.current;wx=`${Math.round(c.temperature_2m)}°C${c.snowfall>0?', snow':c.precipitation>0?', rain':''}`;chrome()}).catch(()=>{});
if(canStore)navigator.serviceWorker.register('sw.js').then(()=>offline(installed)).catch(()=>{});
window.__app={get map(){return map},S};
}
