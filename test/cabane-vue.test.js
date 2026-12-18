'use strict';
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const Vue = require('../cabane/vue/vue.js');
const demoTxt = fs.readFileSync(path.join(__dirname, '../cabane/contrat/exemple-demo.json'), 'utf8');

function fauxDoc() {
  const noeud = tag => ({ tag, attrs: {}, kids: [], get firstChild() { return this.kids[0] || null; },
    setAttribute(k, v) { this.attrs[k] = v; }, appendChild(c) { this.kids.push(c); return c; },
    removeChild(c) { this.kids.splice(this.kids.indexOf(c), 1); }, insertBefore(c) { this.kids.unshift(c); }, addEventListener() {} });
  const doc = { createElement: noeud, createTextNode: texte => ({ texte }), title: '', body: noeud('body'), documentElement: noeud('html') };
  return doc;
}
const parcourir = (n, f) => { f(n); (n.kids || []).forEach(k => parcourir(k, f)); };

test('la vue affiche la démo : thème, bandeau de démo, 8 tâches', () => {
  const doc = fauxDoc(), racine = doc.createElement('main');
  assert.equal(Vue.monter(doc, racine, demoTxt), true);
  assert.equal(doc.documentElement.attrs['data-xk-theme'], 'entreprise-sobre');
  assert.equal(doc.body.kids.length, 1, 'bandeau de démo');
  let taches = 0; parcourir(racine, n => { if (n.attrs && /\btache\b/.test(n.attrs.class || '')) taches++; });
  assert.equal(taches, 8);
});

test('texte hostile du fichier : affiché comme texte, jamais comme balise ni attribut', () => {
  const d = JSON.parse(demoTxt);
  d.taches[0].titre = '<img src=x onerror=alert(1)>';
  d.equipe[0].bulle = '"><script>alert(1)</script>';
  const doc = fauxDoc(), racine = doc.createElement('main');
  assert.equal(Vue.monter(doc, racine, JSON.stringify(d)), true);
  const balises = new Set(), textes = [], attrs = [];
  parcourir(racine, n => { if (n.tag) { balises.add(n.tag); attrs.push(...Object.keys(n.attrs)); } else textes.push(n.texte); });
  assert.ok(!balises.has('img') && !balises.has('script'));
  assert.ok(textes.includes('<img src=x onerror=alert(1)>'));
  assert.ok(attrs.every(a => !/^on/.test(a)));
});

test('fichier refusé : message d\'erreur, aucune donnée affichée', () => {
  const d = JSON.parse(demoTxt); d.taches[0].lien = 'javascript:alert(1)';
  const doc = fauxDoc(), racine = doc.createElement('main');
  assert.equal(Vue.monter(doc, racine, JSON.stringify(d)), false);
  assert.equal(racine.kids[0].attrs.role, 'alert');
  assert.equal(doc.documentElement.attrs['data-xk-theme'], undefined);
});
