import json,re,sys
d=json.load(open('days.json',encoding='utf-8'))
SC_ON,SC_OFF,MARK=chr(1),chr(2),chr(0)
for day in d:
  for p in day['passages']:
    if p['title']:
      p['title']=re.sub(r'([A-ZÀ-Ý]+)<sc>', r'<sc>\1', p['title'].replace(SC_ON,'<sc>').replace(SC_OFF,'</sc>'))
    for v in p['verses']:
      t=v['text']
      t=re.sub('-'+MARK+'-', '-', t)
      t=re.sub('-'+MARK, '', t)
      assert MARK not in t
      t=t.replace(SC_ON,'<sc>').replace(SC_OFF,'</sc>').replace('</sc><sc>','')
      # palavra em versalete: inclui a maiuscula inicial no <sc>
      t=re.sub(r'([A-ZÀ-Ý]+)<sc>', r'<sc>\1', t)
      v['text']=t
json.dump(d,open('arc365.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
import collections
c=collections.Counter(re.findall(r'<sc>(.*?)</sc>', json.dumps(d,ensure_ascii=False)))
print(c)
