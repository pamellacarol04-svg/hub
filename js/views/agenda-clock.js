import { today } from '../core.js';
import { meetingsOn } from '../hub.js';

const CLOCK_TONES = { sky: 'var(--c1)', blush: 'var(--c2)', butter: 'var(--c3)', sage: 'var(--c4)', lilac: 'var(--c6)' };
const clockMinutes = (value) => {
  const match = String(value || '').match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
};
export const clockPoint = (minute, radius) => {
  const angle = ((minute % 1440) / 1440) * Math.PI * 2 + Math.PI / 2;
  return { x: 120 + Math.cos(angle) * radius, y: 120 + Math.sin(angle) * radius };
};
export const clockArc = (start, end, radius) => {
  const duration = Math.min(1440, end - start);
  if (duration <= 0) return '';
  if (duration >= 1440) return `M 120 ${120 - radius} A ${radius} ${radius} 0 1 1 120 ${120 + radius} A ${radius} ${radius} 0 1 1 120 ${120 - radius}`;
  const a = clockPoint(start, radius); const b = clockPoint(end, radius);
  return `M ${a.x.toFixed(2)} ${a.y.toFixed(2)} A ${radius} ${radius} 0 ${duration > 720 ? 1 : 0} 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)}`;
};
export const agendaClockEvents = (day = today()) => meetingsOn(day).flatMap(event => {
  const start = clockMinutes(event.at);
  if (start === null) return [];
  const rawEnd = clockMinutes(event.to);
  const end = rawEnd === null ? null : rawEnd < start ? rawEnd + 1440 : rawEnd;
  return [{ ...event, start, end, color: event.color || CLOCK_TONES[event.tone] || 'var(--c1)' }];
});
