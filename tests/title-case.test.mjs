import test from 'node:test';
import assert from 'node:assert/strict';
import { titleCase } from '../js/title-case.js';
import { learnHeading } from '../js/views/learn-heading.js';

test('Portuguese headings preserve connectors, acronyms and identifiers', () => {
  assert.equal(titleCase('hábitos E foco para a prova'), 'Hábitos e Foco para a Prova');
  assert.equal(titleCase('guia de FAART e SUS-SP'), 'Guia de FAART e SUS-SP');
  assert.equal(titleCase('📚 da teoria à prática com #estudo'), '📚 Da Teoria à Prática com #estudo');
  assert.equal(titleCase('estudo entre aulas ou após o plantão'), 'Estudo entre Aulas ou após o Plantão');
});

test('academic titles keep capitalization across the highlight', () => {
  const expected = { courses: 'Meus Cursos', cards: 'Meus Flashcards', notes: 'Notas FAART',
    study: 'Tempo de Estudo', certs: 'Meus Certificados', estimate: 'Temporizador de Foco',
    map: 'Mapa do Conhecimento', tags: 'Pastas de Etiquetas', network: 'Mural de Notas' };
  for (const [tab, title] of Object.entries(expected)) {
    const state = { first: true };
    const parts = learnHeading(tab).match(/<h2>(.*?)<mark>(.*?)<\/mark>/).slice(1);
    assert.equal(parts.map(part => titleCase(part, state)).join(''), title);
  }
});
