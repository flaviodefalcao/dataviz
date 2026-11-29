const $ = s => document.querySelector(s);
const esc = s => String(s??"").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const J = id => JSON.parse(document.getElementById(id).textContent);
const AX = {EMO:["Emoções","Inveja, vergonha, saudade, alegria, luto."],INT:["Vida interior","Atenção, tempo, memória, fé, identidade."],VIN:["Amor, amizade e família","Casamentos, términos, amizades, pais e filhos."],COM:["Experiências comuns","Corpo, doença, trabalho, vícios, recomeços."],FEN:["Fenômenos da vida atual","Internet, cultura, gosto, consumo."],SOC:["Perspectivas de sociedade","Classe, cuidado, gerações, solidão coletiva."],IAV:["IA vivida","Conversar, criar e trabalhar com a IA."],IAB:["Bastidores da IA","Laboratórios, dados, data centers."],CID:["Cidades e países","Morar, chegar, partir e voltar."],LUG:["Lugares do cotidiano","Hospital, escritório, cadeia, supermercado."]};
// ---------- itens ----------
const ITEMS = [], BYID = {}, BYURL = {}, ALIAS = {};
function add(it){ if (BYURL[it.u]) { return BYURL[it.u]; } ITEMS.push(it); BYID[it.id] = it; BYURL[it.u] = it; return it; }
J("ens-data").forEach(x => { const it = add({id:x[0], t:x[1], by:(x[2]?x[2]+" · ":"")+x[3], yr:x[4], dt:x[5], u:x[9], d:x[10], f:"ax:"+x[7]}); ALIAS[x[0].slice(4)] = it; });
const CUR = J("cur-data");
CUR.forEach(c => { let k = 0; c.mods.forEach((m,mi) => m.weeks.forEach(w => w.r.forEach(r => { k++;
  const it = add({id:c.key+"-"+k, t:r.t, by:r.a, yr:r.y, dt:"", u:r.u, d:r.d, f:"c:"+c.key, mod:mi, wk:w.n, wt:w.t});
  ALIAS[c.key+"-"+k] = it; if (!it.courses) it.courses = []; it.courses.push(c.key); }))); });
const TR = J("tr-data"); TR.forEach(t => t.s = t.s.filter(([id]) => ALIAS[id]).map(([id,b]) => ({it:ALIAS[id], b})));
const host = u => { try { return new URL(u).hostname.replace(/^www\./,""); } catch(e){ return ""; } };
// ---------- estado ----------
const S = {}; let store = null, mcp = null, browserOK = false;
const M = id => S["m-"+id] || {};
const txt = id => S["txt-"+id]?.blocks || null;
const hls = id => S["hl-"+id]?.list || [];
const setM = (id, patch) => store && store.save("m-"+id, {...M(id), ...patch});
function localStore(){ try { Object.assign(S, JSON.parse(localStorage.getItem("lt-store")||"{}")); } catch(e){}
  return { save(id, d){ if (d===null) delete S[id]; else S[id]=d; try { localStorage.setItem("lt-store", JSON.stringify(S)); } catch(e){ toast("Sem espaço no navegador para guardar mais textos."); } render(); return Promise.resolve(); } }; }
function idbStore(){
  return new Promise(res => {
    let db; const rq = indexedDB.open("leituras", 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore("kv");
    rq.onerror = () => res(localStore());
    rq.onsuccess = () => { db = rq.result;
      try { const old = JSON.parse(localStorage.getItem("lt-store")||"{}"); const tx0 = db.transaction("kv","readwrite"); Object.entries(old).forEach(([k,v]) => tx0.objectStore("kv").put(v,k)); localStorage.removeItem("lt-store"); } catch(e){}
      const tx = db.transaction("kv"), os = tx.objectStore("kv"), c = os.openCursor();
      c.onsuccess = () => { const cur = c.result; if (cur) { S[cur.key] = cur.value; cur.continue(); } };
      tx.oncomplete = () => res({ save(id, d, quiet){ const t = db.transaction("kv","readwrite").objectStore("kv"); if (d===null) { delete S[id]; t.delete(id); } else { S[id]=d; t.put(d,id); } if (!quiet) render(); return Promise.resolve(); } });
    };
  });
}
let autoOn = false;
async function autoDownload(){
  if (autoOn || !window.Android) return; autoOn = true;
  const WEEK = 7*864e5, now = Date.now();
  const todo = ITEMS.filter(i => !txt(i.id) && !(S["f-"+i.id] && now - S["f-"+i.id].at < WEEK));
  let ok = 0, n = 0;
  for (const it of todo) { n++; $("#sync").textContent = `Baixando textos: ${n} de ${todo.length}`; const dl = $("#dlst"); if (dl) dl.textContent = $("#sync").textContent;
    if (rd && rd.id === it.id) continue;
    try { const b = await fetchText(it.u); await store.save("txt-"+it.id, {blocks:b, at:Date.now()}, true); ok++; }
    catch(e){ await store.save("f-"+it.id, {at:Date.now()}, true); }
    if (n % 15 === 0 && !rd) render(); }
  const total = ITEMS.filter(i => txt(i.id)).length, miss = ITEMS.length - total;
  $("#sync").textContent = `${total} textos salvos no aparelho` + (miss ? ` · ${miss} sem acesso (paywall ou login)` : "");
  autoOn = false; if (!rd) render();
}
async function initStore(){
  let timer;
  try {
    const to = new Promise(r => timer = setTimeout(() => r([null,null]), 10000));
    const [db, user] = await Promise.race([Promise.all([claude.use("db"), claude.use("user")]), to]);
    const uid = user ? await user.id() : null;
    if (db && uid) {
      const col = db.collection("data/users/"+uid);
      store = { save(id, d){ if (d===null) { delete S[id]; render(); return col.doc(id).delete().catch(()=>{}); } S[id]=d; render(); return col.doc(id).set(d).catch(()=>toast("Não salvou. Tente de novo.")); } };
      col.onSnapshot(snap => { clearTimeout(timer); snap.docChanges().forEach(ch => { if (ch.type==="removed") delete S[ch.doc.id]; else S[ch.doc.id]=ch.doc.data(); }); render(); }, () => {});
      $("#sync").textContent = "Sincronizado com sua conta"; return;
    }
  } catch(e){}
  clearTimeout(timer); store = localStore(); $("#sync").textContent = (window.Android ? "Salvo neste aparelho" : "Salvo só neste navegador"); render();
}
function toast(m){ document.querySelectorAll(".toast").forEach(t=>t.remove()); const t=document.createElement("div"); t.className="toast"; t.textContent=m; document.body.appendChild(t); setTimeout(()=>t.remove(),2800); }
// ---------- navegação ----------
const IC = {
 q:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6 3h12v18l-6-4-6 4z"/></svg>',
 lk:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>',
 a:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10h14V9M10 13h4"/></svg>',
 tr:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="5" r="2"/><circle cx="18" cy="12" r="2"/><circle cx="6" cy="19" r="2"/><path d="M8 5h4a4 4 0 0 1 4 4v1M16 14v1a4 4 0 0 1-4 4H8"/></svg>',
 ex:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6z"/></svg>',
 pl:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.4-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5z"/></svg>',
 pa:'<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
 hl:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 20h7M14 4l6 6-9 9H5v-6z"/></svg>'};
let V = {v:"ler", f:"", trail:"", q:""};
try { Object.assign(V, JSON.parse(localStorage.getItem("lt-view")||"{}"), {q:""}); } catch(e){}
const go = p => { Object.assign(V, p); try { localStorage.setItem("lt-view", JSON.stringify({v:V.v,f:V.f,trail:V.trail})); } catch(e){} window.scrollTo(0,0); render(); };
const queue = () => ITEMS.filter(i => M(i.id).q && !M(i.id).a).sort((a,b) => (M(b.id).qat||0)-(M(a.id).qat||0));
function renderNav(){
  const n = {ler:queue().length, fav:ITEMS.filter(i=>M(i.id).lk).length, arq:ITEMS.filter(i=>M(i.id).a).length, gr:Object.keys(S).filter(k=>k.startsWith("hl-")&&S[k]?.list?.length).reduce((a,k)=>a+S[k].list.length,0)};
  const b = (v, l, cnt, f="") => `<button data-go="${v}" data-f="${f}" aria-current="${V.v===v && (V.f===f || !f && v!=="pasta")}">${esc(l)}${cnt!=null?`<span class="n">${cnt||""}</span>`:""}</button>`;
  $("#nav").innerHTML = b("ler","Para ler",n.ler)+b("trilhas","Trilhas",TR.length)+b("fav","Favoritos",n.fav)+b("arq","Arquivo",n.arq)+b("gr","Grifos e notas",n.gr)
    + `<h4>Ensaios</h4>` + b("pasta","Todos os ensaios",null,"ens") + Object.entries(AX).map(([k,a]) => b("pasta",a[0],ITEMS.filter(i=>i.f==="ax:"+k).length,"ax:"+k)).join("")
    + `<h4>Disciplinas</h4>` + CUR.map(c => b("pasta",c.label,null,"c:"+c.key)).join("");
  const bb = (v,l,ic) => `<button data-go="${v}" aria-current="${V.v===v}">${ic}${l}</button>`;
  $("#bnav").innerHTML = bb("ler","Para ler",IC.q)+bb("trilhas","Trilhas",IC.tr)+bb("pasta","Explorar",IC.ex)+bb("gr","Grifos",IC.hl)+bb("arq","Arquivo",IC.a);
}
function itemHTML(it, extra=""){
  const m = M(it.id), p = m.p || 0, nh = hls(it.id).length;
  return `<div class="item ${m.a?"done":""}" data-id="${it.id}"><div style="min-width:0">${extra}
    <a class="t" href="${esc(it.u)}" data-open>${esc(it.t)}</a>
    <div class="src">${esc(host(it.u))}${it.by?" · "+esc(it.by):""}${it.yr?" · "+esc(it.yr):""}${txt(it.id)?" · "+Math.max(1,Math.round(txt(it.id).reduce((a,b)=>a+b.x.split(/\s+/).length,0)/220))+" min":""}${nh?` · ${nh} ${nh>1?"grifos":"grifo"}`:""}</div>
    ${it.d?`<div class="ex">${esc(it.d)}</div>`:""}${p>0.02&&!m.a?`<div class="prog"><i style="width:${Math.round(p*100)}%"></i></div>`:""}</div>
    <div class="acts"><button class="ic pl ${P.id===it.id&&P.on?"on":""}" data-act="pl" title="Ouvir" aria-label="Ouvir">${P.id===it.id&&P.on?IC.pa:IC.pl}</button><button class="ic ${m.q&&!m.a?"on":""}" data-act="q" title="${m.q&&!m.a?"Tirar de Para ler":"Salvar em Para ler"}" aria-label="Para ler">${IC.q}</button>
    <button class="ic lk ${m.lk?"on":""}" data-act="lk" title="Favoritar" aria-label="Favoritar">${IC.lk}</button>
    <button class="ic ${m.a?"on":""}" data-act="a" title="${m.a?"Tirar do arquivo":"Arquivar (lido)"}" aria-label="Arquivar">${IC.a}</button></div></div>`;
}
const matchQ = it => !V.q || (it.t+" "+(it.by||"")+" "+(it.d||"")).toLowerCase().includes(V.q.toLowerCase());
const empty = (t, s) => `<div class="empty"><b>${t}</b>${s}</div>`;
function render(){
  renderNav();
  const L = $("#list"); let title = "", html = "", bulk = false;
  if (V.v==="ler") { title = "Para ler"; const q = queue().filter(matchQ); bulk = true;
    html = q.length ? q.map(i=>itemHTML(i)).join("") : empty("Sua fila está vazia", "Salve textos com o marcador em Explorar ou numa trilha. Eles aparecem aqui, na ordem em que você salvou.");
  } else if (V.v==="fav") { title = "Favoritos"; const l = ITEMS.filter(i=>M(i.id).lk && matchQ(i)); html = l.length ? l.map(i=>itemHTML(i)).join("") : empty("Nenhum favorito ainda", "Toque no coração de um texto para guardá-lo aqui.");
  } else if (V.v==="arq") { title = "Arquivo"; const l = ITEMS.filter(i=>M(i.id).a && matchQ(i)).sort((a,b)=>(M(b.id).aat||0)-(M(a.id).aat||0)); html = l.length ? l.map(i=>itemHTML(i)).join("") : empty("Nada arquivado", "Quando terminar um texto, arquive. Ele sai de Para ler e fica aqui.");
  } else if (V.v==="gr") { title = "Grifos e notas"; html = renderGrifos();
  } else if (V.v==="trilhas") { const t = TR.find(x=>x.k===V.trail); title = t ? t.t : "Trilhas"; html = renderTrilhas(t);
  } else { const f = V.f || "ens"; bulk = true;
    const ch = [["ens","Todos os ensaios"],...Object.entries(AX).map(([k,a])=>["ax:"+k,a[0]]),...CUR.map(c=>["c:"+c.key,c.label])];
    var chips = `<div class="chips mchips">${ch.map(([k,l])=>`<button data-go="pasta" data-f="${k}" aria-pressed="${f===k}">${esc(l)}</button>`).join("")}</div>`;
    if (f==="ens") { title = "Todos os ensaios"; html = Object.entries(AX).map(([k,a]) => { const l = ITEMS.filter(i=>i.f==="ax:"+k && matchQ(i)); return l.length ? `<div class="grp">${esc(a[0])}</div>`+l.sort((x,y)=>y.dt.localeCompare(x.dt)).map(i=>itemHTML(i)).join("") : ""; }).join("") || empty("Nada encontrado","");
    } else if (f.startsWith("ax:")) { const a = AX[f.slice(3)]; title = a[0]; html = `<p class="intro">${esc(a[1])}</p>` + ITEMS.filter(i=>i.f===f && matchQ(i)).sort((x,y)=>y.dt.localeCompare(x.dt)).map(i=>itemHTML(i)).join("");
    } else { const c = CUR.find(x=>"c:"+x.key===f); title = c.title; html = `<p class="intro">${esc(c.q)}</p>` + c.mods.map((m,mi) => { const l = ITEMS.filter(i=>i.courses?.includes(c.key) && i.mod===mi && matchQ(i)); return l.length ? `<div class="grp">${["I","II","III","IV","V","VI","VII","VIII"][mi]||mi+1} · ${esc(m.t)}</div>`+l.map(i=>itemHTML(i)).join("") : ""; }).join(""); }
  }
  if (V.v==="pasta") html = chips + html; $("#ttl").textContent = title; if (window.Android && V.v!=="gr") L.insertAdjacentHTML("afterbegin", `<p class="intro" id="dlst">${esc($("#sync").textContent)}</p>`); $("#bulk").hidden = !bulk || !browserOK || !!window.Android; L.innerHTML = html;
}
function renderTrilhas(t){
  const seen = id => !!(M(id).o || M(id).a);
  if (!t) return `<p class="intro">Percursos curtos entre ensaios e disciplinas. Cada passo diz por que o próximo texto vem depois.</p>` + TR.map(t => `<button class="tcard" data-trail="${t.k}"><b>${esc(t.t)}</b><span>${esc(t.d)}</span><span>${t.s.length} textos · ${t.s.filter(x=>seen(x.it.id)).length} lidos</span><div class="dots">${t.s.map(x=>`<i class="${seen(x.it.id)?"on":""}"></i>`).join("")}</div></button>`).join("");
  return `<p class="intro"><button class="tbtn" data-trail="">← Todas as trilhas</button> <button class="tbtn" data-qall="${t.k}">Salvar trilha em Para ler</button></p><p class="intro">${esc(t.d)}</p>
    <ol class="line">${t.s.map(x => `<li class="${seen(x.it.id)?"on":""}">${itemHTML(x.it, `<p class="why">${esc(x.b)}</p>`)}</li>`).join("")}</ol>`;
}
function renderGrifos(){
  const ids = Object.keys(S).filter(k => k.startsWith("hl-") && S[k]?.list?.length).map(k=>k.slice(3)).filter(id=>BYID[id]).sort((a,b)=>Math.max(...hls(b).map(h=>h.at))-Math.max(...hls(a).map(h=>h.at)));
  if (!ids.length) return empty("Nenhum grifo ainda", "Abra um texto, selecione um trecho e toque em Grifar ou Nota. Tudo aparece aqui, junto.");
  return ids.filter(id => matchQ(BYID[id]) || hls(id).some(h => (h.text+" "+(h.note||"")).toLowerCase().includes(V.q.toLowerCase()))).map(id => { const it = BYID[id];
    return `<div class="hg"><a class="t" style="font:600 16px var(--ui);text-decoration:none" href="${esc(it.u)}" data-open data-id="${id}">${esc(it.t)}</a><div class="src">${esc(host(it.u))}${it.by?" · "+esc(it.by):""}</div>
    ${hls(id).sort((a,b)=>a.i-b.i||a.s-b.s).map(h=>`<blockquote class="hq">${esc(h.text)}</blockquote>${h.note?`<p class="hn">${esc(h.note)}</p>`:""}`).join("")}</div>`; }).join("");
}
// ---------- ações da lista ----------
document.addEventListener("click", ev => {
  const g = ev.target.closest("[data-go]"); if (g) { go({v:g.dataset.go, f:g.dataset.f || (g.dataset.go==="pasta" ? (V.f||"ens") : V.f), trail: g.dataset.go==="trilhas" ? "" : V.trail}); return; }
  const tr = ev.target.closest("[data-trail]"); if (tr) { go({v:"trilhas", trail:tr.dataset.trail}); return; }
  const qa = ev.target.closest("[data-qall]"); if (qa) { const t = TR.find(x=>x.k===qa.dataset.qall); let n = Date.now(); t.s.slice().reverse().forEach(x => { if (!M(x.it.id).q) setM(x.it.id, {q:true, qat:n++}); }); toast("Trilha salva em Para ler, na ordem."); return; }
  const o = ev.target.closest("[data-open]"); if (o && !ev.metaKey && !ev.ctrlKey && !ev.shiftKey) { ev.preventDefault(); const id = o.dataset.id || o.closest("[data-id]")?.dataset.id; if (id) openReader(id); return; }
  const b = ev.target.closest("[data-act]"); if (b && b.closest(".item")) { const id = b.closest("[data-id]").dataset.id; act(id, b.dataset.act); return; }
  if (ev.target.closest("#bulk")) bulkSave();
});
function act(id, a){
  const m = M(id);
  if (a==="pl") { P.id===id ? (P.on ? ttsPause() : ttsResume()) : ttsPlay(id); return; }
  if (a==="q") { setM(id, m.q && !m.a ? {q:false} : {q:true, qat:Date.now(), a:false}); toast(m.q && !m.a ? "Saiu de Para ler." : "Salvo em Para ler."); }
  if (a==="lk") setM(id, {lk:!m.lk});
  if (a==="a") { setM(id, m.a ? {a:false} : {a:true, aat:Date.now()}); if (!m.a) toast("Arquivado."); }
}
$("#search").addEventListener("input", e => { V.q = e.target.value; clearTimeout(V._t); V._t = setTimeout(render, 200); });
// ---------- leitor ----------
let rd = null;
let RS = {t:"claro", f:"serif", s:19, lh:1.7, w:640};
try { Object.assign(RS, JSON.parse(localStorage.getItem("lt-rs")||"{}")); } catch(e){}
function applyRS(){ const r = $("#rd"); r.dataset.t = RS.t; r.dataset.f = RS.f; r.style.setProperty("--fs", RS.s+"px"); r.style.setProperty("--lh", RS.lh); r.style.setProperty("--w", RS.w+"px");
  $("#pop").querySelectorAll("[data-rs]").forEach(b => { const [k,v] = b.dataset.rs.split(":"); b.setAttribute("aria-pressed", String(RS[k])===v); }); $("#fsv").textContent = RS.s+" px"; }
function openReader(id, trail){
  const it = BYID[id]; if (!it) return;
  rd = {id, it, trail: trail || (V.v==="trilhas" ? V.trail : "")};
  if (!M(id).o) setM(id, {o:Date.now()});
  $("#rd").hidden = false; document.body.style.overflow = "hidden"; $("#r-orig").href = it.u; applyRS(); drawReader();
  requestAnimationFrame(() => { const sc = $("#rs"); sc.scrollTop = (M(id).p||0) * Math.max(0, sc.scrollHeight - sc.clientHeight); onScroll(); });
}
function closeReader(){ if (!rd) return; saveProg(); rd = null; $("#rd").hidden = true; $("#pop").hidden = true; hideSel(); $("#hnote").hidden = true; document.body.style.overflow = ""; render(); }
function saveProg(){ const sc = $("#rs"), p = Math.min(1, sc.scrollTop / Math.max(1, sc.scrollHeight - sc.clientHeight)); if (rd && txt(rd.id) && Math.abs(p - (M(rd.id).p||0)) > .02) setM(rd.id, {p}); }
function onScroll(){ const sc = $("#rs"); $("#rprog").style.width = (100*sc.scrollTop/Math.max(1,sc.scrollHeight-sc.clientHeight))+"%"; }
$("#rs").addEventListener("scroll", onScroll, {passive:true});
function markBlock(x, i){ const hs = hls(rd.id).filter(h=>h.i===i).sort((a,b)=>a.s-b.s); let out = "", pos = 0;
  hs.forEach(h => { if (h.s < pos) return; out += esc(x.slice(pos,h.s)) + `<mark data-h="${h.at}" class="${h.note?"nt":""}" title="${esc(h.note||"")}">${esc(x.slice(h.s,h.e))}</mark>`; pos = h.e; }); return out + esc(x.slice(pos)); }
function drawReader(){
  const {id, it} = rd, b = txt(id), m = M(id);
  drawReaderIcons();
  const head = `<p class="k">${esc(host(it.u))}</p><h1>${esc(it.t)}</h1><p class="by">${esc(it.by||"")}${it.yr?" · "+esc(it.yr):""}</p>`;
  let body;
  if (b) body = `<div class="rb">${b.map((x,i)=>`<${x.t==="h"?"h2":"p"} data-i="${i}">${markBlock(x.x,i)}</${x.t==="h"?"h2":"p"}>`).join("")}</div>`;
  else body = `<div class="load"><p id="r-st" style="color:var(--rmut)">${browserOK ? (window.Android ? "Baixando o texto…" : "Trazendo o texto pelo navegador do app Claude…") : "Este texto ainda não está guardado aqui."}</p>
    <ol><li><a href="${esc(it.u)}" target="_blank" rel="noopener">Abra o original</a>, selecione tudo e copie.</li><li>Cole abaixo. O texto fica guardado na sua conta.</li></ol>
    <textarea id="r-in" placeholder="Cole aqui o texto do artigo"></textarea><button class="pbtn" data-r="go">Guardar e ler</button></div>`;
  $("#ra").innerHTML = head + body + endHTML(); markSpeaking();
  if (!b && browserOK && (mcp || window.Android)) fetchText(it.u).then(bl => { if (rd?.id!==id) return; store.save("txt-"+id, {blocks:bl, at:Date.now()}); drawReader(); })
    .catch(e => { if (rd?.id!==id) return; const s = $("#r-st"); if (s) s.textContent = e?.code==="short" ? "A página veio com pouco texto (paywall ou login?). Copie e cole abaixo." : "Não deu para trazer o texto sozinho. Copie e cole abaixo."; });
}
function endHTML(){
  const id = rd.id, ts = TR.filter(t => t.s.some(x=>x.it.id===id)).sort((a,b)=>(b.k===rd.trail)-(a.k===rd.trail));
  let h = `<div class="rend"><button class="tbtn" data-r="done">Arquivar e voltar</button> ${txt(id)?`<button class="tbtn" data-r="repaste">Colar o texto de novo</button>`:""}`;
  ts.forEach(t => { const i = t.s.findIndex(x=>x.it.id===id), nx = t.s[i+1], pv = t.s[i-1];
    h += `<p style="margin-top:22px"><b>Trilha: ${esc(t.t)}</b> · passo ${i+1} de ${t.s.length}</p>${pv?`<p class="rnav">← <a href="${esc(pv.it.u)}" data-goto="${pv.it.id}" data-tr="${t.k}">${esc(pv.it.t)}</a></p>`:""}${nx?`<p class="rnav"><i>${esc(nx.b)}</i><br>→ <a href="${esc(nx.it.u)}" data-goto="${nx.it.id}" data-tr="${t.k}">${esc(nx.it.t)}</a></p>`:`<p class="rnav"><i>Fim da trilha.</i></p>`}`; });
  return h + `</div>`;
}
document.addEventListener("click", ev => {
  if (!rd) return;
  const r = ev.target.closest("[data-r]");
  if (r?.dataset.r==="go") { const v = ($("#r-in").value||"").trim(); if (v.length < 200) { toast("Cole o texto completo primeiro."); return; } store.save("txt-"+rd.id, {blocks:splitPlain(v), at:Date.now()}); drawReader(); return; }
  if (r?.dataset.r==="repaste") { store.save("txt-"+rd.id, null); drawReader(); return; }
  if (r?.dataset.r==="done") { setM(rd.id, {a:true, aat:Date.now(), p:1}); closeReader(); toast("Arquivado."); return; }
  const gt = ev.target.closest("[data-goto]"); if (gt && !ev.metaKey && !ev.ctrlKey) { ev.preventDefault(); saveProg(); openReader(gt.dataset.goto, gt.dataset.tr); $("#rs").scrollTop = 0; return; }
  const mk = ev.target.closest("#rd mark"); if (mk) { openNote(+mk.dataset.h, mk.getBoundingClientRect()); return; }
  const rs = ev.target.closest("[data-rs]"); if (rs) { const [k,v] = rs.dataset.rs.split(":"); RS[k] = isNaN(+v) ? v : +v; try { localStorage.setItem("lt-rs", JSON.stringify(RS)); } catch(e){} applyRS(); return; }
});
$("#r-close").onclick = closeReader;
$("#r-pl").onclick = () => { if (P.id===rd.id) { P.on ? ttsPause() : ttsResume(); } else ttsPlay(rd.id); drawReaderIcons(); };
$("#r-aa").onclick = () => { $("#pop").hidden = !$("#pop").hidden; };
$("#r-lk").onclick = () => { act(rd.id,"lk"); setTimeout(drawReaderIcons,0); };
$("#r-a").onclick = () => { const was = M(rd.id).a; act(rd.id,"a"); if (!was) closeReader(); else drawReaderIcons(); };
function drawReaderIcons(){ if (!rd) return; $("#r-pl").innerHTML = P.id===rd.id&&P.on ? IC.pa : IC.pl; $("#r-lk").classList.toggle("on", !!M(rd.id).lk); $("#r-a").classList.toggle("on", !!M(rd.id).a); }
$("#fsm").onclick = () => { RS.s = Math.max(14, RS.s-1); applyRS(); try { localStorage.setItem("lt-rs", JSON.stringify(RS)); } catch(e){} };
$("#fsp").onclick = () => { RS.s = Math.min(30, RS.s+1); applyRS(); try { localStorage.setItem("lt-rs", JSON.stringify(RS)); } catch(e){} };
document.addEventListener("keydown", ev => { if (ev.key==="Escape" && rd) { if (!$("#hnote").hidden) $("#hnote").hidden = true; else if (!$("#pop").hidden) $("#pop").hidden = true; else closeReader(); } });
// grifos e notas
let sel = null;
function selInfo(){ const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return null; const rg = s.getRangeAt(0);
  const el = n => (n.nodeType===1?n:n.parentElement)?.closest("#rd [data-i]"); const blk = el(rg.startContainer); if (!blk || blk!==el(rg.endContainer)) return null;
  const pre = document.createRange(); pre.selectNodeContents(blk); pre.setEnd(rg.startContainer, rg.startOffset);
  const s0 = pre.toString().length, text = rg.toString(); if (text.trim().length < 3) return null; return {i:+blk.dataset.i, s:s0, e:s0+text.length, text, rect:rg.getBoundingClientRect()}; }
function hideSel(){ $("#selbar").hidden = true; sel = null; }
document.addEventListener("selectionchange", () => { if (!rd) return; const inf = selInfo(); if (!inf) { setTimeout(() => { if (!selInfo()) hideSel(); }, 150); return; } sel = inf; const b = $("#selbar"); b.hidden = false;
  if (matchMedia("(pointer:coarse)").matches) { b.style.top = ""; b.style.bottom = "24px"; b.style.left = (innerWidth/2 - 95) + "px"; return; } b.style.bottom = ""; b.style.top = Math.max(8, inf.rect.top - 46) + "px"; b.style.left = Math.max(8, Math.min(innerWidth-170, inf.rect.left + inf.rect.width/2 - 80)) + "px"; });
function addHl(withNote){ if (!sel) return; const inf = sel; const list = hls(rd.id).filter(h => h.i!==inf.i || h.e<=inf.s || h.s>=inf.e); const at = Date.now();
  list.push({i:inf.i, s:inf.s, e:inf.e, text:inf.text, at}); store.save("hl-"+rd.id, {list}); getSelection().removeAllRanges(); hideSel(); drawReader();
  if (withNote) { const mk = document.querySelector(`#rd mark[data-h="${at}"]`); if (mk) openNote(at, mk.getBoundingClientRect()); } }
$("#s-hl").onclick = () => addHl(false); $("#s-nt").onclick = () => addHl(true);
let noteAt = null;
function openNote(at, rect){ noteAt = at; const h = hls(rd.id).find(x=>x.at===at); if (!h) return; const n = $("#hnote"); n.hidden = false; $("#hn-t").value = h.note || "";
  n.style.top = Math.min(innerHeight-190, rect.bottom + 8) + "px"; n.style.left = Math.max(8, Math.min(innerWidth-310, rect.left)) + "px"; $("#hn-t").focus(); }
$("#hn-save").onclick = () => { const list = hls(rd.id).map(h => h.at===noteAt ? {...h, note:$("#hn-t").value.trim()} : h); store.save("hl-"+rd.id, {list}); $("#hnote").hidden = true; drawReader(); };
$("#hn-del").onclick = () => { const list = hls(rd.id).filter(h => h.at!==noteAt); store.save("hl-"+rd.id, list.length?{list}:null); $("#hnote").hidden = true; drawReader(); };
// texto
const clean = s => String(s||"").replace(/ /g," ").replace(/[ \t]+/g," ").trim();
function splitPlain(t){ return String(t||"").split(/\n\s*\n|\n(?=[A-Z“"—])/).map(clean).filter(x => x.length > 1).map(x => ({t: x.length < 90 && !/[.!?:”"]$/.test(x) ? "h" : "p", x})); }
function resultText(res){ if (!res) return ""; const p = res.payload; if (typeof p==="string") return p;
  if (p && typeof p==="object") for (const k of ["text","pageText","page_text","content","markdown"]) if (typeof p[k]==="string") return p[k];
  return (res.content||[]).filter(b=>b&&b.type==="text").map(b=>b.text).join("\n\n"); }
const BROWSER = "host:claude_browser";
function extractHTML(html){
  const d = new DOMParser().parseFromString(html, "text/html");
  d.querySelectorAll("script,style,noscript,nav,header,footer,aside,form,figure,iframe,svg,button,[role=navigation],[aria-hidden=true]").forEach(e=>e.remove());
  let best = d.querySelector("article") || d.body, bs = 0;
  d.querySelectorAll("article,main,section,div").forEach(e => { const sc = [...e.querySelectorAll(":scope > p, :scope > div > p")].reduce((a,p)=>a+p.textContent.length,0); if (sc > bs) { bs = sc; best = e; } });
  const out = []; best.querySelectorAll("p,h2,h3,blockquote,li").forEach(e => { const x = clean(e.textContent); if (x.length < 2 || e.closest("li") && e.tagName!=="LI") return; if (e.tagName==="P" && e.closest("blockquote")) return; out.push({t:/^H/.test(e.tagName)?"h":"p", x}); });
  return out;
}
async function fetchText(u){
  if (window.Android) { const html = await new Promise(r => setTimeout(() => r(window.Android.fetch(u)), 30)); const b = html ? extractHTML(html) : []; if (b.reduce((a,x)=>a+x.x.split(/\s+/).length,0) < 250) throw {code:"short"}; return b; } const ask = (tool, input) => mcp.callTool(BROWSER, tool, input, {cache:false});
  const nav = await ask("navigate", {url:u}); const m = /tab[\s_-]*(?:id)?\D{0,4}(\d+)/i.exec(resultText(nav)); let res;
  try { res = await ask("get_page_text", m ? {tabId:+m[1]} : {}); } catch(e){ if (e?.code!=="tool_error" || !m) throw e; res = await ask("get_page_text", {}); }
  const b = splitPlain(resultText(res)); if (b.reduce((a,x)=>a+x.x.split(/\s+/).length,0) < 250) throw {code:"short"}; return b; }
let bulking = false;
async function bulkSave(){ if (bulking) return; bulking = true;
  const ids = [...document.querySelectorAll("#list .item")].map(e=>e.dataset.id).filter(id => !txt(id)); let ok = 0, i = 0;
  for (const id of ids) { i++; $("#bulk").textContent = `Baixando ${i}/${ids.length}…`; try { const b = await fetchText(BYID[id].u); await store.save("txt-"+id, {blocks:b, at:Date.now()}); ok++; } catch(e){ if (["cancelled","not_in_manifest","server_not_connected"].includes(e?.code)) break; } }
  bulking = false; $("#bulk").textContent = "Baixar textos desta lista"; toast(`${ok} textos guardados para ler offline e grifar.`); }
// ---------- ouvir ----------
const P = {id:null, b:null, i:0, on:false, rate:1, gen:0};
try { P.rate = +localStorage.getItem("lt-rate") || 1; } catch(e){}
let CTTS = null; const VO = {}; try { Object.assign(VO, JSON.parse(localStorage.getItem("lt-voice")||"{}")); } catch(e){}
const lk = l => l.slice(0,2);
function voices(l){
  const k = lk(l);
  if (window.Android?.voices) { let v = []; try { v = JSON.parse(window.Android.voices()); } catch(e){}
    return v.filter(x => lk(x.l)===k).map(x => ({id:x.n, label:`${x.l.toUpperCase()} · ${x.net?"online":"no aparelho"} · ${x.q>=400?"alta qualidade":x.q>=300?"normal":"básica"} · ${x.n.replace(/^[a-z]{2}-[a-z]{2}-x-/i,"").replace(/-(local|network)$/,"")}`, s:(x.q||0)+(x.net?60:0)+(/network/.test(x.n)?20:0)})).sort((a,b)=>b.s-a.s); }
  if (CTTS) return [["buttery","Calorosa"],["airy","Leve"],["glassy","Clara"],["rounded","Grave"]].map(([id,n],i) => ({id, label:"Voz Claude · "+n, s:10-i}));
  if (!window.speechSynthesis) return [];
  return speechSynthesis.getVoices().filter(v => lk(v.lang.toLowerCase())===k).map(v => ({id:v.name, label:`${v.name} (${v.lang})`, s:(/natural|neural/i.test(v.name)?100:0)+(/online|premium|enhanced/i.test(v.name)?50:0)+(/google/i.test(v.name)?30:0)+(/br/i.test(v.lang)&&k==="pt"?5:0)})).sort((a,b)=>b.s-a.s);
}
const pickVoice = l => { const vs = voices(l); const k = lk(l); return vs.find(v=>v.id===VO[k])?.id || vs[0]?.id || ""; };
const isPT = t => /\b(que|não|uma|para|com|é|os|das)\b/i.test(t.slice(0,600));
async function ttsPlay(id){
  ttsStop(true); const it = BYID[id]; let b = txt(id);
  if (!b) { if (!browserOK) { toast("Abra o texto e guarde-o primeiro para ouvir."); openReader(id); return; }
    toast("Baixando o texto…"); try { b = await fetchText(it.u); await store.save("txt-"+id, {blocks:b, at:Date.now()}); } catch(e){ toast("Não deu para baixar este texto."); return; } }
  Object.assign(P, {id, b, i: Math.min(M(id).ti||0, b.length-1), on:true, lang: isPT(b.map(x=>x.x).join(" ")) ? "pt-BR" : "en-US"});
  if (P.i >= b.length-1) P.i = 0;
  speakCur(); drawPlayer(); render();
}
function speakCur(){
  const g = ++P.gen, t = P.b[P.i].x; markSpeaking();
  if (window.Android?.speakV) { window.Android.speakV(t, P.lang, P.rate, pickVoice(P.lang)); return; }
  if (window.Android?.speak) { window.Android.speak(t, P.lang, P.rate); return; }
  if (CTTS) { CTTS.speak(t, {voice: pickVoice(P.lang) || "buttery", rate: Math.max(.7, Math.min(1.5, P.rate)), language: P.lang==="pt-BR" ? "pt-BR" : "en"}).then(() => { if (g===P.gen) window.ttsDone(); })
      .catch(e => { if (g!==P.gen) return; if (["unavailable","not_granted"].includes(e?.code)) { CTTS = null; speakCur(); } else { P.on = false; drawPlayer(); render(); } }); return; }
  if (!window.speechSynthesis) { toast("Seu navegador não lê textos em voz alta."); ttsStop(); return; }
  speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = P.lang; u.rate = P.rate; const vn = pickVoice(P.lang), vv = speechSynthesis.getVoices().find(v=>v.name===vn); if (vv) u.voice = vv;
  u.onend = () => { if (g===P.gen) window.ttsDone(); }; speechSynthesis.speak(u);
}
window.ttsDone = () => { if (!P.on) return; P.i++; if (P.i >= P.b.length) { setM(P.id, {ti:0}); toast("Fim do texto."); ttsStop(); return; } if (P.i % 5 === 0) setM(P.id, {ti:P.i}); speakCur(); drawPlayer(); };
function halt(){ P.gen++; if (CTTS) CTTS.stop().catch(()=>{}); if (window.Android?.stopSpeak) window.Android.stopSpeak(); else if (window.speechSynthesis) speechSynthesis.cancel(); }
function ttsPause(){ if (!P.id) return; P.on = false; halt(); setM(P.id, {ti:P.i}); drawPlayer(); render(); }
function ttsResume(){ if (!P.id) return; P.on = true; speakCur(); drawPlayer(); render(); }
function ttsStop(quiet){ if (P.id && !quiet) setM(P.id, {ti:P.i}); halt(); P.on = false; P.id = null; markSpeaking(); drawPlayer(); if (!quiet) render(); }
function ttsSkip(d){ if (!P.id) return; halt(); P.i = Math.max(0, Math.min(P.b.length-1, P.i+d)); if (P.on) speakCur(); else markSpeaking(); drawPlayer(); }
function markSpeaking(){ document.querySelectorAll("#rd .speaking").forEach(e=>e.classList.remove("speaking"));
  if (rd && P.id===rd.id) { const e = document.querySelector(`#rd [data-i="${P.i}"]`); if (e) { e.classList.add("speaking"); if (P.on) e.scrollIntoView({block:"center", behavior:"smooth"}); } } }
function drawVoices(k){ const vs = voices(k==="pt"?"pt-BR":"en-US"), cur = pickVoice(k==="pt"?"pt-BR":"en-US");
  $("#vmenu").innerHTML = `<div class="vtabs"><button data-pl="vl" data-l="pt" aria-pressed="${k==="pt"}">Português</button><button data-pl="vl" data-l="en" aria-pressed="${k==="en"}">Inglês</button></div>
   ${vs.length ? vs.map((v,i) => `<button class="vopt" data-pl="vset" data-l="${k}" data-v="${esc(v.id)}" aria-pressed="${v.id===cur}">${esc(v.label)}${i===0?' <em>recomendada</em>':""}</button>`).join("") : `<p class="vnone">Nenhuma voz em ${k==="pt"?"português":"inglês"} neste aparelho. No Android, instale em Configurações › Acessibilidade › Conversão de texto em voz › Google › Instalar dados de voz.</p>`}
   <p class="vnone">${window.Android ? "Vozes “online” do Google são as mais naturais e gratuitas; precisam de internet." : CTTS ? "Vozes do Claude, naturais e gratuitas aqui." : "No Microsoft Edge aparecem vozes “Natural” gratuitas, as mais humanas."}</p>`; }
function drawPlayer(){ drawReaderIcons(); if (!P.id) $("#vmenu").hidden = true; const el = $("#player"); if (!P.id) { el.hidden = true; document.body.classList.remove("has-player"); return; }
  el.hidden = false; document.body.classList.add("has-player"); const it = BYID[P.id];
  el.innerHTML = `<div class="pl-bar"><i style="width:${Math.round(100*(P.i+1)/P.b.length)}%"></i></div>
   <button class="pl-t" data-pl="open"><b>${esc(it.t)}</b><span>${esc(host(it.u))} · ${P.i+1}/${P.b.length}</span></button>
   <button class="ic" data-pl="back" aria-label="Parágrafo anterior"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M11 6.5v11L3.5 12zM20 6.5v11L12.5 12z"/></svg></button>
   <button class="ic big" data-pl="toggle" aria-label="${P.on?"Pausar":"Ouvir"}">${P.on?IC.pa:IC.pl}</button>
   <button class="ic" data-pl="fwd" aria-label="Próximo parágrafo"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 6.5v11l7.5-5.5zM4 6.5v11L11.5 12z"/></svg></button>
   <button class="rate" data-pl="rate">${P.rate}×</button><button class="rate" data-pl="voice" aria-label="Escolher voz">Voz</button>
   <button class="ic" data-pl="x" aria-label="Fechar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`; }
document.addEventListener("click", ev => { const b = ev.target.closest("[data-pl]"); if (!b) return; const a = b.dataset.pl;
  if (a==="toggle") P.on ? ttsPause() : ttsResume(); if (a==="back") ttsSkip(-1); if (a==="fwd") ttsSkip(1); if (a==="x") ttsStop();
  if (a==="open") openReader(P.id);
  if (a==="rate") { const R = [1,1.25,1.5,1.75,0.85]; P.rate = R[(R.indexOf(P.rate)+1)%R.length]; try { localStorage.setItem("lt-rate", P.rate); } catch(e){} if (P.on) { halt(); speakCur(); } drawPlayer(); }
  if (a==="voice") { const m = $("#vmenu"); if (!m.hidden) { m.hidden = true; return; } drawVoices(lk(P.lang)); m.hidden = false; return; }
  if (a==="vl") { drawVoices(b.dataset.l); return; }
  if (a==="vset") { VO[b.dataset.l] = b.dataset.v; try { localStorage.setItem("lt-voice", JSON.stringify(VO)); } catch(e){} drawVoices(b.dataset.l); if (P.on && lk(P.lang)===b.dataset.l) { halt(); speakCur(); } return; }
  if (a==="here" && rd) { const blk = ev.target.closest("[data-i]"); } });
// ---------- início ----------
window.appBack = () => { if (!$("#hnote").hidden) { $("#hnote").hidden = true; return true; } if (!$("#pop").hidden) { $("#pop").hidden = true; return true; } if (rd) { closeReader(); return true; } if (V.v!=="ler") { go({v:"ler"}); return true; } return false; };
if (window.speechSynthesis) speechSynthesis.getVoices();
if (!window.Android && window.claude?.use) claude.use("tts").then(t => { CTTS = t; });
if (window.Android) { browserOK = true; document.documentElement.classList.add("android"); }
render();
if (!window.Android && window.claude?.use) { initStore(); claude.use("mcp").then(m => { mcp = m; if (!m) return; m.listTools(BROWSER).then(r => { browserOK = (r.servers||[]).some(s => s.server===BROWSER); render(); }).catch(()=>{}); }); }
else { (window.indexedDB ? idbStore() : Promise.resolve(localStore())).then(st => { store = st; $("#sync").textContent = window.Android ? "Salvo neste aparelho" : "Salvo só neste navegador"; render(); if (window.Android) setTimeout(autoDownload, 1500); }); }
