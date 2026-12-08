(function(root){
  'use strict';
  const KEY='radar-community.v2',PREVIOUS=KEY+'.previous',LEGACY='radar-community.v1',ITERATIONS=600000,MAX_BYTES=4*1024*1024;
  const STAGES=['guardada','postulada','evaluacion','entrevista','oferta','contratada','entrenamiento','incorporada','rechazada','descartada'];
  const JOB_FIELDS=['id','fuente','url','url_fuente','puesto','empresa','ubicacion','pago_texto','pago_min_hora','pago_max_hora','tipo','publicada','vista_primera_vez','vista_ultima_vez','descripcion','descripcion_completa','descripcion_truncada','revision'];
  const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
  const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
  const fail=message=>{throw new Error(message);};
  function validateState(value){
    if(!object(value)||value.version!==1||!object(value.profile)||!object(value.tracking))fail('Esta copia no contiene datos reconocidos de Radar Comunidad.');
    if(Object.keys(value).some(key=>!['version','profile','tracking'].includes(key)))fail('Esta copia contiene campos ajenos a Comunidad.');
    const profileFields=['country','otherCountry','category','years','minimum','partTime'];
    if(Object.keys(value.profile).some(key=>!profileFields.includes(key)))fail('Las preferencias de la copia no son válidas.');
    const profile={country:'',otherCountry:'',category:'',years:'',minimum:'',partTime:false};
    for(const key of profileFields){const field=Object.hasOwn(value.profile,key)?value.profile[key]:profile[key];if(typeof field!==typeof profile[key]||(typeof field==='string'&&field.length>100))fail('Hay una preferencia con formato no válido.');profile[key]=field;}
    for(const key of ['years','minimum'])if(profile[key]!==''&&(!Number.isFinite(Number(profile[key]))||Number(profile[key])<0))fail('Hay un importe o experiencia no válidos.');
    const entries=Object.entries(value.tracking);
    if(entries.length>2000)fail('La copia tiene demasiados registros para esta edición.');
    const tracking={};
    for(const [id,item]of entries){
      if(!id||id.length>200||['__proto__','constructor','prototype'].includes(id)||!object(item)||!STAGES.includes(item.stage)||!object(item.job)||item.job.id!==id)fail('Hay un registro de seguimiento no válido.');
      if(Object.keys(item).some(key=>!['stage','job','updated'].includes(key))||Object.keys(item.job).some(key=>!JOB_FIELDS.includes(key)))fail('La copia contiene datos ajenos al seguimiento comunitario.');
      if(item.updated!==undefined&&(typeof item.updated!=='string'||!Number.isFinite(Date.parse(item.updated))))fail('Hay una fecha de seguimiento no válida.');
      tracking[id]={stage:item.stage,job:JSON.parse(JSON.stringify(item.job)),...(item.updated?{updated:item.updated}:{})};
    }
    const result={version:1,profile,tracking};
    if(encoder.encode(JSON.stringify(result)).length>MAX_BYTES)fail('La copia supera el tamaño admitido de 4 MB.');
    return result;
  }
  function encode(bytes){let text='';for(let offset=0;offset<bytes.length;offset+=8192)text+=String.fromCharCode(...bytes.subarray(offset,offset+8192));return btoa(text);}
  function decode(text){if(typeof text!=='string'||!/^[A-Za-z0-9+/]*={0,2}$/.test(text)||text.length%4!==0)fail('El archivo cifrado tiene un formato no válido.');try{return Uint8Array.from(atob(text),character=>character.charCodeAt(0));}catch{fail('El archivo cifrado no se puede leer.');}}
  function parseEnvelope(raw){
    if(typeof raw!=='string'||raw.length>MAX_BYTES*1.5)fail('La copia cifrada es demasiado grande o ilegible.');
    let envelope;try{envelope=JSON.parse(raw);}catch{fail('El archivo no es una copia cifrada válida.');}
    if(!object(envelope)||envelope.app!=='radar-community'||envelope.format!==2||envelope.iterations!==ITERATIONS||typeof envelope.revision!=='string'||envelope.revision.length>100||typeof envelope.updated!=='string'||!Number.isFinite(Date.parse(envelope.updated)))fail('Formato no reconocido. Usa una copia cifrada de Radar Comunidad, no un respaldo Pro.');
    if(Object.keys(envelope).some(key=>!['app','format','iterations','salt','iv','data','revision','updated'].includes(key)))fail('La copia cifrada tiene campos inesperados.');
    if(decode(envelope.salt).length!==16||decode(envelope.iv).length!==12||decode(envelope.data).length<16)fail('Parámetros de cifrado no válidos.');
    return envelope;
  }
  function aad(envelope){return encoder.encode(JSON.stringify([envelope.app,envelope.format,envelope.iterations,envelope.salt,envelope.revision,envelope.updated]));}
  function passwordValid(password){return typeof password==='string'&&password.trim().length>=20&&password.trim().split(/\s+/).length>=4;}
  class Vault{
    constructor({storage,crypto,withLock}){this.storage=storage;this.crypto=crypto;this.withLock=withLock;this.session=null;this.expected=null;this.queue=Promise.resolve();this.savedState='';}
    inspect(){return {exists:this.storage.getItem(KEY)!==null,previous:this.storage.getItem(PREVIOUS)!==null,legacy:this.storage.getItem(LEGACY)!==null};}
    async derive(password,salt){
      if(!this.crypto?.subtle)fail('Este navegador no ofrece cifrado seguro. Abre Radar con HTTPS o en el servidor local de prueba.');
      const material=await this.crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey']);
      return this.crypto.subtle.deriveKey({name:'PBKDF2',salt:decode(salt),iterations:ITERATIONS,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
    }
    async read(raw,password){
      if(!passwordValid(password))fail('La contraseña no coincide o la copia está dañada. No se modificó ningún dato.');
      const envelope=parseEnvelope(raw),key=await this.derive(password,envelope.salt);
      let plain;
      try{plain=await this.crypto.subtle.decrypt({name:'AES-GCM',iv:decode(envelope.iv),additionalData:aad(envelope)},key,decode(envelope.data));}catch{fail('La contraseña no coincide o la copia está dañada. No se modificó ningún dato.');}
      let value;try{value=JSON.parse(decoder.decode(plain));}catch{fail('El contenido descifrado no es válido.');}
      return {state:validateState(value),session:{key,salt:envelope.salt},raw,envelope};
    }
    async seal(state,session=this.session){
      if(!session)fail('Desbloquea tus datos antes de guardarlos.');
      const safe=validateState(state),envelope={app:'radar-community',format:2,iterations:ITERATIONS,salt:session.salt,iv:encode(this.crypto.getRandomValues(new Uint8Array(12))),revision:encode(this.crypto.getRandomValues(new Uint8Array(16))),updated:new Date().toISOString()};
      envelope.data=encode(new Uint8Array(await this.crypto.subtle.encrypt({name:'AES-GCM',iv:decode(envelope.iv),additionalData:aad(envelope)},session.key,encoder.encode(JSON.stringify(safe)))));
      return JSON.stringify(envelope);
    }
    async locked(operation){if(typeof this.withLock!=='function')fail('Este navegador no permite guardar sin conflictos entre pestañas. Usa una versión actualizada.');return this.withLock(operation);}
    async write(raw,expected,previousOverride,guard){
      return this.locked(()=>{
        const current=this.storage.getItem(KEY);
        if(current!==expected)fail('Otra pestaña cambió estos datos. Descarga una copia de esta sesión antes de volver a desbloquear.');
        if(guard)guard();
        const previous=previousOverride===undefined?current:previousOverride;
        if(previous!==null)this.storage.setItem(PREVIOUS,previous);
        this.storage.setItem(KEY,raw);
        this.expected=raw;
      });
    }
    async create(password,state){
      if(!this.crypto?.subtle)fail('Este navegador no ofrece cifrado seguro. Abre Radar con HTTPS o en el servidor local de prueba.');
      if(!passwordValid(password))fail('Usa al menos cuatro palabras y veinte caracteres. No podremos recuperar una contraseña olvidada.');
      const expected=this.storage.getItem(KEY),legacy=this.storage.getItem(LEGACY);
      if(expected!==null)fail('Ya existen datos cifrados. Desbloquéalos o restaura una copia; no se reemplazarán al crear otra contraseña.');
      if(this.storage.getItem(PREVIOUS)!==null)fail('Hay una copia anterior recuperable. Recupérala antes de crear datos nuevos en este navegador.');
      const safe=validateState(state),salt=encode(this.crypto.getRandomValues(new Uint8Array(16))),session={salt,key:await this.derive(password,salt)},raw=await this.seal(safe,session);
      if(legacy!==null&&JSON.stringify(validateState(JSON.parse(legacy)))!==JSON.stringify(safe))fail('La copia antigua cambió. Cierra las otras pestañas y vuelve a protegerla; se mantiene intacta.');
      await this.read(raw,password);
      await this.write(raw,expected,undefined,()=>{if(this.storage.getItem(LEGACY)!==legacy)fail('Los datos antiguos cambiaron en otra pestaña. No se ha eliminado ni sustituido su copia.');});
      this.session=session;this.savedState=JSON.stringify(safe);
      this.warning='';
      if(legacy!==null){if(this.storage.getItem(LEGACY)===legacy){try{this.storage.removeItem(LEGACY);}catch{this.warning='Los datos cifrados se guardaron, pero la copia antigua sin cifrar no pudo eliminarse. No uses un equipo compartido hasta resolverlo.';}}else this.warning='Otra pestaña modificó la copia antigua sin cifrar. Se conserva para no perder esos cambios; cierra esa pestaña antes de continuar.';}
      return safe;
    }
    async open(password){
      const raw=this.storage.getItem(KEY);
      if(raw===null)fail('No hay datos cifrados en este navegador. Crea tu protección o restaura una copia.');
      const result=await this.read(raw,password);
      if(this.storage.getItem(KEY)!==raw)fail('Los datos cambiaron mientras se abrían. Vuelve a desbloquear.');
      this.session=result.session;this.expected=raw;this.savedState=JSON.stringify(result.state);return result.state;
    }
    legacyState(){const raw=this.storage.getItem(LEGACY);if(raw===null)return null;try{return validateState(JSON.parse(raw));}catch{fail('Los datos antiguos no se reconocen. Se mantienen intactos; no crearemos una copia vacía encima.');}}
    save(state){
      const safe=validateState(state),session=this.session;
      const operation=this.queue.then(async()=>{if(!session||this.session!==session)fail('La sesión está bloqueada.');const expected=this.expected,raw=await this.seal(safe,session);await this.write(raw,expected,undefined,()=>{if(this.session!==session)fail('La sesión se bloqueó antes de completar el guardado.');});this.savedState=JSON.stringify(safe);return raw;});
      this.queue=operation.catch(()=>{});return operation;
    }
    async restore(prepared,expected,{previous=false}={}){
      await this.queue;
      const raw=await this.seal(prepared.state,prepared.session);
      let previousOverride=previous?prepared.raw:undefined;
      if(!previous&&expected!==null){try{parseEnvelope(expected);}catch{previousOverride=this.storage.getItem(PREVIOUS);}}
      await this.write(raw,expected,previousOverride);
      this.session=prepared.session;this.savedState=JSON.stringify(prepared.state);return validateState(prepared.state);
    }
    async export(state){await this.queue;return this.seal(state);}
    async cleanupLegacy(state){
      const safe=validateState(state);
      if(!this.session||!this.isSaved(safe))fail('Guarda y desbloquea los datos actuales antes de retirar la copia antigua.');
      await this.locked(()=>{if(this.storage.getItem(KEY)!==this.expected)fail('Otra pestaña cambió los datos. No se eliminará la copia antigua.');const legacy=this.legacyState();if(legacy!==null&&JSON.stringify(legacy)!==JSON.stringify(safe))fail('La copia antigua tiene datos distintos. Descárgala cifrada antes de decidir qué conservar; no la hemos eliminado.');if(legacy!==null)this.storage.removeItem(LEGACY);});
      this.warning='';
    }
    isSaved(state){return this.savedState===JSON.stringify(state);}
    lock(){this.session=null;this.savedState='';}
  }
  const api={Vault,KEY,PREVIOUS,LEGACY,MAX_BYTES,passwordValid,validateState,parseEnvelope};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RadarCommunityStorage=api;
})(typeof globalThis!=='undefined'?globalThis:this);
