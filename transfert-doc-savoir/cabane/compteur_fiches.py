"""Compteur de fiches BrainOps en direct, dans la cabane. Pilote seulement (meme droit que /brainops).
Lit data/brainops.json (cab.brainops_chemin), ne renvoie que des totaux (jamais de texte de note).
Recharge le fichier seulement quand sa date change : l'import du soir ou l'ajout d'une fiche se voit en moins de 5 s.
Le script du navigateur est un fichier de MEME origine (CSP : script-src 'self', aucun script en ligne)."""
import json, os
from pathlib import Path

ICI = Path(__file__).parent
_cache = {"mtime": None, "chemin": None, "val": None}

def compter(chemin):
    m = os.path.getmtime(chemin)
    if _cache["mtime"] == m and _cache["chemin"] == chemin:
        return _cache["val"]
    d = json.load(open(chemin, encoding="utf-8"))
    notes = d.get("notes", d if isinstance(d, list) else [])
    fiches = sum(1 for n in notes if "fiche" in [str(t).lower() for t in n.get("tags", [])])
    val = {"total": len(notes), "fiches": fiches, "genere": str(d.get("genere", "")) if isinstance(d, dict) else ""}
    _cache.update(mtime=m, chemin=chemin, val=val)
    return val

def get(cab, h, p):
    """True si la route est geree. Appeler apres le controle pilote de /brainops."""
    if p == "/brainops/compteur.js":
        h.envoyer(200, (ICI / "compteur.js").read_bytes(), "application/javascript; charset=utf-8")
        return True
    if p == "/brainops/compteur.json":
        try:
            h.json(200, compter(cab.brainops_chemin))
        except Exception:
            h.json(503, {"erreur": "indisponible"})
        return True
    return False
