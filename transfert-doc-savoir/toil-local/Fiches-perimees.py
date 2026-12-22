#!/usr/bin/env python3
"""Doc & savoir : détecteur de fiches périmées + file de rafraîchissement du jour. Sans IA, sans réseau.
Usage (PC) : python Fiches-perimees.py "C:\\Users\\alexa\\Documents\\claude_works\\coffre-xlndr" [--journal journal.md] [--jours 30]
Fiche = note .md dont l'en-tête (frontmatter) contient `type: fiche`. Champs lus : `sujet`, `verifie: AAAA-MM-JJ`, `statut` (brouillon/à jour/périmé).
Une fiche est « à rafraîchir » si : jamais vérifiée, vérifiée il y a plus de --jours (30 par défaut), marquée périmé, OU citée dans le journal par une ligne « fiche touchée : <sujet ou nom de la note> » écrite après sa dernière vérification.
Écrit `<coffre>/doc-savoir/a-rafraichir.md` (seul fichier écrit ; aucune fiche modifiée). Code de sortie 0 = rien à faire, 1 = des fiches à rafraîchir."""
import sys, os, re, datetime, unicodedata
IGNORE = {'.obsidian', '.trash', '.git'}
def norm(s): return ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if unicodedata.category(c) != 'Mn').strip()
def entete(t):
    m = re.match(r'---\s*\n(.*?)\n---', t, re.S); d = {}
    if m:
        for l in m.group(1).splitlines():
            k, _, v = l.partition(':')
            if _: d[norm(k)] = v.strip().strip('"\'')
    return d
def jour(s):
    try: return datetime.date.fromisoformat(s[:10])
    except Exception: return None
def touches(fichier):
    """{sujet normalisé: dernier jour cité} depuis les lignes « fiche touchée : X » ; la date vient du dernier titre/ligne daté (AAAA-MM-JJ ou JJ/MM/AAAA) au-dessus."""
    res, cur = {}, None
    for l in open(fichier, encoding='utf-8', errors='ignore'):
        m = re.search(r'(\d{4}-\d{2}-\d{2})|(\d{1,2})/(\d{1,2})/(\d{4})', l)
        if m and not re.search(r'fiche touch', norm(l)):
            try: cur = jour(m.group(1)) if m.group(1) else datetime.date(int(m.group(4)), int(m.group(3)), int(m.group(2)))
            except Exception: pass
        m = re.search(r'fiche touchee\s*:\s*(.+)', norm(l))
        if m:
            for s in m.group(1).split(','):
                s = s.strip(' .*_`')
                if s: res[s] = max(res.get(s, cur or datetime.date.min), cur or datetime.date.min)
    return res
def main(a):
    racine = os.path.abspath(a[0]); jours = int(a[a.index('--jours') + 1]) if '--jours' in a else 30
    tj = touches(a[a.index('--journal') + 1]) if '--journal' in a else {}
    auj = datetime.date.today(); out = []; total = 0
    for rep, ds, fs in os.walk(racine):
        ds[:] = [d for d in ds if d not in IGNORE]
        for f in fs:
            if not f.lower().endswith('.md'): continue
            p = os.path.join(rep, f)
            try: e = entete(open(p, encoding='utf-8', errors='ignore').read())
            except OSError: continue
            if norm(e.get('type', '')) != 'fiche': continue
            total += 1; sujet = e.get('sujet') or f[:-3]; v = jour(e.get('verifie', ''))
            raisons = []
            if v is None: raisons.append('jamais vérifiée')
            elif (auj - v).days > jours: raisons.append('vérifiée il y a %d jours' % (auj - v).days)
            if 'perim' in norm(e.get('statut', '')): raisons.append('marquée périmée')
            for cle in (norm(sujet), norm(f[:-3])):
                if cle in tj and (v is None or tj[cle] > v): raisons.append('touchée par une livraison le %s' % tj[cle]); break
            if raisons: out.append((sujet, os.path.relpath(p, racine), '; '.join(raisons)))
    dest = os.path.join(racine, 'doc-savoir'); os.makedirs(dest, exist_ok=True)
    with open(os.path.join(dest, 'a-rafraichir.md'), 'w', encoding='utf-8') as fh:
        fh.write('---\ntype: file\ngenere: %s\n---\n# Fiches à rafraîchir (%d sur %d)\n\n' % (auj, len(out), total))
        fh.writelines('- [[%s]] : %s (%s)\n' % (r[:-3].replace(os.sep, '/'), s, why) for s, r, why in sorted(out)) if out else fh.write('Rien à faire.\n')
    print('%d fiches, %d à rafraîchir -> doc-savoir/a-rafraichir.md' % (total, len(out))); return 1 if out else 0
if __name__ == '__main__':
    if len(sys.argv) < 2: sys.exit(__doc__)
    sys.exit(main(sys.argv[1:]))
