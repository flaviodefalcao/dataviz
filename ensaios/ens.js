// ---------- ensaios ----------
const AX = {EMO:["Emoções","#c2462a","Inveja, vergonha, saudade, alegria, luto: sentimentos com nome."],INT:["Vida interior","#7140c2","Atenção, tempo, memória, fé, identidade e sentido."],VIN:["Amor, amizade e família","#a3326f","Casamentos, términos, amizades, pais e filhos."],COM:["Experiências comuns","#a35f00","Corpo, doença, trabalho, envelhecer, vícios, recomeços."],FEN:["Fenômenos da vida atual","#3346c4","Internet, cultura, gosto, consumo e o espírito do tempo."],SOC:["Perspectivas de sociedade","#2e7d3a","Como vivemos juntos: classe, cuidado, gerações, solidão coletiva."],IAV:["IA vivida","#0d7d73","Conversar, criar, trabalhar e perder o emprego com a IA."],IAB:["Bastidores da IA","#1f5f8b","Laboratórios, anotadores de dados, data centers e quem faz a IA."],CID:["Cidades e países","#8a4b12","Morar, chegar, partir e voltar a lugares específicos."],LUG:["Lugares do cotidiano","#5b6b2e","Hospital, escritório, supermercado, cadeia, aeroporto."]};
const KIND = {P:"Ensaio pessoal", I:"Ensaio de ideias", R:"Reportagem"};
let EF = {ax:"", q:"", lang:"", kind:"", year:"", st:"", lim:60};
try { Object.assign(EF, JSON.parse(localStorage.getItem("fs-ens-f") || "{}"), {lim:60}); } catch(e){}
const saveEF = () => { try { localStorage.setItem("fs-ens-f", JSON.stringify(EF)); } catch(e){} };
function ensFiltered(){
  const q = EF.q.trim().toLowerCase();
  return ENS.filter(e => (!EF.ax || e.ax===EF.ax) && (!EF.lang || e.lang===EF.lang) && (!EF.kind || e.k===EF.kind) && (!EF.year || e.yl.includes(EF.year))
    && (!EF.st || (EF.st==="want" ? note(e.id).want : EF.st==="lido" ? note(e.id).status==="lido" : note(e.id).status!=="lido"))
    && (!q || (e.t+" "+e.a+" "+e.pub+" "+e.d).toLowerCase().includes(q))).sort((a,b) => b.dt.localeCompare(a.dt));
}
function ensRow(e){
  const n = note(e.id), read = n.status==="lido";
  return `<li class="r ${read?"read":""}" data-ens="${e.id}">
    <button class="check" data-ea="toggle" aria-pressed="${read}" aria-label="${read?"Desmarcar como lido":"Marcar como lido"}">${CHECK}</button>
    <div style="min-width:0"><h3><a href="${esc(e.u)}" target="_blank" rel="noopener">${esc(e.t)}</a></h3>
      <div class="meta"><span>${e.a?esc(e.a)+" · ":""}${esc(e.pub)} · ${esc(e.yl)}</span><span class="tag lens" style="--mc:${AX[e.ax][1]}">${esc(AX[e.ax][0])}</span><span class="tag">${KIND[e.k]||""}</span><span class="tag">${e.lang.toUpperCase()}</span></div>
      <p class="desc">${esc(e.d)}</p></div>
    <div class="r-act"><button class="btn ${n.want?"on":""}" data-ea="want">${n.want?"Na lista":"Quero ler"}</button></div></li>`;
}
function renderEnsaios(){
  const read = ENS.filter(e => note(e.id).status==="lido").length, want = ENS.filter(e => note(e.id).want).length;
  $("#h1").innerHTML = `Ensaios do <span class="hl">presente</span>`;
  $("#eyebrow").textContent = `Biblioteca · ${ENS.length} textos abertos · desde 2023`;
  $("#lede").textContent = "Ensaios pessoais, de ideias e reportagens literárias sobre emoções, a vida comum, a IA e os lugares onde vivemos. Todos abertos, sem paywall, de autores relevantes no seu campo.";
  $("#st-read").textContent = read; $("#st-core").textContent = ENS.length; $("#lb-read").textContent = "ensaios lidos";
  $("#st-notes").textContent = Object.keys(S).filter(k => k.startsWith("ens-") && hasContent(k)).length; $("#st-weeks").textContent = want;
  const list = ensFiltered(), cnt = k => ENS.filter(e=>e.ax===k).length;
  const opt = (k, v, l) => `<option value="${v}" ${EF[k]===v?"selected":""}>${l}</option>`;
  $("#view-ensaios").innerHTML = `
    <div class="ens-chips">${[["","Todos os eixos","var(--ink)",ENS.length],...Object.entries(AX).map(([k,a])=>[k,a[0],a[1],cnt(k)])].map(([k,l,c,n])=>`<button type="button" data-eax="${k}" style="--mc:${c}" aria-pressed="${EF.ax===k}"><i></i>${esc(l)} <span class="mono">${n}</span></button>`).join("")}</div>
    ${EF.ax?`<p class="lead" style="margin-bottom:12px">${esc(AX[EF.ax][2])}</p>`:""}
    <div class="ens-tools">
      <label class="search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input type="search" id="ens-q" placeholder="Buscar título, autor, revista" value="${esc(EF.q)}" aria-label="Buscar ensaios"></label>
      <select data-ef="lang" aria-label="Idioma">${opt("lang","","Todos os idiomas")+opt("lang","en","Inglês")+opt("lang","pt","Português")}</select>
      <select data-ef="kind" aria-label="Formato">${opt("kind","","Todos os formatos")+Object.entries(KIND).map(([k,l])=>opt("kind",k,l)).join("")}</select>
      <select data-ef="year" aria-label="Ano">${opt("year","","Todos os anos")+["2026","2025","2024","2023"].map(y=>opt("year",y,y)).join("")}</select>
      <select data-ef="st" aria-label="Status">${opt("st","","Todos")+opt("st","want","Quero ler")+opt("st","novo","Não lidos")+opt("st","lido","Lidos")}</select>
      <button class="btn" data-esurp>Surpreenda-me</button>
    </div>
    <p class="ens-count">${list.length} ${list.length===1?"texto":"textos"}</p>
    ${list.length ? `<ol class="readings" style="--mc:${EF.ax?AX[EF.ax][1]:"var(--accent)"}">${list.slice(0,EF.lim).map(ensRow).join("")}</ol>` : `<div class="empty" style="margin-top:14px"><b>Nada encontrado</b>Tente outro filtro.</div>`}
    ${list.length>EF.lim?`<div class="actions"><button class="btn" data-emore>Mostrar mais (${list.length-EF.lim})</button></div>`:""}
    <section class="method" style="margin-top:40px"><section><div><span class="eyebrow">Curadoria</span><h2>Como esta lista foi feita</h2></div><div class="txt">
      <p>Textos publicados de 2023 a 2026, só abertos, escolhidos a partir das suas respostas: emoções e vida interior, experiências comuns, fenômenos atuais, IA vivida e seus bastidores, sociedade e lugares. Ficaram de fora política, autoajuda e textos científicos.</p>
      <p>Cada link veio de uma busca na web, com título e endereço reais. A data vem da URL ou dos metadados da página; quando só havia data aproximada, aparece como "c. 2025".</p>
      <p>Guardian, New Yorker, Atlantic, NYT, BBC, Vox, Verge, Wired e os sites do UOL (Gama, Trip, Folha, piauí) bloqueiam a ferramenta de busca ou têm paywall, por isso não aparecem. Por isso também a fatia em português é pequena.</p></div></section></section>`;
}
$("#view-ensaios").addEventListener("click", ev => {
  const ax = ev.target.closest("[data-eax]"); if (ax) { EF.ax = ax.dataset.eax; EF.lim = 60; saveEF(); renderEnsaios(); return; }
  if (ev.target.closest("[data-emore]")) { EF.lim += 60; renderEnsaios(); return; }
  if (ev.target.closest("[data-esurp]")) { const l = ensFiltered().filter(e => note(e.id).status!=="lido"); if (l.length) window.open(l[Math.floor(Math.random()*l.length)].u, "_blank", "noopener"); return; }
  const b = ev.target.closest("[data-ea]"); if (!b || !store) return;
  const id = b.closest("[data-ens]").dataset.ens, n = {...note(id)};
  if (b.dataset.ea === "toggle") { n.status = n.status==="lido" ? "" : "lido"; if (n.status) bump(); }
  else n.want = !n.want;
  store.save(id, {...n, kind:"ens"}); renderEnsaios();
});
$("#view-ensaios").addEventListener("change", ev => { const k = ev.target.dataset.ef; if (k) { EF[k] = ev.target.value; EF.lim = 60; saveEF(); renderEnsaios(); } });
$("#view-ensaios").addEventListener("input", ev => { if (ev.target.id === "ens-q") { EF.q = ev.target.value; clearTimeout(EF._t); EF._t = setTimeout(() => { saveEF(); renderEnsaios(); const i = $("#ens-q"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 300); } });
