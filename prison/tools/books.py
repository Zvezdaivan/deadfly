import re,json,opencc,sys
cc=opencc.OpenCC('s2hk');Q=str.maketrans({'“':'「','”':'」','‘':'『','’':'』','户':'戶'});S='/home/claude/game/site/txt/';RAW='/tmp/lib/raw/'
def conv(s):
    s=re.sub(r'\s+',' ',s.replace('　',' ')).strip();s=re.sub(r'(?<=[\u4e00-\u9fff，。]) (?=[\u4e00-\u9fff])','',s) if len(s)>60 else s;s=cc.convert(s).translate(Q);s=re.sub(r'"([^"]*)"',r'「\1」',s)
    s=re.sub(r'(?<=[自詩又所文書語諺經賦歌詞傳古人有聯亦詔諭題])雲(?=[：，「])','云',s);s=re.sub(r'雲(?=：「)','云',s);s=s.replace('自雲','自云').replace('雲云','云云').replace('雲雲','云云').replace('子醜','子丑').replace('子天醜地','子天丑地')
    s=re.sub('醜(?=[時末初正])','丑',s);s=re.sub('(?<=[乙丁己辛癸])醜','丑',s)
    return s.replace(',','，').replace('?','？').replace('!','！').replace(';','；')
def rd(f):return [l.strip().strip('　').strip() for l in open(RAW+f+'.txt',encoding='utf-8',errors='ignore').read().replace('\ufeff','').replace('叁','三').replace('第八十—回','第八十一回').replace('第十四句','第十四回').replace('第—百回','第一百回').replace('第八十六回　因旧事','第八十七回　因旧事').replace('第八十六回 因旧事','第八十七回 因旧事').split('\n')]
NUM='零〇一二三四五六七八九十百○０-９0-9　 '
def hui(f,unit='回',lim=None,mn=250,tl=60):
    ls=rd(f);seg=[];rx=re.compile(r'^(?:正文 *)?第 *(['+NUM+r']{1,9}?) *'+unit+r'[ 　：:]*(.{0,'+str(tl)+r'})$')
    for l in ls:
        if not l:continue
        m=rx.match(l)
        if m and '。' not in m[2] and not m[2].startswith('中既'):seg.append([m[1].replace(' ','').replace('　',''),m[2],[]]);continue
        if seg:seg[-1][2].append(l)
    best={};order=[]
    for n,t,b in seg:
        L=sum(map(len,b))
        if L<mn:continue
        k=num(n)
        if k not in best:best[k]=(t,b,L);order.append(k)
        elif L>best[k][2]:best[k]=(t,b,L)
    ks=sorted(best);miss=[i for i in range(1,(ks or [0])[-1]+1) if i not in best]
    if miss:print('  missing',f,miss[:20])
    for k in ks:
        t,b,L=best[k]
        if not t and len(b[0])<45:best[k]=(b[0],b[1:],L)
    return [{'t':f'第{cn(k)}{unit} '+conv(best[k][0]).strip(),'p':[conv(x) for x in best[k][1]]} for k in ks if not lim or k<=lim]
D='零一二三四五六七八九'
def num(s):
    s=s.replace('〇','零').replace('○','零')
    if s.isdigit():return int(s)
    if not re.search('[十百]',s):return int(''.join(str(D.index(c)) for c in s))
    r=0;c=0
    for ch in s:
        if ch in D:c=D.index(ch)
        elif ch=='十':r+=(c or 1)*10;c=0
        elif ch=='百':r+=c*100;c=0
    return r+c
def cn(n):
    if n<10:return D[n]
    if n<20:return '十'+(D[n%10] if n%10 else '')
    if n<100:return D[n//10]+'十'+(D[n%10] if n%10 else '')
    r=n%100;return D[n//100]+'百'+('' if not r else ('零'+D[r] if r<10 else (('一' if r<20 else '')+cn(r))))
def clean(b):
    J=re.compile(r'http|www\.|簡介|目錄|作者：|^-+$|回目|亦凡|黃金書屋|掃描|校對|中華電腦|下一頁|返回|書庫|全文完')
    for c in b:c['p']=[x for x in c['p'] if x and not (len(x)<60 and J.search(x)) and x!=c['t']]
    return [c for c in b if c['p']]
BAD=re.compile('陽物|陰物|交媾|屄|屌|肏|行房|陰戶|私處|陰器|陽具|卵袋|雞姦|淫具|龜頭|精液|男風|小官|大解|撒尿|糞|屁|臀|那話|此物|雲雨|交合|陽道|自薦枕|褻')
def heads(f,pat,start=0,end=None):
    ls=rd(f)[start:end];o=[]
    for l in ls:
        if not l:continue
        if re.match(pat,l) and len(l)<24:o.append({'t':conv(re.sub('[●。…]+','',l)),'p':[]});continue
        if o:o[-1]['p'].append(conv(l))
    return o
B={}
B['xiyou']=hui('xiyou');B['fengshen']=hui('fengshen');B['honglou']=hui('honglou');B['sanxia']=hui('sanxia');B['digong']=hui('digong',lim=30);B['rulin']=hui('rulin');B['guanchang']=hui('guanchang');B['jinghua']=hui('jinghua');B['laocan']=hui('laocan');B['ershi']=hui('ershi');B['xinshitou']=hui('xinshitou');B['jingu']=hui('jingu','卷');B['yuli']=hui('yuli','章')
B['fusheng']=heads('fusheng','^●',0,124)
for k in ('fusheng','yuli'):
    for c in B[k]:c['p']=[re.sub('(?<![一二三四五六七八九十百千萬兩有其無多剩盈業緒零之])餘','余',x) for x in c['p']]
# 聊齋：短行而又冇標點就係篇名
L=heads('liaozhai',r'^[^，。！？：；、“”「」…（）]{1,9}$',9);B['liaozhai']=[c for c in L if sum(map(len,c['p']))>40 and not BAD.search(''.join(c['p'])+c['t'])]
X=[]
for t,a,b in (('腐流部',208,453),('術業部',453,677),('僧道部',1742,1876),('貪吝部',1876,2082),('貧窶部',2082,2198),('譏刺部',2198,2373),('謬誤部',2373,None)):
    j=heads('xiaolin',r'^[^，。！？：；、“”]{1,7}$',a,b)
    for c in j:
        s=''.join(c['p'])
        if len(s)>12 and not BAD.search(s+c['t']):X.append({'t':c['t'],'b':t,'p':[c['p'] and ''.join(c['p'])]})
# 每部砌埋一章，笑話逐個排
g={}
for c in X:g.setdefault(c['b'],[]).extend([f"【{c['t']}】"+c['p'][0]])
B['xiaolin']=[{'t':k,'p':v} for k,v in g.items()]
def sect(f,pat):
    o=[]
    for l in rd(f):
        if not l:continue
        if re.match(pat,l):o.append({'t':conv(l),'p':[]});continue
        if o:o[-1]['p'].append(conv(l))
    return [c for c in o if sum(map(len,c['p']))>60]
B['chunfeng']=sect('chunfeng','^[一二三四五六七八九十]{1,3}$');B['haibin']=sect('haibin','^[一二三四五六七八九十]{1,3}$')

def named(f,names,strip=None):
    o={};cur=None
    for l in rd(f):
        if not l or (strip and re.search(strip,l) and len(l)<14):continue
        k=re.sub('[ 　。…]','',l)
        if k in names:cur=o.setdefault(k,[]);continue
        if cur is not None:cur.append(conv(l))
    return [{'t':conv(k),'p':v} for k,v in ((n,o.get(n,[])) for n in names) if sum(map(len,v))>80]
B['suhua']=named('suhua','横纹柴 七亩肥田 邱琼山 种福儿郎 闪山风 九魔托世 饥荒诗 瓜棚遇鬼 鬼怕孝心人 张阎王 修整烂命 骨肉试真情 泼妇 生魂游地狱 借火食烟 好秀才 砒霜钵 茅寮训子'.split(),'二集|^卷之|^[上下]卷|邵彬儒|目录|^”$')
Z={'《呐喊》自序':'自序'};t=['《呐喊》自序','狂人日记','孔乙己','药','明天','一件小事','头发的故事','风波','故乡']+['阿Ｑ正传('+x+')' for x in ('1-序','2-优胜记略','3-优胜记略续','4-恋爱的悲剧','5-生计问题','6-从中兴到末路','7-革命','8-不准革命','9-大团圆')]+['端午节','白光','兔和猫','鸭的喜剧','社戏']
B['nahan']=named('nahan2',t)
for c in B['nahan']:c['t']=re.sub(r'\((\d)-(.*)\)',lambda m:' 第'+cn(int(m[1]))+'章　'+m[2],c['t'])
if __name__=='__main__':
    tot=0
    for k,b in B.items():
        b=clean(b);n=sum(len(p) for c in b for p in c['p']);s=json.dumps(b,ensure_ascii=False,separators=(',',':'));tot+=len(s.encode())
        print(k,len(b),n,b and (b[0]['t'],b[0]['p'][0][:36],b[-1]['t'],b[-1]['p'][-1][-24:]))
        if b:open(S+k+'.json','w').write('[\n'+',\n'.join(json.dumps(c,ensure_ascii=False,separators=(',',':')) for c in b)+'\n]')
    print(tot/1e6)
