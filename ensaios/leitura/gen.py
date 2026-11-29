import json
D=lambda f: json.dumps(json.load(open(f)),ensure_ascii=False).replace('<','\\u003c')
html=f'''<title>Leituras</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Literata:ital,opsz,wght@0,7..72,400;0,7..72,600;1,7..72,400&family=Instrument+Sans:wght@400;600&family=JetBrains+Mono:wght@400&display=swap">
<style>{open('app.css').read()}</style>
<div class="app"><aside class="side"><div class="brand">Leituras</div><nav class="nav" id="nav"></nav><p class="sync" id="sync">Conectando…</p></aside>
<div class="main"><header class="top"><h1 id="ttl"></h1><button class="tbtn" id="bulk" hidden>Baixar textos desta lista</button><input type="search" id="search" placeholder="Buscar" aria-label="Buscar"></header><div class="list" id="list"></div></div></div>
<nav class="bnav" id="bnav"></nav>
<div id="rd" hidden role="dialog" aria-modal="true" aria-label="Leitor">
 <div class="rbar"><button class="ic" id="r-close" aria-label="Voltar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 18l-6-6 6-6"/></svg></button><span class="sp"></span>
  <button class="ic" id="r-pl" aria-label="Ouvir"></button>
  <button class="ic" id="r-aa" aria-label="Aparência"><b style="font:600 15px var(--serif)">Aa</b></button>
  <button class="ic" id="r-lk" aria-label="Favoritar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg></button>
  <button class="ic" id="r-a" aria-label="Arquivar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10h14V9M10 13h4"/></svg></button>
  <a class="ic" id="r-orig" target="_blank" rel="noopener" aria-label="Abrir original"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 4h6v6M20 4l-9 9M18 14v5H5V6h5"/></svg></a>
  <div class="rprog" id="rprog"></div>
  <div class="pop" id="pop" hidden>
   <label>Tema</label><div class="row"><button data-rs="t:claro"><i class="sw" style="background:#fff"></i>Claro</button><button data-rs="t:sepia"><i class="sw" style="background:#f7f0e1"></i>Sépia</button><button data-rs="t:cinza"><i class="sw" style="background:#4a4b4f"></i>Cinza</button><button data-rs="t:escuro"><i class="sw" style="background:#121214"></i>Escuro</button></div>
   <label>Fonte</label><div class="row"><button data-rs="f:serif" style="font-family:var(--serif)">Serifa</button><button data-rs="f:sans">Sem serifa</button></div>
   <label>Tamanho</label><div class="row"><button id="fsm">A−</button><button disabled id="fsv" style="border:0">19 px</button><button id="fsp">A+</button></div>
   <label>Entrelinha</label><div class="row"><button data-rs="lh:1.5">Justa</button><button data-rs="lh:1.7">Normal</button><button data-rs="lh:1.9">Ampla</button></div>
   <label>Margens</label><div class="row"><button data-rs="w:560">Estreita</button><button data-rs="w:640">Normal</button><button data-rs="w:760">Larga</button></div>
  </div></div>
 <div id="rs"><article class="ra" id="ra"></article></div></div>
<div id="player" hidden></div><div id="vmenu" hidden></div>
<div id="selbar" hidden><button id="s-hl">Grifar</button><button id="s-nt">Grifar e anotar</button></div>
<div id="hnote" hidden><textarea id="hn-t" placeholder="Sua nota sobre este trecho"></textarea><div class="row"><button class="del" id="hn-del">Apagar grifo</button><button id="hn-save">Salvar</button></div></div>
<script type="application/json" id="ens-data">{D('../ensaios.json')}</script>
<script type="application/json" id="cur-data">{D('../cursos.json')}</script>
<script type="application/json" id="tr-data">{D('../trilhas.json')}</script>
<script>{open('app.js').read().replace('</','<\\/')}</script>'''
open('leituras.html','w').write(html)
