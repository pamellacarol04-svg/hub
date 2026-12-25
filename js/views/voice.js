export function bindVoice(modal,auto=false){
 const input=modal?.querySelector?.('#q-note,input[name="title"]');
 if(!input)return;
 const box=document.createElement('div');
 box.className='voice-row';
 box.innerHTML='<button type="button" class="btn sm">Ditar</button><small role="status">Português do Brasil · Revise antes de salvar. O navegador pode processar a voz online.</small>';
 input.closest('form').prepend(box);
 const button=box.querySelector('button'),status=box.querySelector('small');
 const API=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!API){
   button.disabled=true;
   status.textContent='Ditado indisponível neste navegador. Use o ditado do teclado ou digite abaixo.';
   return;
 }
 let active=null;
 const submit=input.form.querySelector('button:not([type]),button[type="submit"]');
 function finish(message){
   active=null;button.textContent='Ditar';button.disabled=false;button.setAttribute('aria-pressed','false');
   input.readOnly=false;if(submit)submit.disabled=false;
   status.textContent=message;
 }
 const watcher=new MutationObserver(()=>{if(!box.isConnected)dispose()});
 function dispose(){
   watcher.disconnect();modal.removeEventListener('close',dispose);
   const rec=active;active=null;rec?.abort();
 }
 watcher.observe(modal,{childList:true,subtree:true});
 modal.addEventListener('close',dispose);
 button.onclick=()=>{
   if(active){button.disabled=true;status.textContent='Finalizando…';active.stop();return}
   const before=input.value.trimEnd();
   const rec=new API();
   active=rec;rec.lang='pt-BR';rec.interimResults=true;rec.continuous=true;
   let clipped=false;
   button.textContent='Parar';button.setAttribute('aria-pressed','true');
   input.readOnly=true;if(submit)submit.disabled=true;
   status.textContent='Aguardando acesso ao microfone…';
   rec.onstart=()=>{if(active===rec)status.textContent='Ouvindo… Toque em Parar para revisar.'};
   rec.onresult=e=>{
     if(active!==rec)return;
     const speech=Array.from(e.results,r=>r[0].transcript.trim()).join(' ');
     const value=[before,speech].filter(Boolean).join(' ');
     const max=input.id==='q-note'?Math.max(0,300-(before.split('\n').pop()?.length||0))+before.length:input.maxLength;
     clipped=max>0&&value.length>max;
     input.value=clipped?value.slice(0,max):value;
     input.dispatchEvent(new Event('input',{bubbles:true}));
   };
   rec.onerror=e=>{
     if(active!==rec)return;
     finish(({'not-allowed':'Permita o microfone no navegador para ditar.','audio-capture':'Confira o microfone conectado.','no-speech':'Não ouvi a fala. Tente novamente.','network':'Confira sua conexão e tente novamente.'})[e.error]||'Ditado interrompido. Você pode continuar digitando.');
   };
   rec.onend=()=>{
     if(active!==rec)return;
     finish(clipped?'Limite do campo atingido. Revise o texto antes de salvar.':'Revise o texto antes de salvar.');
     input.focus();
   };
   try{rec.start()}catch{finish('Não foi possível iniciar o ditado. Tente novamente.')}
 };
 if(auto)button.click();
}
