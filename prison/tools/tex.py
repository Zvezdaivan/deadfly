import numpy as np, cv2
rng=np.random.default_rng(7)
O='../site/tex/'
def noise(h,w,cells,oct=5,gain=.5):
    out=np.zeros((h,w),np.float32);a=1;s=0
    for o in range(oct):
        ch=max(2,int(cells*2**o*h/max(h,w))+2);cw=max(2,int(cells*2**o*w/max(h,w))+2)
        if ch>h or cw>w:break
        out+=a*cv2.resize(rng.random((ch,cw),dtype=np.float32),(w,h),interpolation=cv2.INTER_CUBIC);s+=a;a*=gain
    return out/s
def norm(hm,s):
    gx=cv2.Sobel(hm,cv2.CV_32F,1,0,ksize=3)*s;gy=cv2.Sobel(hm,cv2.CV_32F,0,1,ksize=3)*s
    n=np.dstack([-gx,gy,np.ones_like(hm)]);n/=np.linalg.norm(n,axis=2,keepdims=True)
    return ((n*.5+.5)*255).clip(0,255).astype(np.uint8)
def save(n,im,q=88):cv2.imwrite(O+n+'.jpg',cv2.cvtColor(im,cv2.COLOR_RGB2BGR) if im.ndim==3 else im,[1,q])
def u8(a):return a.clip(0,255).astype(np.uint8)
def scratches(h,w,n,lo,hi,thick=1,ang=None):
    m=np.zeros((h,w),np.uint8)
    for _ in range(n):
        x,y=rng.integers(0,w),rng.integers(0,h);a=rng.random()*6.28 if ang is None else ang+rng.normal(0,.15);l=rng.uniform(lo,hi)
        p=[(x,y)]
        for k in range(4):a+=rng.normal(0,.12);p.append((int(p[-1][0]+np.cos(a)*l/4),int(p[-1][1]+np.sin(a)*l/4)))
        cv2.polylines(m,[np.array(p)],False,int(rng.integers(60,220)),thick,cv2.LINE_AA)
    return m.astype(np.float32)/255
def smooth(a,lo,hi):t=((a-lo)/(hi-lo)).clip(0,1);return t*t*(3-2*t)
# walls : unique per wall, bottom of image = floor
def wall(name,wm,hm,px=560,bed=None,seed=0):
    w,h=int(wm*px),int(hm*px);yy=np.linspace(hm,0,h,dtype=np.float32)[:,None]*np.ones((1,w),np.float32);xx=np.linspace(0,wm,w,dtype=np.float32)[None]*np.ones((h,1),np.float32)
    big=noise(h,w,3,4);mid=noise(h,w,18,4);fine=noise(h,w,220,3)
    c=np.array([229,223,206],np.float32)[None,None]*np.ones((h,w,1),np.float32)
    c*=(1+(big-.5)*.10+(mid-.5)*.05+(fine-.5)*.03)[...,None]
    # repaint patches, slightly different cream
    for _ in range(5):
        x,y=rng.uniform(0,wm),rng.uniform(.3,hm*.8);sx,sy=rng.uniform(.15,.5),rng.uniform(.1,.35)
        d=np.maximum(abs(xx-x)/sx,abs(yy-y)/sy)+(mid-.5)*.5;c*=1+(smooth(1-d,0,.08)*rng.uniform(-.025,.03))[...,None]
    grime=smooth(.95-yy+(mid-.5)*1.1,.1,1.4)*.20+smooth(.06-yy+(mid-.5)*.06,0,.08)*.4
    hands=smooth(noise(h,w,9,3),.56,.75)*np.exp(-((yy-1.15)/.35)**2)*.13
    if bed is not None:
        x0,x1=bed;inb=smooth(xx-x0,0,.1)*smooth(x1-xx,0,.1);hands+=inb*np.exp(-((yy-.62)/.2)**2)*(.10+.25*smooth(mid,.45,.7))
    g=(grime+hands).clip(0,.75)[...,None];c=c*(1-g)+np.array([134,120,92],np.float32)*g
    sc=scratches(h,w,60,20,200)*smooth(1.7-yy,0,.6);c*=(1-.16*sc)[...,None]
    sc2=scratches(h,w,26,30,190,2,ang=0)*smooth(1.0-yy,0,.4);c=c*(1-.35*sc2[...,None])+np.array([96,98,96],np.float32)*.35*sc2[...,None]
    chip=smooth(noise(h,w,46,4),.775,.80)*smooth(.8-yy,0,.6);c=c*(1-chip[...,None])+np.array([176,172,160],np.float32)*chip[...,None]
    crack=np.exp(-(abs(noise(h,w,4,5,.6)-.5)/.0012)**2)*smooth(noise(h,w,3,2),.68,.78);c*=(1-.05*crack)[...,None]
    save(name,u8(c),86)
    hmap=(noise(h,w,240,3)-.5)*.55+(mid-.5)*1.2-chip*.9-crack*.06-sc*.25
    save(name+'_n',norm(hmap,1.15),84)
wall('left',3.5,2.8,bed=(1.4,3.3));wall('right',3.5,2.8);wall('back',2.0,2.8)
# floor 2 x 3.5 ; image top = back wall
w,h=1152,2016;yy=np.linspace(-3.5,0,h,dtype=np.float32)[:,None]*np.ones((1,w),np.float32);xx=np.linspace(0,2,w,dtype=np.float32)[None]*np.ones((h,1),np.float32)
big=noise(h,w,4,4);mid=noise(h,w,24,4);fine=noise(h,w,260,3)
c=np.array([163,175,160],np.float32)[None,None]*np.ones((h,w,1),np.float32)*(1+(big-.5)*.2+(mid-.5)*.09+(fine-.5)*.06)[...,None]
path=np.exp(-((xx-1.25+.1*np.sin(yy*2))/.33)**2)*(.6+.8*(mid-.5))
c=c*(1-path[...,None]*.24)+np.array([150,152,143],np.float32)*path[...,None]*.24
edge=np.minimum(np.minimum(xx,2-xx),np.minimum(yy+3.5,-yy));eg=smooth(.06-edge+(mid-.5)*.10,0,.12)*.55
tg=np.exp(-(((xx-.35)/.36)**2+((yy+2.75)/.45)**2))*(.25+.5*smooth(mid,.3,.8))*.45
g=(eg+tg).clip(0,.8)[...,None];c=c*(1-g)+np.array([98,94,78],np.float32)*g
sc=scratches(h,w,260,20,260);c*=(1-.18*sc)[...,None];sl=scratches(h,w,60,60,360,2);c=c*(1-.18*sl[...,None])+205*.18*sl[...,None]
chip=smooth(noise(h,w,44,5),.83,.85);c=c*(1-chip[...,None])+np.array([128,124,114],np.float32)*(.85+.3*fine[...,None])*chip[...,None]
# yellow line
wob=(mid-.5)*.02;ln=smooth(.026-abs(yy+1.02+wob*.3),0,.004)*smooth(xx-.80,0,.01)*smooth(1.86-xx,0,.01);ln*=1-smooth(noise(h,w,40,4),.60,.68)*.9
c=c*(1-ln[...,None])+np.array([203,164,42],np.float32)*(.85+.3*mid[...,None])*ln[...,None]
save('floor',u8(c),87);save('floor_n',norm((fine-.5)*.35+(mid-.5)*1.5-chip*1.2-sc*.3+ln*.3,1.2),84)
r=.50+(big-.5)*.35+(mid-.5)*.3+eg*.4+chip*.35-path*.10+sc*.1;save('floor_r',u8(np.dstack([np.zeros_like(r),r*255,np.zeros_like(r)])),84)
# tiling: painted steel, stainless, cloth, plastic, concrete
def tile(a):# make seamless by crossfade
    h,w=a.shape[:2];f=smooth(np.linspace(0,1,w,dtype=np.float32),0,1);f=f[None] if a.ndim==2 else f[None,:,None];b=np.roll(a,w//2,1);t=abs(np.linspace(-1,1,w,dtype=np.float32));t=smooth(t,.6,1.);t=t[None] if a.ndim==2 else t[None,:,None];a=a*(1-t)+b*t
    b=np.roll(a,h//2,0);t=smooth(abs(np.linspace(-1,1,h,dtype=np.float32)),.6,1.);t=t[:,None] if a.ndim==2 else t[:,None,None];return a*(1-t)+b*t
n=512
m=tile(noise(n,n,14,5));f=tile(noise(n,n,160,2));ch=smooth(tile(noise(n,n,26,5)),.76,.79)
c=np.array([150,154,156],np.float32)*(1+(m-.5)*.25+(f-.5)*.08)[...,None];c=c*(1-ch[...,None])+np.array([92,70,52],np.float32)*(.7+.7*f[...,None])*ch[...,None]
save('paint',u8(c));save('paint_n',norm((m-.5)*3+(f-.5)*.5-ch*1.3,1.3))
st=cv2.GaussianBlur(rng.random((n,n)).astype(np.float32),(0,0),sigmaX=26,sigmaY=.6);st=(st-st.mean())/st.std();st=tile(st);bl=tile(noise(n,n,7,5));sp=smooth(tile(noise(n,n,30,4)),.5,.85)
c=np.array([206,200,188],np.float32)*(1+st*.028+(bl-.5)*.14-sp*.05)[...,None];save('steel',u8(c));r=(.34+st*.03+(bl-.5)*.42+sp*.22).clip(.12,.9);save('steel_r',u8(np.dstack([r*0,r*255,r*0+255])))
yy,xx=np.mgrid[0:n,0:n].astype(np.float32);k=2*np.pi*48/n
wv=np.where(((xx//(n/48)).astype(int)+(yy//(n/48)).astype(int))%2==0,abs(np.sin(xx*k/2)),abs(np.sin(yy*k/2)))+(f-.5)*.9
save('cloth_n',norm(wv,1.1));c=255*(.80+.17*wv.clip(0,1)+(m-.5)*.2);save('cloth',u8(c))
pn=tile(noise(n,n,190,2));save('plastic_n',norm((pn-.5)*1.1+(m-.5)*.8,1.0))
gr=smooth(tile(noise(n,n,6,6,.62)),.50,.74)*.8;c=np.array([163,172,156],np.float32)*(1-gr[...,None]*.75)+np.array([88,68,40],np.float32)*gr[...,None]*.75;save('grime',u8(c*(.85+.3*m[...,None])))
sk=tile(noise(n,n,60,4));lines=tile(abs(noise(n,n,34,3)-.5));save('skin_n',norm(sk*1.4+smooth(lines,0,.05)*.5,1.0))
