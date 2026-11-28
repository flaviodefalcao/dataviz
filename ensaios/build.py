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
body.is-ens .hero, body.is-ens .tabbar, body.is-ens #banner{display:none!important}
body.is-ens main.wrap{padding-block:0 80px}
.sm{max-width:720px;margin:0 auto;font-family:"Literata",Georgia,serif;color:var(--ink)}
.sm-h{padding:56px 0 28px;border-bottom:1px solid var(--line)}
.sm-k{font:500 11px var(--mono);letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}
.sm h1{font:400 44px/1.1 "Literata",Georgia,serif;margin:10px 0 12px;letter-spacing:-.01em}
.sm-l{color:var(--muted);font-size:16px;margin:0 0 18px}
.sm-i{display:flex;flex-wrap:wrap;gap:4px 18px;font-size:14px;margin-bottom:20px}
.sm-i a{color:var(--ink);text-decoration:none;border-bottom:1px solid var(--line)}
.sm-i a:hover{border-color:var(--ink)}
#ens-q{width:100%;border:0;border-bottom:1px solid var(--line);background:transparent;color:var(--ink);font:15px "Literata",Georgia,serif;padding:8px 0;outline:none}
#ens-q:focus{border-color:var(--ink)}
.sm-sec{padding-top:44px;scroll-margin-top:60px}
.sm-sec h2{font:400 24px "Literata",Georgia,serif;margin:0;display:flex;gap:14px;align-items:baseline}
.sm-sec h2 span{font:500 12px var(--mono);color:var(--muted);min-width:28px}
.sm-d{color:var(--muted);font-size:14px;margin:4px 0 14px 42px;font-style:italic}
.sm ol{list-style:none;margin:0;padding:0 0 0 42px}
.sm li{padding:5px 0}
.sm li a{display:flex;align-items:baseline;gap:8px;color:var(--ink);text-decoration:none;font-size:16.5px;line-height:1.35}
.sm li a:hover .sm-t{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px}
.sm li a:visited .sm-t{color:var(--muted)}
.sm-t{flex:0 1 auto}
.sm-dots{flex:1 1 20px;border-bottom:1px dotted color-mix(in srgb,var(--muted) 60%,transparent);transform:translateY(-4px);min-width:20px}
.sm-y{font:400 12.5px var(--mono);color:var(--muted);white-space:nowrap}
.sm-a{display:block;font-size:13px;color:var(--muted);font-style:italic;margin-top:1px}
.sm-f{margin-top:56px;padding-top:16px;border-top:1px solid var(--line);font-size:13px;color:var(--muted)}
@media (max-width:560px){.sm h1{font-size:32px}.sm ol,.sm-d{padding-left:0;margin-left:0}}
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
