import sys
rows=[l.rstrip('\n').split('\t') for l in open('coleta.tsv')][1:]
bad=[r for r in rows if len(r)!=9]
print('rows',len(rows),'bad',len(bad))
for r in bad: print(r[:3])
urls=[r[0] for r in rows]; d=set([u for u in urls if urls.count(u)>1]); print('dups',d)
from collections import Counter
print(Counter(r[6] for r in rows if len(r)==9))
print(Counter(r[5] for r in rows if len(r)==9))
