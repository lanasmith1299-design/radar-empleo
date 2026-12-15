(function(root){
  'use strict';
  const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const categories={orders:['order entry','order processing','order management'],insurance:['insurance verification'],payroll:['payroll','nomina'],billing:['billing','invoicing','facturacion'],accounts:['accounts payable','accounts receivable'],verification:['data verification','data validation'],claims:['claims processing','claims'],records:['records management','medical records','document indexing'],transactions:['transaction processing','payment processing'],support:['customer support','customer service','chat support'],administration:['administrative','virtual assistant','back office','data entry']};
  const labels={orders:'Pedidos',insurance:'Verificación de seguros',payroll:'Nómina',billing:'Facturación',accounts:'Cuentas por pagar / cobrar',verification:'Verificación de datos',claims:'Reclamos',records:'Expedientes',transactions:'Transacciones',support:'Soporte',administration:'Administración',other:'Otras áreas'};
  const countries={DO:['dominican republic','republica dominicana'],US:['united states','usa','u.s.','us'],PR:['puerto rico'],CA:['canada'],MX:['mexico'],CO:['colombia'],AR:['argentina'],BR:['brazil','brasil'],CL:['chile'],PE:['peru'],BO:['bolivia'],EC:['ecuador'],ES:['spain','espana'],GB:['united kingdom','uk'],JM:['jamaica'],CR:['costa rica'],PA:['panama'],UY:['uruguay'],GT:['guatemala'],SV:['el salvador'],HN:['honduras'],NI:['nicaragua'],VE:['venezuela'],CU:['cuba'],HT:['haiti'],TT:['trinidad and tobago'],PH:['philippines','filipinas'],ZA:['south africa','sudafrica'],LK:['sri lanka']};
  const has=(text,phrase)=>new RegExp('(^|[^a-z])'+phrase.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?=$|[^a-z])','i').test(text);
  function experience(value){
    const text=normalize(value);
    const none=text.match(/no (?:prior |previous )?experience (?:is )?(?:required|necessary)|sin experiencia/);
    if(none)return {level:'none',label:'Sin experiencia',evidence:none[0]};
    const optional=text.match(/experience (?:is )?(?:not required|optional|preferred|a plus)|experiencia (?:no obligatoria|deseable)/);
    const matches=[...text.matchAll(/(\d{1,2})(?:\s*[-–to]+\s*(\d{1,2}))?\s*\+?\s*(?:years?|anos)(?:\s+of)?\s+(?:relevant |previous |professional |related )?experience/g)];
    if(matches.length){
      const required=matches.filter(match=>!/(preferred|desired|a plus|deseable)/.test(text.slice(match.index,match.index+match[0].length+25)));
      if(required.length){const match=required.reduce((best,current)=>Number(current[1])>Number(best[1])?current:best);const min=Number(match[1]),max=match[2]?Number(match[2]):null;return {level:min>5?'6plus':min>=3?'3to5':min>=1?'1to2':'none',label:min+(max?'–'+max:'+ ' )+' años',min,max,evidence:match[0]};}
      return {level:'optional',label:'Experiencia deseable',evidence:matches[0][0]};
    }
    if(optional)return {level:'optional',label:'Experiencia no obligatoria',evidence:optional[0]};
    return {level:'unknown',label:'Experiencia no indicada',evidence:''};
  }
  function geography(location,description,country='DO'){
    const loc=normalize(location),text=normalize(description),aliases=countries[country]||[normalize(country)];
    const excluded=aliases.find(alias=>new RegExp('(?:excluding|except|not available in|not eligible in|no candidates from|excluye)\\s+(?:candidates (?:from|in)\\s+)?'+alias.replaceAll('.','\\.')+'\\b').test(loc+' '+text));
    if(excluded)return {status:'ineligible',label:'País excluido expresamente',evidence:excluded,country};
    const restriction=text.match(/(?:must|candidates? (?:must|should)|applicants? must) (?:be |reside |live |have )?(?:based in|located in|resident in|reside in|live in|authorized to work in|work authorization in) ([^.\n;]{2,100})/);
    if(restriction){const area=restriction[1];if(!aliases.some(alias=>has(area,alias))&&Object.values(countries).some(list=>list.some(alias=>has(area,alias))))return {status:'ineligible',label:'Residencia / autorización restringida',evidence:restriction[0],country};}
    const explicit=aliases.find(alias=>has(loc,alias));
    const listLocation=loc.replace(/(?:excluding|except)\s+[^;()]+/g,'');
    const listed=Object.entries(countries).filter(([,list])=>list.some(alias=>has(listLocation,alias))).map(([code])=>code);
    const state=loc.match(/\b(?:california|new york|texas|florida|washington state)\b/);
    if(state&&!explicit)return {status:country==='US'?'review':'ineligible',label:'Restricción por estado de EE. UU.',evidence:location,country,listed};
    const regional=/worldwide|anywhere|global|latam|latin america|caribbean|caribe|americas/.test(loc);
    if(explicit&&!restriction)return {status:'eligible',label:'País mencionado; verificar formulario',evidence:location,country,listed};
    if(explicit)return {status:'review',label:'Confirmar autorización / residencia',evidence:restriction[0],country,listed};
    if(listed.length)return {status:'ineligible',label:'Lista de países no incluye '+country,evidence:location,country,listed};
    if(regional)return {status:'review',label:'Región amplia: confirmar país / territorio',evidence:location,country,listed};
    return {status:'unknown',label:'Elegibilidad no determinada',evidence:location||'Sin ubicación explícita',country,listed};
  }
  function salary(job){
    const text=normalize(job.pago_texto||job.pago||'');
    const currency=(text.match(/\b(usd|eur|gbp|cad|aud|dop|mxn|brl)\b/)||[])[1]?.toUpperCase()||(/us\$/.test(text)?'USD':'unknown');
    const period=/hour|hora|\/h(?:r)?\b/.test(text)?'hour':/month|mensual|mes|\/mo\b/.test(text)?'month':/annual|year|ano/.test(text)?'year':/week|semana/.test(text)?'week':'unknown';
    const hourlyMin=Number(job.pago_min_hora),hourlyMax=Number(job.pago_max_hora);
    const nums=[...text.matchAll(/(?:\b(?:usd|eur|gbp|cad|aud|dop|mxn|brl)\s*|\$\s*)(\d[\d,]*(?:\.\d+)?)\s*(k)?(?:\s*[-–]\s*(?:\$\s*)?(\d[\d,]*(?:\.\d+)?)\s*(k)?)?/g)];
    let min=null,max=null;
    const amount=(value,k)=>Number(/^\d+,\d{1,2}$/.test(value)?value.replace(',','.'):value.replaceAll(',',''))*(k?1000:1);
    if(nums.length){const match=nums[0];min=amount(match[1],match[2]);max=match[3]?amount(match[3],match[4]||match[2]):min;}
    const factor={hour:1,month:173.3,year:2080,week:40}[period];
    return {currency,period,min,max,hourlyMin:currency==='USD'?(hourlyMin>0?hourlyMin:factor&&min?min/factor:null):null,hourlyMax:currency==='USD'?(hourlyMax>0?hourlyMax:factor&&max?max/factor:null):null};
  }
  function analyze(job,country='DO'){
    const description=job.descripcion_txt||job.descripcion||'',text=normalize((job.puesto||'')+' '+description);
    const category=Object.keys(categories).find(key=>categories[key].some(term=>has(normalize(job.puesto),term)))||'other';
    let geo=geography(job.ubicacion||'',description,country);
    if(country==='DO'&&job.criterios_version==='personal-2026-12-15'&&geo.status==='review'&&!geo.listed?.length&&!/\b(?:must|authorized|authorization|reside|resident)\b/.test(text))geo={...geo,status:'eligible',label:'Región admitida; RD no excluida en el anuncio',evidence:geo.evidence+' · Criterios personales del 15 dic'};
    return {version:2,experience:experience(description),geography:geo,salary:salary(job),category,categoryLabel:labels[category],text};
  }
  const skills=['excel','google sheets','zendesk','jira','salesforce','intercom','freshdesk','five9','genesys','loanpro','crm','data entry','billing','payroll','accounts receivable','accounts payable','order processing','payment processing','english','spanish','ingles','espanol'];
  function match(job,cv,profile={}){
    const info=analyze(job,profile.country||'DO'),resume=normalize(cv),criteria=[];
    const required=skills.filter(skill=>has(info.text,skill));
    const found=required.filter(skill=>has(resume,skill)),missing=required.filter(skill=>!has(resume,skill));
    criteria.push({name:'Herramientas e idiomas',score:required.length?found.length/required.length:null,weight:40,evidence:required.length?'Coinciden: '+(found.join(', ')||'ninguna')+'. Sin evidencia en CV: '+(missing.join(', ')||'ninguna'):'Sin términos reconocidos; revisar requisitos originales'});
    const years=Number(profile.years);
    criteria.push({name:'Experiencia',score:info.experience.level==='none'?1:Number.isFinite(years)&&profile.years!==''&&profile.years!=null&&info.experience.min!=null?(years>=info.experience.min?1:0):null,weight:20,evidence:info.experience.evidence||'Indica años relevantes confirmados; no se infieren de fechas del CV'});
    criteria.push({name:'País / territorio',score:info.geography.status==='eligible'?1:info.geography.status==='ineligible'?0:null,weight:20,evidence:info.geography.label+' · '+info.geography.evidence});
    const fixedBase=job.criterios_version==='personal-2026-12-15'&&(job.filtro||[]).find(rule=>rule.regla==='Base fija mensual');
    criteria.push({name:'Salario',score:fixedBase?(fixedBase.resultado==='cumple'?1:fixedBase.resultado==='no cumple'?0:null):info.salary.hourlyMin!=null&&Number(profile.pagoMin)>0?(info.salary.hourlyMin>=Number(profile.pagoMin)?1:0):null,weight:10,evidence:fixedBase?fixedBase.detalle:info.salary.hourlyMin!=null?'USD/h mínimo estimado: '+info.salary.hourlyMin.toFixed(2):'Sin mínimo USD/h comparable'});
    const channel=(job.filtro||[]).find(rule=>rule.regla==='Sin llamadas');
    criteria.push({name:'Canales de trabajo',score:channel?channel.resultado==='cumple'?1:channel.resultado==='no cumple'?0:null:null,weight:10,evidence:channel?.detalle||'Confirmar canales y modalidad en anuncio'});
    criteria.push({name:'Formación',score:null,weight:0,evidence:'Revisión manual: el matching léxico no valida títulos ni equivalencias'});
    const known=criteria.filter(item=>item.score!=null),coverage=known.reduce((sum,item)=>sum+item.weight,0);
    return {score:resume.trim()&&coverage?Math.round(known.reduce((sum,item)=>sum+item.score*item.weight,0)/coverage*100):null,coverage,criteria,found,missing,blocked:info.geography.status==='ineligible'};
  }
  const api={analyze,experience,geography,salary,match,categories,labels,countries};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.RadarIntelligence=api;
})(typeof globalThis!=='undefined'?globalThis:this);
