"""Baixa o histórico do Garmin (Personal API, somente leitura) para JSON local.

Uso: python -m garmin_health.extrair --dias 730 --saida DIR
A chave vem de GARMIN_PERSONAL_API_KEY ou de ~/.config/garmin/.
Os dados são de saúde: a pasta de saída deve ficar fora do repositório.
"""
import argparse
import json
import os
import re
import time
from datetime import date, timedelta
from pathlib import Path

from garmin_personal_api import (GarminPersonalApiClient, PersonalApiAuthenticator,
                                 resolve_api_key)
from garmin_personal_api.errors import HttpError

BLOCO = 28  # dias por chamada

SERIES = {
    "diario": "get_daily_summaries",
    "sono": "get_daily_sleep_summaries",
    "hrv": "get_daily_hrv_summaries",
    "estresse": "get_daily_stress",
    "vo2": "get_daily_vo2_max",
    "peso": "get_weight_measurements",
}


def chamar(funcao, *args, **kwargs):
    """Repete a chamada quando a API responde 429 (limite de chamadas)."""
    for _ in range(10):
        try:
            return funcao(*args, **kwargs)
        except HttpError as e:
            if e.status_code != 429:
                raise
            m = re.search(r'"retryInSeconds":\s*(\d+)', str(e))
            time.sleep(int(m.group(1)) + 1 if m else 60)
    return funcao(*args, **kwargs)


def blocos(inicio: date, fim: date):
    while inicio <= fim:
        ate = min(inicio + timedelta(days=BLOCO - 1), fim)
        yield inicio, ate
        inicio = ate + timedelta(days=1)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--dias", type=int, default=730)
    ap.add_argument("--saida", type=Path, required=True)
    args = ap.parse_args()
    os.umask(0o077)
    args.saida.mkdir(parents=True, exist_ok=True)
    fim = date.today()
    inicio = fim - timedelta(days=args.dias - 1)

    with PersonalApiAuthenticator() as auth:
        token = auth.obtain_token(resolve_api_key())
    with GarminPersonalApiClient(token.access_token) as cli:
        for nome, metodo in SERIES.items():
            respostas, erros = [], []
            for de, ate in blocos(inicio, fim):
                try:
                    respostas.append(chamar(getattr(cli, metodo), de, ate))
                except Exception as e:  # um bloco sem dados não derruba o resto
                    erros.append(f"{de}: {type(e).__name__} {str(e)[:150]}")
                time.sleep(0.2)
            (args.saida / f"{nome}.json").write_text(json.dumps(respostas))
            print(nome, "blocos:", len(respostas), "erros:", len(erros), erros[:2])

        atividades, pos = [], 0
        while True:
            r = chamar(cli.search_activities, start=pos, limit=100, start_date=inicio, end_date=fim)
            lote = r if isinstance(r, list) else r.get("data", [])
            atividades += lote
            if len(lote) < 100:
                break
            pos += 100
        (args.saida / "atividades.json").write_text(json.dumps(atividades))
        print("atividades:", len(atividades))


if __name__ == "__main__":
    main()
