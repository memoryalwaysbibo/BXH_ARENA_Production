(function(root){
 'use strict';
 const compounds=new Set('歐陽 司馬 上官 諸葛 皇甫 司徒 司空 夏侯 東方 公孫 令狐 慕容 宇文 尉遲 長孫 軒轅 獨孤 南宮 端木 西門 南門 聞人 太史 公羊 濮陽 宗政 仲孫 澹臺 公冶 拓跋 赫連 單于 淳于 申屠 公良 樂正 壤駟 宰父 谷梁'.split(' '));
 const collator=new Intl.Collator('zh-Hant-TW-u-co-stroke',{usage:'sort',sensitivity:'variant',numeric:true});
 const normalize=value=>String(value??'').normalize('NFKC').trim();
 const searchKey=value=>normalize(value).replace(/\s+/gu,'').toLocaleLowerCase('zh-Hant-TW');
 const surname=value=>{const chars=Array.from(normalize(value));const pair=chars.slice(0,2).join('');return compounds.has(pair)?pair:(chars[0]||'');};
 const isHan=value=>/^\p{Script=Han}/u.test(value);
 function compareNames(a,b){
  const left=normalize(a),right=normalize(b),sa=surname(left),sb=surname(right);
  return Number(!isHan(sa))-Number(!isHan(sb))||collator.compare(sa,sb)||collator.compare(left.slice(sa.length),right.slice(sb.length));
 }
 // Decorate copies; retain original row identities and indices for stable ties.
 function project(rows,{query='',sort='original',name=row=>row.name,searchText=name}={}){
  const wanted=searchKey(query);
  const entries=rows.map((row,index)=>({row,index,name:normalize(name(row)),search:normalize(searchText(row))})).filter(e=>!wanted||searchKey(e.search).includes(wanted));
  if(sort==='stroke')entries.sort((a,b)=>compareNames(a.name,b.name)||a.index-b.index);
  return entries;
 }
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let context='',query='',sort='original',epoch=0;
 const originals=new WeakMap();
 function apply(){
  const scope=root.document?.getElementById('people-roster-view');
  const tools=scope?.querySelector('#people-roster-tools');if(!tools)return;
  const table=scope.querySelector('table.people-roster-table'),body=table?.tBodies?.[0];
  let rows=[];
  if(body){
   if(!originals.has(body))originals.set(body,Array.from(body.rows));
   rows=originals.get(body);
   const visible=project(rows,{query,sort,name:r=>r.getAttribute('data-roster-name')||r.querySelector('.people-col-name')?.textContent||'',searchText:r=>r.getAttribute('data-roster-search')||r.querySelector('.people-col-name')?.textContent||''});
   const allowed=new Set(visible.map(e=>e.row));
   // Reorder existing DOM nodes only. Every action keeps its original player ID.
   const ordered=sort==='stroke'?[...visible.map(e=>e.row),...rows.filter(r=>!allowed.has(r))]:rows;
   for(const row of ordered){row.hidden=!allowed.has(row);if(row.hidden)row.style.setProperty('display','none','important');else row.style.removeProperty('display');body.appendChild(row);}
   const counter=tools.querySelector('[data-roster-count]');if(counter)counter.textContent='顯示 '+visible.length+'／'+rows.length+' 人';
   const empty=tools.querySelector('[data-roster-empty]');if(empty)empty.hidden=!query||visible.length>0;
  }else{
   const counter=tools.querySelector('[data-roster-count]');if(counter)counter.textContent='顯示 0／0 人';
   const empty=tools.querySelector('[data-roster-empty]');if(empty)empty.hidden=true;
  }
 }
 function controls({contextKey,section,enabled=true}){
  if(context!==contextKey){context=contextKey;query='';sort='original';}
  const token=++epoch;
  if(!enabled||!['confirmed','pending','checked','waitlist'].includes(section))return '';
  const active=root.document?.activeElement;
  const focus=active&&['people-roster-query','people-roster-sort'].includes(active.id)?{id:active.id,start:active.selectionStart,end:active.selectionEnd}:null;
  root.setTimeout(()=>{
   if(token!==epoch)return;apply();
   if(focus){const el=root.document?.getElementById(focus.id);if(el){el.focus({preventScroll:true});try{if(focus.start!=null)el.setSelectionRange(focus.start,focus.end);}catch{}}}
  },0);
  return '<section id="people-roster-tools" class="people-roster-tools" aria-label="名單搜尋與排序"><div class="people-roster-filter-grid"><div class="field"><label for="people-roster-query">' +(section==='checked'?'姓名／編號／遊戲ID 搜尋':'姓名搜尋')+'</label><div class="people-roster-search-wrap"><input id="people-roster-query" type="search" maxlength="100" autocomplete="off" placeholder="' +(section==='checked' ? '姓名、編號或遊戲ID' : '輸入姓氏或部分姓名')+'" value="'+esc(query)+'"><button type="button" class="people-roster-clear" data-roster-clear aria-label="清除搜尋" title="清除搜尋">×</button></div></div><div class="field"><label for="people-roster-sort">名單排序</label><select id="people-roster-sort"><option value="original" '+(sort==='original'?'selected':'')+'>原始順序</option><option value="stroke" '+(sort==='stroke'?'selected':'')+'>姓氏筆畫（少 → 多）</option></select></div></div><div class="people-roster-filter-count"><span class="hint" data-roster-count role="status" aria-live="polite"></span></div><p class="hint" data-roster-empty hidden>找不到符合姓名的選手</p></section>';
 }
 if(root.document){
  root.document.addEventListener('input',e=>{if(e.target?.id==='people-roster-query'&&!e.isComposing){query=e.target.value;apply();}});
  root.document.addEventListener('compositionend',e=>{if(e.target?.id==='people-roster-query'){query=e.target.value;apply();}});
  root.document.addEventListener('change',e=>{if(e.target?.id==='people-roster-sort'){sort=e.target.value==='stroke'?'stroke':'original';apply();}});
  root.document.addEventListener('click',e=>{
   if(!e.target?.closest?.('[data-roster-clear]'))return;
   e.preventDefault();query='';const input=root.document.getElementById('people-roster-query');if(input){input.value='';input.focus({preventScroll:true});}apply();
  });
 }
 // Shared pre-start attendance rule; no queries or mutations.
 function attendanceRows(players,required){return (players||[]).filter(p=>p&&(!required||p.checkedIn===true));}
 const exportRows=(players,required)=>[['選手編號','姓名','遊戲ID','唯一識別','報到狀態'],...attendanceRows(players,required).map(p=>[p.playerNo??'',p.name??'',p.gameId??'',p.id??'',required?'已報到':'免報到'])];
 const csvCell=x=>{let value=String(x??'');if(/^(?:\s*[=+@\-]|[\t\r])/.test(value))value="'"+value;return '"'+value.replace(/"/g,'""')+'"';};
 function attendanceCsv(players,required){return '\ufeff'+exportRows(players,required).map(row=>row.map(csvCell).join(',')).join('\r\n');}
 const xml=x=>String(x??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
 function zipStored(files){
  const encoder=new TextEncoder(),chunks=[],central=[];let offset=0;
  const make=(length,fields)=>{const b=new Uint8Array(length),v=new DataView(b.buffer);for(const [pos,value,size] of fields)(size===4?v.setUint32(pos,value,true):v.setUint16(pos,value,true));return b;};
  const crc32=bytes=>{let c=0xffffffff;for(const b of bytes){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;};
  for(const [name,contents] of Object.entries(files)){const n=encoder.encode(name),d=encoder.encode(contents),crc=crc32(d),len=d.length;
   const h=make(30,[[0,0x04034b50,4],[4,20,2],[12,0x21,2],[14,crc,4],[18,len,4],[22,len,4],[26,n.length,2]]);
   const c=make(46,[[0,0x02014b50,4],[4,20,2],[6,20,2],[14,0x21,2],[16,crc,4],[20,len,4],[24,len,4],[28,n.length,2],[42,offset,4]]);
   chunks.push(h,n,d);central.push(c,n);offset+=h.length+n.length+len;
  }
  const size=central.reduce((n,c)=>n+c.length,0),count=Object.keys(files).length,end=make(22,[[0,0x06054b50,4],[8,count,2],[10,count,2],[12,size,4],[16,offset,4]]);
  const out=new Uint8Array(offset+size+end.length);let at=0;for(const chunk of [...chunks,...central,end]){out.set(chunk,at);at+=chunk.length;}return out;
 }
 function attendanceXlsx(players,required){
  const rows=exportRows(players,required).map((r,i)=>'<row r="'+(i+1)+'">'+r.map((cell,j)=>'<c r="'+String.fromCharCode(65+j)+(i+1)+'" t="inlineStr"><is><t xml:space="preserve">'+xml(cell)+'</t></is></c>').join('')+'</row>').join('');
  return zipStored({'[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>','_rels/.rels':'<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>','xl/workbook.xml':'<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="報到名單" sheetId="1" r:id="rId1"/></sheets></workbook>','xl/_rels/workbook.xml.rels':'<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>','xl/worksheets/sheet1.xml':'<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'+rows+'</sheetData></worksheet>'});
 }
 function downloadAttendance(players,required,kind,filename){
  if(!root?.document||!['csv','xlsx'].includes(kind))return false;
  const contents=kind==='csv'?attendanceCsv(players,required):attendanceXlsx(players,required),type=kind==='csv'?'text/csv;charset=utf-8':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const url=URL.createObjectURL(new Blob([contents],{type})),a=root.document.createElement('a');a.href=url;a.download=filename+'.'+kind;root.document.body.appendChild(a);a.click();a.remove();root.setTimeout(()=>URL.revokeObjectURL(url),1000);return true;
 }
 const api={project,compareNames,surname,controls,apply,attendanceRows,attendanceCsv,attendanceXlsx,downloadAttendance};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BXHRosterView=api;
})(typeof window==='object'?window:globalThis);
