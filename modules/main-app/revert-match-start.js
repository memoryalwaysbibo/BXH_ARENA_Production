(function(root){
'use strict';
// Isolated presentation contract. No runtime registration, cloud write, or room mutation.
// A verified room-specific capability and authoritative result evidence are required.
const dialog={
 title:'確定撤銷開賽？',
 message:[
 '確認撤銷後：',
 '賽事退回「尚未開始」狀態。',
 '恢復合法的賽前名單修正功能。',
 '原有對戰表及對戰場次分配將失效。',
 '報名名單、報到紀錄及裁判席位完整保留。',
 '裁判台將恢復等待開賽，裁判不需要重新入席。',
 '完成名單修正後，必須重新抽籤才能再次開賽。'
 ].join('\n'),
 confirmLabel:'確認撤銷開賽',
 danger:true
};
function buttonModel({status,verifiedRoom=false,authorized=false,scoreEvidence,pending=false}={}){
 if(status!=='live'||verifiedRoom!==true||authorized!==true)return {visible:false,disabled:true};
 if(pending)return {visible:true,disabled:true,label:'雲端儲存中',hint:'尚未取得雲端確認，請勿重複操作。'};
 if(scoreEvidence==='recorded')return {visible:true,disabled:true,label:'撤銷開賽',hint:'已有比賽紀錄，不可撤銷開賽。'};
 if(scoreEvidence!=='clear')return {visible:true,disabled:true,label:'撤銷開賽',hint:'尚未確認比分及計分狀態。'};
 return {visible:true,disabled:false,label:'撤銷開賽',hint:''};
}
const api=Object.freeze({dialog:Object.freeze(dialog),buttonModel});
if(typeof module==='object'&&module.exports)module.exports=api;
else root.BXHRevertMatchStart=api;
})(typeof window!=='undefined'?window:globalThis);
