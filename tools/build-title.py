"""Draws the title-screen skyline. Usage: python3 tools/build-title.py > app/img/title.svg"""
import random
random.seed(26); W,H,HZ=1600,1000,740; o=[]
def row(top,lo,hi,wmin,wmax,fill,lit,n):
    x=-20;p=f'M-20 {HZ}';w_=[]
    while x<W+20:
        w=random.randint(wmin,wmax); mid=1-abs((x-820)/1000); h=random.randint(lo,hi)*(.45+.65*max(mid,0)); y=round(top-h)
        st=random.random()
        if st<.3: s=w//4; p+=f'V{y+18}H{x+s}V{y}H{x+w-s}V{y+18}H{x+w}'
        elif st<.42: p+=f'V{y+10}L{x+w//2} {y-12}L{x+w} {y+10}'
        else: p+=f'V{y}H{x+w}'
        for _ in range(n):
            wx=x+6+random.randint(0,max(1,(w-14)//9))*9; wy=y+26+random.randint(0,max(1,int((HZ-y-40)//13)))*13
            if wy<HZ-8: w_.append(f'M{wx} {wy}h4v6h-4z')
        x+=w
    o.append(f'<path d="{p}V{HZ}Z" fill="{fill}"/>'); 
    if lit:o.append(f'<path d="{"".join(w_)}" fill="{lit}"/>')
o.append(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs>
<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b1463"/><stop offset=".3" stop-color="#a02a86"/><stop offset=".58" stop-color="#ff5d7a"/><stop offset=".82" stop-color="#ff9d6c"/><stop offset="1" stop-color="#ffd59a"/></linearGradient>
<linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8f74"/><stop offset=".35" stop-color="#b8357f"/><stop offset="1" stop-color="#1d0a35"/></linearGradient>
<linearGradient id="u" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c4"/><stop offset="1" stop-color="#ffb46b"/></linearGradient></defs>
<path d="M0 0H{W}V{HZ}H0z" fill="url(#s)"/><circle cx="1090" cy="560" r="150" fill="#ffd08a" opacity=".28"/><circle cx="1090" cy="560" r="112" fill="url(#u)"/>
<g fill="#ffc3a0" opacity=".55"><path d="M120 330q90-26 190-8 80-34 170 0 90-8 130 14-240 14-490-6z"/><path d="M960 250q110-30 210-6 90-26 190 8 60 0 96 14-260 10-496-16z"/><path d="M620 440q80-20 160-4 60-18 120 4-140 12-280 0z"/></g>''')
row(HZ,90,210,26,54,'#c8417f',None,0)
row(HZ,120,290,34,70,'#7d2478','#ffb98a',2)
# landmarks, middle layer
o.append(f'''<g fill="#541a66"><path d="M610 {HZ}V470H622V420H634V372H642V346H647V268H651V346H656V372H664V420H676V470H688V{HZ}Z"/><path d="M812 {HZ}V520H820V452Q838 404 840 330Q842 404 860 452V520H868V{HZ}Z"/><path d="M345 {HZ}L352 420L372 396L392 420L399 {HZ}Z"/><path d="M370 396V300H374V396Z"/><path d="M960 {HZ}V400L984 376V{HZ}Z"/><path d="M742 {HZ}V338H762V{HZ}Z"/></g>
<path d="M352 420L372 396V{HZ}H345Z" fill="#6f2473"/><path d="M822 452q16-14 36 0M824 466q16-14 33 0M826 480q14-12 29 0" stroke="#ffc58f" stroke-width="3" fill="none"/><path d="M644 372h10v100h-10z" fill="#ff7f8a"/>''')
row(HZ,60,190,40,86,'#35104f','#ffcf8f',4)
o.append(f'<path d="M0 {HZ}H{W}V{H}H0z" fill="url(#w)"/>')
g=''
for i in range(70):
    y=HZ+8+int((i/70)**1.5*230); s=14+(y-HZ)*.75; x=1090+random.uniform(-1,1)*s*1.5; g+=f'M{x-s/2:.0f} {y}h{s:.0f}v{2+(y-HZ)//50}h-{s:.0f}z'
o.append(f'<path d="{g}" fill="#ffe0a3" opacity=".75"/>')
# bridge, right foreground
c=''.join(f'M{x} {905-((x-1330)/330)**2*0-0}' for x in [])
o.append('''<g fill="#1d0a35"><path d="M1302 1000V560h18v-14h60v14h18v440h-22V700q0-34-17-44-17 10-17 44v300h-10V700q0-34-5-44-11 10-11 44v300z"/><path d="M1000 884H1600V902H1000z"/></g>
<path d="M1000 884Q1200 850 1350 552Q1440 760 1600 806" fill="none" stroke="#1d0a35" stroke-width="7"/><path d="''' + ''.join(f'M{x} 884V{int((1-t)**2*884+2*t*(1-t)*850+t*t*552)}' for t in [.15,.25,.35,.44,.52,.6,.67,.74,.8,.86] for x in [int((1-t)**2*1000+2*t*(1-t)*1200+t*t*1350)]) + ''.join(f'M{x} 884V{int((1-t)**2*552+2*t*(1-t)*760+t*t*806)}' for t in [.18,.3,.42,.54,.66,.78,.9] for x in [int((1-t)**2*1350+2*t*(1-t)*1440+t*t*1600)]) + '''" stroke="#1d0a35" stroke-width="3"/>''')
# statue, left foreground
o.append('''<g fill="#1d0a35"><path d="M90 1000l16-96h168l16 96z"/><path d="M128 904l10-120h104l10 120z"/><path d="M120 784h140v-16H120z"/>
<path d="M150 768q4-90 16-150 4-34 12-46l-34-92 14-8 34 70q12-8 22 0 20 10 22 46l8 30-8 42q4 60 8 108z"/><circle cx="196" cy="514" r="17"/><path d="M178 504l-14-14 20 6-6-22 14 17 4-25 6 25 13-17-5 22 19-6-13 15z"/><path d="M134 476h26l-4-16h-18z"/></g><path d="M147 460q-16-18 0-40 18 20 2 40z" fill="#ffd27a"/><path d="M222 612l22-6 8 44-22 5z" fill="#1d0a35"/></svg>''')
print(''.join(o))
