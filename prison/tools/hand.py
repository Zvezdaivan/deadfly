# right hand, palm down (-y), fingers -z, thumb toward -x. metres.
import numpy as np,json,base64
from skimage import measure
V=lambda *a:np.array(a,float)
F={}  # joints
def chain(base,dirs,lens):
    p=[V(*base)]
    for d,l in zip(dirs,lens):d=V(*d);p.append(p[-1]+d/np.linalg.norm(d)*l)
    return p
F['index']=chain((-.0275,.002,-.094),[(-.09,-.06,-1),(-.07,-.22,-1),(-.05,-.32,-1)],(.044,.026,.021))
F['mid']=chain((-.007,.004,-.098),[(-.01,-.06,-1),(-.01,-.22,-1),(0,-.32,-1)],(.049,.030,.022))
F['ring']=chain((.0135,.002,-.093),[(.09,-.07,-1),(.07,-.24,-1),(.05,-.34,-1)],(.045,.028,.022))
F['pinky']=chain((.0315,-.002,-.083),[(.20,-.09,-1),(.17,-.26,-1),(.14,-.36,-1)],(.036,.021,.019))
F['thumb']=chain((-.023,-.007,-.026),[(-.72,-.22,-.78),(-.42,-.12,-1),(-.26,-.08,-1)],(.042,.034,.026))
R={'index':(.0098,.0088,.0080,.0069),'mid':(.0101,.0091,.0083,.0071),'ring':(.0096,.0086,.0078,.0067),'pinky':(.0085,.0074,.0068,.0058),'thumb':(.0145,.0118,.0108,.0088)}
h=.00155
lo=V(-.082,-.036,-.212);hi=V(.066,.036,.075);N=((hi-lo)/h).astype(int)+1
g=np.stack(np.meshgrid(*[lo[i]+h*np.arange(N[i]) for i in range(3)],indexing='ij'),-1).astype(np.float32)
def cone(a,b,ra,rb):
    a=a.astype(np.float32);d=(b-a).astype(np.float32);t=((g-a)@d/(d@d)).clip(0,1);return np.linalg.norm(g-a-t[...,None]*d,axis=-1)-(ra+(rb-ra)*t)
def ell(c,r):
    q=(g-np.float32(c))/np.float32(r);k=np.linalg.norm(q,axis=-1);return (k-1)*min(r)
def smin(a,b,k):
    m=np.maximum(k-abs(a-b),0)/k;return np.minimum(a,b)-m*m*k*.25
def smax(a,b,k):return -smin(-a,-b,k)
# palm = metacarpal cones fused
palm=None
w=[V(-.016,0,-.008),V(-.005,.001,-.006),V(.006,.001,-.006),V(.016,-.001,-.010)]
for n,a in zip(('index','mid','ring','pinky'),w):
    d=cone(a,F[n][0],.0142,.0122 if n!='pinky' else .0112);palm=d if palm is None else smin(palm,d,.016)
palm=smin(palm,ell((-.021,-.011,-.040),(.017,.014,.029)),.014)      # thenar
palm=smin(palm,ell((.024,-.010,-.038),(.013,.012,.030)),.012)       # hypothenar
palm=smax(palm,-ell((.000,-.026,-.058),(.017,.012,.026)),.014)      # hollow
# wrist/forearm elliptical
q=g.copy();r=np.sqrt((q[...,0]/1.32)**2+((q[...,1]+.001)/.92)**2)
fore=np.maximum(r-(.0205+.010*((q[...,2])/.075).clip(0,1)),-(q[...,2]+.012));palm=smin(palm,fore,.024)
sd=palm
fing={}
for n,p in F.items():
    d=None
    for k in range(3):
        c=cone(p[k],p[k+1]*1. if k<2 else p[k]+(p[k+1]-p[k])*.80,R[n][k],R[n][k+1]);d=c if d is None else smin(d,c,.0025)
    for k in (1,2): # knuckle bulge on back
        d=smin(d,ell(p[k]+V(0,.0010,0),(R[n][k]*1.02,)*3),.004)
        # crease on palm side
        d=smax(d,-(np.linalg.norm((g-np.float32(p[k]+V(0,-R[n][k]*1.13,0)))*np.float32([.35,1,1]),axis=-1)-.0017),.002)
    d=smin(d,ell(p[3]*.45+p[2]*.55+V(0,-.0022,0),(R[n][3]*.95,R[n][3]*.8,R[n][3]*1.4)),.004) # pad
    # nail: groove around plate on back of tip
    ax=(p[3]-p[2])/np.linalg.norm(p[3]-p[2]);up=V(0,1,0) if n!='thumb' else V(-.35,.93,0);up=up-ax*(up@ax);up/=np.linalg.norm(up);sx=np.cross(ax,up)
    c=p[2]+(p[3]-p[2])*.62+up*(R[n][3]*1.0);L=g-np.float32(c);u=L@np.float32(sx);v=L@np.float32(ax);t=L@np.float32(up)
    rn=R[n][3];e=np.maximum(abs(u)-rn*.70,abs(v)-rn*.92);plate=np.maximum(e,abs(t+u*u*48)-.0022);d=smax(d,-(np.maximum(abs(e+.0002)-.0005,abs(t+u*u*48)-.0032)),.0006)
    fing[n]=(d,c,sx,ax,up,rn);sd=smin(sd,d,.0075 if n!='thumb' else .013)
for n in ('index','mid','ring','pinky'):
    p=F[n][0];sd=smin(sd,ell(p+V(0,.0052,.001),(.0072,.0066,.0085)),.007)
    a=w[('index','mid','ring','pinky').index(n)]
    sd=smin(sd,cone(a+V(0,.0112,-.02),p+V(0,.0105,.006),.0012,.0018),.006)   # tendon
# vein
for a,b in (((.004,.0145,-.03),(.012,.0148,-.052)),((.012,.0148,-.052),(.004,.0145,-.076)),((.012,.0148,-.052),(.024,.0125,-.074)),((-.012,.0145,-.022),(-.017,.0138,-.06))):sd=smin(sd,cone(V(*a),V(*b),.0009,.0009),.004)
v,f,nm,_=measure.marching_cubes(sd,0,spacing=(h,)*3);v+=lo
f=f[:,::-1] if np.einsum('ij,ij->',np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]),v[f].mean(1)-V(0,0,-.05))<0 else f
# smooth normals
fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);n=np.zeros_like(v)
for k in range(3):np.add.at(n,f[:,k],fn)
n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12
print('verts',len(v),'faces',len(f))
# skin weights: bone0 = hand; then per finger 3
names=['index','mid','ring','pinky','thumb'];S=np.zeros((len(v),16))
def sdist(P,a,b):
    d=b-a;t=((P-a)@d/(d@d)).clip(0,1);return np.linalg.norm(P-a-t[:,None]*d,axis=1)
D={m:np.minimum.reduce([sdist(v,F[m][k],F[m][k+1])-R[m][k] for k in range(3)]) for m in names}
pd=np.minimum.reduce([sdist(v,a,F[m][0]) for m,a in zip(names,w)])
st=lambda x,a,b:(lambda t:t*t*(3-2*t))(((x-a)/(b-a)).clip(0,1))
own=np.argmin(np.stack([D[m] for m in names]),0)
for i,m in enumerate(names):
    p=F[m];sel=own==i;W=np.zeros((len(v),3))
    for k in range(3):
        ax=p[k+1]-p[k];ax/=np.linalg.norm(ax);
        if k:a0=p[k]-p[k-1];ax=ax+a0/np.linalg.norm(a0);ax/=np.linalg.norm(ax)
        bw=(.012,.0065,.0055)[k] if m!='thumb' else (.022,.010,.007)[k];off=(.004,0,0)[k];W[:,k]=st((v-p[k])@ax-off,-bw,bw)
    if m=='thumb':W[:,0]*=st(-D[m],-.016,-.001)
    a,b,c=W.T;b=np.minimum(a,b);c=np.minimum(b,c);base=1+i*3
    S[sel,base]=(a-b)[sel];S[sel,base+1]=(b-c)[sel];S[sel,base+2]=c[sel]
S[:,0]=1-S.sum(1)
# smooth weights over mesh
import scipy.sparse as sp
E=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]);A=sp.coo_matrix((np.ones(len(E)),(E[:,0],E[:,1])),shape=(len(v),)*2);A=(A+A.T).tocsr();A.data[:]=1;dg=sp.diags(1/np.asarray(A.sum(1)).ravel())
for _ in range(5):S=.4*S+.6*(dg@(A@S))
idx=np.argsort(-S,1)[:,:4];wt=np.take_along_axis(S,idx,1);wt/=wt.sum(1,keepdims=True)
# colour
base=V(204,154,124)/255;c=np.tile(base,(len(v),1))
def mix(c,col,m):return c*(1-m[:,None])+np.array(col)/255*m[:,None]
pal=(-n[:,1]).clip(0,1);c=mix(c,(222,164,142),pal*.75)
for m in names:
    for k in (0,1,2):
        rr=.011 if k==0 else .008;c=mix(c,(186,112,88),np.exp(-(np.linalg.norm(v-F[m][k]-V(0,.009,0),axis=1)/rr)**2)*.42)
    c=mix(c,(214,134,116),np.exp(-(np.linalg.norm(v-F[m][3],axis=1)/.013)**2)*.55)
    _,cc,sx,ax,up,rn=fing[m];L=v-cc;u=L@sx;w2=L@ax;t=L@up
    na=(abs(u)<rn*.68)&(abs(w2)<rn*.90)&(abs(t+u*u*48)<.0028);c[na]=V(226,176,160)/255;tipn=na&(w2>rn*.62);c[tipn]=V(236,222,204)/255
from numpy.random import default_rng
vn=np.sin(v[:,0]*410+np.sin(v[:,2]*300)*2)*np.sin(v[:,2]*350+v[:,1]*500);c*=(1+.03*vn)[:,None]
nailm=np.zeros(len(v))
E64=lambda a:base64.b64encode(a.tobytes()).decode()
q=((v-lo)/(hi-lo)*65535).round().astype('<u2')
json.dump([{'k':'meta','lo':lo.tolist(),'hi':hi.tolist(),'joints':[[x.tolist() for x in F[m]] for m in names]},{'k':'pos','d':E64(q)},{'k':'nrm','d':E64((n*127).round().astype('i1'))},{'k':'col','d':E64((c.clip(0,1)*255).astype('u1'))},{'k':'si','d':E64(idx.astype('u1'))},{'k':'sw','d':E64((wt*255).round().astype('u1'))},{'k':'idx','d':E64(f.astype('<u4') if len(v)>65535 else f.astype('<u2'))}],open('../site/hand.json','w'))
