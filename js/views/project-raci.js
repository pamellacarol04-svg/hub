import { ACTIONS, FORMS, esc, icon, fail, rerender, toast } from '../core.js';
import { byId, dget, items, patch } from '../kinds.js';
import { projectTasks } from '../hub.js';
import { linked } from './project-records.js?v=hours1-project-editor-v2';

const RESPONSIBILITIES = [
  ['R', 'Responsável pela execução'],
  ['A', 'Responsável final'],
  ['C', 'Consultado'],
  ['I', 'Informado'],
  ['R/A', 'Executor e responsável final'],
];
const RESPONSIBILITY_CODES = new Set(RESPONSIBILITIES.map(([code]) => code));
const ACCOUNTABLE_CODES = new Set(['A', 'R/A']);
const writes = new Map();

export function canAssignRaciResponsibility(assignments, participantId, responsibility) {
  if (!ACCOUNTABLE_CODES.has(responsibility)) return true;
  const row = assignments && typeof assignments === 'object' && !Array.isArray(assignments) ? assignments : {};
  return !Object.entries(row).some(([id, value]) => id !== participantId && ACCOUNTABLE_CODES.has(value));
}

function matrixFor(project) {
  const matrix = project?.data?.raci;
  return matrix && typeof matrix === 'object' && !Array.isArray(matrix) ? matrix : {};
}

function participantIdsFor(project) {
  const matrix = matrixFor(project);
  const participantIds = Array.isArray(matrix.participants)
    ? matrix.participants
    : linked(project, 'contact').map(contact => contact.id);
  return [...new Set(participantIds.filter(id => typeof id === 'string' && id))];
}

function assignmentsFor(project) {
  const assignments = matrixFor(project).assignments;
  return assignments && typeof assignments === 'object' && !Array.isArray(assignments) ? assignments : {};
}

function taskAssignments(project, taskId) {
  const row = assignmentsFor(project)[taskId];
  return row && typeof row === 'object' && !Array.isArray(row) ? row : {};
}

async function updateRaci(projectId, update) {
  const previous = writes.get(projectId) || Promise.resolve();
  const operation = previous.catch(() => {}).then(async () => {
    const project = byId(projectId);
    if (project?.kind !== 'project') throw new Error('O projeto não está mais disponível.');
    const result = update(project, matrixFor(project));
    if (result.error || !result.next) return result;
    await patch(project, { data: { raci: result.next } });
    return { saved: true };
  });
  writes.set(projectId, operation);
  try {
    return await operation;
  } finally {
    if (writes.get(projectId) === operation) writes.delete(projectId);
  }
}

function participantCell(project, task, participant, assignments) {
  const participantId = participant.id;
  const value = RESPONSIBILITY_CODES.has(assignments?.[participantId]) ? assignments[participantId] : '';
  const meaning = RESPONSIBILITIES.find(([code]) => code === value)?.[1];
  const label = `${task.title || 'Tarefa'} · ${participant.title}`;
  const cellLabel = value ? `${label} · ${value}: ${meaning}` : `${label} · sem responsabilidade`;
  const options = RESPONSIBILITIES.map(([code, description]) => `
    <button type="button" class="raci-option" data-action="raci-assign" data-id="${esc(project.id)}" data-task="${esc(task.id)}" data-contact="${esc(participantId)}" data-value="${esc(code)}" title="${esc(`${code} — ${description}`)}">
      <span class="raci-option-code is-${code === 'R/A' ? 'ra' : code.toLowerCase()}">${esc(code)}</span><span>${esc(description)}</span>
    </button>`).join('');
  return `<td class="raci-cell">
    <details class="raci-cell-menu">
      <summary class="raci-cell-value ${value ? `is-${value === 'R/A' ? 'ra' : value.toLowerCase()}` : 'is-empty'}" aria-label="${esc(cellLabel)}" title="${esc(value ? `${value} — ${meaning}` : 'Sem responsabilidade atribuída')}"><span aria-hidden="true">${esc(value)}</span></summary>
      <div class="raci-cell-options" role="group" aria-label="Responsabilidade para ${esc(label)}">
        ${options}
        <button type="button" class="raci-option raci-option-clear" data-action="raci-assign" data-id="${esc(project.id)}" data-task="${esc(task.id)}" data-contact="${esc(participantId)}" data-value="" title="Limpar responsabilidade">Limpar</button>
      </div>
    </details>
  </td>`;
}

export function projectRaciView(project) {
  const participantIds = participantIdsFor(project);
  const participants = participantIds.map(id => {
    const contact = byId(id);
    return { id, contact, title: contact?.kind === 'contact' ? contact.title || 'Sem nome' : 'Contato indisponível' };
  });
  const participantSet = new Set(participantIds);
  const availableContacts = items('contact').filter(contact => !participantSet.has(contact.id));
  const tasks = projectTasks(project);
  const addParticipant = `<form class="raci-add-participant" data-form="project-raci-add" data-id="${esc(project.id)}">
    <label class="field"><span>Adicionar participante</span><select class="input" name="participant" aria-label="Selecionar participante" ${availableContacts.length ? 'required' : 'disabled'}>
      <option value="" selected disabled>Selecionar contato existente</option>
      ${availableContacts.map(contact => `<option value="${esc(contact.id)}">${esc(contact.title)}${dget(contact, 'role') ? ` · ${esc(dget(contact, 'role'))}` : ''}</option>`).join('')}
    </select></label>
    <button class="btn sm solid" ${availableContacts.length ? '' : 'disabled'}>Adicionar</button>
  </form>`;
  const participantHelp = !availableContacts.length && !participants.length
    ? `<p class="raci-empty-participants">Adicione primeiro pessoas à <a href="#/career?tab=crm">Rede de contatos</a>; a matriz reutiliza esses cadastros.</p>`
    : !availableContacts.length
      ? '<p class="raci-empty-participants">Todos os contatos disponíveis já participam desta matriz.</p>'
      : '';
  const header = participants.map(participant => {
    const role = participant.contact?.kind === 'contact' ? dget(participant.contact, 'role') : '';
    return `<th scope="col"><div class="raci-participant-heading">
      <span><strong>${esc(participant.title)}</strong>${role ? `<small>${esc(role)}</small>` : ''}</span>
      <button type="button" class="raci-remove-participant" data-action="raci-remove-participant" data-id="${esc(project.id)}" data-contact="${esc(participant.id)}" aria-label="Remover ${esc(participant.title)} da matriz" title="Remover participante">×</button>
    </div></th>`;
  }).join('');
  const rows = tasks.map(task => {
    const rowAssignments = taskAssignments(project, task.id);
    const values = Object.values(rowAssignments);
    const hasResponsible = values.includes('R') || values.includes('R/A');
    const hasAccountable = values.includes('A') || values.includes('R/A');
    const needsReview = !hasResponsible || !hasAccountable;
    const taskTitle = `<span class="raci-task-title">${needsReview ? '<i class="raci-review-dot" title="Falta atribuir R ou A" aria-label="Falta atribuir R ou A"></i>' : ''}<button type="button" class="link-plain" data-action="pj-record" data-id="${esc(project.id)}" data-kind="task" data-record="${esc(task.id)}">${esc(task.title || 'Sem título')}</button></span>`;
    const taskMeta = [task.day ? `Prazo ${task.day}` : '', task.status === 'done' ? 'Concluída' : 'Em aberto'].filter(Boolean).join(' · ');
    const cells = participants.map(participant => participant.contact?.kind === 'contact'
      ? participantCell(project, task, participant, rowAssignments)
      : `<td class="raci-cell"><span class="raci-cell-value is-empty" title="Contato indisponível"></span></td>`).join('');
    return `<tr class="${needsReview ? 'is-incomplete' : ''}"><th scope="row">${taskTitle}${taskMeta ? `<small class="raci-task-meta">${esc(taskMeta)}</small>` : ''}</th>${cells}</tr>`;
  }).join('');
  const emptyRow = `<tr><td class="raci-empty-row" colspan="${Math.max(1, participants.length + 1)}">${tasks.length ? 'Adicione participantes para preencher as responsabilidades.' : 'Nenhuma tarefa vinculada a este projeto. Adicione tarefas na aba Tarefas.'}</td></tr>`;
  return `<section class="pj-workspace-card pj-raci">
    <header class="raci-heading"><div><h3>${icon('check')} <em>Matriz RACI</em></h3><p>Defina quem executa, responde, é consultado ou informado em cada tarefa.</p></div><a class="btn sm ghost" href="#/career?tab=projects&project=${encodeURIComponent(project.id)}&projectTab=tasks">Ver tarefas</a></header>
    <div class="raci-participants">${addParticipant}${participantHelp}</div>
    <div class="raci-table-scroll" role="region" aria-label="Matriz RACI de ${esc(project.title)}" tabindex="0">
      <table class="raci-table"><thead><tr><th scope="col">Tarefa</th>${header}</tr></thead>
      <tbody>${tasks.length && participants.length ? rows : emptyRow}</tbody></table>
    </div>
    <ul class="raci-legend" aria-label="Significado das responsabilidades">${RESPONSIBILITIES.map(([code, meaning]) => `<li><span class="raci-legend-code is-${code === 'R/A' ? 'ra' : code.toLowerCase()}">${esc(code)}</span>${esc(meaning)}</li>`).join('')}</ul>
  </section>`;
}

ACTIONS['raci-assign'] = async button => {
  const { id: projectId, task: taskId, contact: participantId, value } = button.dataset;
  const taskCode = value || '';
  if (taskCode && !RESPONSIBILITY_CODES.has(taskCode)) {
    toast('Selecione uma responsabilidade válida.', { error: true });
    return;
  }
  try {
    const result = await updateRaci(projectId, (project, matrix) => {
      if (!participantIdsFor(project).includes(participantId) || byId(participantId)?.kind !== 'contact' || !projectTasks(project).some(task => task.id === taskId)) {
        return { error: 'A tarefa ou o participante não está mais disponível neste projeto.' };
      }
      const currentAssignments = taskAssignments(project, taskId);
      if (taskCode && !canAssignRaciResponsibility(currentAssignments, participantId, taskCode)) {
        return { error: 'Esta tarefa já tem uma pessoa responsável final (A). Cada tarefa pode ter apenas um A ou R/A.' };
      }
      const nextRow = { ...currentAssignments };
      if (taskCode) nextRow[participantId] = taskCode;
      else delete nextRow[participantId];
      const assignments = { ...assignmentsFor(project) };
      if (Object.keys(nextRow).length) assignments[taskId] = nextRow;
      else delete assignments[taskId];
      return { next: { ...matrix, participants: participantIdsFor(project), assignments } };
    });
    if (result.error) {
      toast(result.error, { error: true });
      rerender();
      return;
    }
    if (result.saved) rerender();
  } catch (error) {
    fail(error);
  }
};

FORMS['project-raci-add'] = async form => {
  const projectId = form.dataset.id;
  const participantId = String(form.elements.participant?.value || '');
  const contact = items('contact').find(item => item.id === participantId);
  if (!contact) {
    toast('Selecione um contato disponível.', { error: true });
    return;
  }
  try {
    const result = await updateRaci(projectId, (project, matrix) => {
      const participants = participantIdsFor(project);
      if (participants.includes(participantId)) return { error: 'Este contato já participa da matriz.' };
      return { next: { ...matrix, participants: [...participants, participantId] } };
    });
    if (result.error) {
      toast(result.error, { error: true });
      return;
    }
    if (result.saved) rerender();
  } catch (error) {
    fail(error);
  }
};

ACTIONS['raci-remove-participant'] = async button => {
  const { id: projectId, contact: participantId } = button.dataset;
  try {
    const result = await updateRaci(projectId, (project, matrix) => {
      const participants = participantIdsFor(project);
      if (!participants.includes(participantId)) return { error: 'Este participante não está mais na matriz.' };
      const assignments = Object.fromEntries(Object.entries(assignmentsFor(project)).flatMap(([taskId, row]) => {
        if (!row || typeof row !== 'object' || Array.isArray(row)) return [];
        const nextRow = { ...row };
        delete nextRow[participantId];
        return Object.keys(nextRow).length ? [[taskId, nextRow]] : [];
      }));
      return { next: { ...matrix, participants: participants.filter(id => id !== participantId), assignments } };
    });
    if (result.error) {
      toast(result.error, { error: true });
      return;
    }
    if (result.saved) rerender();
  } catch (error) {
    fail(error);
  }
};
