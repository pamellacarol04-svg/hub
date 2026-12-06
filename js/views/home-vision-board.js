import { S, esc, icon, uid, ACTIONS, FORMS, BINDS, hooks, rerender, fail, toast, today, clamp, openModal, modal, modalShell, closeModal, confirmButton } from '../core.js';
import { items, byId, save, patch, remove, sortBy } from '../kinds.js';
import { photosOf, PICK_HOOKS, addPhotos, deletePhotos, img } from '../photos.js';
import { GROUPS } from './lightbox.js';
import { D, saveData, photoDrop } from './common.js?v=knowledge-library-removed-v1';

const STICKER_SHAPES = [
  { id: 'flower', label: 'Flor', color: '#F08AC0', path: 'M50 5 C59 5 61 19 67 25 C74 17 89 16 93 25 C97 34 86 43 79 50 C87 57 97 66 93 75 C89 84 74 83 67 75 C61 82 59 95 50 95 C41 95 39 82 33 75 C26 83 11 84 7 75 C3 66 13 57 21 50 C13 43 3 34 7 25 C11 16 26 17 33 25 C39 19 41 5 50 5Z' },
  { id: 'burst', label: 'Explosão', color: '#B8B8E8', path: 'M50 2 59 32 84 12 69 40 99 50 69 59 87 86 59 69 50 98 41 69 13 87 31 59 1 50 31 41 13 14 41 31Z' },
  { id: 'sparkle', label: 'Brilho', color: '#F59A17', path: 'M50 3 C56 31 68 44 97 50 C68 56 56 69 50 97 C44 69 32 56 3 50 C32 44 44 31 50 3Z' },
  { id: 'heart', label: 'Coração', color: '#FFDF57', path: 'M50 88 C41 82 11 61 11 36 C11 13 41 9 50 29 C59 9 89 13 89 36 C89 61 59 82 50 88Z' },
  { id: 'blob', label: 'Nuvem', color: '#B9D8D0', path: 'M50 8 C67 5 83 17 80 34 C96 42 94 62 78 69 C73 88 54 94 40 82 C22 90 7 75 18 59 C4 45 11 26 30 24 C31 14 39 8 50 8Z' },
  { id: 'arch', label: 'Arco', color: '#A8D0EA', path: 'M18 94 V43 C18 10 82 10 82 43 V94Z' },
  { id: 'cross', label: 'Curva', color: '#ED5C70', path: 'M19 13 C31 5 43 18 50 27 C57 18 69 5 81 13 C93 22 80 40 71 50 C80 60 93 78 81 87 C69 95 57 82 50 73 C43 82 31 95 19 87 C7 78 20 60 29 50 C20 40 7 22 19 13Z' },
  { id: 'star', label: 'Estrela', color: '#C6E65E', path: 'M50 5 61 36 94 36 68 56 78 89 50 69 22 89 32 56 6 36 39 36Z' },
  { id: 'moon', label: 'Lua', color: '#E988BC', path: 'M76 15 C54 8 31 19 23 40 C14 62 26 85 48 91 C66 96 84 84 90 67 C78 77 61 76 49 65 C36 53 36 35 46 23 C54 15 65 12 76 15Z' },
  { id: 'butterfly', label: 'Borboleta', color: '#B9B8E9', path: 'M50 48 C25 10 7 14 10 31 C12 44 30 49 48 51 C31 52 13 58 15 73 C17 91 36 87 50 53 C64 87 83 91 85 73 C87 58 69 52 52 51 C70 49 88 44 90 31 C93 14 75 10 50 48Z' },
];
const COLOR_SHAPES = [
  { id: 'rectangle', label: 'Retângulo', path: '' },
  { id: 'circle', label: 'Círculo', path: 'M50 2 A48 48 0 1 1 50 98 A48 48 0 1 1 50 2Z' },
  { id: 'oval', label: 'Oval', path: 'M50 10 C75 10 95 28 95 50 C95 72 75 90 50 90 C25 90 5 72 5 50 C5 28 25 10 50 10Z' },
  { id: 'capsule', label: 'Cápsula', path: 'M30 10 H70 A40 40 0 0 1 70 90 H30 A40 40 0 0 1 30 10Z' },
  ...['star', 'arch', 'heart', 'sparkle'].map(id => {
    const shape = STICKER_SHAPES.find(candidate => candidate.id === id);
    return { id, label: shape.label, path: shape.path };
  }),
];
const STICKERS = ['✨', '🌸', '🍒', '🎀', '☀️', '🌙', '🌠', '🦋', '💖', '🌿', '🥂', '🏝️', '📚', '💸', '🧘', '🌷'];
const BACKGROUNDS = [['solid', 'Cor sólida'], ['gradient', 'Gradiente'], ['photo', 'Fotografia']];
const LAYOUTS = [['scattered', 'Colagem livre'], ['neat', 'Grade organizada'], ['compact', 'Mosaico compacto']];
const CONTENT_STYLES = [['bubble', 'Balão de fala'], ['label', 'Rótulo'], ['sticky', 'Nota adesiva'], ['popup', 'Cartão pop-up'], ['transparent', 'Sem fundo']];
const TEXT_FONTS = [
  ['serif', 'Serifada', 'var(--serif)'],
  ['mono', 'Mono', 'monospace'],
  ['dm-serif-display-regular', 'DM Serif Display Regular', '&quot;DM Serif Display&quot;, serif'],
  ['gloock-regular', 'Gloock Regular', 'Gloock, serif'],
  ['inter-tight', 'Inter Tight', '&quot;Inter Tight&quot;, sans-serif'],
  ['ms-madi', 'Sra. Madi', '&quot;Ms Madi&quot;, cursive'],
  ['cutive-mono', 'Cutive Mono', '&quot;Cutive Mono&quot;, monospace'],
  ['pw-simple-handwriting', 'PW Simple Handwriting', '&quot;PW Simple Handwriting&quot;, cursive'],
  ['bricolage-grotesque', 'Bricolage Grotesque', '&quot;Bricolage Grotesque&quot;, sans-serif'],
  ['caveat-brush', 'Caveat Brush', '&quot;Caveat Brush&quot;, cursive'],
];
const TEXT_FONT_ALIASES = new Map([
  ['sans', 'inter-tight'],
  ['hand', 'caveat-brush'],
  ['dm-serif-display', 'dm-serif-display-regular'],
  ['gloock', 'gloock-regular'],
]);
const textFontOption = value => TEXT_FONTS.find(([font]) => font === (TEXT_FONT_ALIASES.get(value) || value));
const LEGACY_CONTENT_STYLES = { plain: 'popup', paper: 'sticky', highlight: 'label', pill: 'bubble' };
const HEX = /^#[\da-f]{6}$/i;
const TODO_COLORS = [
  { label: 'Rosa', value: '#FF8FC6' }, { label: 'Manteiga', value: '#FFE58F' },
  { label: 'Lima', value: '#C9ED8A' }, { label: 'Azul', value: '#A9DDF7' },
  { label: 'Lilás', value: '#D6C1F5' }, { label: 'Pêssego', value: '#FFB27A' },
  { label: 'Creme', value: '#FFFEFC' },
];
const DEFAULT_SPOTS = [
  { x: 3, y: 7, w: 20, h: 42, rotation: -4 }, { x: 26, y: 5, w: 19, h: 39, rotation: 2 },
  { x: 51, y: 7, w: 18, h: 40, rotation: -2 }, { x: 76, y: 6, w: 20, h: 41, rotation: 3 },
  { x: 9, y: 55, w: 21, h: 38, rotation: 2 }, { x: 72, y: 55, w: 22, h: 39, rotation: -3 },
];
const CONTENT_SPOTS = [
  { x: 34, y: 38, w: 25, h: 20, rotation: -2 }, { x: 40, y: 61, w: 23, h: 19, rotation: 2 },
  { x: 31, y: 72, w: 18, h: 18, rotation: -1 }, { x: 54, y: 27, w: 20, h: 19, rotation: 2 },
  { x: 47, y: 49, w: 24, h: 21, rotation: 1 },
];
const LEGACY_BOARD_ID = 'default';
const homeBoards = () => Array.isArray(D().homeVisionBoards) && D().homeVisionBoards.length
  ? D().homeVisionBoards
  : [{ id: LEGACY_BOARD_ID, title: 'Meu quadro', config: D().homeVisionBoard || {} }];
const currentBoardId = () => {
  const boards = homeBoards();
  return boards.some(board => board.id === D().homeVisionBoardId) ? D().homeVisionBoardId : boards[0].id;
};
const config = () => homeBoards().find(board => board.id === currentBoardId())?.config || {};
const jsonCopy = (value) => JSON.parse(JSON.stringify(value ?? {}));
const safeNumber = (value, fallback, min, max) => clamp(Number.isFinite(Number(value)) ? Number(value) : fallback, min, max);
const contentStyle = (value) => {
  const style = LEGACY_CONTENT_STYLES[value] || value;
  return CONTENT_STYLES.some(([key]) => key === style) ? style : 'sticky';
};
const stickerShapeFor = (item) => STICKER_SHAPES.find(({ id }) => id === item.data?.stickerShape) || null;
const colorShapeFor = (item) => COLOR_SHAPES.find(({ id }) => id === item.data?.colorShape) || COLOR_SHAPES[0];
const stickerSvg = (shape, data = {}) => `<svg class="home-vb-sticker-shape" viewBox="0 0 100 100" aria-hidden="true"><path d="${shape.path}" fill="var(--vb-sticker-color, ${shape.color})" stroke="${data.stickerBorder === false ? 'none' : '#1C1A1F'}" stroke-width="${safeNumber(data.stickerBorderWidth, 4, 0.5, 12)}" stroke-linecap="round" stroke-linejoin="round"></path></svg>`;
const colorShapeSvg = (shape) => `<svg class="home-vb-color-shape" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><path d="${shape.path}" fill="var(--vb-card-color, var(--t3))"></path></svg>`;
const belongsToBoard = (item, id = currentBoardId()) => (item.data?.homeBoard?.boardId || LEGACY_BOARD_ID) === id;
const boardItems = () => {
  const photos = items('vpin').filter(item => belongsToBoard(item) && !item.data?.homeBoard?.background && !item.data?.homeBoard?.sourceOnly && photosOf(item.id).length)
    .map(item => ({ ...item, boardType: 'photo', photo: photosOf(item.id)[0] }));
  const pieces = items('vboard').filter(item => belongsToBoard(item) && (item.data?.boardType !== 'photo' || S.photos.some(photo => photo.id === item.data.photoId)))
    .map(item => ({ ...item, boardType: item.data?.boardType || 'text', photo: item.data?.boardType === 'photo' ? S.photos.find(photo => photo.id === item.data.photoId) : null }));
  return [...photos, ...pieces].sort((a, b) => (Number(a.data?.homeBoard?.z) || 0) - (Number(b.data?.homeBoard?.z) || 0) || (a.position || 0) - (b.position || 0));
};
const defaultPosition = (type, index) => {
  const photo = type === 'photo';
  const spot = (photo ? DEFAULT_SPOTS : CONTENT_SPOTS)[index % (photo ? DEFAULT_SPOTS : CONTENT_SPOTS).length];
  if (!photo && type === 'sticker') return { ...spot, w: 12, h: 19 };
  if (!photo && type === 'color') return { ...spot, w: 18, h: 25 };
  if (!photo && type === 'todo') return { ...spot, w: 27, h: 44 };
  return { ...spot };
};
const positionOf = (item, index) => {
  const fallback = defaultPosition(item.boardType || item.data?.boardType, index);
  const saved = item.data?.homeBoard || {};
  const minStickerSize = stickerShapeFor(item) ? 3 : null;
  return {
    boardId: saved.boardId || LEGACY_BOARD_ID,
    x: safeNumber(saved.x, fallback.x, 0, 94), y: safeNumber(saved.y, fallback.y, 0, 94),
    w: safeNumber(saved.w, fallback.w, minStickerSize ?? 7, 100), h: safeNumber(saved.h, fallback.h, minStickerSize ?? 8, 100),
    rotation: safeNumber(saved.rotation, fallback.rotation, -180, 180),
    z: safeNumber(saved.z, index + 1, 0, 10000), frame: saved.frame || 'polaroid',
    ...(HEX.test(saved.tapeColor || '') ? { tapeColor: saved.tapeColor } : {}),
    ...(HEX.test(saved.captionColor || '') ? { captionColor: saved.captionColor } : {}),
    ...(saved.captionFontSize != null ? { captionFontSize: safeNumber(saved.captionFontSize, 30, 12, 48) } : {}),
    ...(saved.hideCaption === true ? { hideCaption: true } : {}),
  };
};
const positionStyle = (position) => `left:${position.x}%;top:${position.y}%;width:${position.w}%;height:${position.h}%;z-index:${position.z};transform:rotate(${position.rotation}deg)`;
const isBoardItem = (item) => item && (item.kind === 'vpin' || item.kind === 'vboard');
const snapshot = (item) => ({ title: item.title, position: item.position, data: jsonCopy(item.data) });
let history = [];
let historyIndex = 0;
const pushHistory = (operation) => { history = history.slice(0, historyIndex); history.push(operation); historyIndex = history.length; };
async function updateBoardItem(item, changes, { record = true } = {}) {
  if (!item) return null;
  const before = snapshot(item);
  const saved = await patch(item, changes);
  if (record) pushHistory({ type: 'change', id: item.id, before, after: snapshot(saved) });
  return saved;
}
async function saveBoardItem(item) {
  const saved = await save(item);
  pushHistory({ type: 'create', item: snapshot(saved), id: saved.id, kind: saved.kind });
  return saved;
}
function placementForNew(type) {
  const sameType = boardItems().filter(item => item.boardType === type).length;
  const all = boardItems();
  return { ...defaultPosition(type, sameType), boardId: currentBoardId(), z: all.reduce((max, item, i) => Math.max(max, positionOf(item, i).z), 0) + 1 };
}
async function createElement(type, title, extra = {}) {
  const placement = placementForNew(type);
  return saveBoardItem({
    kind: 'vboard', title, position: items('vboard').length,
    data: { boardType: type, ...extra, homeBoard: { ...placement, ...extra.homeBoard, boardId: currentBoardId() } },
  });
}
async function updateConfig(values) {
  const boards = homeBoards().map(board => board.id === currentBoardId()
    ? { ...board, config: { ...(board.config || {}), ...values } }
    : board);
  await saveData({ homeVisionBoards: boards });
}

function openNewBoardDialog() {
  openModal(modalShell('Criar quadro',
    '<label class="field"><span>Nome do quadro</span><input class="input" name="title" maxlength="80" required autofocus placeholder="Ex.: Minha próxima viagem"></label>',
    '<span></span><div class="right"><button type="button" class="btn ghost" data-action="close-modal">Cancelar</button><button class="btn solid">Criar quadro</button></div>',
    { form: 'home-vb-board-form' }), { size: 'narrow' });
}
FORMS['home-vb-board-form'] = async form => {
  const title = form.elements.title.value.trim();
  if (!title) { toast('Informe um nome para o quadro.', { error: true }); return; }
  const id = globalThis.crypto?.randomUUID?.() || `board-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  try {
    const boards = homeBoards();
    await saveData({
      homeVisionBoards: [...boards, { id, title: title.slice(0, 80), config: {} }],
      homeVisionBoardId: id,
    });
    S.ui.homeVbSelectedId = null;
    history = [];
    historyIndex = 0;
    closeModal();
    rerender();
  } catch (error) { fail(error); }
};
ACTIONS['home-vb-board-delete'] = () => {
  const boards = homeBoards();
  if (boards.length < 2) {
    toast('Crie outro quadro antes de apagar este.', { error: true });
    return;
  }
  const boardId = currentBoardId();
  const board = boards.find(entry => entry.id === boardId);
  if (!board) return;
  const title = board.title || 'Meu quadro';
  openModal(modalShell('Apagar quadro?',
    `<p>Tem certeza de que deseja apagar <b>${esc(title)}</b>? Todos os elementos e fotos deste quadro serão removidos. Fotos compartilhadas também deixarão de aparecer em Visão e Identidade. Esta ação não pode ser desfeita.</p>`,
    `<button type="button" class="btn ghost" data-action="close-modal">Cancelar</button><button type="button" class="btn solid" data-action="home-vb-board-delete-confirm" data-id="${esc(boardId)}">${icon('trash')} Apagar quadro</button>`), { size: 'narrow' });
};
ACTIONS['home-vb-board-delete-confirm'] = async button => {
  const boardId = button.dataset.id;
  const boards = homeBoards();
  const board = boards.find(entry => entry.id === boardId);
  if (!board) {
    closeModal();
    toast('Este quadro não está mais disponível.', { error: true });
    return;
  }
  if (boards.length < 2) {
    closeModal();
    toast('O último quadro não pode ser apagado.', { error: true });
    return;
  }
  const remaining = boards.filter(entry => entry.id !== boardId);
  try {
    for (const item of S.items.filter(entry => isBoardItem(entry) && belongsToBoard(entry, boardId))) {
      if (byId(item.id)) await remove(item.id);
    }
    await saveData({ homeVisionBoards: remaining, homeVisionBoardId: remaining[0].id });
    S.ui.homeVbSelectedId = null;
    S.ui.homeVbPresent = false;
    history = [];
    historyIndex = 0;
    closeModal();
    toast(`Quadro "${board.title || 'Meu quadro'}" apagado.`);
    rerender();
  } catch (error) { fail(error); }
};
BINDS['home-vb-board'] = async (input, type) => {
  if (type !== 'change' || !homeBoards().some(board => board.id === input.value)) return;
  try {
    await saveData({ homeVisionBoardId: input.value });
    S.ui.homeVbSelectedId = null;
    history = [];
    historyIndex = 0;
    rerender();
  } catch (error) { fail(error); }
};

function openTextEditor(type, existing = null) {
  const labels = { quote: 'Citação', affirmation: 'Afirmação', text: 'Texto', caption: 'Legenda' };
  const title = labels[type] || labels.text;
  const data = existing?.data || {};
  const value = (key, fallback) => esc(data[key] ?? fallback);
  const colorField = (name, label, fallback) => {
    const color = HEX.test(data[name] || '') ? data[name] : fallback;
    return `<label class="field home-vb-color-field"><span>${label}</span><span class="home-vb-color-control">
      <input class="home-vb-color-input" type="color" name="${name}" value="${color}" aria-label="${label}">
      <output class="home-vb-color-value">${color.toUpperCase()}</output>
      <span class="home-vb-color-preview" style="--vb-form-color:${color}" aria-hidden="true"></span>
    </span></label>`;
  };
  const style = contentStyle(data.style);
  openModal(modalShell(existing ? `Editar ${title.toLowerCase()}` : `Adicionar ${title.toLowerCase()}`,
    `<label class="field"><span>${title}</span><textarea class="input" name="content" rows="3" maxlength="500" required autofocus placeholder="${type === 'quote' ? 'Uma frase que inspira você…' : type === 'affirmation' ? 'O que você quer lembrar sobre si…' : 'Escreva uma ideia…'}">${esc(existing?.title || '')}</textarea></label>
      ${type === 'caption' ? '' : `<div class="form-grid two">
        <label class="field"><span>Fonte</span><select class="input" name="font">${TEXT_FONTS.map(([font, label]) => `<option value="${font}" ${value('font', 'serif') === font ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
        <label class="field"><span>Tamanho</span><input class="input" type="number" name="fontSize" min="12" max="48" value="${value('fontSize', 36)}"></label>
        ${colorField('textColor', 'Cor do texto', '#1C1A1F')}
        <label class="field"><span>Alinhamento</span><select class="input" name="align"><option value="left" ${value('align', 'center') === 'left' ? 'selected' : ''}>Esquerda</option><option value="center" ${value('align', 'center') === 'center' ? 'selected' : ''}>Centro</option><option value="right" ${value('align', 'center') === 'right' ? 'selected' : ''}>Direita</option></select></label>
        <label class="field"><span>Estilo do bloco</span><select class="input" name="style">${CONTENT_STYLES.map(([key, label]) => `<option value="${key}" ${style === key ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
        ${colorField('styleColor', 'Cor do bloco', '#F8D8E6')}
      </div>`}`,
    `<span></span><div class="right"><button type="button" class="btn ghost" data-action="close-modal">Cancelar</button><button class="btn solid">${existing ? 'Salvar' : 'Adicionar'}</button></div>`,
    { form: 'home-vb-text-form', attrs: `data-type="${type}" data-id="${esc(existing?.id || '')}"` }), { size: 'wide' });
  modal()?.querySelectorAll('.home-vb-color-input').forEach(input => {
    input.addEventListener('input', () => {
      const field = input.closest('.home-vb-color-field');
      const color = input.value.toUpperCase();
      const output = field?.querySelector('.home-vb-color-value');
      if (output) output.value = color;
      field?.querySelector('.home-vb-color-preview')?.style.setProperty('--vb-form-color', color);
    });
  });
}
function openTodoEditor(existing) {
  const todoColor = HEX.test(existing.data?.todoColor || '') ? existing.data.todoColor.toUpperCase() : TODO_COLORS[0].value;
  openModal(modalShell('Editar lista de tarefas',
    `<label class="field"><span>Título da lista</span><input class="input" name="title" maxlength="60" required autofocus value="${esc(existing.title || '')}"></label>
     <label class="field"><span>Cor da nota</span><span class="home-vb-todo-editor-color"><input class="home-vb-todo-color-picker" type="color" name="todoColorPicker" value="${todoColor}" aria-label="Escolher cor da nota"><input class="input home-vb-todo-color-hex" type="text" name="todoColor" value="${todoColor}" maxlength="7" pattern="#[0-9A-Fa-f]{6}" spellcheck="false" inputmode="text" required aria-label="Código HEX da cor da nota"></span></label>`,
    `<span></span><div class="right"><button type="button" class="btn ghost" data-action="close-modal">Cancelar</button><button class="btn solid">Salvar</button></div>`,
    { form: 'home-vb-todo-title-form', attrs: `data-id="${esc(existing.id)}"` }), { size: 'narrow' });
  const colorPicker = modal()?.querySelector('[name="todoColorPicker"]');
  const colorHex = modal()?.querySelector('[name="todoColor"]');
  colorPicker?.addEventListener('input', () => { if (colorHex) colorHex.value = colorPicker.value.toUpperCase(); });
  colorHex?.addEventListener('input', () => {
    if (HEX.test(colorHex.value)) colorPicker.value = colorHex.value;
  });
}
function openColorEditor(existing = null) {
  const selectedShape = colorShapeFor(existing || {}).id;
  openModal(modalShell(existing ? 'Editar bloco de cor' : 'Adicionar bloco de cor',
    `<div class="form-grid two">
       <label class="field"><span>Cor do bloco</span><input class="home-vb-color-input" type="color" name="color" value="${esc(existing?.data?.color || '#F9C9DF')}"></label>
       <label class="field"><span>Formato</span><select class="input" name="colorShape">${COLOR_SHAPES.map(({ id, label }) => `<option value="${id}" ${selectedShape === id ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
       <label class="field wide"><span>Texto opcional</span><input class="input" name="content" maxlength="80" value="${esc(existing?.title || '')}" placeholder="Uma palavra ou lembrete"></label>
     </div>`,
    `<span></span><div class="right"><button type="button" class="btn ghost" data-action="close-modal">Cancelar</button><button class="btn solid">${existing ? 'Salvar' : 'Adicionar bloco'}</button></div>`,
    { form: 'home-vb-color-form', attrs: `data-id="${esc(existing?.id || '')}"` }), { size: 'wide' });
}
function openBackgroundEditor() {
  const old = config().background;
  const current = old && typeof old === 'object' ? old : {};
  const mode = ['solid', 'gradient', 'photo'].includes(current.mode) ? current.mode : 'solid';
  openModal(modalShell('Fundo do quadro',
    `<div class="home-vb-bg-tabs" role="tablist">${BACKGROUNDS.map(([value, label]) => `<button type="button" role="tab" aria-selected="${mode === value}" data-action="home-vb-bg-mode" data-v="${value}">${label}</button>`).join('')}</div>
     <form class="home-vb-bg-form" data-form="home-vb-background-form" data-mode="${mode}">
       <div data-vb-bg-panel="solid" ${mode === 'solid' ? '' : 'hidden'}><label class="field"><span>Cor do fundo</span><input class="home-vb-color-input" type="color" name="solidColor" value="${esc(HEX.test(current.color || '') ? current.color : '#F8F3ED')}"></label></div>
       <div data-vb-bg-panel="gradient" ${mode === 'gradient' ? '' : 'hidden'}><div class="form-grid two"><label class="field"><span>Cor inicial</span><input class="home-vb-color-input" type="color" name="gradientStart" value="${esc(HEX.test(current.start || '') ? current.start : '#F7D8E8')}"></label><label class="field"><span>Cor final</span><input class="home-vb-color-input" type="color" name="gradientEnd" value="${esc(HEX.test(current.end || '') ? current.end : '#DCEBDF')}"></label></div><label class="field"><span>Direção do gradiente</span><input class="input" type="range" min="0" max="360" name="angle" value="${safeNumber(current.angle, 135, 0, 360)}"></label></div>
       <div data-vb-bg-panel="photo" ${mode === 'photo' ? '' : 'hidden'}>${photoDrop({ hook: 'vpin-home-background', label: 'Usar uma foto como fundo', sub: 'A imagem preencherá todo o quadro.', cls: 'vdrop' })}</div>
       <div class="right"><button type="button" class="btn ghost" data-action="close-modal">Cancelar</button><button class="btn solid" ${mode === 'photo' ? 'hidden' : ''}>Aplicar fundo</button></div>
     </form>`,
    `<span></span>`), { size: 'narrow' });
}

ACTIONS['home-vb-text'] = button => openTextEditor(button.dataset.v || 'text');
ACTIONS['home-vb-todo-add'] = async () => {
  try {
    const item = await createElement('todo', 'Minha lista', { todoItems: [], todoColor: TODO_COLORS[0].value });
    S.ui.homeVbSelectedId = item.id;
    rerender();
  } catch (error) { fail(error); }
};
FORMS['home-vb-text-form'] = async form => {
  const title = form.elements.content.value.trim();
  if (!title) { toast('Escreva o conteúdo antes de adicionar.', { error: true }); return; }
  const type = form.dataset.type;
  const existing = form.dataset.id ? byId(form.dataset.id) : null;
  const existingData = existing?.data || {};
  const data = type === 'caption' ? existingData : {
    ...existingData, boardType: type, font: form.elements.font.value,
    fontSize: safeNumber(form.elements.fontSize.value, 36, 12, 48),
    align: ['left', 'center', 'right'].includes(form.elements.align.value) ? form.elements.align.value : 'center',
    style: contentStyle(form.elements.style.value),
    textColor: HEX.test(form.elements.textColor.value) ? form.elements.textColor.value : '#1C1A1F',
    styleColor: HEX.test(form.elements.styleColor.value) ? form.elements.styleColor.value : '#F8D8E6',
    homeBoard: existingData.homeBoard || placementForNew(type),
  };
  try {
    if (existing) await updateBoardItem(existing, { title, data });
    else await createElement(type, title, data);
    closeModal(); rerender();
  } catch (error) { fail(error); }
};
FORMS['home-vb-todo-title-form'] = async form => {
  const title = form.elements.title.value.trim();
  const color = form.elements.todoColor.value.trim();
  const item = byId(form.dataset.id);
  if (!title) { toast('Informe um título para a lista.', { error: true }); return; }
  if (!HEX.test(color)) { toast('Informe uma cor HEX válida para a nota.', { error: true }); return; }
  if (!item || item.data?.boardType !== 'todo') return;
  try {
    await updateBoardItem(item, { title: title.slice(0, 60), data: { ...item.data, todoColor: color.toUpperCase() } });
    S.ui.homeVbSelectedId = item.id;
    closeModal(); rerender();
  } catch (error) { fail(error); }
};
FORMS['home-vb-todo-add'] = async form => {
  const title = form.elements.task.value.trim();
  const item = byId(form.dataset.id);
  if (!title) { toast('Escreva uma tarefa antes de adicionar.', { error: true }); return; }
  if (!item || item.data?.boardType !== 'todo') return;
  const todoItems = Array.isArray(item.data.todoItems) ? item.data.todoItems : [];
  if (todoItems.length >= 100) { toast('A lista pode ter no máximo 100 tarefas.', { error: true }); return; }
  if (title.length > 80) { toast('A tarefa deve ter até 80 caracteres.', { error: true }); return; }
  try {
    await updateBoardItem(item, { data: { ...item.data, todoItems: [...todoItems, { id: uid(), text: title, done: false }] } });
    S.ui.homeVbSelectedId = item.id;
    rerender();
  } catch (error) { fail(error); }
};
ACTIONS['home-vb-todo-toggle'] = async button => {
  const item = byId(button.dataset.id);
  const index = Number(button.dataset.i);
  const todoItems = Array.isArray(item?.data?.todoItems) ? [...item.data.todoItems] : [];
  if (!item || item.data?.boardType !== 'todo' || !Number.isInteger(index) || index < 0 || index >= todoItems.length || !todoItems[index] || typeof todoItems[index].text !== 'string') return;
  todoItems[index] = { ...todoItems[index], done: todoItems[index].done !== true };
  try {
    await updateBoardItem(item, { data: { ...item.data, todoItems } });
    S.ui.homeVbSelectedId = item.id;
    rerender();
  } catch (error) { fail(error); }
};
ACTIONS['home-vb-todo-remove'] = async button => {
  const item = byId(button.dataset.id);
  const index = Number(button.dataset.i);
  const todoItems = Array.isArray(item?.data?.todoItems) ? item.data.todoItems : [];
  if (!item || item.data?.boardType !== 'todo' || !Number.isInteger(index) || index < 0 || index >= todoItems.length) return;
  try {
    await updateBoardItem(item, { data: { ...item.data, todoItems: todoItems.filter((_, position) => position !== index) } });
    S.ui.homeVbSelectedId = item.id;
    rerender();
  } catch (error) { fail(error); }
};
ACTIONS['home-vb-todo-color'] = async button => {
  const item = byId(button.dataset.id);
  const color = TODO_COLORS.find(option => option.value === button.dataset.v)?.value;
  if (!item || item.data?.boardType !== 'todo' || !color) return;
  try {
    await updateBoardItem(item, { data: { ...item.data, todoColor: color } });
    S.ui.homeVbSelectedId = item.id;
    rerender();
  } catch (error) { fail(error); }
};
ACTIONS['home-vb-color-menu'] = () => openColorEditor();
FORMS['home-vb-color-form'] = async form => {
  try {
    const current = form.dataset.id ? byId(form.dataset.id) : null;
    const colorShape = COLOR_SHAPES.find(({ id }) => id === form.elements.colorShape.value)?.id || 'rectangle';
    const data = { ...(current?.data || {}), boardType: 'color', color: HEX.test(form.elements.color.value) ? form.elements.color.value : '#F9C9DF', colorShape, homeBoard: current?.data?.homeBoard || placementForNew('color') };
    if (current) await updateBoardItem(current, { title: form.elements.content.value.trim(), data });
    else await createElement('color', form.elements.content.value.trim(), data);
    closeModal(); rerender();
  } catch (error) { fail(error); }
};
ACTIONS['home-vb-sticker-menu'] = () => openModal(modalShell('Adicionar adesivo',
  `<p class="home-vb-sticker-help">As formas podem receber qualquer cor depois de adicionadas.</p>
   <div class="home-vb-sticker-picker" role="group" aria-label="Formas">${STICKER_SHAPES.map(shape => `<button type="button" class="home-vb-sticker-choice" data-action="home-vb-sticker-add" data-type="shape" data-v="${shape.id}" aria-label="Adicionar forma ${shape.label}" title="${shape.label}" style="--vb-sticker-color:${shape.color}">${stickerSvg(shape)}</button>`).join('')}</div>
   <h3 class="home-vb-sticker-section">emoji</h3>
   <div class="home-vb-sticker-picker home-vb-emoji-picker" role="group" aria-label="Emojis">${STICKERS.map((sticker, index) => `<button type="button" class="home-vb-sticker-choice" data-action="home-vb-sticker-add" data-type="emoji" data-v="${index}" aria-label="Adicionar emoji ${index + 1}">${sticker}</button>`).join('')}</div>`,
  `<div class="right"><button type="button" class="btn ghost" data-action="close-modal">Cancelar</button></div>`), { size: 'wide' });
ACTIONS['home-vb-sticker-add'] = async button => {
  let title;
  let data = {};
  if (button.dataset.type === 'shape') {
    const shape = STICKER_SHAPES.find(({ id }) => id === button.dataset.v);
    if (!shape) return;
    title = shape.label;
    data = { stickerShape: shape.id, stickerColor: shape.color };
  } else if (button.dataset.type === 'emoji') {
    title = STICKERS[Number(button.dataset.v)];
    if (!title) return;
  } else return;
  try {
    const item = await createElement('sticker', title, data);
    S.ui.homeVbSelectedId = item.id;
    closeModal();
    rerender();
  } catch (error) { fail(error); }
};
ACTIONS['home-vb-background-menu'] = openBackgroundEditor;
ACTIONS['home-vb-bg-mode'] = button => {
  const form = document.querySelector('.home-vb-bg-form');
  if (!form) return;
  form.dataset.mode = button.dataset.v;
  form.querySelectorAll('[data-vb-bg-panel]').forEach(panel => { panel.hidden = panel.dataset.vbBgPanel !== button.dataset.v; });
  form.querySelector('button.solid').hidden = button.dataset.v === 'photo';
  document.querySelectorAll('.home-vb-bg-tabs [role=tab]').forEach(tab => tab.setAttribute('aria-selected', String(tab.dataset.v === button.dataset.v)));
};
FORMS['home-vb-background-form'] = async form => {
  const mode = form.dataset.mode;
  const background = mode === 'gradient'
    ? { mode, start: form.elements.gradientStart.value, end: form.elements.gradientEnd.value, angle: safeNumber(form.elements.angle.value, 135, 0, 360) }
    : { mode, color: form.elements.solidColor.value };
  try { await updateConfig({ background }); closeModal(); rerender(); } catch (error) { fail(error); }
};
PICK_HOOKS['vpin-home-background'] = async files => {
  const old = items('vpin').find(item => belongsToBoard(item) && item.data?.homeBoard?.background);
  try {
    const item = await save({ kind: 'vpin', title: 'Fundo do quadro', cat: 'self', data: { homeBoard: { boardId: currentBoardId(), background: true } } });
    const uploaded = await addPhotos(item.id, files.slice(0, 1));
    if (!uploaded.length) { await remove(item.id); return; }
    if (old) await remove(old.id);
    await updateConfig({ background: { mode: 'photo', itemId: item.id } });
    closeModal(); toast('Fundo atualizado.');
  } catch (error) { fail(error); }
};
PICK_HOOKS['vpin-home'] = async files => {
  let added = 0;
  try {
    for (const file of files) {
      const position = placementForNew('photo');
      const item = await save({ kind: 'vpin', title: '', cat: 'self', position: items('vpin').length, data: { homeBoard: position } });
      if ((await addPhotos(item.id, [file])).length) added += 1;
      else await remove(item.id);
    }
    if (added) toast(`${added === 1 ? 'Foto adicionada' : `${added} fotos adicionadas`} ao quadro.`);
  } catch (error) { fail(error); }
};
PICK_HOOKS['vpin-home-replace'] = async files => {
  const item = byId(S.ui.homeVbSelectedId);
  if (!item || !files.length) return;
  try {
    if (item.kind === 'vpin') {
      const oldPhotos = photosOf(item.id);
      const added = await addPhotos(item.id, files.slice(0, 1));
      if (!added.length) return;
      await deletePhotos(oldPhotos);
    } else {
      const source = await save({ kind: 'vpin', title: '', cat: 'self', data: { homeBoard: { boardId: currentBoardId(), sourceOnly: true } } });
      const added = await addPhotos(source.id, files.slice(0, 1));
      if (!added.length) { await remove(source.id); return; }
      const photo = added[0];
      await updateBoardItem(item, { data: { ...item.data, photoId: photo.id } });
    }
    toast('Foto substituída.');
  } catch (error) { fail(error); }
};
GROUPS['vpin-home'] = () => sortBy(items('vpin').filter(item => belongsToBoard(item) && !item.data?.homeBoard?.background && !item.data?.homeBoard?.sourceOnly), item => item.created_at, -1).flatMap(item => photosOf(item.id));

ACTIONS['home-vb-select'] = button => { if (config().locked) return; S.ui.homeVbSelectedId = button.dataset.id; rerender(); };
ACTIONS['home-vb-deselect'] = (button, event) => {
  if (event?.target !== button) return;
  S.ui.homeVbSelectedId = null; rerender();
};
ACTIONS['home-vb-edit-item'] = button => {
  const item = byId(button.dataset.id);
  if (!item) return;
  if (item.data?.boardType === 'todo') openTodoEditor(item);
  else if (item.data?.boardType === 'color') openColorEditor(item);
  else openTextEditor(item.kind === 'vpin' ? 'caption' : item.data?.boardType || 'text', item);
};
ACTIONS['home-vb-delete-item'] = button => confirmButton(button, 'Excluir elemento?', async () => {
  const item = byId(button.dataset.id);
  if (!item) return;
  try {
    if (item.kind === 'vboard' && item.data?.boardType === 'photo') {
      const photo = S.photos.find(entry => entry.id === item.data.photoId);
      const source = photo && byId(photo.item_id);
      await remove(item.id);
      if (source?.data?.homeBoard?.sourceOnly && !items('vboard').some(other => other.data?.photoId === photo.id)) await remove(source.id);
    } else if (item.kind === 'vboard') {
      pushHistory({ type: 'delete', item: snapshot(item), id: item.id, kind: item.kind });
      await remove(item.id);
    } else await remove(item.id);
    S.ui.homeVbSelectedId = null; rerender();
  } catch (error) { fail(error); }
});
ACTIONS['home-vb-duplicate'] = async () => {
  const item = byId(S.ui.homeVbSelectedId);
  if (!item) return;
  const position = positionOf(item, 0);
  const homeBoard = { ...position, x: Math.min(90, position.x + 4), y: Math.min(90, position.y + 4), z: position.z + 1 };
  try {
    const duplicate = item.kind === 'vpin'
      ? await saveBoardItem({ kind: 'vboard', title: item.title || '', position: items('vboard').length, data: { boardType: 'photo', photoId: photosOf(item.id)[0]?.id, homeBoard } })
      : await saveBoardItem({ kind: item.kind, title: item.title, position: items('vboard').length, data: { ...jsonCopy(item.data), homeBoard } });
    S.ui.homeVbSelectedId = duplicate.id; rerender();
  } catch (error) { fail(error); }
};
async function moveLayer(direction) {
  const entries = boardItems();
  const index = entries.findIndex(item => item.id === S.ui.homeVbSelectedId);
  const nextIndex = index + direction;
  if (index < 0 || nextIndex < 0 || nextIndex >= entries.length) return;
  [entries[index], entries[nextIndex]] = [entries[nextIndex], entries[index]];
  const changes = [];
  try {
    for (const [order, item] of entries.entries()) {
      const before = snapshot(item);
      const currentPosition = positionOf(item, order);
      const saved = await patch(item, { data: { ...item.data, homeBoard: { ...currentPosition, z: order + 1 } } });
      changes.push({ id: item.id, before, after: snapshot(saved) });
    }
    pushHistory({ type: 'batch', changes }); rerender();
  } catch (error) { fail(error); }
}
ACTIONS['home-vb-front'] = () => moveLayer(1);
ACTIONS['home-vb-back'] = () => moveLayer(-1);
ACTIONS['home-vb-frame'] = async button => {
  const item = byId(S.ui.homeVbSelectedId); if (!item || !['polaroid', 'clean', 'tape'].includes(button.dataset.v)) return;
  try { await updateBoardItem(item, { data: { ...item.data, homeBoard: { ...positionOf(item, 0), frame: button.dataset.v } } }); rerender(); } catch (error) { fail(error); }
};
ACTIONS['home-vb-caption-size'] = async button => {
  const item = byId(S.ui.homeVbSelectedId);
  const change = Number(button.dataset.v);
  if (!item || !Number.isFinite(change)) return;
  const captionFontSize = safeNumber(positionOf(item, 0).captionFontSize, 30, 12, 48);
  try {
    await updateBoardItem(item, { data: { ...item.data, homeBoard: { ...positionOf(item, 0), captionFontSize: safeNumber(captionFontSize + change, 30, 12, 48) } } });
    rerender();
  } catch (error) { fail(error); }
};
BINDS['home-vb-tape-color'] = async (input, type) => {
  if (type !== 'change') return;
  const item = byId(S.ui.homeVbSelectedId);
  const color = input.value.trim().toUpperCase();
  if (!item) return;
  if (!HEX.test(color)) { toast('Informe uma cor HEX válida.', { error: true }); return; }
  try {
    await updateBoardItem(item, { data: { ...item.data, homeBoard: { ...positionOf(item, 0), tapeColor: color } } });
    rerender();
  } catch (error) { fail(error); }
};
BINDS['home-vb-caption-color'] = async (input, type) => {
  if (type !== 'change') return;
  const item = byId(S.ui.homeVbSelectedId);
  const color = input.value.trim().toUpperCase();
  if (!item) return;
  if (!HEX.test(color)) { toast('Informe uma cor HEX válida.', { error: true }); return; }
  try {
    await updateBoardItem(item, { data: { ...item.data, homeBoard: { ...positionOf(item, 0), captionColor: color } } });
    rerender();
  } catch (error) { fail(error); }
};
BINDS['home-vb-caption'] = async (input, type) => {
  if (type !== 'change' || !['show', 'hide'].includes(input.value)) return;
  const item = byId(S.ui.homeVbSelectedId);
  if (!item) return;
  try {
    await updateBoardItem(item, { data: { ...item.data, homeBoard: { ...positionOf(item, 0), hideCaption: input.value === 'hide' } } });
    rerender();
  } catch (error) { fail(error); }
};
BINDS['home-vb-sticker-color'] = async (input, type) => {
  if (type !== 'change') return;
  const item = byId(S.ui.homeVbSelectedId);
  const color = input.value.trim().toUpperCase();
  if (!item || !stickerShapeFor(item)) return;
  if (!HEX.test(color)) { toast('Informe uma cor HEX válida.', { error: true }); return; }
  try {
    await updateBoardItem(item, { data: { ...item.data, stickerColor: color } });
    rerender();
  } catch (error) { fail(error); }
};
ACTIONS['home-vb-sticker-size'] = async button => {
  const item = byId(S.ui.homeVbSelectedId);
  const change = Number(button.dataset.v);
  if (!item || !stickerShapeFor(item) || !Number.isFinite(change) || change <= -100) return;
  const position = positionOf(item, boardItems().findIndex(entry => entry.id === item.id));
  const scale = 1 + change / 100;
  try {
    await updateBoardItem(item, { data: { ...item.data, homeBoard: {
      ...position,
      w: clamp(position.w * scale, 3, 100 - position.x),
      h: clamp(position.h * scale, 3, 100 - position.y),
    } } });
    rerender();
  } catch (error) { fail(error); }
};
ACTIONS['home-vb-sticker-border-size'] = async button => {
  const item = byId(S.ui.homeVbSelectedId);
  const change = Number(button.dataset.v);
  if (!item || !stickerShapeFor(item) || item.data?.stickerBorder === false || !Number.isFinite(change)) return;
  const stickerBorderWidth = safeNumber(item.data?.stickerBorderWidth, 4, 0.5, 12);
  try {
    await updateBoardItem(item, { data: { ...item.data, stickerBorderWidth: safeNumber(stickerBorderWidth + change, 4, 0.5, 12) } });
    rerender();
  } catch (error) { fail(error); }
};
BINDS['home-vb-sticker-border'] = async (input, type) => {
  if (type !== 'change' || !['show', 'hide'].includes(input.value)) return;
  const item = byId(S.ui.homeVbSelectedId);
  if (!item || !stickerShapeFor(item)) return;
  try {
    await updateBoardItem(item, { data: { ...item.data, stickerBorder: input.value === 'show' } });
    rerender();
  } catch (error) { fail(error); }
};
ACTIONS['home-vb-align'] = async button => {
  const item = byId(S.ui.homeVbSelectedId); if (!item || !['left', 'center', 'right'].includes(button.dataset.v)) return;
  try { await updateBoardItem(item, { data: { ...item.data, align: button.dataset.v } }); rerender(); } catch (error) { fail(error); }
};
async function updateSelectedProperty(key, value) {
  const item = byId(S.ui.homeVbSelectedId);
  if (!item || !['font', 'fontSize', 'align', 'style', 'textColor'].includes(key)) return;
  try { await updateBoardItem(item, { data: { ...item.data, [key]: value } }); rerender(); }
  catch (error) { fail(error); }
}
BINDS['home-vb-font'] = (input, type) => {
  if (type === 'change' && TEXT_FONTS.some(([font]) => font === input.value)) void updateSelectedProperty('font', input.value);
};
BINDS['home-vb-style'] = (input, type) => {
  if (type === 'change' && CONTENT_STYLES.some(([key]) => key === input.value)) void updateSelectedProperty('style', input.value);
};
BINDS['home-vb-text-color'] = (input, type) => {
  if (type !== 'change') return;
  const hex = input.value.trim();
  if (!HEX.test(hex)) { toast('Informe uma cor HEX válida.', { error: true }); return; }
  const controls = input.closest('.home-vb-color-controls');
  if (controls) controls.querySelectorAll('input').forEach(field => { if (field !== input) field.value = hex; });
  void updateSelectedProperty('textColor', hex);
};
ACTIONS['home-vb-size'] = button => {
  const item = byId(S.ui.homeVbSelectedId);
  if (!item) return;
  const current = safeNumber(item.data?.fontSize, 36, 12, 48);
  void updateSelectedProperty('fontSize', clamp(current + Number(button.dataset.v || 0), 12, 48));
};
ACTIONS['home-vb-confirm'] = () => { S.ui.homeVbSelectedId = null; rerender(); };
ACTIONS['home-vb-layout-menu'] = () => openModal(modalShell('Layouts do quadro',
  `<div class="home-vb-options" role="group" aria-label="Layouts">${LAYOUTS.map(([value, label]) => `<button type="button" class="home-vb-option" data-action="home-vb-layout-set" data-v="${value}"><span aria-hidden="true">${value === 'scattered' ? '▧' : value === 'neat' ? '▦' : '▥'}</span>${label}</button>`).join('')}</div>`,
  `<div class="right"><button type="button" class="btn ghost" data-action="close-modal">Fechar</button></div>`), { size: 'narrow' });
ACTIONS['home-vb-layout-set'] = async button => {
  const layout = button.dataset.v;
  if (!LAYOUTS.some(([value]) => value === layout)) return;
  const entries = boardItems();
  const changes = [];
  try {
    for (const [index, item] of entries.entries()) {
      const before = snapshot(item);
      let next;
      if (layout === 'scattered') next = { ...defaultPosition(item.boardType, index), boardId: currentBoardId(), z: index + 1 };
      else {
        const cols = layout === 'neat' ? 4 : 6;
        const rows = Math.max(1, Math.ceil(entries.length / cols));
        next = { x: 2 + (index % cols) * (96 / cols), y: 4 + Math.floor(index / cols) * (88 / rows), w: layout === 'neat' ? 21 : 15, h: layout === 'neat' ? Math.min(39, 82 / rows) : Math.min(29, 82 / rows), rotation: 0, boardId: currentBoardId(), z: index + 1 };
      }
      const saved = await patch(item, { data: { ...item.data, homeBoard: next } });
      changes.push({ id: item.id, before, after: snapshot(saved) });
    }
    if (changes.length) pushHistory({ type: 'batch', changes });
    await updateConfig({ layout }); closeModal(); rerender();
  } catch (error) { fail(error); }
};

function backgroundValue() {
  const value = config().background;
  if (value && typeof value === 'object') {
    if (value.mode === 'gradient' && HEX.test(value.start || '') && HEX.test(value.end || '')) return `linear-gradient(${safeNumber(value.angle, 135, 0, 360)}deg, ${value.start}, ${value.end})`;
    if (value.mode === 'solid' && HEX.test(value.color || '')) return value.color;
  }
  return '';
}
function renderObject(item, index, selectedId) {
  const type = item.boardType;
  const position = positionOf(item, index);
  const selected = item.id === selectedId;
  const objectStyle = contentStyle(item.data?.style);
  const stickerShape = type === 'sticker' ? stickerShapeFor(item) : null;
  const colorShape = type === 'color' ? colorShapeFor(item) : null;
  const colorShapeClass = colorShape && colorShape.id !== 'rectangle' ? ` home-vb-color-shaped home-vb-color-shape-${colorShape.id}` : '';
  const textAlign = ['left', 'center', 'right'].includes(item.data?.align) ? item.data.align : 'center';
  const customStyle = [
    type === 'photo' ? `--vb-tape-color:${position.tapeColor || '#E9D6A5'};--vb-caption-color:${position.captionColor || '#B0185E'};--vb-caption-size:${safeNumber(position.captionFontSize, 30, 12, 48)}px` : '',
    type === 'color' && HEX.test(item.data?.color || '') ? `--vb-card-color:${item.data.color}` : '',
    type === 'todo' ? `--vb-todo-color:${HEX.test(item.data?.todoColor || '') ? item.data.todoColor : TODO_COLORS[0].value}` : '',
    stickerShape ? `--vb-sticker-color:${HEX.test(item.data?.stickerColor || '') ? item.data.stickerColor : stickerShape.color}` : '',
    type !== 'photo' && type !== 'sticker' ? `--vb-text-color:${HEX.test(item.data?.textColor || '') ? item.data.textColor : '#1C1A1F'};--vb-text-size:${safeNumber(item.data?.fontSize, 36, 12, 48)}px;--vb-style-color:${HEX.test(item.data?.styleColor || '') ? item.data.styleColor : objectStyle === 'label' ? '#E3F58A' : '#F8D8E6'};--vb-font:${textFontOption(item.data?.font)?.[2] || 'var(--serif)'}` : '',
  ].filter(Boolean).join(';');
  const frame = type === 'photo' ? (item.data?.homeBoard?.frame || 'polaroid') : '';
  const isPhoto = type === 'photo' && item.photo;
  const hideCaption = position.hideCaption === true;
  const colorShapeMarkup = colorShape?.path ? colorShapeSvg(colorShape) : '';
  const todoItems = Array.isArray(item.data?.todoItems) ? item.data.todoItems.slice(0, 100) : [];
  const todoColor = HEX.test(item.data?.todoColor || '') ? item.data.todoColor.toUpperCase() : TODO_COLORS[0].value;
  const todoMarkup = type === 'todo' ? `<article class="home-vb-todo-card">
    <span class="home-vb-todo-tape" aria-hidden="true"></span>
    <h3 class="home-vb-todo-title">${esc(item.title || 'Minha lista')}</h3>
    <ul class="home-vb-todo-items">${todoItems.map((task, taskIndex) => {
      if (!task || typeof task.text !== 'string') return '';
      return `<li class="${task.done === true ? 'is-done' : ''}">
        <button type="button" class="home-vb-todo-check" data-vb-todo-field data-action="home-vb-todo-toggle" data-id="${esc(item.id)}" data-i="${taskIndex}" aria-label="${task.done === true ? 'Reabrir' : 'Concluir'}: ${esc(task.text)}" aria-pressed="${task.done === true}">${task.done === true ? icon('check') : ''}</button>
        <span>${esc(task.text)}</span>
        <button type="button" class="home-vb-todo-remove" data-vb-todo-field data-action="home-vb-todo-remove" data-id="${esc(item.id)}" data-i="${taskIndex}" aria-label="Remover tarefa: ${esc(task.text)}">${icon('close')}</button>
      </li>`;
    }).join('')}</ul>
    <form class="home-vb-todo-add" data-form="home-vb-todo-add" data-id="${esc(item.id)}">
      <button type="submit" data-vb-todo-field aria-label="Adicionar tarefa">${icon('plus')}</button>
      <input class="home-vb-todo-input" data-vb-todo-field name="task" type="text" maxlength="80" autocomplete="off" placeholder="Adicionar uma tarefa..." aria-label="Nova tarefa">
    </form>
    ${selected ? `<div class="home-vb-todo-colors" role="group" aria-label="Cor da nota">${TODO_COLORS.map(color => `<button type="button" data-action="home-vb-todo-color" data-id="${esc(item.id)}" data-v="${color.value}" aria-label="Cor ${color.label}" aria-pressed="${todoColor === color.value}" style="--vb-todo-swatch:${color.value}"></button>`).join('')}</div>` : ''}
  </article>` : '';
  const bubbleTailMarkup = objectStyle === 'bubble' && type !== 'photo' && type !== 'sticker'
    ? '<svg class="home-vb-bubble-tail" viewBox="0 0 24 14" aria-hidden="true"><path d="M1 0 L12 12 L23 0 Z" fill="var(--vb-style-color, #F8D8E6)"></path><path d="M2.8 2 L12 12 L21.2 2" fill="none" stroke="#1C1A1F" stroke-width="2"></path></svg>'
    : '';
  const text = type === 'todo' ? todoMarkup : type === 'sticker' ? stickerShape ? stickerSvg(stickerShape, item.data) : `<span class="home-vb-sticker" aria-label="Adesivo">${esc(item.title)}</span>` : isPhoto ? img(item.photo, { ratio: false, alt: item.title || 'Foto do quadro' }) : `<span class="home-vb-content-text" style="text-align:${textAlign}">${esc(item.title)}</span>`;
  const edit = type === 'sticker' ? '' : `<button type="button" data-action="home-vb-edit-item" data-id="${esc(item.id)}" aria-label="${isPhoto ? 'Editar legenda' : type === 'todo' ? 'Editar lista' : 'Editar elemento'}">${icon('edit')}</button>`;
  return `<figure class="home-vb-object home-vb-item ${isPhoto ? `home-vb-photo home-vb-frame-${frame}` : `home-vb-content home-vb-content-${type}${colorShapeClass} home-vb-style-${objectStyle}`} ${selected ? 'is-selected' : ''}" style="${positionStyle(position)};${customStyle}" data-vb-object data-id="${esc(item.id)}" data-action="home-vb-select" role="group" tabindex="0" aria-label="${esc(isPhoto ? item.title || 'Foto do quadro' : item.title || 'Elemento do quadro')}">
    ${colorShapeMarkup}${bubbleTailMarkup}${text}${isPhoto && item.title && !hideCaption ? `<figcaption class="home-vb-caption">${esc(item.title)}</figcaption>` : ''}
    ${selected ? `<button type="button" class="home-vb-handle home-vb-resize" data-vb-handle="resize" aria-label="Redimensionar elemento"></button><button type="button" class="home-vb-handle home-vb-rotate" data-vb-handle="rotate" aria-label="Girar elemento">↻</button>` : ''}
    <span class="home-vb-object-actions">${edit}<button type="button" data-action="home-vb-delete-item" data-id="${esc(item.id)}" aria-label="Excluir elemento">${icon('close')}</button></span>
  </figure>`;
}
function contextToolbar(item) {
  if (!item) return '';
  const photo = item.boardType === 'photo';
  const stickerShape = item.boardType === 'sticker' ? stickerShapeFor(item) : null;
  const text = ['text', 'quote', 'affirmation'].includes(item.boardType);
  const font = textFontOption(item.data?.font)?.[0] || 'serif';
  const style = contentStyle(item.data?.style);
  const color = HEX.test(item.data?.textColor || '') ? item.data.textColor : '#1C1A1F';
  const stickerColor = stickerShape && HEX.test(item.data?.stickerColor || '') ? item.data.stickerColor : stickerShape?.color;
  const stickerBorder = item.data?.stickerBorder !== false;
  const stickerBorderWidth = safeNumber(item.data?.stickerBorderWidth, 4, 0.5, 12);
  const position = positionOf(item, 0);
  const stickerSizeControl = stickerShape ? `<div class="home-vb-size-control home-vb-sticker-size-control" role="group" aria-label="Tamanho do adesivo"><button type="button" data-action="home-vb-sticker-size" data-v="-10" aria-label="Diminuir tamanho do adesivo">−</button><span>${Math.round(position.w)}%</span><button type="button" data-action="home-vb-sticker-size" data-v="10" aria-label="Aumentar tamanho do adesivo">+</button></div>` : '';
  const captionColor = position.captionColor || '#B0185E';
  const captionFontSize = safeNumber(position.captionFontSize, 30, 12, 48);
  return `<nav class="home-vb-context" aria-label="Editar elemento selecionado">
    <div class="home-vb-context-main">
      <button class="home-vb-tool home-vb-history-btn" data-action="home-vb-undo" ${historyIndex ? '' : 'disabled'} aria-label="Desfazer">${icon('undo')}</button><button class="home-vb-tool home-vb-history-btn" data-action="home-vb-redo" ${historyIndex < history.length ? '' : 'disabled'} aria-label="Refazer">${icon('undo', 'home-vb-redo-icon')}</button>
      <button class="home-vb-tool home-vb-pill" data-action="home-vb-front">${icon('up')} Frente</button><button class="home-vb-tool home-vb-pill" data-action="home-vb-back">${icon('down')} Atrás</button><button class="home-vb-tool home-vb-duplicate" data-action="home-vb-duplicate" aria-label="Duplicar">⧉<span>Duplicar</span></button>
      ${photo ? `<label class="home-vb-tool home-vb-pill" data-drop="" data-hook="vpin-home-replace">${icon('camera')} Trocar foto<input type="file" accept="image/*" class="sr-only" data-bind="photo-pick" data-hook="vpin-home-replace"></label><div class="home-vb-frame-options" role="group" aria-label="Estilo da moldura">${[['polaroid', 'Polaroid'], ['clean', 'Simples'], ['tape', 'Fita']].map(([value, label]) => `<button type="button" class="home-vb-tool home-vb-pill" data-action="home-vb-frame" data-v="${value}" aria-pressed="${position.frame === value}">${label}</button>`).join('')}</div><select class="input home-vb-select" aria-label="Legenda da foto" data-bind="home-vb-caption"><option value="show" ${position.hideCaption ? '' : 'selected'}>Com legenda</option><option value="hide" ${position.hideCaption ? 'selected' : ''}>Sem legenda</option></select><label class="home-vb-tool home-vb-caption-color" title="Cor da legenda"><span>Cor da legenda</span><input class="home-vb-caption-color-input" type="color" value="${captionColor}" data-bind="home-vb-caption-color" aria-label="Cor da legenda"></label><div class="home-vb-size-control home-vb-caption-size-control" role="group" aria-label="Tamanho da legenda"><button type="button" data-action="home-vb-caption-size" data-v="-2" aria-label="Diminuir tamanho da legenda">−</button><span>${captionFontSize}</span><button type="button" data-action="home-vb-caption-size" data-v="2" aria-label="Aumentar tamanho da legenda">+</button></div>${position.frame === 'tape' ? `<label class="home-vb-tool home-vb-tape-color" title="Cor da fita"><span>Cor da fita</span><input class="home-vb-tape-color-input" type="color" value="${position.tapeColor || '#E9D6A5'}" data-bind="home-vb-tape-color" aria-label="Cor da fita"></label>` : ''}` : ''}
      ${stickerShape ? `${stickerSizeControl}<label class="home-vb-tool home-vb-sticker-color" title="Cor do adesivo"><span>Cor</span><input class="home-vb-sticker-color-input" type="color" value="${stickerColor}" data-bind="home-vb-sticker-color" aria-label="Cor do adesivo"></label><select class="input home-vb-select" aria-label="Borda do adesivo" data-bind="home-vb-sticker-border"><option value="show" ${stickerBorder ? 'selected' : ''}>Com borda</option><option value="hide" ${stickerBorder ? '' : 'selected'}>Sem borda</option></select>${stickerBorder ? `<div class="home-vb-size-control home-vb-sticker-border-size" role="group" aria-label="Espessura da borda"><button type="button" data-action="home-vb-sticker-border-size" data-v="-0.5" aria-label="Diminuir espessura da borda">−</button><span>${stickerBorderWidth}</span><button type="button" data-action="home-vb-sticker-border-size" data-v="0.5" aria-label="Aumentar espessura da borda">+</button></div>` : ''}` : ''}
      ${text ? `<button class="home-vb-tool home-vb-pill" data-action="home-vb-edit-item" data-id="${esc(item.id)}">${icon('edit')} Texto</button>
        <select class="input home-vb-select" aria-label="Fonte do texto" data-bind="home-vb-font">${TEXT_FONTS.map(([value, label]) => `<option value="${value}" ${font === value ? 'selected' : ''}>${label}</option>`).join('')}</select>
        <div class="home-vb-size-control" aria-label="Tamanho do texto"><button type="button" data-action="home-vb-size" data-v="-2" aria-label="Diminuir tamanho">−</button><span>${safeNumber(item.data?.fontSize, 36, 12, 48)}</span><button type="button" data-action="home-vb-size" data-v="2" aria-label="Aumentar tamanho">+</button></div>
        <div class="home-vb-align" role="group" aria-label="Alinhamento">${[['left', 'Esquerda', 'Esquerda'], ['center', 'Centro', 'Centralizar'], ['right', 'Direita', 'Direita']].map(([value, label, actionLabel]) => `<button class="home-vb-tool" data-action="home-vb-align" data-id="${esc(item.id)}" data-v="${value}" aria-label="${actionLabel}" aria-pressed="${(item.data?.align || 'center') === value}">${label}</button>`).join('')}</div>
        <div class="home-vb-color-controls"><label class="home-vb-color-swatch" aria-label="Cor do texto"><input type="color" value="${color}" data-bind="home-vb-text-color"></label><input class="input home-vb-color-hex" type="text" value="${color}" maxlength="7" pattern="#[0-9A-Fa-f]{6}" aria-label="Código HEX da cor do texto" data-bind="home-vb-text-color"></div>
        <select class="input home-vb-select home-vb-style-select" aria-label="Estilo do bloco" data-bind="home-vb-style">${CONTENT_STYLES.map(([key, label]) => `<option value="${key}" ${style === key ? 'selected' : ''}>${label}</option>`).join('')}</select>` : ''}
      ${!photo && !text && item.boardType !== 'sticker' ? `<button class="home-vb-tool home-vb-pill" data-action="home-vb-edit-item" data-id="${esc(item.id)}">${icon('edit')} Editar</button>` : ''}
    </div>
    <div class="home-vb-context-actions"><button class="home-vb-tool home-vb-delete" data-action="home-vb-delete-item" data-id="${esc(item.id)}" aria-label="Excluir">${icon('trash')}</button><button class="home-vb-tool home-vb-confirm" data-action="home-vb-confirm" aria-label="Concluir edição">${icon('check')}</button></div>
  </nav>`;
}

function normalizeHistory(operation, direction) {
  const operations = operation.type === 'batch' ? operation.changes : [operation];
  return direction === 'undo' ? [...operations].reverse() : operations;
}
ACTIONS['home-vb-undo'] = async () => {
  if (!historyIndex) return;
  const operation = history[--historyIndex];
  try {
    for (const step of normalizeHistory(operation, 'undo')) {
      const item = byId(step.id);
      if (operation.type === 'batch') { if (item) await save({ ...item, ...step.before, data: jsonCopy(step.before.data) }); }
      else if (step.type === 'change') { if (item) await save({ ...item, ...step.before, data: jsonCopy(step.before.data) }); }
      else if (step.type === 'create') await remove(step.id);
      else if (step.type === 'delete') await save({ id: step.id, kind: step.kind, ...step.item });
    }
    S.ui.homeVbSelectedId = operation.id || operation.changes?.[0]?.id || null; rerender();
  } catch (error) { historyIndex += 1; fail(error); }
};
ACTIONS['home-vb-redo'] = async () => {
  if (historyIndex >= history.length) return;
  const operation = history[historyIndex++];
  try {
    for (const step of normalizeHistory(operation, 'redo')) {
      const item = byId(step.id);
      if (operation.type === 'batch') { if (item) await save({ ...item, ...step.after, data: jsonCopy(step.after.data) }); }
      else if (step.type === 'change') { if (item) await save({ ...item, ...step.after, data: jsonCopy(step.after.data) }); }
      else if (step.type === 'create') await save({ id: step.id, kind: step.kind, ...step.item });
      else if (step.type === 'delete') await remove(step.id);
    }
    S.ui.homeVbSelectedId = operation.id || operation.changes?.[0]?.id || null; rerender();
  } catch (error) { historyIndex -= 1; fail(error); }
};

export const GUIDE_SNAP_DISTANCE = 12;
const rectAnchors = (rect) => ({
  x: [rect.left, rect.left + rect.width / 2, rect.left + rect.width],
  y: [rect.top, rect.top + rect.height / 2, rect.top + rect.height],
});
const overlaps = (startA, endA, startB, endB) => startA < endB && startB < endA;
const nearestSnap = (candidates, threshold) => candidates
  .filter(candidate => Math.abs(candidate.delta) <= threshold)
  .sort((a, b) => Math.abs(a.delta) - Math.abs(b.delta) || (a.kind === b.kind ? 0 : a.kind === 'align' ? -1 : 1))[0] || null;

export function snapVisionBoardRect(rect, peers, {
  mode = 'move',
  canvasWidth,
  canvasHeight,
  threshold = GUIDE_SNAP_DISTANCE,
  margin = 0,
  gridSize = 0,
  snapToGrid = false,
  customGuides = [],
} = {}) {
  const snapped = { ...rect };
  const snaps = {};
  for (const axis of ['x', 'y']) {
    const horizontal = axis === 'x';
    const start = horizontal ? 'left' : 'top';
    const size = horizontal ? 'width' : 'height';
    const end = snapped[start] + snapped[size];
    const canvasSize = horizontal ? canvasWidth : canvasHeight;
    const inset = Math.min(Math.max(0, margin), canvasSize / 2);
    const canvasAnchors = canvasSize > 0
      ? [...new Set([0, inset, canvasSize / 2, canvasSize - inset, canvasSize])]
      : [];
    const customAnchors = customGuides
      .filter(guide => guide.axis === axis && Number.isFinite(guide.position) && guide.position >= 0 && guide.position <= canvasSize)
      .map(guide => guide.position);
    const candidates = [];
    if (mode === 'resize') {
      for (const peer of peers) {
        const peerStart = peer[start];
        const peerSize = peer[size];
        const peerEnd = peerStart + peerSize;
        const peerAnchors = [peerStart, peerStart + peerSize / 2, peerEnd];
        for (const target of peerAnchors) {
          candidates.push({ delta: target - end, kind: 'align' });
        }
        candidates.push({ delta: peerSize - snapped[size], kind: 'size' });
      }
      for (const target of canvasAnchors) candidates.push({ delta: target - end, kind: 'align' });
      for (const target of customAnchors) candidates.push({ delta: target - end, kind: 'guide' });
      if (snapToGrid && gridSize > 0) {
        const target = Math.round(end / gridSize) * gridSize;
        candidates.push({ delta: target - end, kind: 'grid', target });
      }
    } else {
      const anchors = [snapped[start], snapped[start] + snapped[size] / 2, end];
      const peerAnchors = peers.flatMap(peer => {
        const peerStart = peer[start];
        const peerSize = peer[size];
        return [peerStart, peerStart + peerSize / 2, peerStart + peerSize];
      });
      for (const ownAnchor of anchors) {
        for (const target of peerAnchors) candidates.push({ delta: target - ownAnchor, kind: 'align' });
      }
      for (const ownAnchor of anchors) {
        for (const target of canvasAnchors) candidates.push({ delta: target - ownAnchor, kind: 'align' });
        for (const target of customAnchors) candidates.push({ delta: target - ownAnchor, kind: 'guide' });
        if (snapToGrid && gridSize > 0) {
          const target = Math.round(ownAnchor / gridSize) * gridSize;
          candidates.push({ delta: target - ownAnchor, kind: 'grid', target });
        }
      }
      if (canvasSize > 0) {
        for (let first = 0; first < peers.length; first += 1) {
          for (let second = first + 1; second < peers.length; second += 1) {
            const a = peers[first];
            const b = peers[second];
            const crossStart = horizontal ? 'top' : 'left';
            const crossSize = horizontal ? 'height' : 'width';
            if (!overlaps(snapped[crossStart], snapped[crossStart] + snapped[crossSize], a[crossStart], a[crossStart] + a[crossSize])
              || !overlaps(snapped[crossStart], snapped[crossStart] + snapped[crossSize], b[crossStart], b[crossStart] + b[crossSize])) continue;
            const [before, after] = a[start] <= b[start] ? [a, b] : [b, a];
            const gap = after[start] - (before[start] + before[size]);
            if (gap < snapped[size]) continue;
            const desiredStart = before[start] + before[size] + (gap - snapped[size]) / 2;
            candidates.push({ delta: desiredStart - snapped[start], kind: 'spacing', before, after });
          }
        }
      }
    }
    const best = nearestSnap(candidates, threshold);
    if (!best) continue;
    if (mode === 'resize') snapped[size] = clamp(snapped[size] + best.delta, 1, canvasSize - snapped[start]);
    else snapped[start] = clamp(snapped[start] + best.delta, 0, canvasSize - snapped[size]);
    snaps[axis] = best;
  }

  const guides = [];
  for (const axis of ['x', 'y']) {
    const horizontal = axis === 'x';
    const start = horizontal ? 'left' : 'top';
    const size = horizontal ? 'width' : 'height';
    const anchors = mode === 'resize'
      ? [snapped[start] + snapped[size]]
      : [snapped[start], snapped[start] + snapped[size] / 2, snapped[start] + snapped[size]];
    const peersAnchors = peers.flatMap(peer => {
      const peerStart = peer[start];
      const peerSize = peer[size];
      return [peerStart, peerStart + peerSize / 2, peerStart + peerSize];
    });
    const canvasSize = horizontal ? canvasWidth : canvasHeight;
    const inset = Math.min(Math.max(0, margin), canvasSize / 2);
    const canvasAnchors = canvasSize > 0
      ? [...new Set([0, inset, canvasSize / 2, canvasSize - inset, canvasSize])]
      : [];
    const customAnchors = customGuides
      .filter(guide => guide.axis === axis && Number.isFinite(guide.position) && guide.position >= 0 && guide.position <= canvasSize)
      .map(guide => guide.position);
    const alignmentTargets = [...peersAnchors, ...canvasAnchors, ...customAnchors];
    for (const anchor of anchors) {
      if (alignmentTargets.some(target => Math.abs(target - anchor) <= 1)) guides.push({ type: 'align', axis, position: anchor });
    }
    const snap = snaps[axis];
    if (snap?.kind === 'grid') guides.push({ type: 'grid', axis, position: snap.target });
    if (snap?.kind === 'spacing') {
      const beforeEnd = snap.before[start] + snap.before[size];
      const afterStart = snap.after[start];
      const firstGap = snapped[start] - beforeEnd;
      const secondGap = afterStart - (snapped[start] + snapped[size]);
      if (horizontal) {
        const at = snapped.top + snapped.height / 2;
        guides.push({ type: 'gap', axis, start: beforeEnd, end: snapped.left, at, value: firstGap });
        guides.push({ type: 'gap', axis, start: snapped.left + snapped.width, end: afterStart, at, value: secondGap });
      } else {
        const at = snapped.left + snapped.width / 2;
        guides.push({ type: 'gap', axis, start: beforeEnd, end: snapped.top, at, value: firstGap });
        guides.push({ type: 'gap', axis, start: snapped.top + snapped.height, end: afterStart, at, value: secondGap });
      }
    }
    if (mode === 'resize' && snap?.kind === 'size') guides.push({ type: 'size', axis, position: snapped[start] + snapped[size] });
  }
  return { rect: snapped, guides };
}

function showVisionBoardGuides(canvas, guides, width, height) {
  let overlay = canvas.querySelector('.home-vb-alignment-guides');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.className = 'home-vb-alignment-guides';
    overlay.setAttribute('aria-hidden', 'true');
    canvas.append(overlay);
  }
  const lines = guides.map(guide => {
    if (guide.type === 'align') {
      return guide.axis === 'x'
        ? `<line class="vb-guide-align" x1="${guide.position}" y1="0" x2="${guide.position}" y2="${height}"/>`
        : `<line class="vb-guide-align" x1="0" y1="${guide.position}" x2="${width}" y2="${guide.position}"/>`;
    }
    if (guide.type === 'size') {
      const label = guide.axis === 'x' ? 'mesma largura' : 'mesma altura';
      return guide.axis === 'x'
        ? `<line class="vb-guide-size" x1="${guide.position}" y1="0" x2="${guide.position}" y2="${height}"/><text class="vb-guide-label" x="${guide.position}" y="14">${label}</text>`
        : `<line class="vb-guide-size" x1="0" y1="${guide.position}" x2="${width}" y2="${guide.position}"/><text class="vb-guide-label" x="${width - 5}" y="${guide.position - 5}" text-anchor="end">${label}</text>`;
    }
    const label = `${Math.max(0, Math.round(guide.value))} px`;
    return guide.axis === 'x'
      ? `<line class="vb-guide-gap" x1="${guide.start}" y1="${guide.at}" x2="${guide.end}" y2="${guide.at}"/><text class="vb-guide-label" x="${(guide.start + guide.end) / 2}" y="${guide.at - 5}">${label}</text>`
      : `<line class="vb-guide-gap" x1="${guide.at}" y1="${guide.start}" x2="${guide.at}" y2="${guide.end}"/><text class="vb-guide-label" x="${guide.at + 5}" y="${(guide.start + guide.end) / 2}">${label}</text>`;
  }).join('');
  overlay.innerHTML = `<svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" focusable="false">${lines}</svg>`;
}

function clearVisionBoardGuides(canvas) {
  canvas?.querySelector('.home-vb-alignment-guides')?.remove();
}

let pointerState = null;
let suppressBoardClick = false;
let presentationInterval = null;
if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', event => {
    const target = event.target;
    if (!target?.closest) return;
    if (target.closest('[data-vb-todo-field]')) return;
    const object = target.closest('[data-vb-object]');
    if (!object || target.closest('.home-vb-object-actions') || config().locked) return;
    const canvas = object.closest('.home-vb-canvas');
    const item = byId(object.dataset.id);
    if (!canvas || !item) return;
    const position = positionOf(item, boardItems().findIndex(entry => entry.id === item.id));
    const handle = target.closest('[data-vb-handle]');
    const mode = handle?.dataset.vbHandle || 'move';
    const canvasBounds = canvas.getBoundingClientRect();
    const bounds = {
      left: canvasBounds.left + canvas.clientLeft,
      top: canvasBounds.top + canvas.clientTop,
      width: canvas.clientWidth,
      height: canvas.clientHeight,
    };
    if (!bounds.width || !bounds.height) return;
    const rect = { left: object.offsetLeft, top: object.offsetTop, width: object.offsetWidth, height: object.offsetHeight };
    const peers = [...canvas.querySelectorAll('[data-vb-object]')]
      .filter(peer => peer !== object)
      .map(peer => ({ left: peer.offsetLeft, top: peer.offsetTop, width: peer.offsetWidth, height: peer.offsetHeight }));
    pointerState = { id: item.id, object, canvas, bounds, rect, peers, mode, startX: event.clientX, startY: event.clientY, position, minSize: stickerShapeFor(item) ? 3 : 8, moved: false };
    if (mode !== 'move') event.preventDefault();
  });
  document.addEventListener('pointermove', event => {
    if (!pointerState) return;
    const state = pointerState;
    const dx = event.clientX - state.startX, dy = event.clientY - state.startY;
    if (Math.abs(dx) + Math.abs(dy) > 3) state.moved = true;
    if (!state.moved) return;
    event.preventDefault();
    let { x, y, w, h, rotation } = state.position;
    if (state.mode === 'resize') {
      w = clamp(w + dx / state.bounds.width * 100, state.minSize, 100 - x);
      h = clamp(h + dy / state.bounds.height * 100, state.minSize, 100 - y);
    } else if (state.mode === 'rotate') {
      const centerX = state.bounds.left + (x + w / 2) / 100 * state.bounds.width;
      const centerY = state.bounds.top + (y + h / 2) / 100 * state.bounds.height;
      const start = Math.atan2(state.startY - centerY, state.startX - centerX);
      const current = Math.atan2(event.clientY - centerY, event.clientX - centerX);
      rotation = clamp(rotation + (current - start) * 180 / Math.PI, -180, 180);
    } else {
      x = clamp(x + dx / state.bounds.width * 100, 0, 100 - w);
      y = clamp(y + dy / state.bounds.height * 100, 0, 100 - h);
    }
    let guides = [];
    if (state.mode !== 'rotate') {
      const result = snapVisionBoardRect({
        left: x / 100 * state.bounds.width,
        top: y / 100 * state.bounds.height,
        width: w / 100 * state.bounds.width,
        height: h / 100 * state.bounds.height,
      }, state.peers, {
        mode: state.mode,
        canvasWidth: state.bounds.width,
        canvasHeight: state.bounds.height,
      });
      x = result.rect.left / state.bounds.width * 100;
      y = result.rect.top / state.bounds.height * 100;
      w = result.rect.width / state.bounds.width * 100;
      h = result.rect.height / state.bounds.height * 100;
      guides = result.guides;
    }
    state.next = { ...state.position, x, y, w, h, rotation };
    state.object.style.left = `${x}%`;
    state.object.style.top = `${y}%`;
    state.object.style.width = `${w}%`;
    state.object.style.height = `${h}%`;
    state.object.style.transform = `rotate(${rotation}deg)`;
    showVisionBoardGuides(state.canvas, guides, state.bounds.width, state.bounds.height);
  });
  const finishPointer = async (cancelled = false) => {
    const state = pointerState; pointerState = null;
    clearVisionBoardGuides(state?.canvas);
    if (!state) return;
    if (cancelled) {
      Object.assign(state.object.style, {
        left: `${state.position.x}%`, top: `${state.position.y}%`,
        width: `${state.position.w}%`, height: `${state.position.h}%`,
        transform: `rotate(${state.position.rotation}deg)`,
      });
      return;
    }
    if (!state.moved || !state.next) return;
    suppressBoardClick = true;
    S.ui.homeVbSelectedId = state.id;
    const item = byId(state.id);
    try { await updateBoardItem(item, { data: { ...item.data, homeBoard: state.next } }); rerender(); }
    catch (error) { fail(error); }
  };
  document.addEventListener('pointerup', () => finishPointer());
  document.addEventListener('pointercancel', () => finishPointer(true));
  document.addEventListener('click', event => {
    if (!suppressBoardClick || !event.target.closest?.('[data-vb-object]')) return;
    suppressBoardClick = false; event.preventDefault(); event.stopImmediatePropagation();
  }, true);
  document.addEventListener('keydown', event => {
    if (!config().locked && (event.key === 'Enter' || event.key === ' ') && event.target.matches?.('[data-vb-object]')) {
      event.preventDefault(); S.ui.homeVbSelectedId = event.target.dataset.id; rerender(); return;
    }
    if (event.key === 'Escape' && S.ui.homeVbPresent) { S.ui.homeVbPresent = false; rerender(); }
  });
}
function syncPresentation() {
  if (typeof document === 'undefined') return;
  clearInterval(presentationInterval);
  document.body?.classList.toggle('home-vb-presenting', Boolean(S.ui.homeVbPresent));
  if (!S.ui.homeVbPresent) return;
  const updateTimer = () => {
    const node = document.querySelector('[data-vb-timer]');
    if (!node) { clearInterval(presentationInterval); presentationInterval = null; return; }
    const remaining = Math.max(0, 300 - Math.floor((Date.now() - S.ui.homeVbPresentStarted) / 1000));
    node.textContent = `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`;
  };
  updateTimer(); presentationInterval = setInterval(updateTimer, 1000);
}
hooks.after.push(syncPresentation);
ACTIONS['home-vb-present'] = () => {
  S.ui.homeVbPresent = true; S.ui.homeVbPresentStarted = Date.now(); rerender();
};
ACTIONS['home-vb-present-close'] = () => { S.ui.homeVbPresent = false; rerender(); };
ACTIONS['home-vb-board-new'] = openNewBoardDialog;
ACTIONS['home-vb-lock'] = async () => {
  const locked = Boolean(config().locked);
  try {
    await updateConfig({ locked: !locked });
    if (!locked) {
      pointerState = null;
      S.ui.homeVbSelectedId = null;
    }
    rerender();
  } catch (error) {
    fail(error);
  }
};
ACTIONS['home-vb-journey-menu'] = () => {
  const current = config();
  openModal(modalShell('Configurar jornada',
    `<label class="field"><span>Nome da jornada</span><input class="input" name="title" maxlength="100" value="${esc(current.title || 'Minha jornada')}"></label><div class="form-grid two"><label class="field"><span>Data de início</span><input class="input" type="date" name="startDate" value="${esc(current.startDate || today())}"></label><label class="field"><span>Duração (dias)</span><input class="input" type="number" name="duration" min="1" max="365" value="${safeNumber(current.duration, 90, 1, 365)}"></label></div>`,
    `<span></span><div class="right"><button type="button" class="btn ghost" data-action="close-modal">Cancelar</button><button class="btn solid">Salvar jornada</button></div>`,
    { form: 'home-vb-journey-form' }), { size: 'narrow' });
};
FORMS['home-vb-journey-form'] = async form => {
  const startDate = form.elements.startDate.value;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) { toast('Escolha uma data de início válida.', { error: true }); return; }
  try {
    await updateConfig({ title: form.elements.title.value.trim() || 'Minha jornada', startDate, duration: safeNumber(form.elements.duration.value, 90, 1, 365) });
    closeModal(); rerender();
  } catch (error) { fail(error); }
};

export function visionBand() {
  const objects = boardItems();
  const selectedId = S.ui.homeVbSelectedId;
  const selected = objects.find(item => item.id === selectedId);
  const boardConfig = config();
  const background = backgroundValue();
  const backgroundPhotoItem = boardConfig.background?.mode === 'photo' ? byId(boardConfig.background.itemId) : items('vpin').find(item => belongsToBoard(item) && item.data?.homeBoard?.background);
  const backgroundPhoto = backgroundPhotoItem && photosOf(backgroundPhotoItem.id)[0];
  const legacyBackground = ['paper', 'grid', 'blush', 'sage'].includes(boardConfig.background) ? `home-vb-background-${boardConfig.background}` : '';
  const toolbar = `<nav class="home-vb-toolbar" aria-label="Cabeçalho e ferramentas do quadro"><div class="home-vb-tools">
    <label class="home-vb-tool" data-drop="" data-hook="vpin-home">${icon('camera')}<span>Foto</span><input type="file" accept="image/*" multiple class="sr-only" data-bind="photo-pick" data-hook="vpin-home"></label>
    <button class="home-vb-tool" data-action="home-vb-text" data-v="affirmation">${icon('sparkle')}<span>Afirmação</span></button><button class="home-vb-tool" data-action="home-vb-todo-add">${icon('check')}<span>Lista de tarefas</span></button><button class="home-vb-tool" data-action="home-vb-sticker-menu">${icon('star')}<span>Adesivo</span></button><button class="home-vb-tool" data-action="home-vb-color-menu">${icon('gridFour')}<span>Bloco de cor</span></button>
    </div><div class="home-vb-tools home-vb-tools-view"><button class="home-vb-tool" data-action="home-vb-background-menu">${icon('palette')}<span>Fundo</span></button></div></nav>`;
  const itemMarkup = objects.map((item, index) => renderObject(item, index, selectedId)).join('');
  const isPresenting = Boolean(S.ui.homeVbPresent);
  const locked = Boolean(boardConfig.locked);
  const boards = homeBoards();
  const canDeleteBoard = boards.length > 1;
  const deleteTitle = canDeleteBoard ? 'Apagar o quadro atual' : 'Crie outro quadro para poder apagar este';
  const head = `<div class="vb-head"><div class="vb-pick"><span class="kick">vision board</span><select class="input home-vb-board-select" aria-label="Selecionar quadro" data-bind="home-vb-board">${boards.map(board => `<option value="${esc(board.id)}" ${board.id === currentBoardId() ? 'selected' : ''}>${esc(board.title || 'Meu quadro')}</option>`).join('')}</select><button class="btn sm ghost home-vb-board-new" data-action="home-vb-board-new">${icon('plus')} Novo</button><button type="button" class="btn sm ghost home-vb-board-delete" data-action="home-vb-board-delete" aria-label="Apagar quadro atual" title="${esc(deleteTitle)}" ${canDeleteBoard ? '' : 'disabled'}>${icon('trash')} Apagar</button></div><div class="vb-right"><button class="btn sm" data-action="home-vb-lock" aria-pressed="${locked}">${icon(locked ? 'lockOpen' : 'lock')} ${locked ? 'Unlock board' : 'Lock board'}</button></div></div>`;
  return `<div class="home-vb-widget">${head}<section class="vision-hero home-vb-preview ${isPresenting ? 'home-vb-present' : ''} ${locked ? 'is-locked' : ''}" aria-label="Quadro de visão">
    ${toolbar}${contextToolbar(selected)}
    <div class="home-vb-canvas-wrap">
      <div class="home-vb-canvas${legacyBackground ? ` ${legacyBackground}` : ''} home-vb-layout-${LAYOUTS.some(([value]) => value === boardConfig.layout) ? boardConfig.layout : 'scattered'}" data-action="home-vb-deselect" data-drop="" data-hook="vpin-home" style="${background ? `background:${background}` : ''}">
        ${backgroundPhoto ? `<div class="home-vb-background-photo">${img(backgroundPhoto, { ratio: false, alt: 'Fundo do quadro' })}</div>` : ''}
        ${itemMarkup}
      </div>
      ${isPresenting ? '' : '<button type="button" class="widget-resize home-widget-resize" data-board-resize aria-label="Redimensionar quadro de visão" title="Arraste ou use as setas para redimensionar"></button>'}
    </div>
    ${isPresenting ? `<div class="home-vb-presentation-controls"><span>Momento de inspiração</span><strong data-vb-timer>05:00</strong><button class="btn" data-action="home-vb-present-close">${icon('close')} Sair da apresentação</button></div>` : ''}
    <p class="home-vb-hint">${locked ? 'Quadro bloqueado. Desbloqueie para mover os elementos.' : selected ? 'Arraste para mover · use os controles para redimensionar e girar.' : 'Selecione e arraste os elementos para compor seu quadro.'}</p>
  </section></div>`;
}
