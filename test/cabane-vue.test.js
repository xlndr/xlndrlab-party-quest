'use strict';
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const Vue = require('../cabane/vue/vue.js');
const demoTxt = fs.readFileSync(path.join(__dirname, '../cabane/contrat/exemple-demo.json'), 'utf8');

function fauxDoc() {
  const noeud = tag => ({ tag, attrs: {}, kids: [], getAttribute(k) { return this.attrs[k]; }, handlers: {}, get firstChild() { return this.kids[0] || null; },
    setAttribute(k, v) { this.attrs[k] = v; }, appendChild(c) { this.kids.push(c); return c; },
    removeChild(c) { this.kids.splice(this.kids.indexOf(c), 1); }, insertBefore(c) { this.kids.unshift(c); }, addEventListener(t, f) { this.handlers[t] = f; } });
  const doc = { createElement: noeud, createElementNS: (ns, t) => noeud(t), createTextNode: texte => ({ texte }), title: '', body: noeud('body'), documentElement: noeud('html') };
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

test('bureau : un poste par membre, texte d\'état, aucun attribut hors liste blanche', () => {
  const doc = fauxDoc(), racine = doc.createElement('main');
  Vue.monter(doc, racine, demoTxt);
  let svg = null, noms = [], attrs = new Set();
  parcourir(racine, n => { if (n.tag === 'svg') svg = n; });
  assert.ok(svg && /Inès : Actif/.test(svg.attrs['aria-label']));
  parcourir(svg, n => { if (n.tag === 'text') n.kids.forEach(k => noms.push(k.texte)); Object.keys(n.attrs || {}).forEach(a => attrs.add(a)); });
  for (const nom of ['Inès', 'Malo', 'Sana', 'Théo', 'Léa']) assert.ok(noms.includes(nom), nom);
  assert.ok(noms.includes('Bloqué') && noms.includes('Au repos'));
  assert.ok([...attrs].every(a => /^(class|x|y|width|height|viewBox|role|aria-label|text-anchor|font-size|shape-rendering)$/.test(a)), [...attrs].join());
});

test('bascule de thème : sobre <-> pixel, sans rechargement', () => {
  const doc = fauxDoc(), racine = doc.createElement('main');
  Vue.monter(doc, racine, demoTxt);
  const boutons = () => { const b = []; parcourir(racine, n => { if (n.tag === 'button' && n.attrs['aria-pressed'] !== undefined && n.kids[0] && n.kids[0].texte && ['Sobre', 'Pixel'].includes(n.kids[0].texte)) b.push(n); }); return b; };
  assert.equal(boutons()[0].attrs['aria-pressed'], 'true');
  boutons()[1].handlers.click();
  assert.equal(doc.documentElement.attrs['data-xk-theme'], 'pixel');
  assert.equal(boutons()[1].attrs['aria-pressed'], 'true');
  boutons()[0].handlers.click();
  assert.equal(doc.documentElement.attrs['data-xk-theme'], 'entreprise-sobre');
});

test('bureau : plus de 9 membres, les 9 premiers seulement et la mention des autres', () => {
  const d = JSON.parse(demoTxt); d.equipe = Array.from({ length: 12 }, (_, i) => ({ id: 'm' + i, nom: 'M' + i, etat: 'actif' }));
  d.taches = d.taches.map(t => { const { equipe, ...r } = t; return r; }); delete d.journal;
  const doc = fauxDoc(), racine = doc.createElement('main');
  assert.equal(Vue.monter(doc, racine, JSON.stringify(d)), true);
  const textes = []; parcourir(racine, n => { if (n.tag === 'text') n.kids.forEach(k => textes.push(k.texte)); });
  assert.ok(textes.includes('+ 3 autres') && !textes.includes('M9'));
});
