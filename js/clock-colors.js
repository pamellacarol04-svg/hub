export const CLOCK_COLOR_KEY = 'hub-day-clock-colors';
export const CLOCK_COLOR_FIELDS = [
  ['track', 'Aro', '#E0E0E0'],
  ['dot', 'Pontos futuros', '#FDDDEC'],
  ['past', 'Pontos já passados', '#E9FBA7'],
  ['hour', 'Marcações das horas', 'Automático'],
  ['now', 'Rótulo Agora', 'Automático'],
  ['time', 'Hora atual', 'Automático'],
  ['message', 'Texto dos compromissos', 'Automático'],
  ['event', 'Arcos e marcas dos compromissos', 'Cor de cada compromisso'],
  ['marker', 'Fundo dos marcadores', 'Automático'],
];
export const CLOCK_COLOR_HEX = /^#[0-9a-f]{6}$/i;

export function readClockColors(storage = globalThis.localStorage) {
  if (!storage) return {};
  let saved;
  try { saved = JSON.parse(storage.getItem(CLOCK_COLOR_KEY)); } catch {}
  return Object.fromEntries(CLOCK_COLOR_FIELDS.flatMap(([key]) => {
    const value = saved?.[key];
    return typeof value === 'string' && CLOCK_COLOR_HEX.test(value) ? [[key, value]] : [];
  }));
}
