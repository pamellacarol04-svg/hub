export const minutes = s => /^([01]\d|2[0-3]):[0-5]\d$/.test(s) ? +s.slice(0,2)*60 + +s.slice(3) : null;
export const at = n => String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
export const span = n => n<60 ? n+' min' : Math.floor(n/60)+'h'+(n%60?String(n%60).padStart(2,'0'):'');
export function freeTime(events,now,end) {
  let cursor=now;
  const gaps=[];
  for(const e of [...events].sort((a,b)=>a.start-b.start)){
    if(e.start>=end || cursor>=end) break;
    if(e.start>cursor) gaps.push([cursor,e.start]);
    cursor=Math.max(cursor,e.end>e.start?e.end:e.start+30);
  }
  if(cursor<end) gaps.push([cursor,end]);
  return {gaps,total:gaps.reduce((sum,[a,b])=>sum+b-a,0),available:gaps[0]?.[0]===now?gaps[0][1]-now:0};
}
export function choices(tasks,day,available,energy){
  const open=tasks.filter(t=>!['done','archived','cancelled'].includes(t.status)&&!t.data?.archived);
  const ids=new Set(open.map(t=>t.id));
  return open.flatMap(t=>{
    const d=t.data||{};
    if(t.day>day || d.start>day || (d.fixedDate&&t.day&&t.day<day) ||
      (Array.isArray(d.requires)&&d.requires.some(id=>ids.has(id))) || (t.day===day&&minutes(d.ganttFrom)!==null))return [];
    const estimate=Number(d.fitMinutes)>0?Number(d.fitMinutes):25;
    const effort=Number(d.fitEnergy)||2;
    const late=t.day&&t.day<day;
    const priority=({high:3,med:2,low:1})[t.cat]||2;
    const score=(late?80:t.day===day?40:0)+priority*10+(t.status==='doing'?5:0)-Math.abs(effort-energy);
    return [{t,estimate,effort,score,reason:late?'Em atraso':t.day===day?'Hoje':'Sem data',fits:estimate<=available&&effort<=energy}];
  }).sort((a,b)=>b.score-a.score||a.estimate-b.estimate);
}
