import json,re,xml.etree.ElementTree as ET
S='/home/claude/game/site/txt/'
N='創世記 出埃及記 利未記 民數記 申命記 約書亞記 士師記 路得記 撒母耳記上 撒母耳記下 列王紀上 列王紀下 歷代志上 歷代志下 以斯拉記 尼希米記 以斯帖記 約伯記 詩篇 箴言 傳道書 雅歌 以賽亞書 耶利米書 耶利米哀歌 以西結書 但以理書 何西阿書 約珥書 阿摩司書 俄巴底亞書 約拿書 彌迦書 那鴻書 哈巴谷書 西番雅書 哈該書 撒迦利亞書 瑪拉基書 馬太福音 馬可福音 路加福音 約翰福音 使徒行傳 羅馬書 哥林多前書 哥林多後書 加拉太書 以弗所書 腓立比書 歌羅西書 帖撒羅尼迦前書 帖撒羅尼迦後書 提摩太前書 提摩太後書 提多書 腓利門書 希伯來書 雅各書 彼得前書 彼得後書 約翰一書 約翰二書 約翰三書 猶大書 啟示錄'.split()
def cn(n):
    d='〇一二三四五六七八九'
    if n<10:return d[n]
    if n<20:return '十'+(d[n%10] if n%10 else '')
    if n<100:return d[n//10]+'十'+(d[n%10] if n%10 else '')
    r=n%100;return d[n//100]+'百'+('' if not r else ('零'+d[r] if r<10 else (('一' if r<20 else '')+cn(r))))
b=json.load(open('/tmp/dl/cuv.json'))['books'];assert len(b)==66==len(N)
out=[];bad=set()
for n,x in zip(N,b):
    for c in x['chapters']:
        p=[]
        for v in c['verses']:
            t=re.sub(r'\s','',v['text'])
            bad|={ch for ch in t if not('\u4e00'<=ch<='\u9fff' or ch in '，。、；：？！「」『』（）—…・')}
            if t:p.append(cn(v['verse'])+'　'+t)
        k='篇' if n=='詩篇' else '章';out.append({'b':n,'t':f"{n}　第{cn(c['chapter'])}{k}",'p':p})
print(len(out),''.join(sorted(bad))[:300],sum(len(p) for c in out for p in c['p']))
print(out[0]['p'][:4],out[996]['t'],out[996+2]['p'][15:17] if 0 else '')
open(S+'bible.json','w').write('[\n'+',\n'.join(json.dumps(o,ensure_ascii=False,separators=(',',':')) for o in out)+'\n]')
# 後處理
for c in out:
    q=[]
    for p in c['p']:
        n,t=p.split('　',1)
        if t=='a':
            a=q[-1].split('　',1);q[-1]=a[0].split('至')[0]+'至'+n+'　'+a[1];continue
        t=t.replace('29-30兩節','二十九至三十兩節').replace('...','…').replace('﹞','）').replace('•','・').replace('‧','・').replace('─','—').replace('－','—')
        t=t.replace('9.','九：') if '9.' in t else t
        q.append(n+'　'+t)
    c['p']=q
import collections
o=collections.Counter(ch for c in out for p in c['p'] for ch in p if re.match(r'[\x20-\x7f]',ch));print(o,[p for c in out for p in c['p'] if re.search(r'[\x20-\x7f]',p)][:4])
D=lambda L:'[\n'+',\n'.join(json.dumps(o,ensure_ascii=False,separators=(',',':')) for o in L)+'\n]'
open(S+'bible.json','w').write(D(out))
# 普門品
L=open('/tmp/dl/lotus.xml',encoding='utf8').read();i=L.index('level="1" n="25"');i=L.rindex('<cb:div',0,i);j=L.index('level="1" n="26"');j=L.rindex('<cb:div',0,j)
x=L[i:j];x=re.sub(r'<g ref="#[^"]*">(.*?)</g>',r'\1',x);x=re.sub(r'<(note|rdg)\b.*?</\1>','',x,flags=re.S)
x=x[x.index('</head>')+7:]
x=re.sub(r'<lg\b[^>]*>','\n',x);x=re.sub(r'</l>','\t',x);x=re.sub(r'</?p\b[^>]*>|</lg>','\n',x);x=re.sub(r'<[^>]+>','',x)
P=[]
for r in x.split('\n\n') if 0 else re.split(r'\n(?=\n|「|爾|佛|無|是|說)',x):0
x2=[];buf=''
raw=L[i:j];raw=raw[raw.index('</head>')+7:]
for m in re.finditer(r'<p\b.*?</p>|<lg\b.*?</lg>',raw,re.S):
    b=re.sub(r'<(note|rdg)\b.*?</\1>','',m.group(),flags=re.S)
    if b.startswith('<lg'):
        for l in re.findall(r'<l\b.*?</l>',b,re.S):
            P.append(re.sub(r'\s|<[^>]+>','',l))
    else:P.append(re.sub(r'\s|<[^>]+>','',b))
print(len(P),sum(map(len,P)));print(P[0],P[1][:60]);print(P[-6:]);print([p for p in P if len(p)<16][:14]);print({ch for p in P for ch in p if ord(ch)>0xffff or ord(ch)<0x2000})
json.dump(P,open('gy.json','w'),ensure_ascii=False)
P=[p.replace('𤦲','磲') for p in P]
k=[i for i,p in enumerate(P) if '以偈問曰' in p][0];e=[i for i,p in enumerate(P) if p.startswith('爾時持地')][0]
open(S+'guanyin.json','w').write(D([{'t':'觀世音菩薩普門品　長行','p':P[:k]},{'t':'觀世音菩薩普門品　偈頌','p':P[k:e]},{'t':'觀世音菩薩普門品　結分','p':P[e:]}]))
for c in out:c['p']=[p.replace('….','……') for p in c['p']]
open(S+'bible.json','w').write(D(out));print(k,e)
