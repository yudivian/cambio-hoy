#!/usr/bin/env python3
"""Genera un /api/data de prueba a partir de los fixtures reales descargados."""
import json, re, os, time
from datetime import datetime, timezone, timedelta
BASE = os.path.dirname(os.path.abspath(__file__))
FX = os.path.join(BASE, 'fixtures')
import zoneinfo
HAV = zoneinfo.ZoneInfo('America/Havana')
today = datetime(2026, 12, 14, 14, 40, tzinfo=HAV)
today_s = today.date().isoformat()

# Página de El Toque: JSON-LD
html = open(os.path.join(FX, 'eltoque_page.html'), encoding='utf-8').read()
page = None
for block in re.findall(r'<script[^>]*type=["\']application/ld\+json["\'][^>]*>(.*?)</script>', html, flags=re.S):
    try:
        o = json.loads(block.strip())
    except Exception:
        continue
    if o.get('@type') == 'Dataset':
        vals = {v['name']: v['value'] for v in o.get('variableMeasured', [])}
        if 'USD/CUP' in vals and 'EUR/CUP' in vals:
            dm = datetime.fromisoformat(o['dateModified'].replace('Z', '+00:00')).astimezone(HAV)
            page = {'usd': vals['USD/CUP'], 'eur': vals['EUR/CUP'], 'date': dm.date().isoformat()}
            break
assert page, 'no page dataset'

et = {'USD': {}, 'EUR': {}}
def load_chart(fname, cur):
    d = json.load(open(os.path.join(FX, fname)))
    for r in d['statistics']:
        if r['fecha'] < today_s:
            et[cur][r['fecha']] = {'d': r['fecha'], 'v': float(r['median']), 'n': r.get('count_values'), 's': 'chart'}
# página manda en su fecha
et['USD'][page['date']] = {'d': page['date'], 'v': float(page['usd']), 'n': None, 's': 'page'}
et['EUR'][page['date']] = {'d': page['date'], 'v': float(page['eur']), 'n': None, 's': 'page'}
for cur, fname, code in [('USD', 'eltoque_chart_usd.json', 'USD'), ('EUR', 'eltoque_chart_eur.json', 'ECU')]:
    d = json.load(open(os.path.join(FX, fname)))
    for r in d['statistics']:
        if r['fecha'] == page['date']:
            et[cur][page['date']]['n'] = r.get('count_values')
        if r['fecha'] < today_s and r['fecha'] not in et[cur]:
            et[cur][r['fecha']] = {'d': r['fecha'], 'v': float(r['median']), 'n': r.get('count_values'), 's': 'chart'}

bcc = {'USD': [], 'EUR': []}
for cur, fname in [('USD', 'bcc_usd.json'), ('EUR', 'bcc_eur.json')]:
    for r in json.load(open(os.path.join(FX, fname))):
        if r['fecha'] <= today_s:
            bcc[cur].append({'d': r['fecha'], 'of': r.get('tasaOficial'), 'pu': r.get('tasaPublica'), 'es': r.get('tasaEspecial')})

data = {
    'version': 1,
    'generatedAt': int(time.time() * 1000),
    'todayHavana': today_s,
    'nowHavana': today.strftime('%Y-%m-%dT%H:%M:%S'),
    'sync': {
        'lastAttempt': int(datetime(2026, 12, 14, 9, 40, tzinfo=HAV).timestamp() * 1000),
        'lastSuccess': int(datetime(2026, 12, 14, 9, 40, tzinfo=HAV).timestamp() * 1000),
        'status': 'ok',
        'error': None,
        'etLastDate': page['date'],
        'etLastSuccess': int(datetime(2026, 12, 14, 9, 40, tzinfo=HAV).timestamp() * 1000),
        'etError': None,
        'bccLastDate': bcc['USD'][-1]['d'],
        'bccLastSuccess': int(datetime(2026, 12, 14, 9, 40, tzinfo=HAV).timestamp() * 1000),
        'bccError': None,
    },
    'eltoque': {c: sorted(et[c].values(), key=lambda x: x['d']) for c in ('USD', 'EUR')},
    'bcc': bcc,
    'appVersion': '0.9',
    'prefs': {'primary': 'et', 'primaryChosen': True, 'theme': 'system', 'lang': 'es'},
}
out = os.path.join(FX, 'api_data.json')
json.dump(data, open(out, 'w'), ensure_ascii=False)
print('ok', out, 'ET', {c: (len(data['eltoque'][c]), data['eltoque'][c][0]['d'], data['eltoque'][c][-1]['d'], data['eltoque'][c][-1]['v']) for c in ('USD','EUR')}, 'BCC', {c: len(v) for c, v in bcc.items()})
