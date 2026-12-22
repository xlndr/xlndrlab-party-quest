#!/usr/bin/env python3
"""Compteur de fiches BrainOps en temps réel. Sans IA, sans réseau, lecture seule.
Usage (PC) : python Compteur-fiches.py "C:\\Users\\alexa\\Documents\\claude_works\\coffre-xlndr" [port]
Puis ouvrir http://localhost:8766 (la page se met à jour toute seule, toutes les 2 s).
Compte les .md du coffre (hors .obsidian, .trash, .git) et donne le détail par dossier. Écoute localhost seulement."""
import sys, os, json, time, datetime
from http.server import BaseHTTPRequestHandler, HTTPServer
RACINE = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 8766
IGNORE = {'.obsidian', '.trash', '.git', 'node_modules'}
DEBUT = {'t': time.time(), 'n': None}
def compter():
    total, dossiers, recents = 0, {}, []
    maintenant = time.time()
    for rep, ds, fs in os.walk(RACINE):
        ds[:] = [d for d in ds if d not in IGNORE]
        for f in fs:
            if f.lower().endswith('.md'):
                total += 1
                rel = os.path.relpath(rep, RACINE)
                top = '(racine)' if rel == '.' else rel.split(os.sep)[0]
                dossiers[top] = dossiers.get(top, 0) + 1
                try:
                    m = os.path.getmtime(os.path.join(rep, f))
                    if maintenant - m < 86400: recents.append(1)
                except OSError: pass
    if DEBUT['n'] is None: DEBUT['n'] = total
    return dict(total=total, depuis_ouverture=total - DEBUT['n'], touchees_24h=len(recents),
                dossiers=dict(sorted(dossiers.items(), key=lambda x: -x[1])),
                maj=datetime.datetime.now().strftime('%H:%M:%S'))
PAGE = """<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Fiches BrainOps</title>
<style>body{font:16px system-ui;background:#1b1b2f;color:#eee;text-align:center;padding:2rem}#n{font-size:7rem;font-weight:800;color:#7CFC9A;transition:transform .3s}
#n.up{transform:scale(1.15)}small{color:#9aa}ul{list-style:none;padding:0;max-width:22rem;margin:1.5rem auto;text-align:left}li{display:flex;justify-content:space-between;border-bottom:1px solid #334;padding:.3rem 0}</style>
<h1>🧠 Fiches BrainOps</h1><div id=n>…</div><p id=d></p><ul id=l></ul><small id=m></small>
<script>let p=null;async function t(){try{const r=await (await fetch('/api')).json(),n=document.getElementById('n');
if(p!==null&&r.total>p){n.classList.add('up');setTimeout(()=>n.classList.remove('up'),400)}p=r.total;n.textContent=r.total;
document.getElementById('d').textContent=(r.depuis_ouverture>=0?'+':'')+r.depuis_ouverture+' depuis l\\'ouverture · '+r.touchees_24h+' touchées ces dernières 24 h';
const l=document.getElementById('l');l.textContent='';for(const [k,v] of Object.entries(r.dossiers)){const li=document.createElement('li');const a=document.createElement('span'),b=document.createElement('b');a.textContent=k;b.textContent=v;li.append(a,b);l.append(li)}
document.getElementById('m').textContent='mis à jour '+r.maj}catch(e){document.getElementById('m').textContent='hors ligne'}}t();setInterval(t,2000)</script>"""
class H(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path.startswith('/api'): body, ct = json.dumps(compter()).encode(), 'application/json'
        else: body, ct = PAGE.encode(), 'text/html; charset=utf-8'
        self.send_response(200); self.send_header('Content-Type', ct); self.send_header('Cache-Control', 'no-store'); self.end_headers(); self.wfile.write(body)
    def log_message(self, *a): pass
if __name__ == '__main__':
    compter(); print(f'Compteur sur http://localhost:{PORT}  (coffre : {RACINE})  Ctrl+C pour arrêter')
    HTTPServer(('127.0.0.1', PORT), H).serve_forever()
