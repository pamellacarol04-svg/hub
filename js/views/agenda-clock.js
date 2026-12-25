import { today, addDays } from '../core.js';
import { tasks, meetingsOn } from '../hub.js';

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
const scheduled = day => [...meetingsOn(day), ...tasks().filter(t=>t.day===day && t.status!=='done' && !t.data?.archived && t.data?.ganttFrom && (!t.data.start || t.data.start===day)).map(t=>({t:t.title,id:t.id,at:t.data.ganttFrom,to:t.data.ganttTo,tone:'lilac'}))].flatMap(event => {
  const start = clockMinutes(event.at);
  if (start === null) return [];
  const rawEnd = clockMinutes(event.to);
  const end = rawEnd === null ? null : rawEnd < start ? rawEnd + 1440 : rawEnd;
  return [{ ...event, start, end, color: event.color || CLOCK_TONES[event.tone] || 'var(--c1)' }];
});

export const agendaClockEvents = (day=today()) => [
  ...scheduled(addDays(day,-1)).filter(e=>e.end>1440).map(e=>({...e,start:0,at:'00:00',end:e.end-1440})),
  ...scheduled(day).map(e=>e.end>1440?{...e,end:1440}:e)
].sort((a,b)=>a.start-b.start);
