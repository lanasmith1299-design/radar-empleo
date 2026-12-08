'use strict';
let communityUnlocked=false,communitySaving=0,communityPendingRestore=null,communityProtectionBusy=false,communityLastActivity=Date.now();
const communityVault=new RadarCommunityStorage.Vault({storage:{getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value),removeItem:key=>localStorage.removeItem(key)},crypto:globalThis.crypto,withLock:navigator.locks?operation=>navigator.locks.request('radar-community-write',{mode:'exclusive'},operation):undefined});
function communityProtectionMessage(message,error=false){const element=document.getElementById('protection-status');element.textContent=message;element.dataset.error=String(error);}
function communityProtectionRefresh(){
  let info;try{info=communityVault.inspect();}catch{communityProtectionMessage('No se puede acceder al almacenamiento de este navegador. No se guardarán cambios. Prueba un navegador actualizado fuera del modo privado.',true);return;}
  document.getElementById('vault-create').hidden=communityUnlocked||info.exists||info.previous;
  document.getElementById('vault-open').hidden=communityUnlocked||!info.exists;
  document.getElementById('vault-actions').hidden=!communityUnlocked;
  document.getElementById('legacy-warning').hidden=!info.legacy;
  document.getElementById('vault-previous').hidden=!info.previous;
  const legacyActions=document.getElementById('vault-legacy-actions');if(legacyActions)legacyActions.hidden=!communityUnlocked||!info.legacy;
  if(!info.exists&&info.previous)document.getElementById('recovery').open=true;
  document.getElementById('private-preferences').hidden=!communityUnlocked;
  document.getElementById('preference-fields').disabled=!communityUnlocked||communityProtectionBusy;
  for(const select of document.querySelectorAll('[data-stage]'))select.disabled=communityProtectionBusy;
  document.getElementById('tracking-tab').disabled=!communityUnlocked;
  document.getElementById('offers-tab').disabled=!communityUnlocked;
  return info;
}
function communityFillPreferences(){
  const profile=communityState.profile;
  for(const [id,key]of [['country','country'],['other-country','otherCountry'],['category','category'],['years','years'],['minimum','minimum']])document.getElementById(id).value=profile[key];
  document.getElementById('part-time').checked=profile.partTime;
  document.getElementById('other-country-label').hidden=profile.country!=='other';
  document.getElementById('other-country').required=profile.country==='other';
}
function communityClearSecrets(){for(const input of document.querySelectorAll('input[type=password]'))input.value='';}
function communityCancelRestore(){communityPendingRestore=null;document.getElementById('restore-preview').hidden=true;document.getElementById('restore-description').textContent='';document.getElementById('restore-confirm').checked=false;document.getElementById('vault-file').value='';communityClearSecrets();}
function communityDownloadCopy(raw){const url=URL.createObjectURL(new Blob([raw],{type:'application/json'})),link=document.createElement('a');link.href=url;link.download='respaldo-radar-comunidad-cifrado-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
function communityActivate(state){communityState=state;communityUnlocked=true;communityLastActivity=Date.now();communityFillPreferences();communityCancelRestore();communityProtectionRefresh();communityRender();communityProtectionMessage(communityVault.warning||'Datos desbloqueados. Guardado cifrado activado.',Boolean(communityVault.warning));navigator.storage?.persist?.().catch(()=>{});}
async function communitySave(){
  if(!communityUnlocked){communityProtectionMessage('Desbloquea tus datos antes de guardar.',true);return false;}
  communitySaving++;communityProtectionMessage('Guardando cambios cifrados… No cierres esta pestaña todavía.');
  try{await communityVault.save(communityState);return true;}catch(error){communityProtectionMessage('No se guardaron los últimos cambios. '+error.message+' Puedes descargar una copia cifrada de esta sesión.',true);return false;}
  finally{communitySaving--;if(!communitySaving&&communityVault.isSaved(communityState)){document.getElementById('save-status').textContent='Cambios guardados y cifrados en este dispositivo.';communityProtectionMessage(communityVault.warning||'Guardado cifrado confirmado. Recuerda descargar una copia para recuperación.',Boolean(communityVault.warning));}else document.getElementById('save-status').textContent=communitySaving?'Guardando…':'Hay cambios sin guardar; descarga una copia antes de salir.';}
}
async function communityProtectionAction(action){
  if(communityProtectionBusy)return;
  communityProtectionBusy=true;
  communityProtectionRefresh();
  const controls=[...document.querySelectorAll('.protection button')];controls.forEach(control=>control.disabled=true);
  communityProtectionMessage('Procesando en este dispositivo… Espera sin cerrar esta pestaña.');
  try{await action();}catch(error){communityProtectionMessage(error.message||'No se completó la operación. Tus datos guardados no se han sustituido.',true);}finally{communityProtectionBusy=false;controls.forEach(control=>control.disabled=false);communityClearSecrets();communityProtectionRefresh();}
}
async function communityLock({force=false}={}){
  await communityVault.queue;
  if(communityUnlocked&&!force&&!communityVault.isSaved(communityState)&&!window.confirm('Hay cambios que no se guardaron. Si bloqueas ahora se perderán los cambios sin guardar. Cancela y descarga una copia cifrada primero. ¿Bloquear de todas formas?'))return;
  communityVault.lock();communityUnlocked=false;communityState=communityEmpty();communityTab='offers';communityShown=20;communityCancelRestore();communityFillPreferences();document.getElementById('save-status').textContent='';communityProtectionRefresh();communityRender();communityProtectionMessage('Datos bloqueados. Escribe tu contraseña para continuar.');
}
function communityAllowRestore(){if(communitySaving||communityUnlocked&&!communityVault.isSaved(communityState))throw Error('Primero guarda tus cambios actuales o descarga una copia y bloquéalos antes de restaurar.');}
async function communityPrepareRestore(raw,previous){
  communityAllowRestore();
  const expected=localStorage.getItem(RadarCommunityStorage.KEY),password=document.getElementById('vault-restore-password').value;
  if(!password)throw Error('Escribe la contraseña de la copia que quieres recuperar.');
  const result=await communityVault.read(raw,password);
  communityPendingRestore={result,expected,previous};
  document.getElementById('restore-description').textContent='Copia comprobada: '+Object.keys(result.state.tracking).length+' registros de seguimiento, guardada el '+communityDate(result.envelope.updated)+'. '+(previous?'Es una versión anterior: puede no incluir el último cambio. ':'')+'No se sustituirá nada hasta que confirmes.';
  document.getElementById('restore-preview').hidden=false;document.getElementById('restore-confirm').checked=false;
  communityProtectionMessage('Contraseña y copia comprobadas. Confirma abajo si quieres restaurarla.');
}
function communityProtectionSetup(){
  const legacyActions=document.createElement('div');legacyActions.id='vault-legacy-actions';legacyActions.className='actions';legacyActions.hidden=true;legacyActions.innerHTML='<button id="vault-export-legacy" type="button" class="secondary">Descargar copia cifrada de datos antiguos</button><button id="vault-clean-legacy" type="button" class="secondary">Retirar copia antigua ya protegida</button>';document.getElementById('vault-actions').insertAdjacentElement('afterend',legacyActions);
  const info=communityProtectionRefresh();if(info)communityProtectionMessage(!info.exists&&info.previous?'Existe una copia anterior en este navegador. Recupérala abajo para no empezar con datos vacíos.':'Desbloquea tus datos o crea su protección. La contraseña solo se usa en este dispositivo.');
  document.getElementById('vault-create').addEventListener('submit',event=>{event.preventDefault();communityProtectionAction(async()=>{const password=document.getElementById('vault-new-password').value;if(password!==document.getElementById('vault-repeat-password').value)throw Error('Las contraseñas no coinciden.');const state=communityVault.legacyState()||communityEmpty();communityActivate(await communityVault.create(password,state));});});
  document.getElementById('vault-open').addEventListener('submit',event=>{event.preventDefault();communityProtectionAction(async()=>{communityActivate(await communityVault.open(document.getElementById('vault-open-password').value));});});
  document.getElementById('vault-lock').addEventListener('click',()=>communityProtectionAction(()=>communityLock()));
  document.getElementById('vault-export').addEventListener('click',()=>communityProtectionAction(async()=>{if(!communityUnlocked)throw Error('Desbloquea tus datos antes de descargar una copia.');communityDownloadCopy(await communityVault.export(communityState));communityProtectionMessage('Copia cifrada preparada. Comprueba que se descargó y consérvala fuera de este navegador. Usa tu misma contraseña para recuperarla.');}));
  document.getElementById('vault-export-legacy').addEventListener('click',()=>communityProtectionAction(async()=>{if(!communityUnlocked)throw Error('Desbloquea tus datos antes de preparar la copia.');const legacy=communityVault.legacyState();if(!legacy)throw Error('Ya no hay una copia antigua.');communityDownloadCopy(await communityVault.seal(legacy));communityProtectionMessage('Copia antigua preparada cifrada, con tu contraseña actual. No se ha borrado su versión local; confirma la descarga antes de decidir qué conservar.');}));
  document.getElementById('vault-clean-legacy').addEventListener('click',()=>communityProtectionAction(async()=>{await communityVault.cleanupLegacy(communityState);communityProtectionMessage('La copia antigua ya protegida se retiró. Los datos actuales siguen cifrados.');}));
  document.getElementById('vault-import').addEventListener('submit',event=>{event.preventDefault();communityCancelPreparedOnly();communityProtectionAction(async()=>{const file=document.getElementById('vault-file').files[0];if(!file)throw Error('Selecciona un archivo de copia cifrada.');if(file.size>RadarCommunityStorage.MAX_BYTES*1.5)throw Error('El archivo supera el tamaño permitido.');await communityPrepareRestore(await file.text(),false);});});
  document.getElementById('vault-previous').addEventListener('click',()=>{communityCancelPreparedOnly();communityProtectionAction(async()=>{const raw=localStorage.getItem(RadarCommunityStorage.PREVIOUS);if(raw===null)throw Error('No hay una copia anterior en este navegador.');await communityPrepareRestore(raw,true);});});
  document.getElementById('restore-cancel').addEventListener('click',()=>{communityCancelRestore();communityProtectionMessage('Restauración cancelada. No se cambió ningún dato.');});
  document.getElementById('restore-apply').addEventListener('click',()=>communityProtectionAction(async()=>{communityAllowRestore();if(!communityPendingRestore||!document.getElementById('restore-confirm').checked)throw Error('Marca la confirmación antes de sustituir los datos.');const pending=communityPendingRestore;communityActivate(await communityVault.restore(pending.result,pending.expected,{previous:pending.previous}));communityProtectionMessage('Copia restaurada y guardada cifrada. Ya puedes continuar.');}));
  window.addEventListener('beforeunload',event=>{if(communitySaving||communityUnlocked&&!communityVault.isSaved(communityState)){event.preventDefault();event.returnValue='';}});
  window.addEventListener('pagehide',()=>{communityVault.lock();communityUnlocked=false;communityState=communityEmpty();communityCancelRestore();communityFillPreferences();communityProtectionRefresh();communityRender();});
  window.addEventListener('storage',event=>{if(communityUnlocked&&(event.key===RadarCommunityStorage.KEY||event.key===null)&&event.newValue!==communityVault.expected){if(!communitySaving&&communityVault.isSaved(communityState))communityLock({force:true});else communityProtectionMessage('Otra pestaña cambió o eliminó los datos. No se sobrescribirán. Descarga una copia de esta sesión antes de volver a abrirlos.',true);}});
  for(const type of ['pointerdown','keydown'])document.addEventListener(type,()=>{communityLastActivity=Date.now();});
  setInterval(()=>{if(communityUnlocked&&!communityProtectionBusy&&!communitySaving&&communityVault.isSaved(communityState)&&Date.now()-communityLastActivity>15*60000)communityLock({force:true});},30000);
}
function communityCancelPreparedOnly(){communityPendingRestore=null;document.getElementById('restore-preview').hidden=true;document.getElementById('restore-confirm').checked=false;}
