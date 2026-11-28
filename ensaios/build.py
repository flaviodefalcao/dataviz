import json,re,html
B=open('app/base.html').read()
rows=[l.rstrip('\n').split('\t') for l in open('coleta.tsv')][1:]
seen=set();data=[]
for r in rows:
    u=re.sub(r'\?(amp|annotate|comment|publication_id|isFreemail|s=r|_hsenc|open)[^#]*$','',r[0]).replace('.com//','.com/')
    u=re.sub(r'/comments$','',u)
    if u in seen: continue
    seen.add(u); d=r[4]
    yr=('c. '+d[:4]) if d.endswith('~') else ('2023+' if d=='2023+' else d[:4])
    data.append([f"ens-{len(data)+1:04d}",r[1],r[2],r[3],yr,d.rstrip('~'),r[5],r[6],r[7],u,r[8]])
json.dump(data,open('ensaios.json','w'),ensure_ascii=False,indent=0)
def rep(old,new):
    global B
    assert B.count(old)==1,old[:60]; B=B.replace(old,new)
CSS='''
body.is-ens #next, body.is-ens #track, body.is-ens .tabbar, body.is-ens .kpis, body.is-ens .rhythm, body.is-ens #lede, body.is-ens #banner{display:none!important}
body.is-ens .hero{padding-block:18px 16px}
body.is-ens .hero h1{font-size:28px;margin:4px 0 0;letter-spacing:-.02em}
body.is-ens main.wrap{padding-top:14px}
body.is-ens .ens-chips{margin:0 0 10px;gap:6px}
body.is-ens .ens-chips button{padding:4px 10px;font-size:12.5px}
body.is-ens .ens-tools select,body.is-ens .search input{padding:6px 10px 6px 34px;font-size:13.5px}
.ens-chips{display:flex;flex-wrap:wrap;gap:8px;margin:18px 0}
.ens-chips button{border:1px solid var(--line);background:var(--surface);border-radius:999px;padding:7px 13px;font-weight:600;font-size:13.5px;display:inline-flex;gap:7px;align-items:center}
.ens-chips button i{width:9px;height:9px;border-radius:50%;background:var(--mc)}
.ens-chips button[aria-pressed="true"]{background:var(--mc);color:#fff;border-color:var(--mc)}
.ens-chips button[aria-pressed="true"] i{background:#fff}
.ens-tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:8px}
.ens-tools select{font:inherit;padding:9px 12px;border:1px solid var(--line);border-radius:999px;background:var(--surface);color:var(--ink);max-width:100%}
.r-act.two{display:flex;flex-direction:column;gap:6px}
.toc-list{list-style:none;margin:10px 0 0;padding:0;border-top:1px solid var(--line)}
.toc{display:grid;grid-template-columns:20px minmax(0,1fr) 24px;gap:10px;align-items:baseline;padding:4px 2px;border-bottom:1px solid var(--line)}
.toc a{color:var(--ink);text-decoration:none;min-width:0}
.toc a:hover .tt{text-decoration:underline;text-decoration-thickness:1px}
.toc .tt{font-weight:500;font-size:14.5px}
.toc .tm{color:var(--muted);font-size:13px;margin-left:8px}
.toc.read .tt{color:var(--muted);font-weight:500}
.tk,.tw{background:none;border:0;padding:0;color:var(--muted);font-size:14px;line-height:1}
.tk{width:16px;height:16px;border:1.5px solid var(--line);border-radius:4px;font-size:11px;display:grid;place-items:center;color:var(--ink)}
.tw.on{color:var(--warn)}
.ens-count{color:var(--muted);font-size:14px;margin:6px 0 0}
</style>'''
rep('@media (prefers-reduced-motion:reduce)','@media (prefers-reduced-motion:reduce)')
B=B.replace('</style>',CSS,1) if False else B
idx=B.find('</style>',B.find('.rd-quote{'));B=B[:idx]+CSS+B[idx+8:]
rep('<section id="view-geral" class="geral" hidden></section>','<section id="view-geral" class="geral" hidden></section>\n  <section id="view-ensaios" hidden></section>')
rep('<span>semanas concluídas</span>','<span id="lb-weeks">semanas concluídas</span>')
rep('const CBY = Object.fromEntries(COURSES.map(c => [c.key, c]));','''const CBY = Object.fromEntries(COURSES.map(c => [c.key, c]));
let ens = false;
const ENS = JSON.parse(document.getElementById("ens-data").textContent).map(x => ({id:x[0], t:x[1], a:x[2], pub:x[3], yl:x[4], dt:x[5], lang:x[6], ax:x[7], k:x[8], u:x[9], d:x[10]}));''')
rep('const [db, user]','const [db, user]')
rep('const items = [["geral","Visão geral"], ...COURSES.map(c => [c.key, c.label])];','const items = [["geral","Visão geral"], ["ensaios","Ensaios"], ...COURSES.map(c => [c.key, c.label])];')
rep('aria-selected="${geral ? k==="geral" : k===C.key}"','aria-selected="${geral ? k==="geral" : ens ? k==="ensaios" : k===C.key}"')
rep('function renderAll(){ renderCourseBar(); if (geral)','function renderAll(){ renderCourseBar(); $("#st-wk-total").parentElement.hidden = ens; $("#lb-weeks").textContent = ens ? "na lista Quero ler" : "semanas concluídas"; if (ens) { renderEnsaios(); renderRhythm(); return; } if (geral)')
rep('$("#view-"+v).hidden = geral || v!==view;','$("#view-"+v).hidden = geral || ens || v!==view;')
rep('if (view === "caderno" && !geral) renderNotebook();\n  const h = geral ? "geral" :','if (view === "caderno" && !geral && !ens) renderNotebook();\n  const h = geral ? "geral" : ens ? "ensaios" :')
rep('''  geral = k === "geral";
  if (!geral) setCourse(k);''','''  geral = k === "geral"; ens = k === "ensaios";
  if (!geral && !ens) setCourse(k);''')
rep('document.body.classList.toggle("is-geral", geral);','document.body.classList.toggle("is-geral", geral); document.body.classList.toggle("is-ens", ens); $("#view-ensaios").hidden = !ens;')
rep('if (k !== "geral" && !CBY[k]) return null;','if (k !== "geral" && k !== "ensaios" && !CBY[k]) return null;')
rep('if (k !== (geral ? "geral" : C.key)) openCourse(k, v); else if (!geral) show(v);','if (k !== (geral ? "geral" : ens ? "ensaios" : C.key)) openCourse(k, v); else if (!geral && !ens) show(v);')
rep('if (saved !== "geral" && !CBY[saved]) saved = "geral";','if (saved !== "geral" && saved !== "ensaios" && !CBY[saved]) saved = "geral";')
JS=open('ens.js').read()
rep('// ---------- actions ----------',JS+'\n// ---------- actions ----------')
dj=json.dumps(data,ensure_ascii=False).replace('</','<\\/')
rep('<script type="text/template" id="offline-tpl">','<script type="application/json" id="ens-data">'+dj+'</script>\n<script type="text/template" id="offline-tpl">')
open('app/futuros-da-sociedade.html','w').write(B)
from collections import Counter
print(len(data),Counter(x[7] for x in data))
