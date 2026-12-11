(function(root){
  'use strict';
  let controller;
  function install(){
    if(controller)return controller;
    const state={open:false,busy:false,pending:0,error:'',conflict:false,prepared:null,text:'',recovery:false,previous:false};
    const local={getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value),removeItem:key=>localStorage.removeItem(key)};
    const originalRender=render;
    let vault;
    try{vault=new RadarProStorage.Vault({storage:local,crypto:root.crypto,profileIds:PERFILES.map(p=>p.id),withLock:navigator.locks?operation=>navigator.locks.request('radar-pro-write',{mode:'exclusive'},operation):undefined});}catch{state.error='No se pudo iniciar la protección local. Recarga; no se guardarán datos sin cifrar.';}
    const requireOpen=()=>{if(!state.open||!vault?.session)throw new Error('Desbloquea tus datos para continuar.');};
    const value=id=>document.getElementById(id)?.value||'';
    const inspect=()=>{try{return vault?vault.inspect():{};}catch{state.error='El navegador no permite acceder al almacenamiento local. Conserva tus respaldos.';return {};}};
    const errorText=()=>state.error?'<p class="note" role="alert">'+esc(state.error)+'</p>':'';
    const counts=data=>PERFILES.map(p=>{const x=data.perfiles[p.id]||{};return esc(p.nombre)+': '+Object.keys(x.cvs||{}).length+' CVs y '+Object.keys(x.seguimiento||{}).length+' seguimientos';}).join(' · ');
    function recovery(){
      const disabled=state.busy?' disabled':'';
      return '<details id="pro-recovery" '+(state.recovery?'open':'')+'><summary>Recuperar o combinar un respaldo</summary><div class="stack" style="margin-top:12px">'+
        '<label class="f" for="pro-restore-file">Archivo de respaldo Pro<input id="pro-restore-file" type="file" accept="application/json,.json" data-change="proRestoreFile"'+disabled+'></label>'+(state.text?'<p class="small">Archivo seleccionado. Todavía no se ha guardado.</p>':'')+
        '<label class="f" for="pro-restore-password">Contraseña del respaldo cifrado<input id="pro-restore-password" type="password" autocomplete="off"'+disabled+'></label><div class="row"><button class="btn" data-act="proCheckBackup"'+disabled+'>Comprobar respaldo cifrado</button><button class="btn" data-act="proCheckPrevious"'+disabled+'>Comprobar copia anterior del navegador</button></div>'+
        '<details><summary>Importar respaldo antiguo sin cifrar</summary><div class="stack" style="margin-top:10px"><p class="small">El archivo antiguo original permanece sin cifrar fuera de Radar. Aquí se comprobará y guardará cifrado. Usa cuatro palabras y veinte caracteres o más.</p><label class="f" for="pro-legacy-password">Contraseña nueva para esta copia<input id="pro-legacy-password" type="password" autocomplete="new-password"'+disabled+'></label><label class="f" for="pro-legacy-repeat">Repite la contraseña<input id="pro-legacy-repeat" type="password" autocomplete="new-password"'+disabled+'></label><button class="btn" data-act="proCheckLegacy"'+disabled+'>Comprobar respaldo antiguo</button></div></details>'+
        (state.prepared?'<section class="card pad stack" id="pro-restore-preview"><h3>Respaldo comprobado</h3><p>'+counts(state.prepared.state)+'</p><p class="small">'+(state.open?'Se combinará con tus datos, conservando la contraseña de este navegador.':'Se restaurará esta copia. La copia cifrada actual, si existe, se conserva como anterior.')+'</p><label class="check"><input id="pro-restore-confirm" type="checkbox"> Confirmo que quiero '+(state.open?'combinar':'restaurar')+' esta copia.</label><div class="row"><button class="btn primary" data-act="proConfirmRestore"'+disabled+'>Confirmar restauración</button><button class="btn" data-act="proCancelRestore"'+disabled+'>Cancelar restauración</button></div></section>':'')+'</div></details>';
    }
    function gate(){
      const status=inspect(),disabled=state.busy?' disabled':'';
      return '<header class="top"><div class="top-row"><div class="brand"><h1>Radar Empleo Pro</h1><small>2.0 · Tus datos en este dispositivo</small></div>'+vThemeSelector()+'</div></header><main style="max-width:760px"><section class="card pad stack" aria-label="Protección de datos Pro"><h2>'+(status.exists?'Desbloquea tus datos':'Protege tus CVs y postulaciones')+'</h2><p>Los perfiles, CVs y el seguimiento se guardan cifrados con tu contraseña en este navegador. La contraseña no se guarda. Conserva una copia cifrada y tu contraseña: no podremos recuperarla si la olvidas.</p>'+
        (status.legacy?'<p class="note" id="pro-legacy-warning">Hay una copia antigua sin cifrar. Se conservará hasta comprobar que sus datos se guardaron cifrados.</p>':'')+errorText()+
        '<label class="f" for="pro-password">'+(status.exists?'Contraseña':'Crea una contraseña de cuatro palabras y veinte caracteres o más')+'<input id="pro-password" type="password" autocomplete="'+(status.exists?'current-password':'new-password')+'"'+disabled+'></label>'+(!status.exists?'<label class="f" for="pro-repeat">Repite la contraseña<input id="pro-repeat" type="password" autocomplete="new-password"'+disabled+'></label>':'')+
        '<button class="btn primary" data-act="'+(status.exists?'proOpen':'proCreate')+'"'+disabled+'>'+(state.busy?'Comprobando…':status.exists?'Desbloquear mis datos':'Proteger mis datos')+'</button>'+recovery()+'</section></main>';
    }
    function panel(){
      const message=state.conflict?'Otra pestaña cambió los datos. Descarga un respaldo de esta sesión antes de volver a abrir.':state.pending?'Guardando cambios cifrados…':vault.isSaved(STORE)?'Datos guardados y cifrados en este dispositivo.':'Hay cambios sin guardar. Descarga un respaldo cifrado antes de cerrar.';
      return '<section class="card pad stack" id="pro-protection" aria-label="Estado de protección"><div class="row between"><p class="small" role="status" style="margin:0">'+esc(message)+'</p><div class="row"><button class="btn small" data-act="proExport">Descargar respaldo cifrado</button><button class="btn small" data-act="proLock">Bloquear mis datos</button></div></div>'+errorText()+(vault.warning?'<p class="note" role="alert">'+esc(vault.warning)+'</p>':'')+(inspect().legacy?'<p class="note">Todavía existe una copia antigua sin cifrar. No se eliminarán datos distintos automáticamente.</p><button class="btn small" data-act="proCleanup">Retirar copia antigua coincidente</button>':'')+(S.tab==='perfil'||state.recovery?recovery():'')+'</section>';
    }
    render=function(){
      if(location.protocol==='file:')return;
      const app=document.getElementById('app'),fields=new Map(),focused=document.activeElement?.id;
      for(const input of app.querySelectorAll('input[id^="pro-"]'))if(input.type!=='file')fields.set(input.id,{value:input.value,checked:input.checked});
      if(!state.open)app.innerHTML=gate();else{originalRender();app.querySelector('main')?.insertAdjacentHTML('afterbegin',panel());}
      for(const [id,field] of fields){const input=document.getElementById(id);if(input){input.value=field.value;input.checked=field.checked;}}
      if(focused?.startsWith('pro-'))document.getElementById(focused)?.focus({preventScroll:true});
    };
    guardarStore=async function(sinSync){
      requireOpen();if(state.conflict)throw new Error('Otra pestaña cambió los datos. Conserva esta sesión como respaldo cifrado.');
      vaultLocalRev++;state.pending++;state.error='';
      try{await vault.save(STORE);S.storeMissing=false;if(!sinSync&&S.vault.unlocked)programarSyncVault();return true;}
      catch(error){state.error=String(error.message||error);toast(state.error,'bad');throw error;}
      finally{state.pending--;if(S.ready)render();}
    };
    async function adopt(data){
      STORE=normalizarStore(data);state.open=true;state.conflict=false;state.prepared=null;state.text='';state.recovery=false;S.storeMissing=false;
      // Los valores por defecto se reconstruyen al abrir, sin pisar la copia anterior.
      vault.savedState=JSON.stringify(STORE);
      const token=local.getItem(VAULT_TOKEN_KEY);
      if(token&&STORE.secretos?.vaultToken!==token){STORE.secretos=Object.assign({},STORE.secretos,{vaultToken:token});await guardarStore(true);}
      if(token&&local.getItem(VAULT_TOKEN_KEY)===token&&local.getItem(RadarProStorage.KEY)===vault.expected){try{local.removeItem(VAULT_TOKEN_KEY);if(local.getItem(VAULT_TOKEN_KEY)!==null)throw Error();}catch{vault.warning='No se pudo retirar el token antiguo sin cifrar. Cierra las pestañas antiguas y vuelve a desbloquear.';}}
      construir();render();
    }
    async function open(password){await adopt(await vault.open(password));}
    async function create(password,repeat){if(password!==repeat)throw new Error('Las contraseñas no coinciden.');await adopt(await vault.create(password,vault.legacyState()||STORE));}
    async function exportBackup(){requireOpen();const safe=storeParaBovedaFrom(STORE);safe.exportado=nowISO();const text=await vault.export(safe);await guardarArchivo('respaldo-radar-cifrado-'+new Date().toISOString().slice(0,10)+'.json',Promise.resolve(new Blob([text],{type:'application/json'})));return text;}
    exportarRespaldo=exportBackup;
    importarRespaldo=async text=>{state.text=String(text);state.recovery=true;state.prepared=null;render();};
    async function prepareBackup(text,password,{previous=false,legacy=false,repeat}={}){
      if(state.pending)throw new Error('Espera a que termine el guardado antes de comprobar un respaldo.');
      if(!state.open&&!inspect().exists&&inspect().legacy){let validLegacy=false;try{validLegacy=!!vault.legacyState();}catch{}if(validLegacy)throw new Error('Protege primero los datos antiguos del navegador. Después podrás combinar el respaldo.');}
      let prepared;if(legacy){if(password!==repeat)throw new Error('Las contraseñas no coinciden.');let data;try{data=JSON.parse(text);}catch{throw new Error('El respaldo antiguo no contiene JSON válido.');}prepared=await vault.preparePlain(password,data);}else prepared=await vault.read(text,password);
      state.prepared={...prepared,expected:local.getItem(RadarProStorage.KEY)};state.previous=previous;state.recovery=true;render();return prepared;
    }
    async function confirmRestore(){
      if(!state.prepared)throw new Error('Comprueba primero el respaldo.');const prepared=state.prepared;
      if(state.open){if(local.getItem(RadarProStorage.KEY)!==prepared.expected)throw new Error('Los datos cambiaron después de comprobar el respaldo. Vuelve a comprobarlo.');const secrets=STORE.secretos,key=STORE.ia.geminiKey;STORE=mergeBoveda(STORE,prepared.state);STORE.secretos=secrets;STORE.ia.geminiKey=key;await guardarStore(true);state.prepared=null;state.text='';state.recovery=false;construir();render();}
      else await adopt(await vault.restore(prepared,prepared.expected,{previous:state.previous}));
    }
    async function doLock(discard=false){
      await vault.queue;if(!discard&&!vault.isSaved(STORE))throw new Error('Hay cambios sin guardar. Descarga una copia cifrada antes de bloquear.');if(S.vault.syncing)throw new Error('Espera a que termine la sincronización antes de bloquear.');
      clearTimeout(vaultTimer);Object.values(S.busy).forEach(item=>item.ctl?.abort());S.batch.cancelled=true;(S.ev.files||[]).forEach(file=>{if(file.url)URL.revokeObjectURL(file.url);});
      root.RadarMediaUI?.close?.();vault.lock();state.open=false;state.error='';state.conflict=false;state.prepared=null;state.text='';state.recovery=false;STORE=storeVacio();Object.assign(S,{d:{},out:{},jobs:[],cvs:[],profile:null,paquetes:{},gmail:{},runs:[],add:{},busy:{},modal:null,selCv:null,selJob:null,q:'',ev:{turns:[],files:[]},post:{jobId:null,cvId:null}});Object.assign(S.vault,{unlocked:false,password:null,pending:false,error:''});render();
    }
    async function lock(){requireOpen();await vault.queue;if(!vault.isSaved(STORE)||Object.keys(S.d).some(key=>!key.startsWith('vault:'))){confirmar('Bloquear datos','Los cambios y borradores sin guardar se descartarán. Descarga una copia cifrada antes si quieres conservarlos.','Descartar y bloquear',()=>doLock(true));return;}await doLock();}
    const action=fn=>async()=>{if(state.busy)return;state.busy=true;state.error='';try{await fn();}catch(error){state.error=String(error.message||error);}finally{state.busy=false;document.querySelectorAll('input[type="password"][id^="pro-"]').forEach(input=>input.value='');render();}};
    Object.assign(ACT,{proCreate:action(()=>create(value('pro-password'),value('pro-repeat'))),proOpen:action(()=>open(value('pro-password'))),proExport:action(exportBackup),proLock:action(lock),proCleanup:action(async()=>{requireOpen();await vault.cleanupLegacy(STORE,value=>{const safe=normalizarStore(value);safe.secretos={vaultToken:''};return safe;});}),proCheckBackup:action(()=>prepareBackup(state.text,value('pro-restore-password'))),proCheckLegacy:action(()=>prepareBackup(state.text,value('pro-legacy-password'),{legacy:true,repeat:value('pro-legacy-repeat')})),proCheckPrevious:action(()=>prepareBackup(local.getItem(RadarProStorage.PREVIOUS)||'',value('pro-restore-password'),{previous:true})),proConfirmRestore:action(async()=>{if(!document.getElementById('pro-restore-confirm')?.checked)throw new Error('Confirma que quieres restaurar o combinar la copia comprobada.');await confirmRestore();}),proCancelRestore(){state.prepared=null;state.text='';state.error='';render();}});
    async function selectedFile(input){state.text='';state.prepared=null;const file=input.files?.[0];if(!file)return;if(file.size>RadarProStorage.MAX_INPUT)throw new Error('El archivo supera el tamaño admitido de 12 MB.');state.text=await file.text();state.recovery=true;render();}
    CHANGE.proRestoreFile=input=>{selectedFile(input).catch(error=>{state.error=String(error.message||error);render();});};CHANGE.importar=CHANGE.proRestoreFile;ACT.exportar=ACT.proExport;
    const mutators={guardarJob,borrarJobLocal,nuevoJobEn,guardarCv,nuevoCv,borrarCvLocal,guardarPaquete};
    guardarJob=(...args)=>{requireOpen();return mutators.guardarJob(...args);};borrarJobLocal=(...args)=>{requireOpen();return mutators.borrarJobLocal(...args);};nuevoJobEn=(...args)=>{requireOpen();return mutators.nuevoJobEn(...args);};guardarCv=(...args)=>{requireOpen();return mutators.guardarCv(...args);};nuevoCv=(...args)=>{requireOpen();return mutators.nuevoCv(...args);};borrarCvLocal=(...args)=>{requireOpen();return mutators.borrarCvLocal(...args);};guardarPaquete=(...args)=>{requireOpen();return mutators.guardarPaquete(...args);};
    window.addEventListener('storage',event=>{if(event.key===RadarProStorage.LEGACY&&event.newValue!==null&&state.open){vault.warning='Una pestaña antigua volvió a guardar datos sin cifrar. Ciérrala antes de combinar sus cambios.';render();}if(event.key!==RadarProStorage.KEY||!state.open||event.newValue===vault.expected)return;if(vault.isSaved(STORE)&&!state.pending&&!Object.keys(S.d).length)doLock().catch(error=>{state.error=String(error.message||error);render();});else{state.conflict=true;state.error='Otra pestaña cambió los datos. La sesión y sus borradores siguen abiertos. El respaldo cifrado conserva los cambios de la sesión; guarda o conserva por separado los borradores pendientes antes de cerrar.';render();}});
    window.addEventListener('beforeunload',event=>{if(state.open&&(state.pending||!vault.isSaved(STORE)||Object.keys(S.d).length)){event.preventDefault();event.returnValue='';}});
    controller={state,vault,open,create,exportBackup,prepareBackup,confirmRestore,lock};return controller;
  }
  root.RadarProPrivacy={install,get controller(){return controller;}};
})(typeof globalThis!=='undefined'?globalThis:this);
