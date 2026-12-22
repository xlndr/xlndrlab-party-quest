"""Lancer depuis la racine de la cabane : python -I -m unittest tests.test_compteur_fiches"""
import json, os, tempfile, time, types, unittest
from cabane import compteur_fiches as c

class H:
    def __init__(s): s.sorties = []
    def envoyer(s, code, corps, ctype="", extra=(), csp=None): s.sorties.append((code, corps))
    def json(s, code, obj): s.sorties.append((code, obj))

class T(unittest.TestCase):
    def test_compte_et_recharge(self):
        f = os.path.join(tempfile.mkdtemp(), "brainops.json")
        json.dump({"genere": "2026-12-22", "notes": [{"id": "a", "texte": "secret", "tags": ["fiche"]}, {"id": "b", "tags": []}]}, open(f, "w"))
        cab = types.SimpleNamespace(brainops_chemin=f); h = H()
        self.assertTrue(c.get(cab, h, "/brainops/compteur.json"))
        self.assertEqual(h.sorties[-1], (200, {"total": 2, "fiches": 1, "genere": "2026-12-22"}))
        self.assertNotIn("secret", str(h.sorties))
        time.sleep(0.02); json.dump({"notes": [{"id": "a"}, {"id": "b"}, {"id": "c", "tags": ["Fiche"]}]}, open(f, "w")); os.utime(f, (time.time() + 5,) * 2)
        c.get(cab, h, "/brainops/compteur.json"); self.assertEqual(h.sorties[-1][1]["total"], 3); self.assertEqual(h.sorties[-1][1]["fiches"], 1)
    def test_fichier_absent_et_route_inconnue(self):
        h = H(); self.assertTrue(c.get(types.SimpleNamespace(brainops_chemin="/nulle/part.json"), h, "/brainops/compteur.json")); self.assertEqual(h.sorties[-1][0], 503)
        self.assertFalse(c.get(None, h, "/brainops/x")); self.assertTrue(c.get(None, h, "/brainops/compteur.js")); self.assertIn(b"compteur.json", h.sorties[-1][1])
