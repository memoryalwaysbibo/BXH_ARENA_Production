/* BXH ARENA Management UI V2 — isolated navigation model.
 * No production wiring in this file yet.
 * Existing tab keys/handlers remain canonical.
 */
(function(global){
  "use strict";
  const GROUPS=[
    {id:"event",label:"賽事",tabs:["management","registrations","settings","people"]},
    {id:"field",label:"現場",tabs:["live","bracket","referee","duty"]},
    {id:"referee",label:"裁判",tabs:["referee-admin"]},
    {id:"ranking",label:"排行",tabs:["ladder"]},
    {id:"team",label:"戰隊",tabs:["team-preview"]},
    {id:"hunter",label:"獵人",tabs:[],placeholder:true,hidden:true},
    {id:"activity",label:"活動",tabs:["member-raffles","inventory-admin"]},
    {id:"commerce",label:"商城",tabs:["commerce-shop","commerce-orders","account-items","commerce-admin"]},
    {id:"system",label:"系統",tabs:["operations","history","version","official-notice"]}
  ];
  const LABELS={
    management:"賽事管理",registrations:"報名管理",settings:"賽事設定",people:"人員管理",
    live:"即時戰況",bracket:"對戰表",referee:"裁判台",duty:"我的執勤",
    "referee-admin":"裁判管理",
    ladder:"排行榜","team-preview":"戰隊大廳","member-raffles":"會員抽獎管理","inventory-admin":"道具管理",
    "commerce-shop":"商城","commerce-orders":"我的訂單","account-items":"我的道具","commerce-admin":"商城管理",operations:"抽獎與維護",history:"賽事紀錄",version:"版本更新","official-notice":"官方公告"
  };
  function groupForTab(tab){return GROUPS.find(g=>g.tabs.includes(tab))||GROUPS[0];}
  function resolveActiveGroup(activeTab,visibleTabKeys){
    const groups=visibleGroups(visibleTabKeys);
    const direct=groups.find(g=>g.tabs.includes(activeTab));
    return direct||groups[0]||null;
  }
  function firstVisibleTab(groupId,visibleTabKeys){
    const allowed=new Set(visibleTabKeys||[]);
    const group=GROUPS.find(g=>g.id===groupId);
    return group ? (group.tabs.find(t=>allowed.has(t))||null) : null;
  }
  function visibleGroups(visibleTabKeys){
    const allowed=new Set(visibleTabKeys||[]);
    return GROUPS.filter(g=>!g.hidden).map(g=>({...g,tabs:g.tabs.filter(t=>allowed.has(t))})).filter(g=>g.tabs.length||g.placeholder);
  }
  function renderRails(activeTab,visibleTabs){
    const groups=visibleGroups(visibleTabs),selected=resolveActiveGroup(activeTab,visibleTabs);
    if(!selected)return "";
    return '<nav class="management-v2-groups" aria-label="管理功能群組">'+groups.map(g=>'<button type="button" data-management-v2-group="'+g.id+'" class="'+(g.id===selected.id?'active':'')+(g.placeholder?' is-placeholder':'')+'" '+(g.placeholder?'aria-disabled="true" title="獵人系統建置中"':'')+'>'+g.label+(g.placeholder?'<small>COMING</small>':'')+'</button>').join('')+'</nav>'
      +'<nav class="management-v2-children" aria-label="'+selected.label+'子選單">'+selected.tabs.map(t=>'<button type="button" data-management-v2-tab="'+t+'" class="'+(t===activeTab?'active':'')+'">'+(LABELS[t]||t)+'</button>').join('')+'</nav>';
  }
  function mount(options){
    options=options||{};const host=options.host;if(!host)return false;
    const visible=Array.isArray(options.visibleTabs)?options.visibleTabs:[];host.innerHTML=renderRails(options.activeTab,visible);
    host.onclick=function(e){
      const group=e.target.closest('[data-management-v2-group]'),tab=e.target.closest('[data-management-v2-tab]');
      if(group&&typeof options.onGroup==='function'){
        const groupId=group.dataset.managementV2Group;
        const groupModel=GROUPS.find(g=>g.id===groupId);if(groupModel&&groupModel.placeholder)return;
        const currentGroup=resolveActiveGroup(options.activeTab,visible);
        // A one-item group (e.g. 排行) is already its destination when active.
        // Re-clicking it must be a no-op instead of dispatching the same tab again.
        if(currentGroup&&currentGroup.id===groupId)return;
        const t=firstVisibleTab(groupId,visible);if(t)options.onGroup(t,groupId);
      }
      else if(tab&&typeof options.onTab==='function')options.onTab(tab.dataset.managementV2Tab);
    };return true;
  }
  global.BXH_MANAGEMENT_UI_V2=Object.freeze({GROUPS,LABELS,groupForTab,resolveActiveGroup,firstVisibleTab,visibleGroups,renderRails,mount});
})(window);
