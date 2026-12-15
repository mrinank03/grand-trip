"""Draws the menu backdrop: New York skyline behind palm silhouettes. Usage: python3 tools/build-title.py > app/img/scene.svg"""
import random,math
random.seed(6); W,H=1600,700
def sky(lo,hi,fill):
    x=-10;p=f'M-10 {H}'
    while x<W:
        w=random.randint(30,74);y=H-random.randint(lo,hi);s=w//4
        p+=f'V{y+16}H{x+s}V{y}H{x+w-s}V{y+16}H{x+w}' if random.random()<.35 else f'V{y}H{x+w}'
        x+=w
    return f'<path d="{p}V{H}Z" fill="{fill}"/>'
def palm(cx,top,s,lean,fill):
    base=H+20;o=f'M{cx+lean-9*s:.0f} {base}Q{cx+lean*.3-6*s:.0f} {(base+top)/2:.0f} {cx-5*s:.0f} {top:.0f}H{cx+5*s:.0f}Q{cx+lean*.3+7*s:.0f} {(base+top)/2:.0f} {cx+lean+10*s:.0f} {base}Z'
    for k in range(17):
        a=math.radians(-200+k*(220/16)+random.uniform(-6,6)); L=random.uniform(105,150)*s
        ex=cx+math.cos(a)*L; ey=top+math.sin(a)*L*.62+L*(.34+.34*abs(math.cos(a))); mx=cx+math.cos(a)*L*.58; my=top+math.sin(a)*L*.85-L*.1
        up=[];dn=[];N=15
        for i in range(N+1):
            t=i/N; x=(1-t)**2*cx+2*t*(1-t)*mx+t*t*ex; y=(1-t)**2*top+2*t*(1-t)*my+t*t*ey
            dx=2*(1-t)*(mx-cx)+2*t*(ex-mx); dy=2*(1-t)*(my-top)+2*t*(ey-my); n=math.hypot(dx,dy) or 1; dx/=n;dy/=n
            r=L*.17*math.sin(math.pi*min(1,t*.86+.12))*(1 if i%2 else .3)
            up.append((x-dy*r*.7+dx*r*.7,y+dx*r*.7+dy*r*.7+r*.35)); dn.append((x+dy*r*.8+dx*r*.7,y-dx*r*.8+dy*r*.7+r*.5))
        o+='M'+'L'.join(f'{x:.0f} {y:.0f}' for x,y in up+dn[::-1])+'Z'
    return f'<path d="{o}" fill="{fill}"/>'
f,m,n='#7c4f80','#674270','#4b3059'
print(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMaxYMax slice">'+sky(70,200,f)
 +f'<path d="M1010 {H}V330H1022V290H1034V250H1041V180H1045V250H1052V290H1064V330H1076V{H}ZM1180 {H}V360H1187V318Q1201 284 1203 226Q1205 284 1219 318V360H1226V{H}ZM760 {H}L766 300L784 276L802 300L808 {H}ZM783 276V196H785V276Z" fill="{m}"/>'
 +sky(30,110,m)+palm(1180,395,1.15,-26,n)+palm(1420,330,1.5,34,n)+palm(1560,470,1.05,-14,n)+palm(1290,520,.8,10,n)+palm(90,470,1.1,-20,n)+palm(250,570,.75,14,n)+'</svg>')
