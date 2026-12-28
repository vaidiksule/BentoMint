import numpy as np, random, math
from PIL import Image, ImageDraw, ImageFilter
rng=random.Random(7);nr=np.random.default_rng(7)
def hx(h):return tuple(int(h[i:i+2],16) for i in(1,3,5))
def mix(a,b,t):return tuple(a[i]+(b[i]-a[i])*t for i in range(3))
GR=nr.normal(0,1,(2400,2600)).astype('f')
class C:
    def __init__(s,w,h):s.w,s.h=w,h;s.im=Image.new('RGBA',(w,h),(0,0,0,0))
    def shape(s,pts,c0,c1,ax,ang,edge=None,dens=1,line=2.2,jit=34):
        """ax=(x0,y0,x1,y1) colour axis; ang=list of stroke directions"""
        xs=[p[0] for p in pts];ys=[p[1] for p in pts];x0=int(max(0,min(xs)-6));y0=int(max(0,min(ys)-6));x1=int(min(s.w,max(xs)+6));y1=int(min(s.h,max(ys)+6))
        if x1-x0<3 or y1-y0<3:return
        W,H=x1-x0,y1-y0;k=2
        m=Image.new('L',(W*k,H*k),0);q=[((x-x0)*k,(y-y0)*k) for x,y in pts];ImageDraw.Draw(m).polygon(q,fill=255);m=m.resize((W,H),Image.LANCZOS)
        yy,xx=np.mgrid[y0:y1,x0:x1];dx,dy=ax[2]-ax[0],ax[3]-ax[1];t=np.clip(((xx-ax[0])*dx+(yy-ax[1])*dy)/(dx*dx+dy*dy+1e-6),0,1)[...,None]
        base=np.array(c0,'f')*(1-t)+np.array(c1,'f')*t
        L=Image.new('L',(W,H),128);d=ImageDraw.Draw(L);n=int(W*H/38*dens)
        for _ in range(n):
            x,y=rng.uniform(0,W),rng.uniform(0,H);a=(ang(x+x0,y+y0) if callable(ang) else ang)+rng.gauss(0,.13);l=rng.uniform(7,20);v=128+rng.gauss(0,jit)
            d.line([(x-math.cos(a)*l/2,y-math.sin(a)*l/2),(x+math.cos(a)*l/2,y+math.sin(a)*l/2)],fill=int(max(20,min(240,v))),width=rng.choice([1,2,2,3]))
        g=GR[y0%200:y0%200+H,x0%200:x0%200+W];tex=(np.asarray(L,'f')-128)*.62+g*7
        col=base+tex[...,None]*np.array([1,.95,.8]);warm=(g>1.75);col[warm]=col[warm]*.55+np.array([240,232,214])*.45
        im=Image.fromarray(np.dstack([np.clip(col,0,255),np.asarray(m)]).astype('uint8'),'RGBA')
        if edge:
            e=Image.new('L',(W*k,H*k),0);ed=ImageDraw.Draw(e)
            for r in range(2):ed.line([(x+rng.gauss(0,.9),y+rng.gauss(0,.9)) for x,y in q+q[:1]],fill=165,width=int(line*k*.62),joint='curve')
            e=e.resize((W,H),Image.LANCZOS);im.alpha_composite(Image.merge('RGBA',[Image.new('L',(W,H),int(c)) for c in edge]+[e]))
        s.im.alpha_composite(im,(x0,y0))
    def line(s,pts,col,w=2,a=200):
        o=Image.new('RGBA',s.im.size,(0,0,0,0));d=ImageDraw.Draw(o);d.line([(x+rng.gauss(0,.5),y+rng.gauss(0,.5)) for x,y in pts],fill=tuple(map(int,col))+(a,),width=w,joint='curve');s.im.alpha_composite(o)
def leaf(c,x,y,a,L,W,c0,c1,edge,vein,bend=.12):
    ca,sa=math.cos(a),math.sin(a);T=lambda u,v:(x+u*ca-(v+bend*L*math.sin(u/L*math.pi)*.6)*sa,y+u*sa+(v+bend*L*math.sin(u/L*math.pi)*.6)*ca)
    n=max(6,int(L/20));up=[];lo=[]
    for i in range(n*2+1):
        t=i/(n*2);w=W/2*(math.sin(math.pi*t**.78))**.8;tooth=W*.045*(1 if i%2 else -.6)*(0<t<1)
        up.append(T(t*L+(L*.022 if i%2 else 0),w+tooth));lo.append(T(t*L+(L*.022 if i%2 else 0),-w-tooth))
    half=lambda px,py:(-(px-x)*sa+(py-y)*ca)
    ang=lambda px,py:a+(.75 if half(px,py)>bend*L*.3 else -.75)
    c.shape(up+lo[::-1],c0,c1,(x,y,x+L*ca,y+L*sa),ang,edge)
    c.line([T(L*i/14,0) for i in range(14)],vein,max(2,int(W/34)),190)
    for i in range(1,n):
        t=i/n;w=W/2*(math.sin(math.pi*t**.78))**.8*.86
        for sg in(1,-1):c.line([T(t*L,0),T(t*L+w*.35,sg*w*.5),T(t*L+w*.85,sg*w)],vein,2,130)
def stemcurve(x,y,h,lean,n=30):return [(x+lean*(i/n)**1.7,y-h*i/n) for i in range(n+1)]
def tube(c,P,w0,w1,c0,c1,edge=None):
    L=[];R=[];n=len(P)
    for i,(x,y) in enumerate(P):
        a,b=P[max(0,i-1)],P[min(n-1,i+1)];d=math.hypot(b[0]-a[0],b[1]-a[1]) or 1;nx,ny=-(b[1]-a[1])/d,(b[0]-a[0])/d;w=(w0+(w1-w0)*i/(n-1))/2;L.append((x+nx*w,y+ny*w));R.append((x-nx*w,y-ny*w))
    c.shape(L+R[::-1],c0,c1,(*P[0],*P[-1]),math.pi/2,edge,1.3)
DEEP=[hx('#17324f'),hx('#1c4a5e'),hx('#23305f')];MINT=[(hx('#1f6b62'),hx('#5fb58c')),(hx('#1d5f68'),hx('#4a9f95')),(hx('#2a7a5c'),hx('#93c878')),(hx('#26557a'),hx('#58a08f'))]
def mint(c,x,y,h,lean,S,dark=0,spike=True):
    P=stemcurve(x,y,h,lean);tube(c,P,S*.1,S*.05,mix(hx('#3b3f72'),DEEP[0],dark),mix(hx('#6a6fa5'),DEEP[1],dark))
    k=max(3,int(h/(S*.62)))
    for i in range(k):
        t=.12+.82*i/(k-1);p=P[int(t*30)];s=S*(1.05-.62*t)*rng.uniform(.9,1.1)
        for sg in(-1,1):
            a0,a1=rng.choice(MINT);a0,a1=mix(a0,DEEP[1],dark),mix(a1,DEEP[1],dark*.85);a=(-.5-.45*t if sg>0 else math.pi+.5+.45*t)+rng.gauss(0,.12)
            leaf(c,p[0],p[1],a,s*1.25,s*.72,a0,a1,mix(a0,(12,22,50),.55),mix(a1,(235,240,190),.45*(1-dark)),bend=.1*(-sg))
    if spike:
        X,Y=P[-1]
        for j in range(9):
            for q in range(5-j//3):
                r=S*.075*(1.1-j*.06);px=X+rng.gauss(0,S*.075*(1-j*.08));py=Y-j*S*.085+rng.gauss(0,2);v=mix(hx('#8f86d8'),hx('#cbc4f4'),rng.random());c.shape([(px+r*math.cos(u*.7),py+r*1.15*math.sin(u*.7)) for u in range(9)],mix(v,DEEP[2],dark),v,(px,py+r,px,py-r),.6,mix(hx('#5a55a5'),DEEP[2],dark),1,1.2)
def daisy(c,x,y,r,tilt=.8,col=('#f2a92c','#ffdc6b')):
    n=11
    for lay in(0,1):
        for i in range(n):
            a=(i+lay*.5)/n*2*math.pi+rng.gauss(0,.05);R=r*(1 if lay==0 else .84)*rng.uniform(.93,1.06);w=r*.36;ca,sa=math.cos(a),math.sin(a)*tilt
            pts=[(x+ca*u*R-math.sin(a)*v*w,y+sa*u*R+math.cos(a)*v*w*tilt) for u,v in[(.12,-.2),(.45,-.42),(.8,-.5),(.97,-.27),(1,0),(.97,.27),(.8,.5),(.45,.42),(.12,.2)]]
            c.shape(pts,mix(hx(col[0]),hx('#d9772a'),.25),hx(col[1]),(x,y,x+ca*R,y+sa*R),math.atan2(sa,ca),hx('#a8621d'),1.2,1.5)
    b=r*.27;c.shape([(x+b*math.cos(u*.45),y+b*tilt*math.sin(u*.45)) for u in range(14)],hx('#8f3f45'),hx('#d8705a'),(x,y+b,x,y-b),.8,hx('#5a2740'),1.4,1.6)
def flower(c,x,y,h,lean,r,**k):
    P=stemcurve(x,y,h,lean);tube(c,P,r*.16,r*.1,hx('#24506a'),hx('#4d9a7c'),hx('#17324f'))
    for t,sg in((.35,1),(.55,-1)):
        p=P[int(t*30)];leaf(c,*p,(-.7 if sg>0 else math.pi+.7),r*1.1,r*.3,hx('#1f5f62'),hx('#6fb87f'),hx('#17324f'),hx('#b9d9a0'))
    daisy(c,*P[-1],r,**k)
def blade(c,x,y,h,lean,w,c0,c1):
    P=stemcurve(x,y,h,lean);tube(c,P,w,1,c0,c1,mix(c0,(10,18,45),.4))
def grass(c,x0,x1,y,h,n,cols,lean=0):
    for x in sorted((rng.uniform(x0,x1) for _ in range(n)),key=lambda _:rng.random()):
        a,b=rng.choice(cols);blade(c,x,y,h*rng.uniform(.5,1.1),lean+rng.gauss(0,h*.22),rng.uniform(9,17),a,b)
def bud(c,x,y,h,lean,r):
    P=stemcurve(x,y,h,lean);tube(c,P,6,3,hx('#24506a'),hx('#5a9f86'))
    for i in(30,25,21,17):
        X,Y=P[i];o=(i%2*2-1)*r*.7*(i<30);c.shape([(X+o+r*.55*math.cos(u*.5),Y+r*.75*math.sin(u*.5)) for u in range(13)],hx('#b8475c'),hx('#f08e78'),(X,Y+r,X,Y-r),1.2,hx('#742c4d'),1.3,1.4)
G=[(hx('#173a56'),hx('#3f8d84')),(hx('#1d3563'),hx('#4b6fb0')),(hx('#1d5560'),hx('#86bd74')),(hx('#222f66'),hx('#6d74bd'))]
D=[(hx('#121f45'),hx('#24476a')),(hx('#141c48'),hx('#2c3f7d'))]
def left():
    c=C(1250,1300);B=1320
    grass(c,-40,1150,B,560,60,D,40)
    mint(c,60,B,1020,60,190,.62);mint(c,330,B,760,110,170,.55);mint(c,640,B,430,120,140,.5)
    grass(c,-20,900,B,620,40,G,60)
    mint(c,190,B,930,30,250,.1);flower(c,20,B,1050,70,100);mint(c,480,B,560,90,200,.12)
    flower(c,360,B,820,70,92);bud(c,600,B,640,120,22);flower(c,720,B,440,90,74);bud(c,540,B,600,60,20)
    mint(c,-10,B,560,40,270,0,False);mint(c,330,B,360,60,230,0,False);mint(c,820,B,250,70,150,.1,False)
    grass(c,300,1230,B,270,60,G,50);return c.im
def right():
    c=C(1250,1300);B=1320
    grass(c,-40,1290,B,520,60,D,-30)
    mint(c,1180,B,900,-60,190,.62);mint(c,900,B,640,-90,160,.55)
    grass(c,300,1270,B,600,40,G,-60)
    flower(c,1060,B,820,-60,98);mint(c,1130,B,720,-50,240,.08);mint(c,760,B,440,-80,170,.12);bud(c,900,B,660,-90,22);flower(c,840,B,560,-70,82);flower(c,560,B,330,-60,62,col=('#8d84d6','#d5cff8'))
    bud(c,640,B,420,-60,17);mint(c,1260,B,480,-40,270,0,False);mint(c,960,B,300,-60,220,0,False);mint(c,430,B,190,-50,130,.1,False)
    grass(c,0,1000,B,250,60,G,-50);return c.im
def mid():
    c=C(2400,330);B=345
    grass(c,-20,2420,B,210,190,D);grass(c,-20,2420,B,170,170,G)
    for x in(260,690,1010,1480,1890,2210):mint(c,x,B,rng.uniform(110,170),rng.uniform(-30,30),rng.uniform(95,125),.15,False)
    for x,h,r in((480,200,38),(1240,150,30),(1700,190,36),(2050,170,32)):flower(c,x,B,h,rng.uniform(-30,30),r)
    grass(c,-20,2420,B,110,170,G);return c.im
if __name__=='__main__':
    for n,f in(('left',left),('right',right),('mid',mid)):f().save(f'{n}.png')
