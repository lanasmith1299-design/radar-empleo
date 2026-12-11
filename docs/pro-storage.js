(function(root){
  'use strict';
  const KEY='radar-pro.encrypted.v1',PREVIOUS=KEY+'.previous',LEGACY='radar-libre.v1';
  const ITERATIONS=600000,MAX_BYTES=8*1024*1024,MAX_INPUT=12*1024*1024;
  const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
  const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
  const fail=message=>{throw new Error(message);};
  function validateState(value,profileIds){
    if(!object(value)||value.version!==1||!object(value.perfiles))fail('No es un respaldo Pro reconocido. No se modificaron tus datos.');
    if(Object.keys(value).some(key=>!['version','perfiles','ia','sync','migraciones','exportado','secretos'].includes(key)))fail('El respaldo Pro contiene campos no reconocidos.');
    const ids=Object.keys(value.perfiles);
    if(!ids.length||ids.length>10||ids.some(id=>!id||!/^[-a-zA-Z0-9_]+$/.test(id)||(profileIds&&!profileIds.includes(id))))fail('Los perfiles del respaldo no corresponden a esta edición.');
    for(const id of ids){
      const profile=value.perfiles[id];
      if(!object(profile)||Object.keys(profile).some(key=>!['perfil','cvs','seguimiento','manuales','paquetes','medios'].includes(key)))fail('Hay un perfil Pro no válido.');
      for(const key of ['perfil','cvs','seguimiento','manuales','paquetes','medios'])if(profile[key]!==undefined&&!object(profile[key]))fail('Hay registros Pro no válidos.');
      for(const key of ['cvs','seguimiento','manuales','paquetes','medios'])if(profile[key]&&Object.values(profile[key]).some(item=>!object(item)))fail('Hay un registro privado con formato no válido.');
      if(profile.medios&&Object.keys(profile.medios).length){const media=typeof module!=='undefined'&&module.exports?require('./private-media.js'):root.RadarPrivateMedia;if(!media)fail('Actualiza Radar para recuperar los registros multimedia.');if(Object.keys(profile.medios).length>media.MAX_ITEMS)fail('Demasiados registros multimedia.');for(const [key,item] of Object.entries(profile.medios)){if(item.id!==key)fail('Identificador multimedia no válido.');media.validate(item,id);}}
    }
    for(const key of ['ia','sync','secretos'])if(value[key]!==undefined&&!object(value[key]))fail('La configuración del respaldo no es válida.');
    if(value.migraciones!==undefined&&(!Array.isArray(value.migraciones)||value.migraciones.some(item=>typeof item!=='string')))fail('Las migraciones del respaldo no son válidas.');
    function inspect(item,depth=0){
      if(depth>40)fail('El respaldo contiene demasiados niveles.');
      if(item&&typeof item==='object')for(const key of Object.keys(item)){
        if(['__proto__','constructor','prototype'].includes(key))fail('El respaldo contiene un campo no admitido.');
        inspect(item[key],depth+1);
      }
    }
    inspect(value);
    const encoded=JSON.stringify(value);
    if(encoder.encode(encoded).length>MAX_BYTES)fail('El respaldo supera el tamaño admitido de 8 MB. No se ha recortado ni reemplazado ningún dato.');
    return JSON.parse(encoded);
  }
  function encode(bytes){let text='';for(let offset=0;offset<bytes.length;offset+=8192)text+=String.fromCharCode(...bytes.subarray(offset,offset+8192));return btoa(text);}
  function decode(text){if(typeof text!=='string'||text.length%4!==0||!/^[A-Za-z0-9+/]*={0,2}$/.test(text))fail('El archivo cifrado no es válido.');try{return Uint8Array.from(atob(text),c=>c.charCodeAt(0));}catch{fail('El archivo cifrado no es válido.');}}
  function parseEnvelope(raw){
    if(typeof raw!=='string'||raw.length>MAX_INPUT)fail('El archivo cifrado es demasiado grande o ilegible.');
    let env;try{env=JSON.parse(raw);}catch{fail('El archivo no contiene una copia cifrada válida.');}
    if(!object(env)||env.app!=='radar-pro'||env.format!==1||env.iterations!==ITERATIONS||typeof env.revision!=='string'||!env.revision||env.revision.length>100||typeof env.updated!=='string'||!Number.isFinite(Date.parse(env.updated)))fail('Usa una copia cifrada de Radar Pro. Este archivo tiene otro formato.');
    if(Object.keys(env).some(key=>!['app','format','iterations','salt','iv','data','revision','updated'].includes(key)))fail('La copia cifrada contiene campos inesperados.');
    if(decode(env.salt).length!==16||decode(env.iv).length!==12||decode(env.data).length<16)fail('Los parámetros de cifrado no son válidos.');
    return env;
  }
  const aad=env=>encoder.encode(JSON.stringify([env.app,env.format,env.iterations,env.salt,env.revision,env.updated]));
  const passwordValid=password=>typeof password==='string'&&password.trim().length>=20&&password.trim().split(/\s+/).length>=4;
  class Vault{
    constructor({storage,crypto,withLock,profileIds}){this.storage=storage;this.crypto=crypto;this.withLock=withLock;this.profileIds=profileIds;this.session=null;this.expected=null;this.savedState='';this.queue=Promise.resolve();this.warning='';}
    validate(value){return validateState(value,this.profileIds);}
    inspect(){return {exists:this.storage.getItem(KEY)!==null,previous:this.storage.getItem(PREVIOUS)!==null,legacy:this.storage.getItem(LEGACY)!==null};}
    legacyState(){const raw=this.storage.getItem(LEGACY);if(raw===null)return null;try{return this.validate(JSON.parse(raw));}catch{fail('Los datos antiguos no se reconocen. Se conservan intactos; no se crearán datos vacíos encima.');}}
    async derive(password,salt){
      if(!this.crypto?.subtle)fail('El cifrado requiere HTTPS o el servidor local de prueba y un navegador actualizado.');
      const material=await this.crypto.subtle.importKey('raw',encoder.encode(String(password).trim()),'PBKDF2',false,['deriveKey']);
      return this.crypto.subtle.deriveKey({name:'PBKDF2',salt:decode(salt),iterations:ITERATIONS,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
    }
    async read(raw,password){
      const envelope=parseEnvelope(raw),key=await this.derive(password,envelope.salt);let plain;
      try{plain=await this.crypto.subtle.decrypt({name:'AES-GCM',iv:decode(envelope.iv),additionalData:aad(envelope)},key,decode(envelope.data));}catch{fail('La contraseña no coincide o la copia está dañada. No se modificó ningún dato.');}
      let value;try{value=JSON.parse(decoder.decode(plain));}catch{fail('La copia descifrada no contiene datos válidos.');}
      return {state:this.validate(value),session:{key,salt:envelope.salt},raw,envelope};
    }
    async seal(state,session=this.session){
      if(!session)fail('Desbloquea tus datos antes de guardarlos.');
      const safe=this.validate(state),env={app:'radar-pro',format:1,iterations:ITERATIONS,salt:session.salt,iv:encode(this.crypto.getRandomValues(new Uint8Array(12))),revision:encode(this.crypto.getRandomValues(new Uint8Array(16))),updated:new Date().toISOString()};
      env.data=encode(new Uint8Array(await this.crypto.subtle.encrypt({name:'AES-GCM',iv:decode(env.iv),additionalData:aad(env)},session.key,encoder.encode(JSON.stringify(safe)))));
      return JSON.stringify(env);
    }
    async locked(operation){if(typeof this.withLock!=='function')fail('Este navegador no permite guardar sin conflictos entre pestañas. Usa un navegador actualizado.');return this.withLock(operation);}
    async write(raw,expected,previousOverride,guard){
      return this.locked(()=>{
        const current=this.storage.getItem(KEY);
        if(current!==expected)fail('Otra pestaña cambió los datos. Descarga una copia cifrada de esta sesión antes de volver a desbloquear.');
        if(guard)guard();
        const previous=previousOverride===undefined?current:previousOverride;
        if(previous!==null)this.storage.setItem(PREVIOUS,previous);
        this.storage.setItem(KEY,raw);
        if(this.storage.getItem(KEY)!==raw)fail('El navegador no confirmó el guardado. La copia antigua se mantiene.');
        this.expected=raw;
      });
    }
    async preparePlain(password,state){
      if(!this.crypto?.subtle)fail('El cifrado requiere HTTPS o el servidor local de prueba y un navegador actualizado.');
      if(!passwordValid(password))fail('Usa al menos cuatro palabras y veinte caracteres. Guarda la contraseña: no podemos recuperarla.');
      const salt=encode(this.crypto.getRandomValues(new Uint8Array(16))),session={salt,key:await this.derive(password,salt)};
      return this.read(await this.seal(state,session),password);
    }
    async create(password,state){
      const expected=this.storage.getItem(KEY),legacy=this.storage.getItem(LEGACY),safe=this.validate(state);
      if(expected!==null)fail('Ya existen datos cifrados. Desbloquéalos o restaura una copia.');
      if(this.storage.getItem(PREVIOUS)!==null)fail('Hay una copia anterior recuperable. Compruébala antes de crear datos nuevos.');
      const prepared=await this.preparePlain(password,safe);
      if(legacy!==null&&JSON.stringify(this.validate(JSON.parse(legacy)))!==JSON.stringify(safe))fail('La copia antigua cambió. Se conserva intacta; vuelve a protegerla.');
      await this.write(prepared.raw,expected,undefined,()=>{if(this.storage.getItem(LEGACY)!==legacy)fail('Otra pestaña cambió la copia antigua; no se eliminará.');});
      this.session=prepared.session;this.savedState=JSON.stringify(safe);this.warning='';
      if(legacy!==null){if(this.storage.getItem(LEGACY)===legacy){try{this.storage.removeItem(LEGACY);if(this.storage.getItem(LEGACY)!==null)throw Error();}catch{this.warning='La copia cifrada está guardada, pero no se pudo retirar la copia antigua sin cifrar. Cierra las otras pestañas y usa Retirar copia antigua.';}}else this.warning='Otra pestaña modificó la copia antigua sin cifrar. Se mantiene para evitar pérdidas.';}
      return safe;
    }
    async open(password){
      const raw=this.storage.getItem(KEY);if(raw===null)fail('No hay datos cifrados. Crea tu protección o restaura una copia.');
      const result=await this.read(raw,password);if(this.storage.getItem(KEY)!==raw)fail('Los datos cambiaron mientras se abrían. Vuelve a desbloquear.');
      this.session=result.session;this.expected=raw;this.savedState=JSON.stringify(result.state);return result.state;
    }
    save(state){
      const safe=this.validate(state),session=this.session;
      const operation=this.queue.then(async()=>{
        if(!session||this.session!==session)fail('La sesión está bloqueada.');
        const raw=await this.seal(safe,session);
        await this.write(raw,this.expected,undefined,()=>{if(this.session!==session)fail('La sesión se bloqueó antes de guardar.');});
        this.savedState=JSON.stringify(safe);return raw;
      });this.queue=operation.catch(()=>{});return operation;
    }
    async restore(prepared,expected,{previous=false}={}){
      await this.queue;
      const safe=this.validate(prepared.state),raw=await this.seal(safe,prepared.session);let previousOverride=previous?prepared.raw:undefined;
      if(!previous&&expected!==null){try{parseEnvelope(expected);}catch{previousOverride=this.storage.getItem(PREVIOUS);}}
      await this.write(raw,expected,previousOverride);this.session=prepared.session;this.savedState=JSON.stringify(safe);return safe;
    }
    async export(state){await this.queue;return this.seal(state);}
    async cleanupLegacy(state,normalize=value=>value){
      if(!this.session||!this.isSaved(state))fail('Guarda y desbloquea los datos actuales antes de retirar la copia antigua.');
      await this.locked(()=>{
        if(this.storage.getItem(KEY)!==this.expected)fail('Otra pestaña cambió los datos. Se conserva la copia antigua.');
        const old=this.legacyState();
        if(old!==null&&JSON.stringify(normalize(this.validate(old)))!==JSON.stringify(normalize(this.validate(state))))fail('La copia antigua contiene cambios distintos. No se eliminará; consérvala y combínala mediante Importar respaldo antiguo.');
        if(old!==null)this.storage.removeItem(LEGACY);
      });this.warning='';
    }
    isSaved(state){return this.savedState===JSON.stringify(state);}
    lock(){this.session=null;this.savedState='';}
  }
  const api={Vault,KEY,PREVIOUS,LEGACY,MAX_BYTES,MAX_INPUT,passwordValid,parseEnvelope,validateState};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RadarProStorage=api;
})(typeof globalThis!=='undefined'?globalThis:this);
