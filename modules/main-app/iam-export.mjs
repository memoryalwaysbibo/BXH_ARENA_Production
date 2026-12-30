// IAM-001-C • Derived from IAM-001-B R1. No demo source or fixed dates.
const DAY=86400000;
const titles=['會員總表','重複姓名','重複暱稱','重複 Email','滿90天未登入','無登入紀錄','登入時間異常'];
const notice='僅供黑爸本人核對會員活躍度及重複資料，禁止商業或其他用途。';
function classify(rows,at){
 const norm=v=>typeof v==='string'?v.normalize('NFKC').trim().toLowerCase():'';
 const map=new Map();
 function group(k,prefix){
 const m=new Map();
 for(let r of rows){let s=norm(r[k]);if(!s)continue;if(!m.has(s))m.set(s,[]);m.get(s).push(r)}
 let n=0;
 for(let g of m.values())if(g.length>1){let code=prefix+String(++n).padStart(3,'0');for(let r of g)map.get(r)[k]=code}
 }
 for(let r of rows)map.set(r,{});
 group('name','N');group('nick','G');group('email','E');
 const data=rows.map(r=>{
 const t=r.last,missing=t==null||t==='',ok=Number.isSafeInteger(t)&&t>=Date.UTC(2000,0,1)&&t<=at;
 const days=ok?Math.floor((at-t)/DAY):null;
 const state=missing?'無可核紀錄':!ok?'時間異常':days>=90?'優先審閱':'未滿90天';
 const g=map.get(r);
 return [r.id,r.name||'',r.nick||'',r.email||'',ok?(t+8*3600000)/DAY+25569:null,days,state,g.name||'',g.nick||'',g.email||''];
 });
 return [data,...[7,8,9].map(i=>data.filter(r=>r[i]).sort((a,b)=>a[i].localeCompare(b[i]))),
 data.filter(r=>r[6]==='優先審閱').sort((a,b)=>b[5]-a[5]),data.filter(r=>r[6]==='無可核紀錄'),data.filter(r=>r[6]==='時間異常')];
}
'use strict';
// Minimal OOXML writer. All external strings are inline text, never formulas or links.
function zip(files){
 const enc=new TextEncoder(),parts=[],dir=[],table=Array.from({length:256},(_,c)=>{for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);return c>>>0});
 function le(...args){let a=[];for(let [n,w] of args)for(let i=0;i<w;i++)a.push((n>>>(8*i))&255);return Uint8Array.from(a)}
 let pos=0,sz=0;
 for(let [path,xml] of Object.entries(files)){
 const name=enc.encode(path),b=enc.encode(xml),crc=b.reduce((v,k)=>table[(v^k)&255]^(v>>>8),-1)^-1;
 const fields=[[20,2],[0,2],[0,2],[0,2],[0x5d9e,2],[crc,4],[b.length,4],[b.length,4],[name.length,2],[0,2]];
 const h=le([0x04034b50,4],...fields),d=le([0x02014b50,4],[20,2],...fields,[0,2],[0,2],[0,2],[0,4],[pos,4]);
 parts.push(h,name,b);dir.push(d,name);pos+=h.length+name.length+b.length;sz+=d.length+name.length;
 }
 let n=dir.length/2;
 return new Blob([...parts,...dir,le([0x06054b50,4],[0,2],[0,2],[n,2],[n,2],[sz,4],[pos,4],[0,2])],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
function workbook(sheets,at,labels,demo){
 const titles=labels;
 const cutoff=new Date(at+8*3600000).toISOString().slice(0,19).replace("T"," ");
 const main='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkg='http://schemas.openxmlformats.org/package/2006/relationships';
 const esc=v=>String(v).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/_x([0-9a-f]{4})_/gi,'_x005F_x$1_').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 const files={},all=fn=>titles.map(fn).join('');
 const link=(id,t,p)=>'<Relationship Id="rId'+id+'" Type="'+rel+'/'+t+'" Target="'+p+'"/>';
 const typ=(p,t)=>'<Override PartName="/xl/'+p+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.'+t+'+xml"/>';
 files['[Content_Types].xml']='<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+typ('workbook','sheet.main')+typ('styles','styles')+all((_,i)=>typ('worksheets/sheet'+(i+1),'worksheet'))+'</Types>';
 files['_rels/.rels']='<Relationships xmlns="'+pkg+'">'+link(1,'officeDocument','xl/workbook.xml')+'</Relationships>';
 files['xl/workbook.xml']='<workbook xmlns="'+main+'" xmlns:r="'+rel+'"><sheets>'+all((t,i)=>'<sheet name="'+t+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>')+'</sheets></workbook>';
 files['xl/_rels/workbook.xml.rels']='<Relationships xmlns="'+pkg+'">'+all((_,i)=>link(i+1,'worksheet','worksheets/sheet'+(i+1)+'.xml'))+link(8,'styles','styles.xml')+'</Relationships>';
 const fonts=['193A38','FBD794','FFFFFF','974218'].map((c,i)=>'<font>'+(i?'<b/>':'')+'<sz val="'+(i===1?14:10)+'"/><color rgb="FF'+c+'"/><name val="Microsoft JhengHei"/></font>').join('');
 const fills=['112F2C','20615B','EFF6F4','FFEACF','FFF6E4'].map(c=>'<fill><patternFill patternType="solid"><fgColor rgb="FF'+c+'"/><bgColor indexed="64"/></patternFill></fill>').join('');
 const styles=[[0,0],[1,2],[2,3],[0,4],[3,5],[0,6],[0,0,164],[0,4,164]].map(([f,b,n=0])=>'<xf xfId="0" fontId="'+f+'" fillId="'+b+'" borderId="0" numFmtId="'+n+'" applyNumberFormat="1" applyFill="1" applyFont="1" applyAlignment="1"><alignment vertical="center" indent="1" horizontal="left"/></xf>').join('');
 files['xl/styles.xml']='<styleSheet xmlns="'+main+'"><numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy-mm-dd hh:mm:ss"/></numFmts><fonts count="4">'+fonts+'</fonts><fills count="7"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'+fills+'</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="8">'+styles+'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
 const head=['會員識別','姓名','暱稱','Email','最後登入（台灣）','未登入天數','審閱狀態','姓名組','暱稱組','Email 組'];
 titles.forEach((title,i)=>{
 const rows=sheets[i],allRows=[['BXH ARENA    /    '+title+'     ·     '+rows.length+' 筆    ｜    '+(demo?'合成樣本':'本人限閱')],[notice],['截止 '+cutoff+' 台灣時間　｜　資料欄位 users.lastLoginAt　｜　空白時間不可推定從未登入，同組不代表同一人。'],head,...rows];
 const body=allRows.map((row,j)=>'<row r="'+(j+1)+'" ht="'+([32,23,23,26][j]||21)+'" customHeight="1">'+row.map((v,k)=>{
 const s=j<4?[1,5,3,2][j]:k===4?6+j%2:(k===6&&v!=='未滿90天'||k>6&&v)?4:j%2?3:0;
 const cell='<c r="'+String.fromCharCode(65+k)+(j+1)+'" s="'+s+'"';
 return v==null?cell+'/>':typeof v==='number'?cell+'><v>'+v+'</v></c>':cell+' t="inlineStr"><is><t xml:space="preserve">'+esc(v)+'</t></is></c>';
 }).join('')+'</row>').join('');
 files['xl/worksheets/sheet'+(i+1)+'.xml']='<worksheet xmlns="'+main+'"><sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane xSplit="1" ySplit="4" topLeftCell="B5" activePane="bottomRight" state="frozen"/></sheetView></sheetViews><cols>'+[18,23,21,36,27,17,19,13,13,14].map((w,k)=>'<col min="'+(k+1)+'" max="'+(k+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols><sheetData>'+body+'</sheetData><autoFilter ref="A4:J'+(rows.length+4)+'"/><mergeCells count="3"><mergeCell ref="A1:J1"/><mergeCell ref="A2:J2"/><mergeCell ref="A3:J3"/></mergeCells></worksheet>';
 });
 return zip(files);
}

const options=['完整健檢報告（七張工作表）',...titles];
export function createReport(data,choice=0){
  if(!Number.isInteger(choice)||!options[choice]||data?.schema!=='IAM-C1'||data.complete!==true||
     !Number.isSafeInteger(data.at)||data.at<Date.UTC(2020,0,1)||data.at>Date.now()+60000||
     !Array.isArray(data.rows)||!data.rows.length||data.rows.length!==data.count||
     data.count>1048572)throw Error('incomplete');
  const ids=new Set();
  for(const row of data.rows){
    if(!row||Object.keys(row).some(k=>!['id','name','nick','email','last'].includes(k))||
       !row.id||ids.has(row.id)||![row.id,row.name,row.nick,row.email].every(x=>typeof x==='string'&&x.length<=2048)||
       !(row.last===null||row.last==='invalid'||Number.isSafeInteger(row.last)))throw Error('invalid');
    ids.add(row.id);
  }
  const sheets=classify(data.rows,data.at);
  return workbook(choice?[sheets[choice-1]]:sheets,data.at,choice?[titles[choice-1]]:titles,data.demo===true);
}
// Read the unfiltered directory independently of the current UI page.
export async function exportAll({auth,uid,valid,handle,name,notify}){
  const check=()=>{if(!valid())throw Error('session-changed');};
  const verify=async()=>{
    check();
    if(!await auth.verifyMemberExport(uid))throw Error('not-authorized');
    check();
  };
  check();
  if(handle&&!handle.name.toLowerCase().endsWith('.xlsx'))throw Error('invalid-extension');
  const rows=[],ids=new Set();
  let next=()=>auth.queryManagedAccounts({keyword:'',role:'all'});
  while(next){
    await verify();
    const page=await next();
    check();
    if(!Array.isArray(page?.users)||typeof page.truncated!=='boolean'||
       page.truncated!==(typeof page.more==='function')||(page.truncated&&!page.users.length))throw Error('incomplete');
    for(const u of page.users){
      if(!u.uid||ids.has(u.uid))throw Error('duplicate-uid');
      ids.add(u.uid);
      const t=u.lastLoginAt;
      const ms=t==null||t===''?null:Math.floor(window.BXHAccountUtils.accountTimestampValue(t));
      rows.push({id:u.uid,name:u.realName||'',nick:String(u.nickname||'').trim()||u.gameId||'',
        email:u.email||'',last:ms===null?null:Number.isSafeInteger(ms)&&ms>0?ms:'invalid'});
    }
    next=page.more;
  }
  const blob=createReport({schema:'IAM-C1',at:Date.now(),rows,count:rows.length,complete:true});
  await verify();
  if(handle){
    const stream=await handle.createWritable();
    try{
      check();
      await stream.write(blob);
      await verify();
      await stream.close();
    }catch(e){try{await stream.abort();}catch{}throw e;}
    notify('已儲存 '+rows.length+' 筆會員資料，請妥善保管。');
  }else{
    const link=document.createElement('a');
    link.href=URL.createObjectURL(blob);
    link.download=name;
    document.body.appendChild(link);
    try{link.click();}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),60000);}
    notify('已送出下載，共 '+rows.length+' 筆。請將清冊存放於私人位置。');
  }
}
