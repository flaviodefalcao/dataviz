# Score de saúde com dados do Garmin

Baixa o histórico pela Personal API da Garmin (somente leitura), calcula um score
mensal em 4 pilares (sono, atividade, cardio, recuperação) e testa padrões.

```bash
pip install -r garmin_health/requirements.txt          # Python 3.12+
export GARMIN_PERSONAL_API_KEY=...                     # nunca no repositório
python -m garmin_health.extrair --dias 730 --saida ~/garmin-dados
python -m garmin_health.analisar ~/garmin-dados
python -m garmin_health.relatorio ~/garmin-dados/resultado.json ~/garmin-dados/score.html
python -m garmin_health.painel ~/garmin-dados ~/garmin-dados/painel.html  # pede perfil.json e exames.json
```

Dados de saúde ficam fora do repositório. O score é uma heurística pessoal, não um
instrumento clínico; faixas e pesos estão no topo de `analisar.py`.
