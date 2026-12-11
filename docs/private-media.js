'use strict';
(function(root){
  const MAX_FILE=100*1024*1024,MAX_BUNDLE=500*1024*1024,MAX_ITEMS=200,HEADER_MAX=12*1024*1024;
  const MAGIC=new TextEncoder().encode('RDRMEDIA'),encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
  const TYPES={'audio/mpeg':'mp3','audio/mp4':'m4a','audio/wav':'wav','audio/ogg':'ogg','audio/webm':'webm','video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov'};
  const fail=message=>{throw Error(message);};
  function b64(bytes){let out='';for(let i=0;i<bytes.length;i+=8192)out+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(out);}
  function un64(value,length){if(typeof value!=='string'||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))fail('Clave multimedia no válida.');const bytes=Uint8Array.from(atob(value),c=>c.charCodeAt(0));if(bytes.length!==length)fail('Clave multimedia no válida.');return bytes;}
  const token=value=>typeof value==='string'&&/^[a-zA-Z0-9_-]{8,100}$/.test(value);
  function validate(meta,pid){
    if(!meta||meta.version!==1||!token(meta.id)||!token(meta.blobId)||meta.perfil!==pid||!TYPES[meta.mime]||!Number.isInteger(meta.bytes)||meta.bytes<1||meta.bytes>MAX_FILE||!/^[a-f0-9]{64}$/.test(meta.sha256||''))fail('Registro multimedia no válido.');
    for(const [field,max] of [['titulo',150],['nombre',240],['notas',4000],['cvId',300],['jobId',300],['puesto',300],['empresa',200]])if(typeof meta[field]!=='string'||meta[field].length>max)fail('Datos multimedia no válidos.');
    if(!['general','vacante'].includes(meta.alcance)||!['es','en','otro'].includes(meta.idioma)||!Number.isFinite(Date.parse(meta.actualizada))||!Number.isFinite(Date.parse(meta.creada))||(meta.alcance==='vacante'&&!meta.jobId))fail('Vínculo multimedia no válido.');
    un64(meta.clave,32);un64(meta.iv,12);return meta;
  }
  function typeOf(file){
    let type=String(file.type||'').toLowerCase().split(';')[0];
    type=({'audio/x-m4a':'audio/mp4','audio/x-wav':'audio/wav','audio/mp3':'audio/mpeg'})[type]||type;
    if(!type||type==='application/octet-stream'){const ext=String(file.name||'').split('.').pop().toLowerCase();type=({mp3:'audio/mpeg',m4a:'audio/mp4',wav:'audio/wav',ogg:'audio/ogg',mp4:'video/mp4',webm:'video/webm',mov:'video/quicktime'})[ext];}
    if(!TYPES[type])fail('Elige un audio MP3, M4A, WAV, OGG o WebM, o un video MP4, WebM o MOV.');
    if(!file.size||file.size>MAX_FILE)fail('Cada archivo debe ocupar entre 1 byte y 100 MB.');return type;
  }
  const aad=meta=>encoder.encode(JSON.stringify(['radar-pro-media',1,meta.perfil,meta.id,meta.blobId,meta.mime,meta.bytes]));
  async function hash(blob,crypto=root.crypto){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('');}
  async function encrypt(file,fields,pid,crypto=root.crypto){
    const mime=typeOf(file),now=new Date().toISOString(),raw=crypto.getRandomValues(new Uint8Array(32)),iv=crypto.getRandomValues(new Uint8Array(12));
    const meta={version:1,id:crypto.randomUUID(),blobId:crypto.randomUUID(),perfil:pid,mime,bytes:file.size,titulo:String(fields.titulo||file.name||'Presentación').slice(0,150),nombre:String(file.name||('archivo.'+TYPES[mime])).slice(0,240),notas:String(fields.notas||'').slice(0,4000),cvId:String(fields.cvId||''),jobId:fields.alcance==='vacante'?String(fields.jobId||''):'',puesto:String(fields.puesto||'').slice(0,300),empresa:String(fields.empresa||'').slice(0,200),alcance:fields.alcance==='vacante'?'vacante':'general',idioma:['es','en'].includes(fields.idioma)?fields.idioma:'otro',creada:now,actualizada:now,clave:b64(raw),iv:b64(iv)};
    const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt']);raw.fill(0);
    const blob=new Blob([await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(meta)},key,await file.arrayBuffer())]);meta.sha256=await hash(blob,crypto);validate(meta,pid);
    return {meta,record:{id:meta.blobId,blob,sha256:meta.sha256}};
  }
  async function decrypt(meta,record,pid,crypto=root.crypto){
    validate(meta,pid);if(!record||record.id!==meta.blobId||record.blob?.size!==meta.bytes+16||record.sha256!==meta.sha256)fail('Este archivo no está en este dispositivo o no corresponde a su registro. Recupera el respaldo multimedia.');
    const key=await crypto.subtle.importKey('raw',un64(meta.clave,32),'AES-GCM',false,['decrypt']);let data;
    try{data=await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(meta.iv,12),additionalData:aad(meta)},key,await record.blob.arrayBuffer());}catch{fail('El archivo multimedia está dañado o pertenece a otro registro.');}
    return new Blob([data],{type:meta.mime});
  }
  class Files{
    constructor(indexedDB=root.indexedDB){this.indexedDB=indexedDB;this.connection=null;}
    async open(){if(!this.indexedDB)fail('Este navegador no permite guardar archivos privados. Usa Chrome o Edge actualizado.');if(this.connection)return this.connection;this.connection=new Promise((resolve,reject)=>{const r=this.indexedDB.open('radar-pro-media.v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('files',{keyPath:'id'});r.onerror=()=>{this.connection=null;reject(Error('No se pudo abrir la biblioteca privada.'));};r.onsuccess=()=>{r.result.onversionchange=()=>{r.result.close();this.connection=null;};resolve(r.result);};});return this.connection;}
    async transaction(mode,operation){const db=await this.open();return new Promise((resolve,reject)=>{const tx=db.transaction('files',mode);let result;tx.oncomplete=()=>resolve(result);tx.onabort=tx.onerror=()=>reject(tx.error||Error('No se pudo guardar el archivo; revisa el espacio disponible.'));operation(tx.objectStore('files'),value=>result=value,tx);});}
    get(id){return this.transaction('readonly',(store,done)=>{const r=store.get(id);r.onsuccess=()=>done(r.result);});}
    keys(){return this.transaction('readonly',(store,done)=>{const r=store.getAllKeys();r.onsuccess=()=>done(r.result);});}
    put(record){return this.transaction('readwrite',(store,done,tx)=>{const r=store.get(record.id);r.onsuccess=()=>{if(r.result){if(r.result.sha256!==record.sha256||r.result.blob.size!==record.blob.size){tx.abort();return;}done(false);}else{store.add(record);done(true);}};});}
    remove(id){return this.transaction('readwrite',store=>store.delete(id));}
  }
  async function pack(manifest,records){
    if(records.length>MAX_ITEMS||new Set(records.map(r=>r.id)).size!==records.length)fail('La biblioteca tiene demasiados archivos o registros repetidos.');
    const header=encoder.encode(JSON.stringify({app:'radar-pro-media',version:1,manifest,entries:records.map(r=>({id:r.id,bytes:r.blob.size,sha256:r.sha256}))}));
    if(header.length>HEADER_MAX)fail('El índice multimedia es demasiado grande.');const length=new Uint8Array(4);new DataView(length.buffer).setUint32(0,header.length);
    const bundle=new Blob([MAGIC,length,header,...records.map(r=>r.blob)],{type:'application/octet-stream'});if(bundle.size>MAX_BUNDLE)fail('El respaldo multimedia supera 500 MB. Exporta menos archivos.');return bundle;
  }
  async function unpack(file){
    if(file.size<12||file.size>MAX_BUNDLE)fail('El respaldo multimedia está vacío o supera 500 MB.');
    const first=new Uint8Array(await file.slice(0,12).arrayBuffer());if(!MAGIC.every((b,i)=>first[i]===b))fail('Elige un respaldo .radarmedia de Audios y videos.');
    const length=new DataView(first.buffer).getUint32(8);if(length<1||length>HEADER_MAX||12+length>file.size)fail('El índice multimedia está incompleto.');
    let header;try{header=JSON.parse(decoder.decode(await file.slice(12,12+length).arrayBuffer()));}catch{fail('El índice multimedia no es válido.');}
    if(header.app!=='radar-pro-media'||header.version!==1||typeof header.manifest!=='string'||!Array.isArray(header.entries)||header.entries.length>MAX_ITEMS)fail('Respaldo multimedia no reconocido.');
    const records=new Map();let offset=12+length;
    for(const entry of header.entries){if(!token(entry.id)||records.has(entry.id)||!Number.isInteger(entry.bytes)||entry.bytes<17||entry.bytes>MAX_FILE+16||!/^[a-f0-9]{64}$/.test(entry.sha256||'')||offset+entry.bytes>file.size)fail('El respaldo contiene archivos incompletos o repetidos.');const blob=file.slice(offset,offset+entry.bytes);records.set(entry.id,{id:entry.id,blob,sha256:entry.sha256});offset+=entry.bytes;}
    if(offset!==file.size)fail('El respaldo contiene datos adicionales no reconocidos.');return {manifest:header.manifest,records};
  }
  const api={MAX_FILE,MAX_BUNDLE,MAX_ITEMS,TYPES,Files,validate,typeOf,encrypt,decrypt,pack,unpack,hash};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RadarPrivateMedia=api;
})(globalThis);
