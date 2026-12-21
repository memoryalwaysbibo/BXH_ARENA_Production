'use strict';
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'../..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const ctx=vm.createContext({window:{},ladderTierEmblemHtml:()=>'',escLocal:s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')});
vm.runInContext(read('modules/main-app/title-utils.js'),ctx);
const source=read('ladder-secondary-ui.js');
const start=source.indexOf('function ladderRankingRowHtml(');
const end=source.indexOf('function ladderRankingTableHtml(',start);
if(start<0||end<=start)throw Error('Missing ladder renderer');
vm.runInContext(source.slice(start,end),ctx);
module.exports=function ladderRow(name,rarity='common',score='seasonPoints'){
  return ctx.ladderRankingRowHtml({__rank:1,uid:'demo',equippedBadge:name?{name,rarity}:null},false,score,'demo');
};
