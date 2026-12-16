{
const T=window.TRIP,G=window.GEO,P=T.PLACES,PH=window.PHOTOS||{},D=T.DAYS;
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const ic=n=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]||''}</svg>`;
const inClaude=!!window.claude||self!==top, still=matchMedia('(prefers-reduced-motion:reduce)').matches, phone=matchMedia('(max-width:899px) and (min-height:501px),(max-width:640px)'), small=()=>phone.matches;
const CAT={landmark:['Landmarks','civic'],museum:['Museums','civic'],food:['Food','shop'],view:['Views','civic'],photo:['Photo spots','civic'],show:['Shows','club'],park:['Parks','pk'],lights:['Holiday lights','club'],shop:['Shopping','shop'],sport:['Sport','club'],transit:['Boats and trams','civic']};
const TINT={civic:'#e4eafb',shop:'#ffdcdb',club:'#b9c4fb',pk:'#c3ebca',step:'#f4628f',done:'#8be0b0'}, DARK='#272b3c';
const gsvg=n=>`<svg viewBox="0 0 256 256" aria-hidden="true"><path d="${GLYPHS[n]}"/></svg>`, tile=(c,g)=>`<i class="gl ${CAT[c]?.[1]||'civic'}">${gsvg(g||c)}</i>`;
for(const id in P){P[id].id=id;P[id].at=G.at[id]}
/* the wider set from more.js: searchable, used for "Close by", and drawn on the map once zoomed in */
const X=Object.fromEntries((window.MORE||[]).map(([id,n,c,at,d,a,u])=>[id,{id,n,c,at,d,a,u,x:1}]));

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
try{navigator.audioSession.type='ambient'}catch{}
let AC; const note=(f,t,l,v=.07,w='triangle')=>{const o=AC.createOscillator(),g=AC.createGain();o.type=w;o.frequency.value=f;g.gain.setValueAtTime(0,AC.currentTime+t);g.gain.linearRampToValueAtTime(v,AC.currentTime+t+.015);g.gain.exponentialRampToValueAtTime(.0001,AC.currentTime+t+l);o.connect(g).connect(AC.destination);o.start(AC.currentTime+t);o.stop(AC.currentTime+t+l)};
function snd(k){ if(!S.sound)return; try{AC??=new AudioContext();AC.resume();
  if(k==='tap')note(520,0,.07,.03);
  if(k==='tick'){note(660,0,.12);note(990,.07,.18)}
  if(k==='pass'){[[196,0],[247,0],[294,0],[370,.02],[220,.42],[277,.42],[330,.42],[415,.44],[294,.9],[370,.9],[440,.9],[554,.92],[740,1.0]].forEach(([f,t])=>note(f,t,t>.8?2.2:.5,.05,'sawtooth'));[98,110,147].forEach((f,i)=>note(f,i*.44,i>1?2:.5,.12))}
 }catch{} }

/* ---------- mission progress ---------- */
/* a step added later carries its own id (5th item), so ticks saved against older steps stay where they were */
const ids=D.map(d=>{let n=0;return d.steps.map(s=>s[4]??String(n++))});
const key=(i,j)=>i+'-'+ids[i][j], isDone=(i,j)=>!!S.done[key(i,j)], count=i=>D[i].steps.filter((_,j)=>isDone(i,j)).length, passed=i=>count(i)===D[i].steps.length;
const KEEP=Object.values(P).filter(p=>p.k), spent=(f=()=>1)=>S.spend.filter(f).reduce((a,e)=>a+e.a,0);
const km=(a,b)=>{const k=Math.PI/180,x=(b[0]-a[0])*k*Math.cos((a[1]+b[1])/2*k),y=(b[1]-a[1])*k;return Math.hypot(x,y)*6371};
const walkKm=i=>(G.routes[i]||[]).filter(l=>l.m==='walk').reduce((a,l)=>a+l.km,0);
const photo=id=>PH[id]?`background-image:url(photos/${id}.jpg)`:'';
const heat=n=>`<span class="heat" role="img" aria-label="Intensity ${n} out of 5">${[1,2,3,4,5].map(i=>`<svg viewBox="0 0 24 24" class="${i<=n?'y':''}">${ICONS.star}</svg>`).join('')}</span>`;

let day=Math.max(0,todayIx()), place=null, tab='map', layers=false, me=null; const on=new Set();

/* ---------- offline copy: the page downloads map parts and photos itself, so progress is visible and it resumes ---------- */
const canStore=!inClaude&&'caches'in window&&'serviceWorker'in navigator, installed=navigator.standalone===true||matchMedia('(display-mode:standalone)').matches, iphone=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const O={have:0,all:0,run:false,err:false};
async function offline(get=true){ if(!canStore||O.run)return; O.run=get;O.err=false;
  try{ await navigator.serviceWorker.ready; const c=await caches.open('grand-trip-assets'), urls=[...parts,...Object.keys(PH).map(k=>`photos/${k}.jpg`)];
    for(const r of await c.keys())if(/\/img\/.+jpg$/.test(r.url))await c.delete(r);
    const have=new Set((await c.keys()).map(r=>new URL(r.url).pathname)), todo=urls.filter(u=>!have.has(new URL(u,location.href).pathname)); O.all=urls.length;O.have=O.all-todo.length;offUI();
    if(get&&todo.length){ navigator.storage?.persist?.().catch(()=>{}); let bad=false;const job=async()=>{for(let u;u=todo.shift();){if(bad)return;try{const r=await fetch(u);if(!r.ok)throw Error(u);if(!await c.match(u))await c.put(u,r);O.have++;offUI()}catch{bad=true}}}; await Promise.all([job(),job(),job()]);if(bad)throw Error('stopped'); if(O.have===O.all)toast('Saved. Everything now works offline') }
  }catch{O.err=true} O.run=false;offUI() }
const offHTML=()=>{const ok=O.all&&O.have>=O.all;return `${iphone&&!installed?`<p style="margin-bottom:10px">To install on iPhone: in Safari tap Share, then Add to Home Screen. Open it from the new icon once on wifi and wait for this section to say it is saved.</p>`:''}<p style="margin-bottom:10px">${ok?'Saved on this device. The map, missions and photos all work with no signal.':O.err?'The download stopped. Check your connection and carry on from where it left off.':O.run?`Saving the map and photos, ${O.have} of ${O.all||'...'}. Keep the app open.`:'About 50 MB. Save it on wifi.'}</p>${ok?'':`<div class="meter" style="margin-bottom:12px"><i style="width:${O.all?O.have/O.all*100:0}%"></i></div>${O.run?'':`<button class="btn" data-a="offline">${O.err?'Carry on':'Save for offline'}</button>`}`}`};
const offUI=()=>{const e=$('#off');if(e)e.innerHTML=offHTML()};
const CHUNK=1048576, parts=Array.from({length:31},(_,i)=>`map/nyc-${String(i).padStart(2,'0')}.json`), got={};
const chunk=i=>got[i]??=fetch(parts[i]).then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(j=>{const s=atob(j.data),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u.buffer}).catch(e=>{delete got[i];throw e});
const source={getKey:()=>'nyc',getBytes:async(o,l)=>{const a=Math.floor(o/CHUNK),z=Math.min(parts.length-1,Math.floor((o+l-1)/CHUNK));const bs=await Promise.all(Array.from({length:z-a+1},(_,i)=>chunk(a+i)));
  const u=new Uint8Array(l);let w=0;bs.forEach((b,i)=>{const s=i?0:o-a*CHUNK,p=new Uint8Array(b,s,Math.min(b.byteLength-s,l-w));u.set(p,w);w+=p.length});return{data:u.buffer.slice(0,w)}}};

/* ---------- map look: flat, top-down, slate buildings, teal water, cream highways ---------- */
let solid=false;
const roofs=h=>['interpolate',['linear'],h,0,'#a6b0c6',18,'#9aa5bf',60,'#8b97b5',160,'#7d89aa',300,'#717d9f'];
function style(){const v={source:'nyc'},w=(...s)=>['interpolate',['exponential',1.6],['zoom'],...s],ht=['coalesce',['get','height'],8];
 const line=(id,f,col,wd,mz=0)=>({id,type:'line',...v,'source-layer':'roads',minzoom:mz,filter:f,layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':col,'line-width':wd}});
 const kind=k=>['==',['get','kind'],k], flat={visibility:solid?'none':'visible'};
 return {version:8,sources:{nyc:{type:'vector',tiles:['nyc://{z}/{x}/{y}'],minzoom:0,maxzoom:14,attribution:'© OpenStreetMap contributors, Protomaps'},route:{type:'geojson',data:route()},poi:{type:'geojson',data:pois()},more:{type:'geojson',data:extras()},
   boros:{type:'geojson',data:{type:'FeatureCollection',features:[['MANHATTAN',-73.968,40.787],['BROOKLYN',-73.95,40.645],['QUEENS',-73.82,40.715],['THE BRONX',-73.868,40.858],['STATEN ISLAND',-74.15,40.585]].map(([n,...c])=>({type:'Feature',properties:{n},geometry:{type:'Point',coordinates:c}}))}}},
  sky:{'sky-color':'#8fb4cf','horizon-color':'#d8dbe4','fog-color':'#c3cad6','sky-horizon-blend':.6,'horizon-fog-blend':.6,'fog-ground-blend':.8},
  light:{anchor:'map',color:'#fff',intensity:.32,position:[1.4,315,42]},
  layers:[{id:'bg',type:'background',paint:{'background-color':'#b7b9bf'}},
  {id:'earth',type:'fill',...v,'source-layer':'earth',filter:['==',['geometry-type'],'Polygon'],paint:{'fill-color':'#b7b9bf'}},
  {id:'zone',type:'fill',...v,'source-layer':'landuse',filter:['in',['get','kind'],['literal',['aerodrome','runway','industrial','railway','pedestrian','school','university','college','hospital']]],paint:{'fill-color':['match',['get','kind'],['aerodrome','runway','pedestrian'],'#c4c4cd','#adb5c0']}},
  {id:'park',type:'fill',...v,'source-layer':'landuse',filter:['in',['get','kind'],['literal',['park','nature_reserve','forest','wood','grass','cemetery','golf_course','garden','zoo','recreation_ground','playground','pitch','beach','national_park','protected_area','village_green','meadow','scrub','wetland']]],paint:{'fill-color':['match',['get','kind'],'beach','#d8d2b8',['cemetery','pitch','playground'],'#86ab8e',['wood','forest'],'#589468','#62a072']}},
  {id:'water',type:'fill',...v,'source-layer':'water',filter:['==',['geometry-type'],'Polygon'],paint:{'fill-color':'#4a8d9f'}},
  {id:'shore',type:'line',...v,'source-layer':'water',minzoom:12,filter:['==',['geometry-type'],'Polygon'],paint:{'line-color':'#3f7f92','line-width':1.5,'line-opacity':.55}},
  line('path',kind('path'),'#c6c8d1',w(14,.5,18,4),14.5),
  line('rail',kind('rail'),'#9fabc1',w(10,.6,14,2.4,18,11),10.5),
  line('minorc',kind('minor_road'),'#a5abb8',w(12,.6,16,7.4,19,29),13),
  line('minor',kind('minor_road'),'#cfcfd8',w(11,.3,13,1.2,16,6,19,26),11),
  line('majorc',kind('major_road'),'#a5abb8',w(11,1.6,16,11.6,19,43),12),
  line('major',kind('major_road'),'#d9d7de',w(8,.5,12,2,16,10,19,40),8),
  line('hwyc',kind('highway'),'#aaa99f',w(6,1,11,3.2,14,6.6,17,23),9),
  line('hwy',kind('highway'),'#e3dfc2',w(6,.7,11,2.4,14,5.4,17,20),6),
  line('hwym',kind('highway'),'#cfc99c',w(13,.4,17,3),13),
  {id:'bshade',type:'fill',...v,'source-layer':'buildings',minzoom:13.2,layout:flat,paint:{'fill-color':'#66708c','fill-opacity':.5,'fill-translate':['interpolate',['linear'],['zoom'],13,['literal',[.6,.6]],17,['literal',[4,4]]]}},
  {id:'bflat',type:'fill',...v,'source-layer':'buildings',minzoom:11.5,layout:flat,paint:{'fill-color':roofs(ht),'fill-opacity':['interpolate',['linear'],['zoom'],11.5,0,12.4,1]}},
  {id:'bedge',type:'line',...v,'source-layer':'buildings',minzoom:14.2,layout:flat,paint:{'line-color':'#bcc6da','line-width':w(14,.3,18,1.6),'line-opacity':.4}},
  {id:'b3d',type:'fill-extrusion',...v,'source-layer':'buildings',minzoom:12.4,layout:{visibility:solid?'visible':'none'},paint:{'fill-extrusion-color':roofs(ht),'fill-extrusion-height':ht,'fill-extrusion-base':['coalesce',['get','min_height'],0],'fill-extrusion-opacity':1}},
  {id:'street',type:'symbol',...v,'source-layer':'roads',minzoom:15.6,filter:['in',['get','kind'],['literal',['major_road','minor_road']]],layout:{'text-font':['Barlow Bold'],'text-size':12.5,'symbol-placement':'line','symbol-spacing':420,'text-field':['coalesce',['get','name:en'],['get','name']]},paint:{'text-color':'#5d6478','text-halo-color':'#d9d7de','text-halo-width':1.2}},
  {id:'rcase',type:'line',source:'route',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':DARK,'line-width':w(10,5,16,11),'line-opacity':.85}},
  {id:'rwalk',type:'line',source:'route',filter:['==',['get','m'],'walk'],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#f4628f','line-width':w(10,3,16,7)}},
  {id:'rride',type:'line',source:'route',filter:['!=',['get','m'],'walk'],paint:{'line-color':'#ffc9d8','line-width':w(10,3,16,6),'line-dasharray':[1.6,1.1]}},
  {id:'hood',type:'symbol',...v,'source-layer':'places',minzoom:11.8,maxzoom:16.5,filter:['in',['get','kind'],['literal',['neighbourhood','macrohood']]],layout:{'text-font':['Barlow Bold'],'text-size':w(11,11,15,15),'text-max-width':8,'text-field':['upcase',['coalesce',['get','name:en'],['get','name']]],'text-padding':16},paint:{'text-color':'#e3e6ee','text-halo-color':'#525b70','text-halo-width':1.5}},
  {id:'boro',type:'symbol',source:'boros',maxzoom:12,layout:{'text-font':['Barlow Bold'],'text-size':w(9,15,12,28),'text-field':['get','n'],'text-letter-spacing':.06},paint:{'text-color':'#eef0f6','text-halo-color':'#525b70','text-halo-width':2}},
  {id:'more',type:'symbol',source:'more',minzoom:14.3,layout:{'icon-image':['get','img'],'icon-size':['interpolate',['linear'],['zoom'],14.3,.52,17,.8],'icon-padding':3,'text-field':['step',['zoom'],'',15.4,['get','n']],'text-font':['Figtree Extra Bold'],'text-size':12,'text-max-width':9,'text-line-height':1.12,'text-variable-anchor':['left','right','top','bottom'],'text-justify':'auto','text-radial-offset':1.1,'text-optional':true},paint:{'text-color':['get','c'],'text-halo-color':DARK,'text-halo-width':1.6}},
  {id:'poi',type:'symbol',source:'poi',layout:{'icon-image':['get','img'],'icon-size':['interpolate',['linear'],['zoom'],10.5,['*',['get','k'],['get','z']],13.5,['get','k']],'icon-allow-overlap':true,'icon-ignore-placement':false,'symbol-sort-key':['get','s'],'text-field':['get','n'],'text-font':['Figtree Extra Bold'],'text-size':['interpolate',['linear'],['zoom'],11,12,16,14.5],'text-max-width':9,'text-line-height':1.12,'text-variable-anchor':['left','right','top','bottom'],'text-justify':'auto','text-radial-offset':1.35,'text-optional':true,'icon-padding':1,'text-padding':2},paint:{'text-color':['get','c'],'text-halo-color':DARK,'text-halo-width':1.7}}
 ]}}
const route=()=>({type:'FeatureCollection',features:(G.routes[day]||[]).map(l=>({type:'Feature',properties:{m:l.m},geometry:{type:'LineString',coordinates:l.c}}))});
function pois(){ const steps={},num={};let n=0; D[day].steps.forEach((s,j)=>{if(s[1]){(steps[s[1]]??=[]).push(j);num[s[1]]??=++n}});
  const near=new Set([...(D[day].eats||[]).map(e=>e[0]),...(D[day].side||[]).map(s=>s[2])]);
  return {type:'FeatureCollection',features:[...Object.values(P),...S.pins.map(own),...(X[place]?[X[place]]:[])].flatMap(p=>{ const st=steps[p.id],sel=place===p.id;
    if(!p.at||!(st||sel||near.has(p.id)||(p.pin&&(p.day===day||on.has('pin')))||(!p.g&&on.has(p.c))))return [];
    const dn=st&&st.every(j=>isDone(day,j)),t=CAT[p.c][1];
    return [{type:'Feature',properties:{id:p.id,n:p.n,img:st?(dn?'done':'step-'+num[p.id]):'g-'+(p.g||p.c),c:TINT[st?(dn?'done':'step'):t]==='#f4628f'?'#ffd3e0':TINT[dn?'done':t],k:sel?1.3:st?1:near.has(p.id)||p.pin?.86:.74,z:sel||st?.9:.7,s:sel?0:st?num[p.id]:near.has(p.id)?30:60},geometry:{type:'Point',coordinates:p.at}}]})}}
const extras=()=>({type:'FeatureCollection',features:on.size?Object.values(X).filter(p=>on.has(p.c)&&p.id!==place).map(p=>({type:'Feature',properties:{id:p.id,n:p.n,img:'g-'+p.c,c:TINT[CAT[p.c][1]]},geometry:{type:'Point',coordinates:p.at}})):[]});
/* square blips, drawn once each */
function icon(id){ const r=3,s=28*r,c=document.createElement('canvas');c.width=c.height=s;const x=c.getContext('2d'); const [k,v]=id.split('-'), fill=k==='step'?TINT.step:k==='done'?TINT.done:TINT[CAT[v]?.[1]||'civic'];
  x.beginPath();x.roundRect(r*1.25,r*1.25,s-r*2.5,s-r*2.5,r*6.5);x.fillStyle=fill;x.fill();x.lineWidth=r*2.4;x.strokeStyle=DARK;x.stroke();
  if(k==='step'){x.fillStyle='#fff';x.font=`800 ${15*r}px Figtree`;x.textAlign='center';x.textBaseline='alphabetic';x.fillText(v,s/2,s/2+5.4*r)}
  else{const g=17*r;x.translate((s-g)/2,(s-g)/2);x.scale(g/256,g/256);x.fillStyle=DARK;x.fill(new Path2D(GLYPHS[k==='done'?'check':v]))}
  return c.getContext('2d').getImageData(0,0,s,s)}

let map,homeMark,meMark;
const side=()=>small()?0:$('#side').offsetWidth, pan=()=>small()?0:$('#panel').offsetWidth;
/* the strip of map left between the day tabs and the sheet */
const gapY=(m=0)=>{const top=($('#find').offsetHeight?$('#find'):$('#legend')||$('#strip')).getBoundingClientRect().bottom,bottom=innerHeight-$('#side').getBoundingClientRect().top+innerHeight*Math.min(sheet,.46),k=Math.max(0,Math.min(m,(innerHeight-top-bottom)*.22));return {top:top+k,bottom:bottom+k}};
const midY=()=>{const g=gapY();return (g.top-g.bottom)/2};
const pad=()=>small()?{...gapY(42),left:52,right:92}:innerHeight<=500?{top:80,left:40,right:pan()+80,bottom:40}:{top:120,left:90,right:pan()+110,bottom:80};
const ease=o=>still?{...o,duration:0}:o;
function frame(i=day){ if(!map)return; const pts=(G.routes[i]||[]).flatMap(l=>l.c); D[i].steps.forEach(s=>s[1]&&pts.push(P[s[1]].at));
  if(!pts.length){ if(S.home)pts.push(S.home); else{map.fitBounds([[-74.03,40.66],[-73.84,40.84]],ease({padding:pad(),pitch:solid?45:0,bearing:0,duration:1300}));return} }
  const b=pts.reduce((b,p)=>b.extend(p),new maplibregl.LngLatBounds(pts[0],pts[0]));
  map.fitBounds(b,ease({padding:pad(),pitch:solid?50:0,bearing:0,maxZoom:15.8,duration:1300}))}
function fly(p,z=16.4){map.flyTo(ease({center:p,zoom:z,pitch:solid?58:0,bearing:solid?map.getBearing():0,offset:small()?[0,midY()]:[-pan()/2,0],duration:1200}))}
function set3d(v){solid=v;for(const l of ['bshade','bflat','bedge'])map.setLayoutProperty(l,'visibility',v?'none':'visible');map.setLayoutProperty('b3d','visibility',v?'visible':'none');tools()}
function blips(){ if(!map)return; map.getSource('poi')?.setData(pois());map.getSource('more')?.setData(extras());
  homeMark?.remove();homeMark=null; if(S.home){const el=document.createElement('div');el.className='mk home';el.innerHTML=`<b>${gsvg('home')}</b>`;el.title='Safehouse';homeMark=new maplibregl.Marker({element:el}).setLngLat(S.home).addTo(map)}}
function initMap(){
  const pm=new pmtiles.PMTiles(source);
  maplibregl.addProtocol('nyc',async r=>{const[z,x,y]=r.url.slice(6).split('/').map(Number);const t=await pm.getZxy(z,x,y);return{data:t?t.data:new ArrayBuffer(0)}});
  map=new maplibregl.Map({container:'map',style:style(),center:[-73.985,40.73],zoom:12,minZoom:8.6,maxZoom:18.5,maxPitch:72,clickTolerance:8,maxBounds:[[-74.75,39.95],[-73.3,41.12]],attributionControl:false,canvasContextAttributes:{antialias:true}});
  map.addControl(new maplibregl.AttributionControl({compact:true}),'bottom-left');
  map.on('styleimagemissing',e=>{if(!map.hasImage(e.id))map.addImage(e.id,icon(e.id),{pixelRatio:3})});
  let hold,held=0,from; const ask=(ll,pt)=>{clearTimeout(hold);held=1;popAt(ll,pt)};
  map.on('dragstart',()=>{run++;endTour=null});
  map.on('contextmenu',e=>ask(e.lngLat,e.point));
  map.on('mousedown',()=>{held=0});map.on('touchstart',e=>{clearTimeout(hold);held=0;from=e.point;if(e.points.length===1)hold=setTimeout(()=>ask(e.lngLat,e.point),600)});
  for(const k of ['touchend','touchcancel','dragstart','zoomstart'])map.on(k,()=>clearTimeout(hold));map.on('touchmove',e=>{if(from&&e.point.dist(from)>10)clearTimeout(hold)});
  const hit=p=>map.getLayer('poi')?map.queryRenderedFeatures([[p.x-9,p.y-9],[p.x+9,p.y+9]],{layers:['poi','more']}):[];
  map.on('click',e=>{if(held){held=0;return}const was=!$('#pop').hidden;$('#pop').hidden=true;const f=hit(e.point)[0];if(f&&!was){snd('tap');go(()=>openPlace(f.properties.id))}});
  map.on('mousemove',e=>{map.getCanvas().style.cursor=hit(e.point).length?'pointer':''});
  let n=0;const prog=$('#load');map.on('sourcedata',()=>{prog.style.width=Math.min(94,4+ ++n*2)+'%'});
  return new Promise(r=>{let ok=0;const f=()=>{if(!ok){ok=1;prog.style.width='100%';r()}};map.once('idle',f);map.once('load',()=>setTimeout(f,2500));setTimeout(f,12000)});
}

/* ---------- mission panel ---------- */
const gmap=p=>`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(p.pin||p.x?p.at.slice().reverse().join(','):p.n+', New York')}&travelmode=transit`;
const ext=(u,l,c='')=>`<a class="${c}" href="${esc(u)}" target="_blank" rel="noopener">${l}</a>`;
const tick=(on,act,label)=>`<button class="tick" role="checkbox" aria-checked="${!!on}" data-a="${act}" aria-label="${esc(label)}"><i>${ic('check')}</i></button>`;
const kindOpts=(c,none)=>(none?'<option value="">Pin</option>':'')+Object.entries(CAT).map(([k,v])=>`<option value="${k}" ${k===c?'selected':''}>${v[0]}</option>`).join('');
const dayOpts=d=>`<option value="">No day, just save it</option>`+D.map((x,i)=>`<option value="${i}" ${i===d?'selected':''}>${fmt(x.d,{weekday:'short',day:'numeric',month:'short'})}: ${esc(x.t)}</option>`).join('');
const prow=(p,sub)=>`<button class="row" data-a="place:${p.id}">${tile(p.c,p.g)}<div><b>${esc(p.n)}</b><span>${esc(sub)}</span></div>${ic('chevron-right')}</button>`;
const credit=id=>PH[id]?`<p class="credit">Photo: <a href="${esc(PH[id][2])}" target="_blank" rel="noopener">${esc(PH[id][0]||'Wikimedia Commons')}, ${esc(PH[id][1])}</a>, recoloured</p>`:'';
function mission(){ const d=D[day],nx=d.steps.findIndex((_,j)=>!isDone(day,j)),legs=G.routes[day]||[]; let prev=null;
  const steps=d.steps.map((s,j)=>{ let leg=''; if(s[1]&&prev&&prev!==s[1]){const l=legs.find(l=>l.k===prev+'>'+s[1]); if(l)leg=`<li class="leg">${l.m==='walk'?`${l.min} min walk, ${l.km} km`:l.m==='ferry'?(l.k==='ellis>seaport'?'Ferry back, then a short walk':'Ferry'):`Subway or car, ${l.km.toFixed(1)} km`}</li>`} if(s[1])prev=s[1];
    const inner=`<b>${s[0]?`<time>${clock(s[0])}</time>`:''}${esc(s[2])}</b><span>${esc(s[3])}</span>`;
    return leg+`<li class="st ${isDone(day,j)?'dn':j===nx?'next':''}">${tick(isDone(day,j),'done:'+j,s[2])}${s[1]?`<button class="tx" data-a="place:${s[1]}">${inner}</button>`:`<div class="tx">${inner}</div>`}</li>`}).join('');
  const pins=S.pins.filter(p=>p.d===day).map(own), w=walkKm(day), hm=S.home&&d.steps.find(s=>s[1]);
  return `${PH[d.img]?`<div class="ph" style="${photo(d.img)}"></div>`:''}<div class="ttl"><small>Mission ${day+1}, ${longDay(d)}</small><h2>${esc(d.t)}</h2></div>
  <div class="acts">${passed(day)?`<button data-a="cheer">Mission passed</button>`:''}${legs.length?`<button data-a="tour">Fly the route</button>`:''}<button data-a="frame">Show on map</button>${d.links.map(l=>ext(l[1],esc(l[0])+ic('external-link'))).join('')}</div>
  <p class="lead">${esc(d.brief)}</p>
  <div class="sec"><h3>Objectives</h3><ol class="obj">${steps}</ol>${w||hm?`<p class="credit" style="padding:10px 0 0">${w?`${w.toFixed(1)} km on foot between stops. `:''}${hm?`First stop is ${km(S.home,P[hm[1]].at).toFixed(1)} km from your safehouse in a straight line.`:''}</p>`:''}</div>
  ${d.warn?`<div class="warn">${ic('triangle-alert')}<div>${esc(d.warn)}</div></div>`:''}
  ${d.eats?.length?`<div class="sec"><h3>Eat here</h3>${d.eats.map(e=>prow(P[e[0]],e[1])).join('')}</div>`:''}
  ${d.side?.length||pins.length?`<div class="sec"><h3>Side missions</h3>${(d.side||[]).map(s=>s[2]?prow({...P[s[2]],n:s[0]},s[1]):`<div class="row"><i class="gl">${gsvg('pin')}</i><div><b>${esc(s[0])}</b><span>${esc(s[1])}</span></div></div>`).join('')}${pins.map(p=>prow(p,'Added by you')).join('')}</div>`:''}
  <div class="sec"><h3><label for="note">Notes</label></h3><textarea id="note" placeholder="Booking codes, who's driving, what to bring">${esc(S.notes[day])}</textarea></div>${credit(d.img)}`}
/* a place the user added: S.pins holds {id,n,ll,d: day or null,c: kind,a: address} */
const own=q=>({id:q.id,n:q.n,at:q.ll,c:CAT[q.c]?q.c:'photo',g:CAT[q.c]?0:'pin',pin:1,day:q.d,a:q.a,d:q.a||'A place you added.'});
const find=id=>P[id]||X[id]||(q=>q&&own(q))(S.pins.find(p=>p.id===id));
const every=()=>[...Object.values(P).filter(p=>p.at),...S.pins.map(own),...Object.values(X)];
/* where a place sits in the plan: [day, how] */
const USED={};D.forEach((d,i)=>{const add=(id,how)=>{if(id&&!(USED[id]??=[]).some(u=>u[0]===i))USED[id].push([i,how])};d.steps.forEach(s=>add(s[1],'On the route'));(d.eats||[]).forEach(e=>add(e[0],'Food stop'));(d.side||[]).forEach(e=>add(e[2],'Side mission'))});
const used=p=>p.pin?(p.day==null?[]:[[p.day,'Side mission']]):USED[p.id]||[];
const inDays=p=>used(p).map(([i,how])=>`${how}, ${fmt(D[i].d,{weekday:'short',day:'numeric',month:'short'})}`).join('. ');
const away=k=>k<1?Math.max(10,Math.round(k*100)*10)+' m':k.toFixed(1)+' km';
function placeCard(){ const p=find(place); if(!p){place=null;return mission()}
  const days=used(p).map(([i,how])=>[D[i],i,how]);
  const ranked=every().filter(q=>q.id!==p.id).map(q=>[km(p.at,q.at),q]).sort((a,b)=>a[0]*(a[1].x?1:.6)-b[0]*(b[1].x?1:.6)),
    near=[...ranked.filter(x=>x[1].c==='food').slice(0,6),...ranked.filter(x=>x[1].c!=='food').slice(0,6)].sort((a,b)=>a[0]-b[0]), /* six to eat, six to see */ mine=inNYC(), from=mine?me:S.home;
  return `${PH[p.id]?`<div class="ph" style="${photo(p.id)}"></div>`:''}<div class="ttl"><small>${p.pin?'Added by you'+(p.g?'':', '+CAT[p.c][0]):CAT[p.c][0]}${from?`, ${km(from,p.at).toFixed(1)} km from ${mine?'you':'your safehouse'}`:''}</small><h2>${esc(p.n)}</h2></div>
  <div class="acts">${ext(gmap(p),'Directions'+ic('external-link'))}${p.u?ext(p.u,(p.x?'Website':'Official site')+ic('external-link')):''}${p.pin?`<button data-a="unpin:${p.id}">Delete place</button>`:''}<button data-a="mission">See ${esc(D[day].t)}</button></div>
  <p class="lead">${esc(p.d)}${p.x?`${p.a?`. ${esc(p.a)}`:''}`:''}</p>${p.x?'<p class="credit" style="padding-top:8px">From OpenStreetMap. Check it\'s open before you go.</p>':''}
  ${p.pin?`<div class="sec"><h3>Your place</h3><div class="pair"><label>Kind<select id="pkind" data-p="${p.id}">${kindOpts(p.g?'':p.c,p.g)}</select></label><label>Day<select id="pday" data-p="${p.id}">${dayOpts(p.day)}</select></label></div></div>`:!days.length?`<div class="sec"><h3>Part of</h3><p style="padding:10px 0 0;color:var(--soft)">Not in any day yet.</p></div>`:''}
  ${p.s?`<div class="sec"><h3>Getting there</h3><div class="row">${tile('transit')}<div><span style="color:inherit;font-size:16px">${esc(p.s)}</span></div></div></div>`:''}
  ${p.k?`<div class="sec"><h3>Collectible</h3><button class="r ${S.got[p.id]?'on':''}" data-a="got:${p.id}" aria-pressed="${!!S.got[p.id]}" style="padding-inline:4px"><span>${esc(p.e)}</span><em>${S.got[p.id]?'Found':'Not yet'}</em><i class="sw"></i></button></div>`:''}
  ${days.length?`<div class="sec"><h3>Part of</h3>${days.map(([d,i,how])=>`<button class="row" data-a="day:${i}"><i class="gl"><b>${at(d.d).getUTCDate()}</b></i><div><b>${esc(d.t)}</b><span>${how}, ${longDay(d)}</span></div>${ic('chevron-right')}</button>`).join('')}</div>`:''}
  ${near.length?`<div class="sec"><h3>Close by</h3>${near.map(([k,q])=>prow(q,`${away(k)} away. ${q.x&&q.c==='food'?q.d:CAT[q.c][0]}${used(q).length?'. '+inDays(q):''}`)).join('')}</div>`:''}${credit(p.id)}`}

/* ---------- settings-style screens: slanted sub-tabs, hairline rows, details on the right ---------- */
const sub={search:'find',prep:'book',collect:'eat',stats:'progress'}, pick={}; let INFO=[];
const SUBS={search:[['find','Find'],['add','Add a place']],prep:[['book','Book'],['pack','Pack'],['closed','Closed days'],['tips','Street smarts'],['home','Safehouse'],...(canStore?[['offline','Offline']]:[])],collect:[['eat','Eat'],['see','See']],stats:[['progress','Progress'],['wallet','Wallet']]};
const swi=on=>`<i class="sw" aria-hidden="true"></i>`;
const info=(t,b,pic)=>INFO.push([t,b,pic])-1;
const leftRow=()=>{const sp=spent();return `<span>${sp<=S.budget?'Left to spend':'Over budget'}</span><div class="meter" style="width:34%"><i style="width:${Math.min(100,sp/(S.budget||1)*100)}%"></i></div><em>${usd(Math.abs(S.budget-sp))}</em>`};
const money=()=>{const l=$('#left');if(l){l.innerHTML=leftRow();$('#page .foot span').textContent=`${usd(spent())} / ${usd(S.budget)}`}};
/* ---------- search: everything the app knows, and which day it is in ---------- */
let q='',lq='',qc='',qmax=60,hits=null,busy='',chosen=null;
const plain=s=>(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’.]/g,'').replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ').trim();
const hay=p=>p.hay??=' '+plain([p.n,p.a,CAT[p.c][0],p.d,p.s,p.e].join(' '));
function search(){const ws=plain(q).split(' ').filter(Boolean),full=plain(q).replace(/^the (?=.)/,'');
  return every().filter(p=>(!qc||(qc==='free'?!p.x&&!used(p).length:qc==='days'?used(p).length:p.c===qc))&&ws.every(w=>hay(p).includes(' '+w)||(w.length>3&&hay(p).includes(w)))).map(p=>{const n=plain(p.n).replace(/^the /,'');return [full?(n===full?0:n.startsWith(full)?1:(' '+n).includes(' '+full)?2:ws.every(w=>n.includes(w))?3:5)+(p.x?.5:0):(p.x?1:0),p]}).sort((a,b)=>a[0]-b[0]||a[1].n.localeCompare(b[1].n)).map(x=>x[1])}
function results(){const r=$('#results');if(!r)return;const l=search();
  r.innerHTML=`<p class="count">${l.length.toLocaleString('en-US')} ${l.length===1?'place':'places'}</p>`+l.slice(0,qmax).map(p=>`<button class="r" data-a="place:${p.id}">${tile(p.c,p.g)}<span>${esc(p.n)}<small>${p.pin?'Added by you. ':''}${esc(p.x?[p.d,p.a].filter(Boolean).join('. '):CAT[p.c][0])}</small>${used(p).length?`<small class="inday">${esc(inDays(p))}</small>`:'<small>Not in any day</small>'}</span>${ic('chevron-right')}</button>`).join('')+(l.length>qmax?`<button class="btn" data-a="qmore">Show more</button>`:'')+(q.trim()?`<div class="none"><p>${l.length?'Not the one you want?':`Nothing here called "${esc(q.trim())}".`}</p><button class="btn" data-a="addq">Look it up and add it</button></div>`:'')}
const chips=()=>`<div class="chips">${[['','All'],['days','In my days'],['free','Not in a day'],...Object.entries(CAT).map(([k,v])=>[k,v[0]])].map(([k,n])=>`<button data-a="qcat:${k}" aria-pressed="${qc===k}">${n}</button>`).join('')}</div>`;
/* ---------- add a place: exact address from OpenStreetMap, then a kind and maybe a day ---------- */
const GUESS=[[/museum|gallery/,'museum'],[/restaurant|cafe|fast_food|bar|pub|bakery|deli|food|ice_cream|pastry|confectionery|biergarten/,'food'],[/viewpoint/,'view'],[/theatre|cinema|arts_centre|nightclub|music/,'show'],[/park|garden|nature|zoo|beach/,'park'],[/stadium|sports|pitch/,'sport'],[/shop|mall|supermarket|clothes|books|marketplace|department/,'shop'],[/station|ferry|subway|railway|aeroway|bus/,'transit']];
async function lookup(t){t=t.trim();if(!t)return;hits=null;chosen=null;busy='Looking it up';found();
  const line=p=>[[p.housenumber,p.street].filter(Boolean).join(' '),p.district||p.city,p.postcode].filter(Boolean).join(', ');
  try{const c=new AbortController(),to=setTimeout(()=>c.abort(),12000),r=await fetch('https://photon.komoot.io/api/?lang=en&limit=10&lat=40.74&lon=-73.97&bbox=-74.3,40.45,-73.65,40.98&q='+encodeURIComponent(t),{signal:c.signal});clearTimeout(to);if(!r.ok)throw 0;
    const seen=new Set();hits=(await r.json()).features.map(f=>{const p=f.properties,kind=`${p.osm_key} ${p.osm_value}`;return {n:p.name||line(p).split(',')[0]||t,a:line(p),at:f.geometry.coordinates.map(v=>+v.toFixed(5)),c:(GUESS.find(g=>g[0].test(kind))||[0,'landmark'])[1]}}).filter(h=>{const k=h.n+h.a;return !seen.has(k)&&seen.add(k)});busy=hits.length?'':'No match in New York. Try the name with its street or neighbourhood, or the full address.'}
  catch{busy=inClaude?'Address lookup is blocked inside Claude. Use the web app, or add it from the map.':navigator.onLine===false?'You\'re offline. Address lookup needs signal, but you can still add it from the map.':'The address service didn\'t answer. Try again in a moment, or add it from the map.'}
  found()}
const same=h=>every().find(p=>km(p.at,h.at)<.12&&(plain(p.n).includes(plain(h.n))||plain(h.n).includes(plain(p.n))));
function found(){const e=$('#found');if(!e)return;e.innerHTML=(busy?`<p class="count" role="status">${esc(busy)}</p>`:'')+(hits||[]).map((h,i)=>{const p=same(h);
    return chosen===i?`<form id="addform" class="add"><b>${esc(h.a||h.n)}</b><label>Name<input id="aname" maxlength="60" value="${esc(h.n)}" required></label><div class="pair"><label>Kind<select id="akind">${kindOpts(h.c)}</select></label><label>Day<select id="aday">${dayOpts(null)}</select></label></div><button class="btn">Add to the app</button></form>`
    :`<button class="r" data-a="${p?'place:'+p.id:'choose:'+i}">${tile(p?p.c:h.c)}<span>${esc(h.n)}<small>${esc(h.a)}</small>${p?`<small class="inday">Already in the app${used(p).length?'. '+esc(inDays(p)):''}</small>`:''}</span><em>${p?'Open':'Add'}</em></button>`}).join('')}
function addPlace(n,ll,c,d,a){const p={id:'pin'+Math.random().toString(36).slice(2,9),n,ll,d,c,a};S.pins.push(p);save('pins');return p}
const SCREEN={
 find:()=>({h:'Places',solo:1,bar:`<form id="qform" role="search" class="qbar">${ic('search')}<input id="q" type="search" enterkeyhint="search" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Name, street, food or kind" aria-label="Search places" value="${esc(q)}"></form>${chips()}`,list:'<div id="results"></div>',after:results}),
 add:()=>({h:'Places',solo:1,bar:`<form id="lookup" class="qbar">${ic('map-pin')}<input id="lq" type="search" enterkeyhint="search" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Place name or full address" aria-label="Place name or address" value="${esc(lq)}"><button class="btn">Find</button></form>`,list:`<div id="found"></div><div class="none"><p>${small()?'Can\'t find it? Press and hold the map at the exact spot. That works with no signal too.':'Can\'t find it? Right-click the map at the exact spot.'}</p><button class="btn" data-a="tab:map">Go to the map</button></div>`,after:found}),
 missions:()=>({h:'Missions',n:`${D.filter((_,i)=>passed(i)).length} / ${D.length} passed`,list:D.map((d,i)=>{const k=info(d.t,`<p>${longDay(d)}. ${esc(d.area)}</p><p>${esc(d.brief)}</p>${d.warn?`<p>${esc(d.warn)}</p>`:''}`,d.img);return `<button class="r" data-i="${k}" data-a="day:${i}"><span>${esc(d.t)}<small>${fmt(d.d,{weekday:'short',day:'numeric',month:'short'})}, ${esc(d.area)}</small></span>${heat(d.heat)}<em>${passed(i)?'Passed':i===todayIx()?'Today':count(i)+' / '+d.steps.length}</em></button>`}).join('')}),
 book:()=>({h:'Prep',n:`${T.BOOK.filter(b=>S.book[b[0]]).length} / ${T.BOOK.length} booked`,list:T.BOOK.map(b=>{const on=!!S.book[b[0]],k=info(b[1],`<p>${esc(b[2])}</p>${ext(b[3],'Open booking page'+ic('external-link'),'btn')}`);return `<div class="r ${on?'on':''}" data-i="${k}" data-a="sel"><span>${esc(b[1])}<small>${esc(b[2])}</small></span><button class="tg" role="switch" aria-checked="${on}" data-a="book:${b[0]}" aria-label="${esc(b[1])} booked"><em>${on?'Booked':'Not yet'}</em>${swi()}</button></div>`}).join('')}),
 pack:()=>({h:'Prep',solo:1,n:`${T.PACK.filter((_,i)=>S.pack[i]).length} / ${T.PACK.length} packed`,list:T.PACK.map((b,i)=>`<button class="r ${S.pack[i]?'on':''}" role="switch" aria-checked="${!!S.pack[i]}" data-a="pack:${i}"><span>${esc(b)}</span><em>${S.pack[i]?'Packed':'Not yet'}</em>${swi()}</button>`).join('')}),
 closed:()=>({h:'Prep',solo:1,list:T.CLOSED.map(c=>`<div class="r"><span>${esc(c[0])}<small>${esc(c[1])}</small></span></div>`).join('')}),
 tips:()=>({h:'Prep',solo:1,list:T.TIPS.map(c=>`<div class="r"><span>${esc(c[0])}<small>${esc(c[1])}</small></span></div>`).join('')}),
 home:()=>({h:'Prep',solo:1,list:`<div class="info"><p>${S.home?'Your safehouse is set. It shows on the map, and each mission tells you how far away it is.':`Mark where you're staying. ${small()?'Press and hold':'Right-click'} the map at the spot and choose the safehouse option. It stays private to you.`}</p>${S.home?`<button class="btn" data-a="nohome">Remove safehouse</button>`:`<button class="btn" data-a="sethome">Choose it on the map</button>`}</div>`}),
 offline:()=>({h:'Prep',solo:1,list:`<div class="info" id="off">${offHTML()}</div>`}),
 loot:f=>{const n=KEEP.filter(p=>S.got[p.id]).length;return {h:'Collect',solo:1,n:`${n} / ${KEEP.length} found`,list:`<div class="loot">${KEEP.filter(f).map(p=>`<button class="card ${S.got[p.id]?'got':''}" data-a="got:${p.id}" aria-pressed="${!!S.got[p.id]}"><div class="pc" style="${photo(p.id)}">${PH[p.id]?'':tile(p.c)}</div><div class="bx">${esc(p.e)}<small>${esc(p.n)}</small></div></button>`).join('')}</div>`}},
 eat:()=>SCREEN.loot(p=>p.c==='food'), see:()=>SCREEN.loot(p=>p.c!=='food'),
 progress:()=>{const tot=D.reduce((a,d)=>a+d.steps.length,0),dn=D.reduce((a,_,i)=>a+count(i),0),g=KEEP.filter(p=>S.got[p.id]).length,pc=Math.round((dn+g)/(tot+KEEP.length)*100),wk=D.reduce((a,_,i)=>a+(G.routes[i]||[]).filter(l=>{const[x,y]=l.k.split('>');return l.m==='walk'&&[x,y].every(id=>D[i].steps.some((s,j)=>s[1]===id&&isDone(i,j)))}).reduce((s,l)=>s+l.km,0),0);
  const bar=(l,v,x)=>`<div class="r"><span>${l}</span><div class="meter" style="width:34%"><i style="width:${v}%"></i></div><em style="min-width:74px;text-align:right">${x}</em></div>`;
  return {h:'Stats',solo:1,list:bar('Trip complete',pc,pc+'%')+bar('Missions passed',D.filter((_,i)=>passed(i)).length/D.length*100,`${D.filter((_,i)=>passed(i)).length} / ${D.length}`)+bar('Objectives',dn/tot*100,`${dn} / ${tot}`)+bar('Collectibles',g/KEEP.length*100,`${g} / ${KEEP.length}`)+`<div class="r"><span>Walked between stops</span><em>${wk.toFixed(1)} km</em></div>`+['Manhattan','Brooklyn','Queens','Bronx','Staten Island'].map(b=>{let t=0,k=0;D.forEach((d,i)=>{if(d.boro===b){t+=d.steps.length;k+=count(i)}});return bar(b,k/t*100,Math.round(k/t*100)+'%')}).join('')}},
 wallet:()=>{const sp=spent(),cats=['Food','Tickets','Transport','Shopping','Other'];return {h:'Stats',solo:1,n:`${usd(sp)} / ${usd(S.budget)}`,list:`<div class="r"><span><label for="budget">Budget in dollars</label></span><input id="budget" type="number" inputmode="numeric" min="0" step="50" value="${+S.budget}" style="width:130px"></div><div class="r" id="left">${leftRow()}</div>
  <form class="form" id="spend"><input id="amt" type="number" inputmode="decimal" step=".01" min="0.01" placeholder="$" aria-label="Amount in dollars" required><input id="what" placeholder="What was it?" aria-label="Description" maxlength="60"><select id="cat" aria-label="Category">${cats.map(c=>`<option>${c}</option>`).join('')}</select><button class="btn" style="justify-content:center">Add</button></form>
  ${cats.map(c=>[c,spent(e=>e.c===c)]).filter(c=>c[1]).map(c=>`<div class="r"><span>${c[0]}</span><em>${usd(c[1])}</em></div>`).join('')}${S.spend.length?S.spend.slice().reverse().map(e=>`<div class="r"><span>${esc(e.l||e.c)}<small>${fmt(/^\d{4}-\d\d-\d\d$/.test(e.d)?e.d:T.start,{day:'numeric',month:'short'})}</small></span><em>$${(+e.a).toFixed(2)}</em><button class="tick" data-a="unspend:${esc(e.id)}" aria-label="Delete">${ic('trash-2')}</button></div>`).join(''):`<div class="r"><span>Nothing spent yet<small>The guide's planning range is $900-$1,700 a person, before flights.</small></span></div>`}`}}
};
const TABS=[['map','Map','map'],['missions','Missions','list-checks'],['prep','Prep','ticket'],['collect','Collect','gem'],['stats','Stats','chart-no-axes-column']];
let wx='';
function chrome(){
  $('#find span').textContent=q.trim()||`Search ${(Object.keys(P).length+Object.keys(X).length+S.pins.length).toLocaleString('en-US')} places`;
  $('#tabs').innerHTML=TABS.map(t=>`<button data-a="tab:${t[0]}" aria-current="${tab===t[0]}">${ic(t[2])}${t[1]}</button>`).join('');
  $('#hud').innerHTML=`<span class="t">${new Date().toLocaleTimeString('en-US',{timeZone:T.tz,hour:'numeric',minute:'2-digit'})}</span><span>New York${wx?', '+esc(wx):''}</span><span class="cash">${usd(spent())}</span>`;
}
function strip(){const t=todayIx(),s=$('#days'),x=s.scrollLeft;s.innerHTML=D.map((d,i)=>`<button role="tab" data-a="day:${i}" aria-selected="${i===day}" class="${i===t?'now ':''}${passed(i)?'full':''}" aria-label="${longDay(d)}, ${esc(d.t)}">${fmt(d.d,{weekday:'short'})} ${at(d.d).getUTCDate()}</button>`).join('');s.scrollLeft=x}
function centre(){const s=$('#days'),b=s.children[day];s.scrollTo({left:b.offsetLeft-s.offsetLeft-s.clientWidth/2+b.offsetWidth/2,behavior:still?'auto':'smooth'})}
function detail(top){const e=$('#detail'),y=e.scrollTop;e.innerHTML=place?placeCard():mission();e.scrollTop=top?0:y;backBtn()}
function showInfo(k){const e=$('#info'),x=INFO[k];if(!e||!x)return;pick[tab]=k;e.innerHTML=`${x[2]&&PH[x[2]]?`<div class="pic" style="${photo(x[2])}"></div>`:''}<h2>${esc(x[0])}</h2>${x[1]}`;document.querySelectorAll('#page .r[data-i]').forEach(r=>r.classList.toggle('sel',+r.dataset.i===k))}
function page(top){const e=$('#page');document.body.dataset.tab=tab;e.hidden=tab==='map';backBtn();if(tab==='map')return;
  const y=e.querySelector('.list')?.scrollTop||0,sx=e.querySelector('.subs')?.scrollLeft||0;INFO=[];const s=SCREEN[sub[tab]||tab]();
  e.className=s.solo?'solo':'';e.innerHTML=`<header><h1>${s.h}</h1>${SUBS[tab]?`<div class="subs" role="tablist">${SUBS[tab].map(b=>`<button role="tab" aria-selected="${sub[tab]===b[0]}" data-a="sub:${b[0]}">${b[1]}</button>`).join('')}</div>`:''}${s.bar||''}</header><div class="list">${s.list}</div>${INFO.length&&!(small()&&tab==='missions')?'<div class="info" id="info"></div>':''}<div class="foot"><span>${s.n||''}</span><button data-a="back">Back <i class="key" style="font-style:normal">Esc</i></button></div>`;
  e.querySelector('.list').scrollTop=top?0:y;const sb=e.querySelector('.subs');if(sb){sb.scrollTo(sx,0);const b=sb.querySelector('[aria-selected=true]'),o=b.offsetLeft-sb.offsetLeft;if(o<sb.scrollLeft||o+b.offsetWidth>sb.scrollLeft+sb.clientWidth)sb.scrollTo(o-40,0)}s.after?.();e.querySelector('.list').scrollTop=top?0:y;if(INFO.length)showInfo(Math.min(pick[tab]??(tab==='missions'?day:0),INFO.length-1))}
document.addEventListener('mouseover',e=>{if(small())return;const r=e.target.closest?.('#page .r[data-i]');if(r&&pick[tab]!==+r.dataset.i)showInfo(+r.dataset.i)});
document.addEventListener('focusin',e=>{const r=e.target.closest?.('#page .r[data-i]');if(r)showInfo(+r.dataset.i)});
function tools(){$('#tools').innerHTML=[['locate','me','Find me',!!me,inClaude],['layers','layers','Choose what the map shows',layers||on.size>0],['3D','tilt','3D buildings',solid],['plus','in','Zoom in'],['minus','out','Zoom out'],[S.sound?'volume-2':'volume-x','sound','Sound']].filter(t=>!t[4]&&!(small()&&(t[1]==='in'||t[1]==='out'))).map(t=>`<button data-a="${t[1]}" title="${t[2]}" aria-label="${t[2]}" ${t[3]!==undefined?`aria-pressed="${t[3]}"`:''}>${t[0]==='3D'?'3D':ic(t[0])}</button>`).join('');
  if(on.size)$('#tools [data-a=layers]').insertAdjacentHTML('beforeend',`<sup>${on.size}</sup>`);legend()}
/* map filter: nothing extra is shown until you pick it */
const kinds=()=>[...Object.entries(CAT).map(([k,c])=>[k,c[0]]),...(S.pins.length?[['pin','My places']]:[])];
function legend(){const open=layers&&tab==='map';document.body.classList.toggle('layers',open);let l=$('#legend');if(!open)return l?.remove();
  if(!l){l=document.createElement('div');l.id='legend';l.setAttribute('role','group');l.setAttribute('aria-label','Choose what the map shows');document.body.append(l)}
  const x=l.scrollLeft,y=l.scrollTop,ks=kinds();l.innerHTML=`<div class="lh"><button data-a="cats:all" aria-pressed="${ks.every(k=>on.has(k[0]))}">All</button><button data-a="cats:none" aria-pressed="${!on.size}">None</button></div>`+ks.map(([k,n])=>`<button class="lk" data-a="cat:${k}" aria-pressed="${on.has(k)}">${tile(k)}<span>${n}</span>${swi()}</button>`).join('');l.scrollLeft=x;l.scrollTop=y}
/* if none of what was just picked is in view, move out to where it is */
function reveal(ks){if(!map)return;const pts=[...Object.values(P).filter(p=>p.at&&ks.includes(p.c)).map(p=>p.at),...(ks.includes('pin')?S.pins.map(p=>p.ll):[])];if(!pts.length)return;
  const g=small()?gapY():{top:60,bottom:0},w=innerWidth-side()-pan();if(pts.some(p=>{const q=map.project(p);return q.x>10&&q.x<w-60&&q.y>g.top&&q.y<innerHeight-g.bottom}))return;
  stop();map.fitBounds(pts.reduce((b,p)=>b.extend(p),new maplibregl.LngLatBounds(pts[0],pts[0])),ease({padding:pad(),pitch:solid?45:0,bearing:0,maxZoom:15,duration:1100}))}
function refresh(){chrome();strip();const a=document.activeElement;if(a?.id!=='note')detail();if(!a?.matches('#page input,#page select'))page();blips()}
const toastLater=m=>setTimeout(()=>toast(m),60);
let tt;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),3600)}

function setDay(i){day=i;place=null;stop();map?.getSource('route')?.setData(route());chrome();strip();centre();detail(1);blips()}
function openPlace(id){stop();place=id;if(tab!=='map')setTab('map');detail(1);blips();if(small()&&sheet!==.46)setSheet(.46);const p=find(id);if(p?.at&&map)fly(p.at)}
function setTab(t){tab=t;stop();$('#toast').classList.remove('on');$('#pop').hidden=true;chrome();page(1);tools()}

/* ---------- back: one step to the screen before, as it was left ---------- */
let trail=[];
const snap=()=>({tab,sub:sub[tab],pick:pick[tab],day,place,q,qc,qmax,sheet,y:$(tab==='map'?'#detail':'#page .list')?.scrollTop||0,
  cam:map&&tab==='map'&&!map.isMoving()?{center:map.getCenter(),zoom:map.getZoom(),bearing:map.getBearing()}:null});
const alike=(a,b)=>a.tab===b.tab&&a.sub===b.sub&&a.day===b.day&&a.place===b.place;
/* run something the user asked for, and remember where they were if it took them to another screen */
const go=f=>{const was=snap();f();if(!alike(was,snap())){trail.push(was);if(trail.length>60)trail.shift()}backBtn()};
function backBtn(){const v=trail.length>0||!!place||tab!=='map';$('#back').hidden=!v;document.body.classList.toggle('canback',v)}
function back(){if(!$('#pop').hidden){$('#pop').hidden=true;return}
  if(endTour){stop();frame();return}
  stop();const now=snap();let b;while((b=trail.pop())&&alike(b,now));
  if(!b)b={...now,tab:'map',place:null,y:0,cam:null};
  const moved=b.day!==day;day=b.day;place=b.place&&find(b.place)?b.place:null;if(b.sub)sub[b.tab]=b.sub;pick[b.tab]=b.pick;q=b.q;qc=b.qc;qmax=b.qmax;
  setTab(b.tab);if(moved)map?.getSource('route')?.setData(route());strip();if(moved)centre();detail(1);blips();setSheet(b.sheet);
  $(tab==='map'?'#detail':'#page .list').scrollTop=b.y;
  if(tab==='map'&&map){if(b.cam)map.easeTo(ease({...b.cam,duration:700}));else if(place)fly(find(place).at);else frame()}}

/* fly-through of the day's stops, in 3D */
let run=0,endTour=null;const stop=()=>{run++;const f=endTour;endTour=null;f?.()};
async function tour(){if(!map)return;stop();const my=++run,was=solid,ids=[...new Set(D[day].steps.map(s=>s[1]).filter(Boolean))];if(small())setSheet(.2);set3d(true);
  endTour=()=>{place=null;detail();blips();if(!was){set3d(false);map.easeTo(ease({pitch:0,bearing:0,duration:600}))}};
  for(const[i,id]of ids.entries()){place=id;detail(1);blips();toast(`${i+1}. ${P[id].n}`);map.flyTo(ease({center:P[id].at,zoom:16.3,pitch:62,bearing:(29+i*38)%360,offset:small()?[0,midY()]:[-pan()/2,0],duration:3000,curve:1.3}));await new Promise(r=>setTimeout(r,still?1800:4100));if(my!==run)return}
  stop();frame()}

function cheer(){const d=D[day],el=$('#passed'),m=spent(e=>e.d===d.d);snd('pass');el.innerHTML=`<div class="big">Mission passed</div><p>${esc(d.t)}</p><ul><li>${d.steps.length} objectives</li>${walkKm(day)?`<li>${walkKm(day).toFixed(1)} km walked</li>`:''}${m?`<li>${usd(m)} spent</li>`:''}</ul><button class="btn">Continue</button>`;el.hidden=false;el.querySelector('button').focus()}
$('#passed').onclick=()=>{$('#passed').hidden=true};

function popAt(ll,pt){const p=$('#pop');p.hidden=false;p.style.left=Math.max(8,Math.min(innerWidth-288,pt.x+side()-140))+'px';p.style.top=Math.max($('#strip').getBoundingClientRect().bottom+8,Math.min(innerHeight-390,pt.y-60))+'px';p._ll=[+ll.lng.toFixed(5),+ll.lat.toFixed(5)];
  p.innerHTML=`<button class="x" data-a="nopop" aria-label="Close">${ic('x')}</button><h3>Add a place here</h3><form id="pinform" style="display:grid;gap:8px"><input id="pinname" placeholder="Name this place" aria-label="Place name" maxlength="60" required><select id="pinkind" aria-label="Kind">${kindOpts('landmark')}</select><select id="pinday" aria-label="Day">${dayOpts(day)}</select><button class="btn">Add to the app</button></form><button class="btn" data-a="homehere">Make this the safehouse</button>`}

let watch;const inNYC=()=>me&&km(me,[-73.95,40.72])<60;
const ACT={
 search:()=>{snd('tap');if(sub.search!=='find')sub.search='find';setTab('search');if(!q)$('#q').focus()}, qcat:k=>{snd('tap');qc=k;qmax=60;document.querySelectorAll('.chips button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.a==='qcat:'+k));results();$('#page .list').scrollTop=0}, qmore:()=>{qmax+=150;results()},
 addq:()=>{lq=q.trim();sub.search='add';page(1);lookup(lq)}, choose:i=>{snd('tap');chosen=+i;found();$('#addform').scrollIntoView({block:'nearest'})},
 offline:()=>offline(), sel:()=>{}, sub:k=>{snd('tap');sub[tab]=k;pick[tab]=0;page(1);if(k==='offline')offline(O.run)},
 tab:t=>{snd('tap');setTab(t)}, step:n=>{const i=day+ +n;if(D[i])ACT.day(i)}, day:i=>{snd('tap');if(tab!=='map')setTab('map');setDay(+i);frame()}, place:id=>{snd('tap');openPlace(id)}, back, mission:()=>{stop();place=null;detail(1);blips();frame()},
 frame:()=>{stop();if(small())setSheet(.2);frame()}, tour, cheer,
 done:j=>{const k=key(day,j),was=passed(day);if(S.done[k])delete S.done[k];else{S.done[k]=Date.now();snd('tick')}save('done');refresh();if(!was&&passed(day))setTimeout(cheer,450)},
 got:id=>{if(S.got[id])delete S.got[id];else{S.got[id]=Date.now();snd('tick');toast(`Collected: ${P[id].e}`)}save('got');refresh()},
 book:id=>{S.book[id]?delete S.book[id]:(S.book[id]=1,snd('tick'));save('book');page()}, pack:i=>{S.pack[i]?delete S.pack[i]:(S.pack[i]=1,snd('tick'));save('pack');page()},
 unspend:id=>{S.spend=S.spend.filter(e=>e.id!==id);save('spend');chrome();page()}, unpin:id=>{S.pins=S.pins.filter(p=>p.id!==id);save('pins');trail=trail.filter(b=>b.place!==id);back()},
 homehere:()=>{S.home=$('#pop')._ll;save('home');$('#pop').hidden=true;refresh();toast('Safehouse set')}, nohome:()=>{S.home=null;save('home');refresh()}, sethome:()=>{setTab('map');if(small())setSheet(.2);toast(small()?'Press and hold the map where you\'re staying':'Right-click the map where you\'re staying')}, nopop:()=>{$('#pop').hidden=true},
 layers:()=>{snd('tap');layers=!layers;tools()}, cat:k=>{snd('tap');if(on.has(k))on.delete(k);else{on.add(k);reveal([k])}tools();blips()},
 cats:k=>{snd('tap');on.clear();if(k==='all'){kinds().forEach(c=>on.add(c[0]));reveal([...on])}tools();blips()},
 tilt:()=>{if(!map)return;stop();set3d(!solid);map.easeTo(ease({pitch:solid?55:0,bearing:solid?-18:0,zoom:solid?Math.max(map.getZoom(),13.6):map.getZoom(),duration:900}))},
 in:()=>map?.zoomIn(), out:()=>map?.zoomOut(), sound:()=>{S.sound=!S.sound;save('sound');tools();snd('tick')},
 me:()=>{const go=()=>{if(inNYC())fly(me,15.5);else toast('You\'re not in New York yet')};if(!map)return;stop();if(me)return go();if(!navigator.geolocation)return toast('Location isn\'t available here');toast('Finding you');
  if(watch!=null)navigator.geolocation.clearWatch(watch);
  watch=navigator.geolocation.watchPosition(p=>{const first=!me;me=[p.coords.longitude,p.coords.latitude];if(!meMark){const el=document.createElement('div');el.className='mk me';el.innerHTML='<b></b>';meMark=new maplibregl.Marker({element:el}).setLngLat(me).addTo(map)}meMark.setLngLat(me);if(first){tools();go()}},e=>{if(!me)toast(e.code===1?'Allow location access to see yourself on the map':'Couldn\'t find you. Try again outside')},{enableHighAccuracy:true,timeout:20000})}
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const f=document.activeElement;if(f?.matches('input,textarea,select')&&!b.contains(f))f.blur();const r=b.closest('.r[data-i]');if(r)showInfo(+r.dataset.i);const[a,...x]=b.dataset.a.split(':'),act=()=>ACT[a]?.(x.join(':'));/^(back|unpin|tour)$/.test(a)?act():go(act)});
document.addEventListener('submit',e=>{e.preventDefault();
  if(e.target.id==='qform')$('#q').blur();
  if(e.target.id==='lookup'){lq=$('#lq').value;$('#lq').blur();lookup(lq)}
  if(e.target.id==='addform'){const h=hits[chosen],n=$('#aname').value.trim();if(!n)return;const d=$('#aday').value,p=addPlace(n,h.at,$('#akind').value,d===''?null:+d,h.a);snd('tick');document.activeElement.blur();hits=null;chosen=null;lq='';toastLater(`${n} added${d===''?'':' to '+D[d].t}`);go(()=>openPlace(p.id))}
  if(e.target.id==='spend'){const a=parseFloat($('#amt').value);if(!(a>0))return;const t=nycDay();S.spend.push({id:Math.random().toString(36).slice(2,9),a:Math.round(a*100)/100,l:$('#what').value.trim(),c:$('#cat').value,d:t<T.start?T.start:t>T.end?T.end:t});save('spend');snd('tick');document.activeElement.blur();refresh()}
  if(e.target.id==='pinform'){const n=$('#pinname').value.trim();if(!n)return;const d=$('#pinday').value,p=addPlace(n,$('#pop')._ll,$('#pinkind').value,d===''?null:+d,'');$('#pop').hidden=true;refresh();go(()=>openPlace(p.id));toast(`${n} added${d===''?'':' to '+D[d].t}`)}});
document.addEventListener('input',e=>{if(e.target.id==='q'){q=e.target.value;qmax=60;results();$('#page .list').scrollTop=0}if(e.target.id==='lq')lq=e.target.value;if(e.target.id==='note'){S.notes[day]=e.target.value;store();clearTimeout(e.target._t);const d=e.target;d._t=setTimeout(()=>save('notes'),700)}});
document.addEventListener('change',e=>{if(e.target.id==='pkind'||e.target.id==='pday'){const p=S.pins.find(p=>p.id===e.target.dataset.p);if(!p)return;if(e.target.id==='pkind')p.c=e.target.value;else p.d=e.target.value===''?null:+e.target.value;save('pins');toast(e.target.id==='pday'&&p.d!=null?`${p.n} added to ${D[p.d].t}`:'Saved');setTimeout(()=>{detail();blips()})}if(e.target.id==='budget'){S.budget=Math.max(0,+e.target.value||0);e.target.value=S.budget;save('budget');money()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&e.target.id==='q'&&!q)return back();if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;if(e.key==='/'&&!e.metaKey&&!e.ctrlKey){e.preventDefault();return go(ACT.search)}if(e.key==='Escape'){if(!$('#pop').hidden){$('#pop').hidden=true;return}if(layers&&tab==='map'&&$('#passed').hidden)return ACT.layers();if(!$('#passed').hidden)$('#passed').hidden=true;else if(!$('#back').hidden)back()}
  if(tab==='map'&&!e.target.closest('#map')&&(e.key==='ArrowRight'||e.key==='ArrowLeft')){const n=day+(e.key==='ArrowRight'?1:-1);if(D[n])go(()=>ACT.day(n))}});

/* bottom sheet on phones */
let sheet=.46;const setSheet=h=>{sheet=h;$('#panel').style.setProperty('--h',`calc(${h*100}% )`);document.body.style.setProperty('--hp',h*100+'vh')};
{const g=$('#grab');let y0,h0,moved;g.onpointerdown=e=>{y0=e.clientY;h0=$('#panel').offsetHeight;moved=0;g.setPointerCapture(e.pointerId);$('#panel').classList.add('drag')};
 g.onpointermove=e=>{if(y0==null)return;const d=y0-e.clientY;if(Math.abs(d)>5)moved=1;$('#panel').style.setProperty('--h',Math.max(90,Math.min(innerHeight*.84,h0+d))+'px')};
 g.onpointerup=g.onpointercancel=()=>{if(y0==null)return;$('#panel').classList.remove('drag');const f=$('#panel').offsetHeight/innerHeight;y0=null;setSheet(moved?[.2,.46,.8].reduce((a,b)=>Math.abs(b-f)<Math.abs(a-f)?b:a):sheet<.3?.46:sheet<.6?.8:.2)}}

/* title screen */
const left=Math.round((at(T.start)-at(nycDay()))/864e5), tix=todayIx();
$('#when').textContent=left>1?`Touchdown in ${left} days`:left===1?'Touchdown tomorrow':tix>=0?`Today: ${D[tix].t}`:`${D.length} missions, five boroughs`;
const enter=()=>{$('#title').classList.add('out');setTimeout(()=>$('#title')?.remove(),700);centre();frame();setTimeout(()=>$('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'),6000);if(!S.seen){S.seen=true;save('seen')}};

$('#find').insertAdjacentHTML('afterbegin',ic('search'));$('#back').insertAdjacentHTML('afterbegin',ic('chevron-left'));document.querySelectorAll('#strip .key').forEach((b,i)=>b.innerHTML=ic(i?'chevron-right':'chevron-left'));
/* see .short in app.css */
const fit=()=>{const e=document.createElement('i');e.style.cssText='position:fixed;height:env(safe-area-inset-top,0px)';document.body.append(e);const top=e.offsetHeight;e.remove();
  document.documentElement.classList.toggle('short',installed&&top>20&&innerHeight>innerWidth&&Math.abs(screen.height-innerHeight-top)<6)};
fit();addEventListener('resize',fit);
/* iPhone leaves the page shifted up after the keyboard closes */
addEventListener('focusout',()=>setTimeout(()=>{if(!document.activeElement?.matches('input,textarea,select'))scrollTo(0,0)},80));
/* phones keep the app asleep for days: catch up on waking, and open today's mission when the date has changed */
let wxAt=0;function weather(){if(inClaude||Date.now()-wxAt<9e5)return;wxAt=Date.now();fetch('https://api.open-meteo.com/v1/forecast?latitude=40.75&longitude=-73.98&current=temperature_2m,precipitation,snowfall&timezone=America%2FNew_York').then(r=>r.json()).then(j=>{const c=j.current;wx=`${Math.round(c.temperature_2m)}°C${c.snowfall>0?', snow':c.precipitation>0?', rain':''}`;chrome()}).catch(()=>{wxAt=0})}
let seenDay=nycDay();document.addEventListener('visibilitychange',()=>{if(document.hidden)return;weather();const t=nycDay();if(t===seenDay)return chrome();seenDay=t;const i=todayIx();if(i>=0&&tab==='map'){setDay(i);frame()}else refresh()});
addEventListener('online',()=>{if(installed)offline();weather()});
setSheet(.46);chrome();strip();detail(1);tools();setInterval(chrome,20000);phone.addEventListener('change',()=>{tools();page();setTimeout(frame,300)});centre();
(async()=>{ try{await Promise.race([Promise.all(['800 16px Figtree','500 16px Figtree','700 16px "Barlow Condensed"','800 16px "Figtree Extra Bold"','700 16px "Barlow Bold"'].map(f=>document.fonts.load(f))),new Promise(r=>setTimeout(r,3000))])}catch{}
  try{await initMap();blips()}catch(e){console.error(e);toast('The 3D map needs WebGL, which this browser has turned off. Everything else still works.')}
  const b=$('#start');b.disabled=false;b.textContent='Start';document.querySelector('#title .bar').style.visibility='hidden';b.onclick=()=>{snd('tick');enter()};b.focus({preventScroll:true});
  if(S.seen)setTimeout(()=>$('#title')&&!$('#title').classList.contains('out')&&enter(),900);
})();
/* live weather where the network allows it; silently absent otherwise */
weather();
/* a new version just took over while the app was opening: load it whole, not half old and half new */
if(canStore&&navigator.serviceWorker.controller)navigator.serviceWorker.addEventListener('controllerchange',()=>{if(performance.now()<30000&&!document.activeElement?.matches('input,textarea'))location.reload()},{once:true});
if(canStore)navigator.serviceWorker.register('sw.js').then(()=>offline(installed)).catch(()=>{});
window.__app={get map(){return map},S};
}
