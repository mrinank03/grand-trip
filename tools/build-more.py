"""Picks the wider set of places shown in search and "Close by". Writes app/more.js.
Usage: python3 tools/build-more.py <folder with sights.json, food.json (Overpass "out center tags") and wd.json>
wd.json maps a Wikidata id to [number of wiki pages, description, 1 if closed or demolished].
Every place in geo.js gets at least NEAR sights and NEAR food stops around it, best known first."""
import json,sys,re,math,os,unicodedata
src=sys.argv[1]; app=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','app'); NEAR=8
geo=open(app+'/geo.js').read(); geo=json.loads(geo[geo.index('window.GEO=')+11:].rstrip().rstrip(';'))['at']
data=open(app+'/data.js').read(); names=dict(re.findall(r'^\s+(\w+):\{n:"([^"]+)"',data,re.M)); wd=json.load(open(src+'/wd.json'))
km=lambda a,b:math.hypot((b[0]-a[0])*84.3,(b[1]-a[1])*111.2)
norm=lambda s:re.sub(r'[^a-z0-9]','',unicodedata.normalize('NFD',s.lower().replace('&','and')).encode('ascii','ignore').decode())
DROP=re.compile(r'\b(private|members only|plaque|street sign|parking|office|condominium|school|ps \d+|funeral|station|apartment|hotel|rooftop lounge|community garden|tot lot|playground|dog run|triangle|sitting area|housing)\b',re.I)
def cat(t):
    a=t.get('amenity','');o=t.get('tourism','');l=t.get('leisure','');s=t.get('shop','')
    if a in('restaurant','cafe','fast_food','bar','pub','ice_cream','food_court') or s in('bakery','deli','pastry','confectionery'):return 'food'
    if o in('museum','gallery'):return 'museum'
    if o=='viewpoint':return 'view'
    if a in('theatre','arts_centre','cinema','music_venue','nightclub'):return 'show'
    if l=='stadium':return 'sport'
    if l or o in('zoo','aquarium'):return 'park'
    if s or a=='marketplace':return 'shop'
    return 'landmark'
ALSO={norm(x) for x in ['Metropolitan Museum of Art','Museum of Modern Art','The Museum of Modern Art','Solomon R. Guggenheim Museum','Whitney Museum of American Art','Central Park','Broadway','Wonder','Brooklyn Historical Society','National September 11 Memorial & Museum','National September 11 Memorial','9/11 Memorial','Ellis Island National Museum of Immigration','New York Public Library Main Branch','Stephen A. Schwarzman Building','Rockefeller Center','Rockefeller Center Christmas Tree','Saint Patrick’s Cathedral','Saint Patrick\'s Cathedral','New York Botanical Garden','Brooklyn Botanic Garden','Coney Island Cyclone (Roller Coaster)','One World Trade Center','Statue of Liberty National Monument','World Trade Center Transportation Hub','The Battery','Union Square','Union Square Park','Roosevelt Island Tramway','Charging Bull','Columbus Park Pavilion','World Trade Center Educational Tribute','American Museum of Natural History','Intrepid Sea, Air & Space Museum']}
KIND={'bakery':'Bakery','deli':'Deli','pastry':'Pastry shop','confectionery':'Sweet shop','cafe':'Cafe','bar':'Bar','pub':'Pub','ice_cream':'Ice cream','fast_food':'Quick bites','food_court':'Food court','restaurant':'Restaurant'}
cand=[];seen={}
for f in('sights','food'):
    for e in json.load(open(f'{src}/{f}.json'))['elements']:
        t=e['tags'];n=(t.get('name:en') or t['name']).strip();p=[e.get('lon') or e['center']['lon'],e.get('lat') or e['center']['lat']];p=[round(v,5) for v in p]
        if len(n)<3 or len(n)>46 or not re.search('[A-Za-z]{3}',n) or t.get('access') in('private','no') or any(k.startswith(('disused','abandoned','demolished')) for k in t) or 'closed' in t.get('opening_hours','')[:6] or t.get('opening_hours')=='closed':continue
        c=cat(t);pages,desc,gone=wd.get(t.get('wikidata','').split(';')[0],[0,'',0])
        if gone or (c!='food' and DROP.search(n)) or re.search(r'\b(former|demolished|defunct|radio station|road|street in|avenue in|thoroughfare|neighbou?rhood|highway|delivery|company|organi[sz]ation|school|hospital|human settlement|district in)\b',desc,re.I) or norm(n) in ALSO:continue
        if any(km(p,geo[k])<.35 and (norm(v) in norm(n) or norm(n) in norm(v)) for k,v in names.items() if k in geo):continue
        addr=' '.join(filter(None,[t.get('addr:housenumber'),t.get('addr:street')]))
        if c=='food':
            if t.get('wikidata') and not t.get('amenity') and not t.get('shop'):continue
            cu=[x.strip().replace('_',' ') for x in t.get('cuisine','').split(';') if x.strip()][:2];kind=KIND.get(t.get('amenity') or '',KIND.get(t.get('shop',''),'Food'))
            d=(', '.join(cu).capitalize()+(' '+kind.lower() if kind not in('Restaurant','Quick bites') and kind.lower() not in' '.join(cu) else '')) if cu else kind
            score=pages*3+sum(k in t for k in('opening_hours','phone','cuisine','outdoor_seating','diet:vegetarian','website:menu','addr:street','wheelchair','check_date','check_date:opening_hours'))*.35
            if not addr:score-=2
        else:
            d=desc[:1].upper()+desc[1:] if desc else {'museum':'Museum or gallery','view':'Viewpoint','shop':'Bookshop' if t.get('shop')=='books' else 'Shop','park':'Park'}.get(c,'Sight')
            score=pages+(2 if t.get('tourism')=='museum' else 0)+(1 if t.get('website') else 0)-(2 if t.get('tourism')=='gallery' else 0)-(1.5 if t.get('amenity')=='place_of_worship' else 0)
            if t.get('historic') in('memorial','district') and pages<3:continue
            if pages<(3 if c=='park' else 1) and c in('landmark','park'):continue
        u=t.get('website') or '';u=u if re.match(r'https?://[^\s"<>]+$',u) and len(u)<90 else ''
        k=norm(n)
        if any(km(p,q)<.3 for q in seen.get(k,[])):continue
        seen.setdefault(k,[]).append(p);cand.append(dict(n=n,c=c,p=p,d=d[:110],a=addr,u=u,s=score))
keep={}
for k,g in geo.items():
    for food in(True,False):
        pool=[x for x in cand if (x['c']=='food')==food]
        for r in(.6,1,1.6,2.6,4,7):
            near=[x for x in pool if km(x['p'],g)<r]
            if len(near)>=NEAR+4:break
        near.sort(key=lambda x:-(x['s']+1.5)*math.exp(-km(x['p'],g)/r))
        for x in near[:NEAR]:keep[id(x)]=x
# plus the best known sights anywhere in town
for x in sorted((x for x in cand if x['c']!='food'),key=lambda x:-x['s'])[:120]:keep[id(x)]=x
# and the best few in every half-mile square, so places the user adds elsewhere have neighbours too
cells={}
for x in cand:cells.setdefault((round(x['p'][0]*84.3/.8),round(x['p'][1]*111.2/.8),x['c']=='food'),[]).append(x)
for (_,_,food),v in cells.items():
    for x in sorted(v,key=lambda x:-x['s'])[:4 if food else 2]:
        if x['s']>=(1 if food else 2):keep[id(x)]=x
L=sorted(keep.values(),key=lambda x:(x['c'],x['n']));ids=set();out=[]
for x in L:
    i='x-'+norm(x['n'])[:22]
    while i in ids:i+='b'
    ids.add(i);out.append([i,x['n'],x['c'],x['p'],x['d'],x['a'],x['u']])
open(app+'/more.js','w').write('/* Generated by tools/build-more.py. Places (c) OpenStreetMap contributors, descriptions from Wikidata.\n   id, name, kind, [lon, lat], what it is, address, website */\nwindow.MORE=[\n'+',\n'.join(json.dumps(o,ensure_ascii=False,separators=(',',':')) for o in out)+'\n];\n')
from collections import Counter;print(len(cand),len(out),Counter(x[2] for x in out))
for k in sys.argv[2:]:print(k,[(x['n'],x['c'],round(km(x['p'],geo[k]),2)) for x in sorted(L,key=lambda x:km(x['p'],geo[k]))[:10]])
