"""Painel HTML local: scores, plano de ação e gráficos.

Uso: python -m garmin_health.painel DIR saida.html
DIR contém o JSON de `extrair`, resultado.json, exames.json e perfil.json
(dados pessoais: medicamentos, ações, percepção; nunca vai para o repositório).
"""
import json
import sys
from html import escape
from pathlib import Path

import pandas as pd

from .analisar import montar
from .relatorio import CSS, secao_exames, tabela

GRUPOS = {"Força": {"strength_training"},
          "Cardio": {"running", "treadmill_running", "indoor_cycling", "cycling", "lap_swimming",
                     "open_water_swimming", "walking", "elliptical", "stair_climbing", "indoor_rowing",
                     "hiit", "boxing", "pickleball", "paddelball", "multi_sport"},
          "Mobilidade": {"yoga", "pilates"}, "Outros": set()}
CSS_EXTRA = """
:root{--s2:#f47230;--s3:#00b894;--s4:#f2a600;--critico:#c22f2f;--cartao:#f3f2ee;--evento:#8a8981}
@media (prefers-color-scheme:dark){:root{--s2:#e76624;--s3:#00a888;--s4:#d28e05;--critico:#ff7b7b;--cartao:#252524}}
body{max-width:820px} nav a{margin-right:12px;color:var(--serie)}
.cartoes{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px}
.cartao{background:var(--cartao);border-radius:10px;padding:12px} .cartao b{font-size:30px;display:block}
.alerta{border:2px solid var(--critico);border-radius:10px;padding:4px 16px;margin:16px 0}
.acao{background:var(--cartao);border-radius:10px;padding:12px;margin:10px 0}
.trilho{height:10px;border-radius:5px;background:var(--grade)} .trilho i{display:block;height:10px;border-radius:5px;background:var(--serie)}
.evento{stroke:var(--evento);stroke-dasharray:3 3} .meta{stroke:var(--tinta);stroke-width:1;stroke-dasharray:6 4}
.legenda span{margin-right:14px} .legenda i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:5px}
"""
W, H, E, D, T, B = 760, 200, 36, 44, 18, 24


def linha(titulo, serie, unidade="", nota="", meta=None, eventos=(), piso=None, teto=None, casas=0):
    """Linha mensal. `serie` é uma Series indexada por Period mensal; NaN quebra a linha."""
    v = serie.dropna()
    if v.empty:
        return ""
    extra = [meta] if meta is not None else []
    lo = piso if piso is not None else min([v.min(), *extra]) * 0.95
    hi = teto if teto is not None else max([v.max(), *extra]) * 1.05
    meses = list(serie.index)
    X = lambda i: E + i * (W - E - D) / max(1, len(meses) - 1)
    Y = lambda y: T + (hi - y) * (H - T - B) / (hi - lo)
    s = [f'<h3>{escape(titulo)}</h3><p class="nota">{escape(nota)}</p>'
         f'<svg viewBox="0 0 {W} {H}" role="img" aria-label="{escape(titulo)}">']
    for k in range(4):
        y = lo + k * (hi - lo) / 3
        s.append(f'<line class="grade" x1="{E}" x2="{W-D}" y1="{Y(y)}" y2="{Y(y)}"/><text x="0" y="{Y(y)+4}">{y:.0f}</text>')
    for mes, rotulo in eventos:
        if pd.Period(mes, "M") in meses:
            x = X(meses.index(pd.Period(mes, "M")))
            s.append(f'<line class="evento" x1="{x}" x2="{x}" y1="{T}" y2="{H-B}"/><text x="{x+3}" y="10">{escape(rotulo)}</text>')
    if meta is not None:
        s.append(f'<line class="meta" x1="{E}" x2="{W-D}" y1="{Y(meta)}" y2="{Y(meta)}"/><text x="{W-D+4}" y="{Y(meta)+4}">meta</text>')
    trecho = []
    for i, y in enumerate([*serie, float("nan")]):
        if pd.isna(y):
            if len(trecho) > 1:
                s.append(f'<polyline class="linha" points="{" ".join(trecho)}"/>')
            trecho = []
        else:
            trecho.append(f"{X(i):.1f},{Y(y):.1f}")
    for i, (m, y) in enumerate(serie.items()):
        if i % 4 == 0:
            s.append(f'<text x="{X(i)}" y="{H-6}" text-anchor="middle">{m.month:02d}/{m.year % 100}</text>')
        if not pd.isna(y):
            s.append(f'<circle class="ponto" cx="{X(i)}" cy="{Y(y)}" r="4"><title>{m}: {y:.{casas}f} {unidade}</title></circle>')
    i = meses.index(v.index[-1])
    s.append(f'<text x="{X(i)}" y="{Y(v.iloc[-1])-9}" text-anchor="middle">{v.iloc[-1]:.{casas}f}</text></svg>')
    return "".join(s)


def empilhado(titulo, tab, nota):
    """Barras empilhadas mensais (horas por tipo de treino)."""
    cores = ["var(--serie)", "var(--s2)", "var(--s3)", "var(--s4)"]
    hi = tab.sum(axis=1).max() * 1.05
    passo = (W - E - 4) / len(tab)
    Y = lambda y: T + (hi - y) * (H - T - B) / hi
    s = [f'<h3>{escape(titulo)}</h3><p class="nota">{escape(nota)}</p><p class="legenda">']
    s += [f'<span><i style="background:{c}"></i>{g}</span>' for g, c in zip(tab.columns, cores)]
    s.append(f'</p><svg viewBox="0 0 {W} {H}" role="img" aria-label="{escape(titulo)}">')
    for k in range(4):
        y = k * hi / 3
        s.append(f'<line class="grade" x1="{E}" x2="{W}" y1="{Y(y)}" y2="{Y(y)}"/><text x="0" y="{Y(y)+4}">{y:.0f}h</text>')
    for i, (m, l) in enumerate(tab.iterrows()):
        x, base = E + i * passo + 2, 0
        for (g, v), c in zip(l.items(), cores):
            if v > 0:
                alt = max(1, Y(base) - Y(base + v) - 2)
                s.append(f'<rect x="{x:.1f}" y="{Y(base+v):.1f}" width="{passo-4:.1f}" height="{alt:.1f}" rx="2" style="fill:{c}">'
                         f"<title>{m} {g}: {v:.1f} h</title></rect>")
                base += v
        if i % 4 == 0:
            s.append(f'<text x="{x}" y="{H-6}">{m.month:02d}/{m.year % 100}</text>')
    return "".join(s) + "</svg>"


def acao(a):
    pct = min(100, 100 * a["atual"] / a["meta"]) if a.get("meta") else None
    barra = "" if pct is None else (
        f'<div class="trilho"><i style="width:{pct:.0f}%"></i></div>'
        f'<p class="nota">Hoje: {a["atual"]:g} {a["un"]} · Meta: {a["meta"]:g} {a["un"]}</p>')
    return (f'<div class="acao"><p><b>{escape(a["quando"])} — {escape(a["titulo"])}</b></p>{barra}'
            f'<p>{escape(a["como"])}</p><p class="nota">Como medir: {escape(a["medir"])}</p></div>')


def main():
    pasta = Path(sys.argv[1])
    ler = lambda n: json.loads((pasta / n).read_text())
    P, R = ler("perfil.json"), ler("resultado.json")
    df, ativ = montar(pasta)

    sono = pd.DataFrame([{
        "d": pd.Timestamp(n["calendarDate"]), "spo2_min": n.get("lowestSpO2Value"),
        "profundo": n.get("deepSleepSeconds"), "rem": n.get("remSleepSeconds"), "leve": n.get("lightSleepSeconds"),
    } for b in ler("sono.json") for n in b]).dropna(subset=["leve"]).set_index("d").astype(float)
    total = sono[["profundo", "rem", "leve"]].sum(axis=1)
    sono = sono[total > 3 * 3600]
    total = total[sono.index]
    df["spo2_min"] = sono.spo2_min.reindex(df.index)
    df["baixa"] = (df.spo2_min < 85).where(df.spo2_min.notna()).astype(float) * 100
    df["profundo_pct"] = (100 * sono.profundo / total).reindex(df.index)
    df["rem_pct"] = (100 * sono.rem / total).reindex(df.index)

    por_mes = df.groupby(df.index.to_period("M"))
    meses = pd.period_range(df.index.min(), df.index.max(), freq="M")
    # meses com poucos dias ficam em branco
    M = lambda c, f="mean", n=10: por_mes[c].agg(f).where(por_mes[c].count() >= n).reindex(meses)
    scores = pd.Series({pd.Period(m["mes"], "M"): m["score"] for m in R["meses"]}, dtype=float).reindex(meses)
    pilar = lambda p: pd.Series({pd.Period(m["mes"], "M"): m["pilares"][p] for m in R["meses"]}, dtype=float).reindex(meses)
    grupo = lambda t: next((g for g, tipos in GRUPOS.items() if t in tipos), "Outros")
    ativ["grupo"] = ativ.tipo.map(grupo)
    horas = (ativ.groupby([ativ.data.dt.to_period("M"), "grupo"])["min"].sum().unstack()
             .reindex(index=meses, columns=list(GRUPOS)).fillna(0) / 60)
    ev = [tuple(e) for e in P["eventos"]]

    h = ['<!doctype html><html lang="pt-br"><meta charset="utf-8">'
         '<meta name="viewport" content="width=device-width,initial-scale=1">'
         f"<title>Meu painel de saúde</title><style>{CSS}{CSS_EXTRA}</style>",
         f'<h1>Meu painel de saúde</h1><p class="nota">{escape(P["subtitulo"])}</p>',
         '<nav><a href="#acao">Plano de ação</a><a href="#sono">Sono</a><a href="#coracao">Coração</a>'
         '<a href="#treino">Treino</a><a href="#corpo">Corpo e exames</a><a href="#padroes">Padrões</a></nav>',
         '<div class="alerta"><h2>Antes de tudo</h2>' + "".join(f"<p>{escape(t)}</p>" for t in P["alerta"]) + "</div>",
         '<div class="cartoes">' + "".join(
             f'<div class="cartao">{escape(c[0])}<b>{escape(c[1])}</b><span class="nota">{escape(c[2])}</span></div>'
             for c in P["cartoes"]) + "</div>",
         '<h2 id="acao">Plano de ação</h2>', *[acao(a) for a in P["acoes"]],
         "<h3>Sua semana proposta</h3>", tabela(["Dia", "O que fazer", "Cardio (min)"], P["semana"]),
         "<h3>Subida do cardio, sem pular etapas</h3>", tabela(["Semanas", "Cardio por semana", "Só avance se"], P["rampa"]),
         '<h2 id="sono">Sono e respiração</h2>',
         linha("Menor SpO2 da noite (média do mês, %)", M("spo2_min", n=8), "%", "Sensor de pulso, impreciso. Mais alto é melhor.", eventos=ev),
         linha("Noites com SpO2 abaixo de 85% (% das noites)", M("baixa", n=8), "%", "Mais baixo é melhor.", eventos=ev, piso=0, teto=100),
         linha("Horas de sono", M("duracao_h"), "h", "", meta=7.5, eventos=ev, casas=1),
         linha("Sono profundo (% da noite)", M("profundo_pct"), "%", "Estimativa do relógio.", eventos=ev),
         linha("Sono REM (% da noite)", M("rem_pct"), "%", "Estimativa do relógio.", eventos=ev),
         linha("Variação do horário do sono (min)", por_mes.meio_h.std().mul(60).where(por_mes.meio_h.count() >= 10).reindex(meses),
               "min", "Desvio do meio do sono. Mais baixo é melhor.", meta=45, eventos=ev, piso=0),
         '<h2 id="coracao">Coração e recuperação</h2>',
         linha("HRV noturna (ms)", M("hrv"), "ms", "Compare com você mesmo.", eventos=ev),
         linha("FC de repouso (bpm)", M("fc_repouso"), "bpm", "Mais baixo costuma indicar melhor condicionamento.", eventos=ev),
         linha("VO2 máx estimado", M("vo2", "max", 1), "", "Só corrida e bike; sem estimativa recente.", eventos=ev),
         linha("Estresse médio", M("estresse"), "", "", eventos=ev),
         linha("Recarga da Body Battery", M("bb_carga"), "", "", eventos=ev),
         '<h2 id="treino">Treino e movimento</h2>',
         empilhado("Horas de treino por mês", horas, "Atividades registradas no relógio."),
         linha("Passos por dia (mediana)", M("passos", "median"), "", "", meta=8000, eventos=ev, piso=0),
         "<h3>Horas por mês (tabela)</h3>",
         tabela(["Mês", *horas.columns], [[str(m), *[f"{x:.1f}" for x in l]] for m, l in horas.iloc[::-1].head(12).iterrows()]),
         "<h2>Score do relógio e pilares</h2>",
         linha("Score mensal", scores, "", "0 a 100. Heurística pessoal.", eventos=ev, piso=0, teto=100)]
    h += [linha(f"Pilar: {p}", pilar(p), "", "", eventos=ev, piso=0, teto=100) for p in ("Sono", "Atividade", "Cardio", "Recuperação")]
    h += ['<h2 id="corpo">Corpo e exames</h2><p class="nota">' + escape(P["bio_nota"]) + "</p>",
          '<div class="cartoes">' + "".join(f'<div class="cartao">{escape(n)}<b>{escape(v)}</b></div>' for n, v in P["bio"]) + "</div>",
          "<h3>Como você se sente (0 a 10, mais é melhor)</h3>",
          "".join(f'<p>{escape(n)}: {v:g}</p><div class="trilho"><i style="width:{v*10:.0f}%"></i></div>' for n, v in P["percepcao"]),
          secao_exames(pasta / "exames.json"),
          "<h3>Medicamentos informados</h3>", tabela(["Item", "Desde", "Pode afetar"], P["medicamentos"]),
          '<h2 id="padroes">Padrões nos seus dados</h2><p class="nota">Diferença contra a sua base de 28 dias. Só os sinais '
          "com q abaixo de 0,10. Associação não é causa, e os remédios podem interferir.</p>",
          tabela(["Condição", "Métrica", "Diferença", "Noites"],
                 [[t["pergunta"], t["metrica"], f'{t["dif"]:+}', t["n"]] for t in sorted(R["testes"], key=lambda t: t["q"]) if t["q"] < 0.10]),
          '<p class="nota">Este painel não é diagnóstico nem substitui consulta médica.</p>']
    Path(sys.argv[2]).write_text("".join(h))


if __name__ == "__main__":
    main()
