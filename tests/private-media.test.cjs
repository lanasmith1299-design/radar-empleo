const {test}=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto').webcrypto;
const M=require('../docs/private-media.js'),{Vault,validateState}=require('../docs/pro-storage.js');
const password='synthetic four long words only',bytes=Buffer.from('SYNTHETIC PRIVATE AUDIO DATA');
const file=()=>new File([bytes],'PRIVATE-synthetic-voice.wav',{type:'audio/wav'});
const fields={titulo:'PRIVATE presentation',idioma:'en',alcance:'general',notas:'PRIVATE notes',cvId:'master'};
test('audio/video bytes and metadata are encrypted separately, bound to one profile and survive a Pro backup',async()=>{
 const {meta,record}=await M.encrypt(file(),fields,'luz',crypto);assert.ok(!(await record.blob.text()).includes('SYNTHETIC'));assert.equal(Buffer.from(await (await M.decrypt(meta,record,'luz',crypto)).arrayBuffer()).compare(bytes),0);
 await assert.rejects(M.decrypt({...meta,perfil:'cristian'},record,'cristian',crypto),/dañado|registro/);await assert.rejects(M.decrypt(meta,record,'cristian',crypto),/válido/);
 const state={version:1,perfiles:{luz:{medios:{[meta.id]:meta},cvs:{base:{contenido:'PRIVATE CV'}}}}},vault=new Vault({crypto,profileIds:['luz']});const prepared=await vault.preparePlain(password,state);for(const marker of ['PRIVATE',meta.clave,meta.titulo])assert.ok(!prepared.raw.includes(marker));assert.equal((await vault.read(prepared.raw,password)).state.perfiles.luz.medios[meta.id].clave,meta.clave);
});
test('portable library preserves encrypted files and rejects bad passwords, damaged bytes, truncation and trailing data',async()=>{
 const {meta,record}=await M.encrypt(file(),fields,'luz',crypto),vault=new Vault({crypto,profileIds:['luz']}),prepared=await vault.preparePlain(password,{version:1,perfiles:{luz:{medios:{[meta.id]:meta}}}}),bundle=await M.pack(prepared.raw,[record]);assert.ok(!(await bundle.text()).includes('PRIVATE'));const parsed=await M.unpack(bundle),state=await vault.read(parsed.manifest,password),m=state.state.perfiles.luz.medios[meta.id];assert.equal((await M.decrypt(m,parsed.records.get(m.blobId),'luz',crypto)).size,bytes.length);await assert.rejects(vault.read(parsed.manifest,'wrong password'),/contraseña/);
 const damaged=Buffer.from(await record.blob.arrayBuffer());damaged[0]^=1;await assert.rejects(M.decrypt(meta,{...record,blob:new Blob([damaged])},'luz',crypto),/dañado/);await assert.rejects(M.unpack(bundle.slice(0,bundle.size-1)),/incompleto/);await assert.rejects(M.unpack(new Blob([bundle,'extra'])),/adicionales/);await assert.rejects(M.pack(prepared.raw,[record,record]),/repetidos/);
});
test('disallowed formats, oversized files, arbitrary media keys and cross-profile metadata cannot enter the vault',async()=>{
 assert.throws(()=>M.typeOf({type:'text/html',name:'file.html',size:30}),/Elige/);assert.throws(()=>M.typeOf({type:'video/mp4',size:M.MAX_FILE+1}),/100 MB/);const {meta}=await M.encrypt(file(),fields,'luz',crypto);assert.throws(()=>validateState({version:1,perfiles:{cristian:{medios:{[meta.id]:meta}}}}),/válido/);assert.throws(()=>validateState({version:1,perfiles:{luz:{medios:{wrong:meta}}}}),/Identificador/);assert.throws(()=>M.validate({...meta,clave:'javascript:alert(1)'},'luz'),/Clave/);
});
test('an older Pro backup without a multimedia section stays compatible',()=>{assert.deepEqual(validateState({version:1,perfiles:{luz:{cvs:{base:{contenido:'SYNTHETIC'}}}}}).perfiles.luz.cvs.base.contenido,'SYNTHETIC');});
