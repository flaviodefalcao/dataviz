// ---------- leitor, texto guardado e grifos ----------
const ITEMS = {}; // url -> item
ENS.forEach(e => ITEMS[e.u] = {id:e.id, t:e.t, by:(e.a?e.a+" · ":"")+e.pub+" · "+e.yl, u:e.u});
CUR.forEach(c => { let k=0; c.mods.forEach(m => m.weeks.forEach(w => w.r.forEach(r => { k++; if (!ITEMS[r.u]) ITEMS[r.u] = {id:c.key+"-"+k, t:r.t, by:r.a+" · "+r.y, u:r.u, tab:c.label}; }))); });
const BYID = Object.fromEntries(Object.values(ITEMS).map(x => [x.id, x]));
const S = {}; let store = null, mcp = null, browserOK = false, rd = null;
const LS = "ep-store";
function localStore(){ try { Object.assign(S, JSON.parse(localStorage.getItem(LS)||"{}")); } catch(e){}
  return { save(id, d){ if (d===null) delete S[id]; else S[id]=d; try { localStorage.setItem(LS, JSON.stringify(S)); } catch(e){ toast("O navegador não tem espaço para guardar mais textos."); } return Promise.resolve(); } }; }
const txt = id => S["txt-"+id]?.blocks || null;
const hls = id => S["hl-"+id]?.list || [];
function toast(m){ const t=document.createElement("div"); t.className="ep-toast"; t.textContent=m; document.body.appendChild(t); setTimeout(()=>t.remove(),3200); }
async function initStore(){
  let timer;
  try {
    const to = new Promise(r => timer = setTimeout(() => r([null,null]), 10000));
    const [db, user] = await Promise.race([Promise.all([claude.use("db"), claude.use("user")]), to]);
    const uid = user ? await user.id() : null;
    if (db && uid) {
      const col = db.collection("data/users/"+uid);
      store = { save(id, d){ if (d===null) { delete S[id]; return col.doc(id).delete().catch(()=>{}); } S[id]=d; return col.doc(id).set(d).catch(()=>toast("Não salvou. Tente de novo.")); } };
      col.onSnapshot(snap => { clearTimeout(timer); snap.docChanges().forEach(ch => { if (ch.type==="removed") delete S[ch.doc.id]; else S[ch.doc.id]=ch.doc.data(); }); if (!rd) renderEnsaios(); else if (TAB==="grifos") {} }, () => {});
      $("#ep-sync").textContent = "Grifos e textos salvos na sua conta"; return;
    }
  } catch(e){}
  clearTimeout(timer); store = localStore(); $("#ep-sync").textContent = "Grifos salvos só neste navegador"; renderEnsaios();
}
// texto
const clean = s => String(s||"").replace(/ /g," ").replace(/[ \t]+/g," ").trim();
function splitPlain(t){ return String(t||"").split(/\n\s*\n|\n(?=[A-Z“"—])/).map(clean).filter(x => x.length > 1).map(x => ({t: x.length < 90 && !/[.!?:”"]$/.test(x) ? "h" : "p", x})); }
const words = b => b.reduce((a,x)=>a+x.x.split(/\s+/).length,0);
function resultText(res){ if (!res) return ""; const p = res.payload; if (typeof p==="string") return p;
  if (p && typeof p==="object") for (const k of ["text","pageText","page_text","content","markdown"]) if (typeof p[k]==="string") return p[k];
  return (res.content||[]).filter(b=>b&&b.type==="text").map(b=>b.text).join("\n\n"); }
const BROWSER = "host:claude_browser";
async function fetchText(u){
  const ask = (tool, input) => mcp.callTool(BROWSER, tool, input, {cache:false});
  const nav = await ask("navigate", {url:u});
  const m = /tab[\s_-]*(?:id)?\D{0,4}(\d+)/i.exec(resultText(nav)); let res;
  try { res = await ask("get_page_text", m ? {tabId:+m[1]} : {}); } catch(e){ if (e?.code!=="tool_error" || !m) throw e; res = await ask("get_page_text", {}); }
  const b = splitPlain(resultText(res)); if (words(b) < 250) throw {code:"short"}; return b;
}
// leitor
function openReader(id){ rd = {id, it:BYID[id]}; $("#rd").hidden = false; document.body.classList.add("rd-open"); drawReader(); $("#rd-scroll").scrollTop = 0; }
function closeReader(){ rd = null; $("#rd").hidden = true; $("#hl-btn").hidden = true; document.body.classList.remove("rd-open"); renderEnsaios(); }
function markBlock(x, i){
  const hs = hls(rd.id).filter(h => h.i===i).sort((a,b)=>a.s-b.s); let out="", pos=0;
  hs.forEach(h => { if (h.s < pos) return; out += esc(x.slice(pos,h.s)) + `<mark data-h="${h.at}">${esc(x.slice(h.s,h.e))}</mark>`; pos = h.e; });
  return out + esc(x.slice(pos));
}
function drawReader(){
  const {id, it} = rd, b = txt(id);
  $("#rd-orig").href = it.u;
  let body;
  if (b) body = `<div class="rd-body">${b.map((x,i)=>`<${x.t==="h"?"h2":"p"} data-i="${i}">${markBlock(x.x,i)}</${x.t==="h"?"h2":"p"}>`).join("")}</div>
    <p class="rd-note">Selecione um trecho para grifar. Toque num grifo para apagar. <button type="button" data-rd="repaste">Colar o texto de novo</button></p>`;
  else body = `<div class="rd-load"><p id="rd-st">${browserOK ? "Trazendo o texto pelo navegador do app Claude…" : "Para grifar, o texto precisa ficar guardado aqui."}</p>
    <ol><li><a href="${esc(it.u)}" target="_blank" rel="noopener">Abra o original</a>, selecione tudo e copie.</li><li>Cole abaixo. O texto fica guardado na sua conta para as próximas vezes.</li></ol>
    <textarea id="rd-in" placeholder="Cole aqui o texto do artigo"></textarea><button type="button" class="rd-btn" data-rd="go">Guardar e ler</button></div>`;
  $("#rd-art").innerHTML = `<p class="sm-k">${esc(it.tab||"Ensaios")}</p><h1>${esc(it.t)}</h1><p class="rd-by">${esc(it.by)}${b?` · ${Math.max(1,Math.round(words(b)/220))} min`:""}</p>${body}`;
  if (!b && browserOK && mcp) fetchText(it.u).then(bl => { if (rd?.id!==id) return; store.save("txt-"+id, {blocks:bl, at:Date.now()}); drawReader(); })
    .catch(e => { if (rd?.id!==id) return; browserOK = e?.code==="short" || e?.code==="tool_error"; const s=$("#rd-st"); if (s) s.textContent = e?.code==="short" ? "A página veio com pouco texto (paywall ou login?). Copie e cole abaixo." : "Não deu para trazer o texto sozinho. Copie e cole abaixo."; });
}
document.addEventListener("click", ev => {
  const a = ev.target.closest(".sm li a, .gr-t"); if (a && !ev.metaKey && !ev.ctrlKey && !ev.shiftKey) { const it = ITEMS[a.getAttribute("href")]; if (it) { ev.preventDefault(); openReader(it.id); return; } }
  if (ev.target.closest("#rd-close")) { closeReader(); return; }
  const r = ev.target.closest("[data-rd]");
  if (r?.dataset.rd==="go") { const v = ($("#rd-in").value||"").trim(); if (v.length < 200) { toast("Cole o texto completo primeiro."); return; } store.save("txt-"+rd.id, {blocks:splitPlain(v), at:Date.now()}); drawReader(); return; }
  if (r?.dataset.rd==="repaste") { store.save("txt-"+rd.id, null); drawReader(); return; }
  const mk = ev.target.closest("#rd mark");
  if (mk && rd) { const list = hls(rd.id).filter(h => String(h.at)!==mk.dataset.h); store.save("hl-"+rd.id, list.length?{list}:null); drawReader(); return; }
  if (ev.target.closest("#hl-btn")) { saveHl(); return; }
  if (ev.target.closest("[data-bulk]")) bulk();
});
function selInfo(){ const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return null; const rg = s.getRangeAt(0);
  const el = n => (n.nodeType===1?n:n.parentElement)?.closest("#rd [data-i]"); const blk = el(rg.startContainer); if (!blk || blk!==el(rg.endContainer)) return null;
  const pre = document.createRange(); pre.selectNodeContents(blk); pre.setEnd(rg.startContainer, rg.startOffset);
  const s0 = pre.toString().length, text = rg.toString(); if (text.trim().length < 3) return null; return {i:+blk.dataset.i, s:s0, e:s0+text.length, text, rect:rg.getBoundingClientRect()}; }
document.addEventListener("selectionchange", () => { const b = $("#hl-btn"); const inf = rd && selInfo(); if (!inf) { b.hidden = true; return; } b.hidden = false; b.style.top = (inf.rect.top - 44) + "px"; b.style.left = Math.max(8, inf.rect.left + inf.rect.width/2 - 40) + "px"; });
function saveHl(){ const inf = selInfo(); if (!inf) return; const list = hls(rd.id).filter(h => h.i!==inf.i || h.e<=inf.s || h.s>=inf.e);
  list.push({i:inf.i, s:inf.s, e:inf.e, text:inf.text, at:Date.now()}); store.save("hl-"+rd.id, {list}); getSelection().removeAllRanges(); $("#hl-btn").hidden = true; drawReader(); }
// guardar todos da aba (como o offline)
let bulking = false;
async function bulk(){
  if (bulking) return; if (!mcp || !browserOK) { toast("Guardar automático só funciona no app Claude para computador."); return; }
  bulking = true; const urls = [...document.querySelectorAll(".sm li a")].map(a => a.getAttribute("href")).filter(u => ITEMS[u] && !txt(ITEMS[u].id));
  let ok = 0, i = 0; const st = () => { const e = $("#bulk-st"); if (e) e.textContent = `Guardando ${i} de ${urls.length} (${ok} prontos)…`; };
  for (const u of urls) { i++; st(); try { const b = await fetchText(u); await store.save("txt-"+ITEMS[u].id, {blocks:b, at:Date.now()}); ok++; } catch(e){ if (e?.code==="cancelled"||e?.code==="not_in_manifest"||e?.code==="server_not_connected") break; } }
  bulking = false; toast(`${ok} textos guardados.`); renderEnsaios();
}
// marcas na lista + aba Meus grifos
function decorate(){
  const top = document.querySelector(".sm-h"); if (top && !top.querySelector(".ep-bar")) top.insertAdjacentHTML("beforeend", `<div class="ep-bar"><span id="ep-sync2">${esc($("#ep-sync").textContent)}</span><button type="button" data-bulk>Guardar os textos desta aba</button><span id="bulk-st"></span></div>`);
  document.querySelectorAll(".sm li a").forEach(a => { const it = ITEMS[a.getAttribute("href")]; if (!it) return; const n = hls(it.id).length, y = a.querySelector(".sm-y");
    if (y && !a.querySelector(".ep-m")) y.insertAdjacentHTML("beforebegin", `${txt(it.id)?'<span class="ep-m" title="Texto guardado">●</span>':""}${n?`<span class="ep-m hl" title="${n} grifos">${n}✎</span>`:""}`); });
}
function renderGrifos(){
  const ids = Object.keys(S).filter(k => k.startsWith("hl-") && S[k]?.list?.length).map(k => k.slice(3)).filter(id => BYID[id])
    .sort((a,b) => Math.max(...hls(b).map(h=>h.at)) - Math.max(...hls(a).map(h=>h.at)));
  const n = ids.reduce((a,id)=>a+hls(id).length,0);
  $("#view-ensaios").innerHTML = `<div class="sm"><header class="sm-h"><p class="sm-k">Caderno</p><h1>Meus grifos</h1><p class="sm-l">${n} ${n===1?"trecho":"trechos"} em ${ids.length} ${ids.length===1?"texto":"textos"}, do mais recente ao mais antigo.</p></header>
    ${ids.length ? ids.map(id => { const it = BYID[id]; return `<section class="sm-sec"><a class="gr-t" href="${esc(it.u)}">${esc(it.t)}</a><p class="sm-a">${esc(it.tab||"Ensaios")} · ${esc(it.by)}</p>${hls(id).sort((a,b)=>a.i-b.i||a.s-b.s).map(h=>`<blockquote class="gr-q">${esc(h.text)}</blockquote>`).join("")}</section>`; }).join("")
    : `<p class="sm-l" style="margin-top:32px">Abra qualquer texto, selecione um trecho e toque em “Grifar”. Seus grifos aparecem aqui, todos juntos.</p>`}</div>`;
}
const _render2 = renderEnsaios;
renderEnsaios = function(){ if (TAB==="grifos") { renderTabs(); renderGrifos(); } else { _render2(); decorate(); } };
const _tabs = renderTabs;
renderTabs = function(){ _tabs(); $("#tabs").insertAdjacentHTML("beforeend", `<button type="button" data-tab="grifos" aria-selected="${TAB==="grifos"}">Meus grifos</button>`); };
document.addEventListener("keydown", ev => { if (ev.key==="Escape" && rd) closeReader(); });
if (window.claude?.use) {
  initStore();
  claude.use("mcp").then(m => { mcp = m; if (!m) return; m.listTools(BROWSER).then(r => { browserOK = (r.servers||[]).some(s => s.server===BROWSER); }).catch(()=>{}); });
} else { store = localStore(); $("#ep-sync").textContent = "Grifos salvos só neste navegador"; }
