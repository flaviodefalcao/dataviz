"""Gera um HTML local a partir de resultado.json.

Uso: python -m garmin_health.relatorio DIR/resultado.json saida.html
"""
import json
import sys
from html import escape
from pathlib import Path

CSS = """
:root{--fundo:#fcfcfb;--tinta:#0b0b0b;--fraca:#5f5e59;--grade:#e4e3de;--serie:#2a78d6}
@media (prefers-color-scheme:dark){:root{--fundo:#1a1a19;--tinta:#fff;--fraca:#c3c2b7;--grade:#383835;--serie:#3987e5}}
body{background:var(--fundo);color:var(--tinta);font:15px/1.5 system-ui,sans-serif;max-width:760px;margin:0 auto;padding:20px}
h2{margin-top:36px;font-size:18px} .nota{color:var(--fraca);font-size:13px}
.hero{font-size:56px;font-weight:600;line-height:1}
svg{width:100%;height:auto} text{fill:var(--fraca);font-size:11px}
.grade{stroke:var(--grade)} .linha{stroke:var(--serie);stroke-width:2;fill:none}
.ponto{fill:var(--serie);stroke:var(--fundo);stroke-width:2}
.rolagem{overflow-x:auto} table{border-collapse:collapse;width:100%;font-size:13px}
td,th{border-bottom:1px solid var(--grade);padding:5px 8px;text-align:left;font-variant-numeric:tabular-nums}
"""


def grafico(titulo, meses, valores, unidade="", piso=None, teto=None):
    v = [x for x in valores if x is not None]
    if not v:
        return ""
    lo = min(v) - 3 if piso is None else piso
    hi = max(v) + 3 if teto is None else teto
    W, H, E, D, T, B = 720, 190, 34, 40, 10, 24
    X = lambda i: E + i * (W - E - D) / max(1, len(meses) - 1)
    Y = lambda y: T + (hi - y) * (H - T - B) / (hi - lo)
    out = [f'<h2>{escape(titulo)}</h2><svg viewBox="0 0 {W} {H}" role="img" aria-label="{escape(titulo)}">']
    for k in range(4):
        y = lo + k * (hi - lo) / 3
        out.append(f'<line class="grade" x1="{E}" x2="{W-D}" y1="{Y(y)}" y2="{Y(y)}"/>'
                   f'<text x="0" y="{Y(y)+4}">{y:.0f}</text>')
    for i, m in enumerate(meses):
        if i % 4 == 0:
            out.append(f'<text x="{X(i)}" y="{H-6}" text-anchor="middle">{m[5:]}/{m[2:4]}</text>')
    trecho = []
    for i, y in enumerate(valores + [None]):  # meses sem dado quebram a linha
        if y is None:
            if len(trecho) > 1:
                out.append(f'<polyline class="linha" points="{" ".join(trecho)}"/>')
            trecho = []
        else:
            trecho.append(f"{X(i):.1f},{Y(y):.1f}")
    for i, y in enumerate(valores):
        if y is not None:
            out.append(f'<circle class="ponto" cx="{X(i)}" cy="{Y(y)}" r="5">'
                       f'<title>{meses[i]}: {y:g} {unidade}</title></circle>')
    i = max(i for i, y in enumerate(valores) if y is not None)
    out.append(f'<text x="{X(i)+8}" y="{Y(valores[i])+4}">{valores[i]:.0f}</text></svg>')
    return "".join(out)


def tabela(cab, linhas):
    tr = lambda c, tag: "<tr>" + "".join(f"<{tag}>{escape('–' if x is None else str(x))}</{tag}>" for x in c) + "</tr>"
    return f'<div class="rolagem"><table>{tr(cab, "th")}{"".join(tr(l, "td") for l in linhas)}</table></div>'


def secao_exames(arquivo):
    """Tabela de exames e nota cardiometabólica por coleta (dados em exames.json)."""
    if not arquivo.exists():
        return ""
    e = json.loads(arquivo.read_text())
    datas = [f"{d[8:]}/{d[5:7]}/{d[2:4]}" for d in e["datas"]]
    notas = []
    for i in range(len(datas)):
        v = [nota_exame(m, i) for m in e["marcadores"] if m["faixa"] and m["valores"][i] is not None]
        notas.append(f"{sum(v) / len(v):.0f} ({len(v)})" if v else None)
    linhas = [["Nota cardiometabólica (nº de marcadores)", "0–100", *notas]]
    linhas += [[f'{m["nome"]} ({m["un"]})', m["ref"], *m["valores"]] for m in e["marcadores"]]
    return ('<h2>Exames de sangue</h2><p class="nota">A nota usa LDL, HDL, triglicérides, ApoB e HbA1c, '
            "quando disponíveis. Não é um cálculo de risco médico. Laboratórios e referências diferem entre coletas.</p>"
            + tabela(["Marcador", "Referência", *datas], linhas))


def nota_exame(m, i):
    xs, ys = m["faixa"]
    x = m["valores"][i]
    if x <= xs[0]:
        return ys[0]
    for (a, b), (ya, yb) in zip(zip(xs, xs[1:]), zip(ys, ys[1:])):
        if x <= b:
            return ya + (yb - ya) * (x - a) / (b - a)
    return ys[-1]


def main():
    r = json.loads(Path(sys.argv[1]).read_text())
    M = r["meses"]
    meses = [m["mes"] for m in M]
    ultimo = [m for m in M if m["score"] is not None][-1]
    h = ['<!doctype html><html lang="pt-br"><meta charset="utf-8">'
         '<meta name="viewport" content="width=device-width,initial-scale=1">'
         f"<title>Meu score de saúde</title><style>{CSS}</style>",
         f'<h1>Score de saúde</h1><div class="hero">{ultimo["score"]:.0f}<span class="nota"> / 100 em {ultimo["mes"]}</span></div>',
         f'<p class="nota">{r["de"]} a {r["ate"]} · {r["dias"]} dias com relógio · {r["atividades"]} atividades. '
         "Heurística pessoal, não validada clinicamente. Meses com menos de 20 dias de uso ficam sem score.</p>",
         grafico("Score mensal", meses, [m["score"] for m in M], "", 0, 100)]
    for p in ultimo["pilares"]:
        h.append(grafico(f"Pilar: {p}", meses, [m["pilares"][p] for m in M], "", 0, 100))
    h.append(grafico("HRV noturna (ms)", meses, [m["hrv_ms"] for m in M], "ms"))
    h.append(grafico("FC de repouso (bpm)", meses, [m["fc"] for m in M], "bpm"))
    h.append(grafico("VO2 máx estimado (corrida/bike)", meses, [m["vo2"] for m in M]))
    f = r["fases"]
    nomes = {"fc_repouso": "FC de repouso", "hrv": "HRV", "duracao_h": "Horas de sono",
             "estresse": "Estresse", "nota_sono": "Nota do sono", "bb_carga": "Recarga Body Battery", "passos": "Passos"}
    h.append("<h2>Semanas treinando 4h+ vs. 1h ou menos</h2>")
    h.append(tabela(["Métrica", f'4h+ ({f["n_alto"]} sem.)', f'≤1h ({f["n_baixo"]} sem.)'],
                    [[nomes[k], f["alto"][k], f["baixo"][k]] for k in nomes]))
    h.append('<p class="nota">Observacional: doença, rotina ou viagem podem causar as duas coisas.</p>')
    h.append(f'<h2>Padrões testados ({len(r["testes"])})</h2><p class="nota">Diferença contra a sua base de 28 dias. '
             "q é o p-valor corrigido para múltiplos testes: abaixo de 0,05 é sinal firme; 0,05 a 0,10, pista.</p>")
    h.append(tabela(["Grupo", "Condição", "Métrica", "Diferença", "Noites", "q"],
                    [[t["grupo"], t["pergunta"], t["metrica"], f'{t["dif"]:+}', f'{t["n"]} vs {t["n_ref"]}', t["q"]]
                     for t in sorted(r["testes"], key=lambda t: t["q"])]))
    h.append("<h2>Alertas: FC de repouso e respiração subindo juntas</h2>")
    h.append(tabela(["De", "Até", "FC (bpm)", "Respiração", "HRV (ms)"],
                    [[a["de"], a["ate"], f'+{a["fc"]}', f'+{a["resp"]}', a["hrv"]] for a in r["alertas"]]))
    h.append("<h2>Score por mês (tabela)</h2>")
    h.append(tabela(["Mês", "Score", *ultimo["pilares"], "Dias"],
                    [[m["mes"], m["score"], *m["pilares"].values(), m["dias_com_relogio"]] for m in M]))
    h.append(secao_exames(Path(sys.argv[1]).with_name("exames.json")))
    Path(sys.argv[2]).write_text("".join(h))


if __name__ == "__main__":
    main()
