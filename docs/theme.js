'use strict';
function radarThemePreference(){try{const value=localStorage.getItem('radar.theme');return ['light','dark','system'].includes(value)?value:'system';}catch{return 'system';}}
function applyRadarTheme(value){
  if(value==='system')document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme',value);
  const dark=value==='dark'||(value==='system'&&window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content',dark?'#111423':'#5344bd');
}
function vThemeSelector(){return '<label class="theme-switch" for="radar-theme"><span>Tema</span><select id="radar-theme" aria-label="Tema de la interfaz" data-radar-theme>'+[['system','Sistema'],['light','Claro'],['dark','Oscuro']].map(([value,label])=>'<option value="'+value+'" '+(radarThemePreference()===value?'selected':'')+'>'+label+'</option>').join('')+'</select></label>';}
applyRadarTheme(radarThemePreference());
window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener('change',()=>{if(radarThemePreference()==='system')applyRadarTheme('system');});
document.addEventListener('change',event=>{if(!event.target.matches('[data-radar-theme]'))return;const value=event.target.value;try{localStorage.setItem('radar.theme',value);}catch{}applyRadarTheme(value);});
