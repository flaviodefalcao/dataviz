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
function renderEnsaios(){
  const q = EF.q.trim().toLowerCase();
  const hit = e => !q || (e.t+" "+e.a+" "+e.pub).toLowerCase().includes(q);
  const roman = ["I","II","III","IV","V","VI","VII","VIII","IX","X"];
  let n = 0;
  const secs = Object.entries(AX).map(([k,a],i) => {
    const list = ENS.filter(e => e.ax===k && hit(e)).sort((x,y) => y.dt.localeCompare(x.dt));
    if (!list.length) return "";
    return `<section class="sm-sec" id="ax-${k}"><h2><span>${roman[i]}</span>${esc(a[0])}</h2><p class="sm-d">${esc(a[2])}</p><ol>${list.map(e => { n++;
      return `<li><a href="${esc(e.u)}" target="_blank" rel="noopener" title="${esc(e.d)}"><span class="sm-t">${esc(e.t)}</span><span class="sm-dots"></span><span class="sm-y">${esc(e.yl.replace("c. ","c."))}</span></a><span class="sm-a">${esc(e.a ? e.a + ", " + e.pub : e.pub)}${e.lang==="pt"?" · pt":""}</span></li>`; }).join("")}</ol></section>`; }).join("");
  $("#view-ensaios").innerHTML = `<div class="sm">
    <header class="sm-h"><p class="sm-k">Futuros da Sociedade · Biblioteca</p><h1>Ensaios do presente</h1>
      <p class="sm-l">${ENS.length} textos abertos, de 2023 a 2026, sobre emoções, a vida comum, a IA e os lugares onde vivemos.</p>
      <nav class="sm-i">${Object.entries(AX).map(([k,a],i)=>`<a href="#ax-${k}" data-jump="${k}">${roman[i]}. ${esc(a[0])}</a>`).join("")}</nav>
      <input type="search" id="ens-q" placeholder="Procurar título ou autor" value="${esc(EF.q)}" aria-label="Procurar"></header>
    ${secs || `<p class="sm-l">Nada encontrado.</p>`}
    <footer class="sm-f">Títulos com links abertos (sem paywall). Passe o mouse num título para ler a descrição. Datas com “c.” são aproximadas. Guardian, New Yorker, Atlantic, NYT e sites do UOL ficaram de fora por bloqueio ou paywall.</footer></div>`;
}
$("#view-ensaios").addEventListener("click", ev => { const j = ev.target.closest("[data-jump]"); if (j) { ev.preventDefault(); document.getElementById("ax-"+j.dataset.jump)?.scrollIntoView({behavior:"smooth"}); } });
$("#view-ensaios").addEventListener("input", ev => { if (ev.target.id === "ens-q") { EF.q = ev.target.value; clearTimeout(EF._t); EF._t = setTimeout(() => { saveEF(); renderEnsaios(); const i = $("#ens-q"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 300); } });
