"""Score de saúde (0-100) e testes de padrões a partir do JSON de `extrair`.

O score é uma heurística para acompanhar você ao longo do tempo. Não é um
instrumento clínico validado: faixas e pesos são escolhas, editáveis abaixo.
Uso: python -m garmin_health.analisar DIR  (grava DIR/resultado.json)
"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

RNG = np.random.default_rng(42)

# (valores, notas) interpolados linearmente
FAIXAS = {
    "duracao_h": ([4.5, 6, 7, 9, 10.5], [0, 55, 100, 100, 60]),
    "irregularidade_min": ([30, 60, 90, 150], [100, 70, 40, 0]),
    "acordado_pct": ([3, 8, 15, 25], [100, 80, 40, 0]),
    "min_intensidade_sem": ([0, 75, 150, 300], [0, 45, 75, 100]),
    "forca_sem": ([0, 1, 2], [20, 65, 100]),
    "passos": ([2000, 5000, 8000], [10, 55, 100]),
    "vo2_rel": ([0.70, 0.85, 1.0], [20, 65, 100]),
    "fc_repouso": ([52, 60, 70, 85], [100, 85, 55, 10]),
    "hrv_rel": ([0.80, 0.90, 1.0, 1.1], [15, 45, 80, 100]),
    "estresse": ([22, 30, 40, 55], [100, 80, 50, 10]),
    "bb_carga": ([30, 50, 70], [20, 60, 100]),
}
PILARES = {  # peso no score, componentes
    "Sono": (30, ["duracao_h", "irregularidade_min", "acordado_pct"]),
    "Atividade": (30, ["min_intensidade_sem", "forca_sem", "passos"]),
    "Cardio": (25, ["vo2_rel", "fc_repouso", "hrv_rel"]),
    "Recuperação": (15, ["estresse", "bb_carga"]),
}


def ler(pasta, nome):
    return json.loads((pasta / f"{nome}.json").read_text())


def num(x):
    return np.nan if x is None or (isinstance(x, (int, float)) and x < 0) else x


def montar(pasta):
    """Tabela diária. A noite de sono fica na data em que você acordou."""
    dias = {}
    for bloco in ler(pasta, "diario"):
        for d in bloco["data"]:
            if not d.get("includesWellnessData"):
                continue
            hr, st, bb = d.get("heartRate", {}), d.get("stress", {}), d.get("bodyBattery", {})
            dias.setdefault(d["calendarDate"], {}).update(
                usou=1,
                passos=num(d.get("movement", {}).get("steps", {}).get("value")),
                fc_repouso=num(hr.get("restingValue")),
                estresse=num(st.get("avgLevel")),
                bb_carga=num(bb.get("chargedValue")),
                respiracao=num(d.get("respiration", {}).get("avgValue")),
            )
    for bloco in ler(pasta, "sono"):
        for n in bloco:
            fases = [n.get(k) or 0 for k in ("deepSleepSeconds", "lightSleepSeconds", "remSleepSeconds")]
            total, acordado = sum(fases), n.get("awakeSleepSeconds") or 0
            ini, fim = n.get("sleepStartTimestampLocal"), n.get("sleepEndTimestampLocal")
            if total < 3 * 3600 or not ini:
                continue
            h = lambda ms: (ms / 3.6e6) % 24
            dias.setdefault(n["calendarDate"], {}).update(
                duracao_h=total / 3600,
                acordado_pct=100 * acordado / (total + acordado),
                deitar_h=(h(ini) - 12) % 24 + 12,  # 25.0 = 1h da manhã
                meio_h=(h((ini + fim) / 2) + 12) % 24 - 12,
                nota_sono=((n.get("sleepScores") or {}).get("overall") or {}).get("value", np.nan),
            )
    for bloco in ler(pasta, "hrv"):
        for d in (bloco or {}).get("hrvSummaries", []):
            dias.setdefault(d["calendarDate"], {})["hrv"] = num(d.get("lastNightAvg"))
    vo2 = {}
    for bloco in ler(pasta, "vo2"):
        for r in bloco if isinstance(bloco, list) else bloco.get("data", []):
            for tipo in ("generic", "cycling"):
                v = r.get(tipo)
                if v and v.get("sport") != "WALKING":
                    vo2.setdefault(v["calendarDate"], []).append(v["vo2MaxPreciseValue"])
    for data, v in vo2.items():
        dias.setdefault(data, {})["vo2"] = max(v)

    df = pd.DataFrame.from_dict(dias, orient="index")
    df.index = pd.to_datetime(df.index)
    df = df.reindex(pd.date_range(df.index.min(), df.index.max()))

    ativ = pd.DataFrame([{
        "data": pd.Timestamp(a["startTimeLocal"][:10]),
        "tipo": a["activityType"]["typeKey"],
        "hora": int(a["startTimeLocal"][11:13]) + int(a["startTimeLocal"][14:16]) / 60,
        "min": (a.get("duration") or 0) / 60,
        "intensidade": (a.get("moderateIntensityMinutes") or 0) + 2 * (a.get("vigorousIntensityMinutes") or 0),
        "carga": a.get("activityTrainingLoad") or 0,
    } for a in ler(pasta, "atividades")])
    g = ativ.groupby("data")
    df["treino_min"] = g["min"].sum().reindex(df.index).fillna(0)
    df["intensidade"] = g["intensidade"].sum().reindex(df.index).fillna(0)
    df["carga"] = g["carga"].sum().reindex(df.index).fillna(0)
    df["forca"] = (ativ[ativ.tipo == "strength_training"].groupby("data").size()
                   .reindex(df.index).fillna(0))
    return df, ativ


def nota(nome, valor):
    return np.nan if pd.isna(valor) else float(np.interp(valor, *FAIXAS[nome]))


def score_mensal(df):
    vo2_melhor, hrv_base = df.vo2.quantile(0.95), df.hrv.median()
    vo2_recente = df.vo2.ffill(limit=120)
    meses = []
    for mes, m in df.groupby(df.index.to_period("M")):
        if len(m) < 14:
            continue
        usados = int(m.usou.notna().sum())
        media = lambda c: m[c].mean() if m[c].count() >= 7 else np.nan
        bruto = {
            "duracao_h": media("duracao_h"),
            "irregularidade_min": m.meio_h.std() * 60 if m.meio_h.count() >= 7 else np.nan,
            "acordado_pct": media("acordado_pct"),
            "min_intensidade_sem": m.intensidade.sum() / len(m) * 7,
            "forca_sem": m.forca.sum() / len(m) * 7,
            "passos": m.passos.median() if m.passos.count() >= 7 else np.nan,
            "vo2_rel": vo2_recente[m.index].mean() / vo2_melhor,
            "fc_repouso": media("fc_repouso"),
            "hrv_rel": media("hrv") / hrv_base,
            "estresse": media("estresse"),
            "bb_carga": media("bb_carga"),
        }
        pilares = {}
        for p, (_, comps) in PILARES.items():
            v = [nota(c, bruto[c]) for c in comps]
            v = [x for x in v if not np.isnan(x)]
            pilares[p] = round(float(np.mean(v)), 1) if v else None
        validos = [(PILARES[p][0], v) for p, v in pilares.items() if v is not None]
        total = sum(w * v for w, v in validos) / sum(w for w, _ in validos)
        meses.append({
            "mes": str(mes), "score": round(total, 1) if usados >= 20 else None,
            "pilares": pilares if usados >= 20 else dict.fromkeys(PILARES),
            "dias_com_relogio": usados, "hrv_ms": _r(media("hrv")),
            "fc": _r(media("fc_repouso")), "vo2": _r(m.vo2.mean()),
            "bruto": {k: None if pd.isna(v) else round(float(v), 2) for k, v in bruto.items()},
        })
    return meses


def _r(v):
    return None if pd.isna(v) else round(float(v), 1)


def permutacao(a, b, n=10000):
    obs = a.mean() - b.mean()
    tudo = np.concatenate([a, b])
    idx = RNG.random((n, len(tudo))).argsort(axis=1)
    p = tudo[idx]
    sim = p[:, :len(a)].mean(1) - p[:, len(a):].mean(1)
    return float(obs), float((np.sum(np.abs(sim) >= abs(obs)) + 1) / (n + 1))


def padroes(df, ativ):
    """Compara cada noite com a sua própria base de 28 dias (tira a tendência)."""
    metricas = {"hrv": "HRV (ms)", "fc_repouso": "FC de repouso (bpm)",
                "nota_sono": "Nota do sono", "duracao_h": "Horas de sono"}
    res = pd.DataFrame({m: df[m] - df[m].rolling(28, center=True, min_periods=10).median()
                        for m in metricas})
    testes = []

    def testar(grupo, pergunta, sel, ref, mets=metricas):
        for m in mets:
            a, b = res[m][sel].dropna().to_numpy(), res[m][ref].dropna().to_numpy()
            if len(a) >= 10 and len(b) >= 10:
                dif, p = permutacao(a, b)
                testes.append({"grupo": grupo, "pergunta": pergunta, "metrica": metricas[m],
                               "dif": round(dif, 2), "n": len(a), "n_ref": len(b), "p": p})

    # efeitos na noite seguinte (o treino do dia D aparece na linha D+1)
    ontem = lambda s: s.shift(1, fill_value=False).astype(bool)
    descanso = ontem((df.treino_min == 0) & df.usou.eq(1))
    for tipo, t in ativ.groupby("tipo"):
        if t.data.nunique() >= 12:
            testar("Treino → noite seguinte", tipo, ontem(df.index.to_series().isin(t.data)), descanso)
    tarde = df.index.to_series().isin(ativ[ativ.hora >= 18].data)
    cedo = df.index.to_series().isin(ativ[ativ.hora < 12].data) & ~tarde
    testar("Horário do treino", "depois das 18h vs. de manhã", ontem(tarde), ontem(cedo))
    pesado = df.carga > df.carga[df.carga > 0].quantile(0.75)
    testar("Ressaca de 2 dias", "2 noites após treino pesado", pesado.shift(2, fill_value=False).astype(bool),
           descanso.shift(1, fill_value=False).astype(bool))

    # hábitos de sono
    med = df.deitar_h.median()
    testar("Hora de deitar", "1h+ mais tarde que o seu normal", df.deitar_h >= med + 1,
           (df.deitar_h - med).abs() <= 0.5)
    testar("Hora de deitar", "1h+ mais cedo que o seu normal", df.deitar_h <= med - 1,
           (df.deitar_h - med).abs() <= 0.5)
    irregular = (df.meio_h - df.meio_h.rolling(14, min_periods=7).median()).abs()
    testar("Regularidade", "noite 1h+ fora do ritmo (a própria noite)", irregular >= 1, irregular <= 0.5,
           ["hrv", "fc_repouso", "nota_sono"])
    anterior = irregular.shift(1)
    testar("Regularidade", "noite seguinte a uma fora do ritmo", anterior >= 1, anterior <= 0.5)
    for i, nome in [(5, "noite de sexta"), (6, "noite de sábado"), (0, "noite de domingo")]:
        dia = pd.Series(df.index.day_of_week == i, index=df.index)
        outros = pd.Series(df.index.day_of_week.isin([1, 2, 3, 4]), index=df.index)
        testar("Dia da semana", nome, dia, outros)

    # correção de Benjamini-Hochberg para múltiplos testes
    ordem = sorted(range(len(testes)), key=lambda i: testes[i]["p"])
    q = 1.0
    for posto, i in reversed(list(enumerate(ordem, 1))):
        q = min(q, testes[i]["p"] * len(testes) / posto)
        testes[i]["q"] = round(q, 4)
    return testes, float(med)


def contraste_fases(df):
    """Semanas com muito treino contra semanas quase paradas (observacional)."""
    sem = df.resample("W").agg({"treino_min": "sum", "usou": "count", "fc_repouso": "mean",
                                "hrv": "mean", "duracao_h": "mean", "estresse": "mean",
                                "nota_sono": "mean", "bb_carga": "mean", "passos": "median"})
    sem = sem[sem.usou >= 4]
    alto, baixo = sem[sem.treino_min >= 240], sem[sem.treino_min <= 60]
    cols = [c for c in sem.columns if c not in ("treino_min", "usou")]
    return {"n_alto": len(alto), "n_baixo": len(baixo),
            "alto": alto[cols].mean().round(2).to_dict(),
            "baixo": baixo[cols].mean().round(2).to_dict()}


def alertas(df):
    """Dias em que FC de repouso E respiração subiram juntas (possível doença/sobrecarga)."""
    base = df[["fc_repouso", "respiracao", "hrv"]].shift(1).rolling(28, min_periods=14).median()
    d = df[["fc_repouso", "respiracao", "hrv"]] - base
    marca = (d.fc_repouso >= 4) & (d.respiracao >= 1)
    episodios = []
    for data in df.index[marca]:
        if episodios and (data - episodios[-1][1]).days <= 2:
            episodios[-1][1] = data
        else:
            episodios.append([data, data])
    return [{"de": str(a.date()), "ate": str(b.date()),
             "fc": round(float(d.fc_repouso[a:b].max()), 1),
             "resp": round(float(d.respiracao[a:b].max()), 1),
             "hrv": None if d.hrv[a:b].isna().all() else round(float(d.hrv[a:b].min()), 1)}
            for a, b in episodios]


def main():
    pasta = Path(sys.argv[1])
    df, ativ = montar(pasta)
    testes, deitar = padroes(df, ativ)
    saida = {"de": str(df.index.min().date()), "ate": str(df.index.max().date()),
             "dias": int(df.usou.count()), "atividades": len(ativ),
             "deitar_mediano": deitar, "meses": score_mensal(df), "testes": testes,
             "fases": contraste_fases(df), "alertas": alertas(df)}
    (pasta / "resultado.json").write_text(json.dumps(saida, ensure_ascii=False))


if __name__ == "__main__":
    main()
