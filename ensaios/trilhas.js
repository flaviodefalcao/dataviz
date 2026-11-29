// ---------- trilhas ----------
const TR = JSON.parse($("#tr-data").textContent);
const ANY = {}; ENS.forEach(e => ANY[e.id.slice(4)] = ITEMS[e.u]);
CUR.forEach(c => { let k=0; c.mods.forEach(m => m.weeks.forEach(w => w.r.forEach(r => { k++; ANY[c.key+"-"+k] = ITEMS[r.u]; }))); });
TR.forEach(t => t.s = t.s.filter(([id]) => ANY[id]).map(([id,b]) => ({it:ANY[id], b})));
const seen = id => !!(S["v-"+id] || txt(id) || hls(id).length);
const trailsOf = id => TR.filter(t => t.s.some(x => x.it.id===id));
function renderTrilhas(){
  const open = TR.find(t => t.k===EF.trail);
  if (!open) { $("#view-ensaios").innerHTML = `<div class="sm"><header class="sm-h"><p class="sm-k">Percursos</p><h1>Trilhas</h1><p class="sm-l">Sequências curtas que atravessam as abas. Cada passo diz por que o próximo texto vem depois.</p></header>
    ${TR.map(t => { const d = t.s.filter(x=>seen(x.it.id)).length; return `<button type="button" class="tr-card" data-trail="${t.k}"><span class="tr-n">${t.s.length} textos · ${d} abertos</span><b>${esc(t.t)}</b><span>${esc(t.d)}</span><span class="tr-dots">${t.s.map(x=>`<i class="${seen(x.it.id)?"on":""}"></i>`).join("")}</span></button>`; }).join("")}</div>`; return; }
  $("#view-ensaios").innerHTML = `<div class="sm"><header class="sm-h"><button type="button" class="sm-up" data-trail="" style="margin:0">← todas as trilhas</button><p class="sm-k" style="margin-top:14px">Trilha</p><h1>${esc(open.t)}</h1><p class="sm-l">${esc(open.d)}</p></header>
    <ol class="tr-line">${open.s.map((x,i) => `<li class="${seen(x.it.id)?"on":""}"><p class="tr-b">${esc(x.b)}</p><a class="tr-t" href="${esc(x.it.u)}" data-tr="${open.k}">${esc(x.it.t)}</a><p class="sm-a">${esc(x.it.tab||"Ensaios")} · ${esc(x.it.by)}${hls(x.it.id).length?` · ${hls(x.it.id).length}✎`:""}</p></li>`).join("")}</ol></div>`;
}
document.addEventListener("click", ev => { const t = ev.target.closest("[data-trail]"); if (t) { EF.trail = t.dataset.trail; renderEnsaios(); window.scrollTo(0,0); } }, true);
const _render3 = renderEnsaios;
renderEnsaios = function(){ if (TAB==="trilhas") { renderTabs(); renderTrilhas(); } else _render3(); };
const _tabs2 = renderTabs;
renderTabs = function(){ _tabs2(); $("#tabs [data-tab='ensaios']").insertAdjacentHTML("beforebegin", `<button type="button" data-tab="trilhas" aria-selected="${TAB==="trilhas"}">Trilhas</button>`); };
// no leitor: marcar como aberto, próximo da trilha e conexões
const _open = openReader;
openReader = function(id, trail){ _open(id); rd.trail = trail || (TAB==="trilhas" ? EF.trail : null); if (store && !S["v-"+id]) store.save("v-"+id, {at:Date.now()}); };
const _draw = drawReader;
drawReader = function(){ _draw(); const id = rd.id, ts = trailsOf(id); if (!ts.length) return;
  let html = `<div class="tr-conn"><p class="sm-k">Conexões</p>`;
  ts.forEach(t => { const i = t.s.findIndex(x=>x.it.id===id), prev = t.s[i-1], next = t.s[i+1];
    html += `<p><b>${esc(t.t)}</b> · passo ${i+1} de ${t.s.length}</p>${prev?`<p class="tr-nav">← <a class="tr-t" href="${esc(prev.it.u)}" data-tr="${t.k}">${esc(prev.it.t)}</a></p>`:""}${next?`<p class="tr-nav"><i>${esc(next.b)}</i><br>→ <a class="tr-t" href="${esc(next.it.u)}" data-tr="${t.k}">${esc(next.it.t)}</a></p>`:"<p class='tr-nav'><i>Fim da trilha.</i></p>"}`; });
  $("#rd-art").insertAdjacentHTML("beforeend", html + `</div>`); };
document.addEventListener("click", ev => { const a = ev.target.closest(".tr-t"); if (!a || ev.metaKey || ev.ctrlKey) return; const it = ITEMS[a.getAttribute("href")]; if (!it) return; ev.preventDefault(); ev.stopPropagation(); openReader(it.id, a.dataset.tr); $("#rd-scroll").scrollTop = 0; }, true);
