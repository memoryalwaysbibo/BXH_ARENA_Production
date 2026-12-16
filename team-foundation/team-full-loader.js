(function(root){
'use strict';
// The full flow is staged independently from the deployed read-only preview.
if(root.BXH_TEAM_FULL_ENABLED!==true)return;
const all=['team-api.js','emblem-presets.js','team-ui.js','team-emblem.js','team-controller.js','team-mount.js','team-host.js','team-attention.js','team-full-integration.js'];
const base=['emblem-presets.js','team-attention.js','team-full-integration.js'];
const files=root.BXHStartup?.returning?base:all;
const url=file=>file==='team-full-integration.js'?'team-foundation/'+file+'?v=180':'team-foundation/'+file+(file==='team-mount.js'?'?v=20261214.11':file==='team-attention.js'?'?v=20261216-team-1':'?v=20261030-ladder-team-1');
if(files===base){
 root.BXHStartup.register('team',all.filter(file=>!base.includes(file)).map(url),()=>!!root.BXHTeamHost);
}
async function load(){
 // Fetch in parallel but keep dependency order and stop on the first script error.
 for(const file of files){
  const link=document.createElement('link');
  link.rel='preload';link.as='script';link.href=url(file);document.head.append(link);
 }
 for(const file of files){
  if(root.BXH_TEAM_FULL_ENABLED!==true)return;
  await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=url(file);script.onload=resolve;script.onerror=()=>reject(Error('team-module-unavailable'));document.head.append(script);});
 }
 if(root.BXH_TEAM_FULL_ENABLED===true&&typeof render==='function')render();
}
void load().catch(()=>root.console?.warn('戰隊功能暫時無法載入'));
})(window);

