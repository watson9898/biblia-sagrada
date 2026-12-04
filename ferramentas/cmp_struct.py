import sys,json,re,collections; sys.stdout.reconfigure(encoding='utf-8')
B=json.load(open('bible.json',encoding='utf-8'))['books']
codes="GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SOL ISA JER LAM EZE DAN HOS JOE AMO OBA JON MIC NAH HAB ZEP HAG ZEC MAL MAT MAR LUK JOH ACT ROM 1CO 2CO GAL EPH PHI COL 1TH 2TH 1TI 2TI TIT PHM HEB JAM 1PE 2PE 1JO 2JO 3JO JUD REV".split()
ref=collections.defaultdict(lambda: collections.defaultdict(int))
for l in open('../../dl/vpl/porbr2018_vpl.txt',encoding='utf-8'):
    m=re.match(r'(\S+) (\d+):(\d+) ',l)
    if m: ref[m[1]][int(m[2])]=max(ref[m[1]][int(m[2])],int(m[3]))
for bi,b in enumerate(B):
    r=ref[codes[bi]]
    ch=[c['n'] for c in b['chapters']]
    if ch!=list(range(1,len(r)+1)): print(b['name'],'CAPITULOS', ch if len(ch)<10 else (len(ch),[x for x in ch if ch.count(x)>1][:5]), 'esperado',len(r))
    for c in b['chapters']:
        vs=[v['v'] for v in c['verses']]
        exp=r.get(c['n'],0)
        if vs!=list(range(1,len(vs)+1)) or len(vs)!=exp:
            bad=[(i+1,x) for i,x in enumerate(vs) if x!=i+1][:4]
            print(b['name'],c['n'],'n=',len(vs),'esperado',exp,'quebras',bad)
