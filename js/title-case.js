const connectors = new Set(`
  a à as às o os um uma uns umas ao aos ante após até com contra de desde em entre
  para perante por sem sob sobre trás da das do dos na nas no nos pela pelas pelo pelos
  num numa nuns numas dum duma duns dumas deste desta destes destas desse dessa desses dessas
  neste nesta nestes nestas nesse nessa nesses nessas daquele daquela daqueles daquelas
  naquele naquela naqueles naquelas àquele àquela àqueles àquelas
  e ou nem mas porém contudo todavia pois porque que se quando enquanto como embora
  conforme segundo caso logo portanto então quanto versus vs
`.trim().split(/\s+/));

// One shared cursor per heading, even when a mark or em splits the text.
export function titleCase(text, state = { first: true }) {
  return text.replace(/#[\p{L}\p{N}_-]+|[\p{L}\p{N}][\p{L}\p{M}\p{N}’']*/gu, word => {
    const first = state.first;
    state.first = false;
    if (word.startsWith('#')) return word;
    const lower = word.toLocaleLowerCase('pt-BR');
    if (!first && connectors.has(lower)) return lower;
    if (/\p{Lu}/u.test(word.slice(1))) return word;
    return word[0].toLocaleUpperCase('pt-BR') + word.slice(1);
  });
}

export function titleCaseNode(heading) {
  if (heading.closest('[contenteditable="true"], .knowledge-tag-card-head')) return;
  const state = { first: true };
  function visit(node) {
    if (node.nodeType === 3) {
      const formatted = titleCase(node.textContent, state);
      if (formatted !== node.textContent) node.textContent = formatted;
    } else if (!node.matches('svg, button, input, select, textarea, code, [aria-hidden="true"], [contenteditable="true"]')) {
      node.childNodes.forEach(visit);
    }
  }
  visit(heading);
}
