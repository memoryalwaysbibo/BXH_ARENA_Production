'use strict';
// Navigate the visible V2 group before selecting a child. A group switch
// can itself open the requested tab, including single-item groups.
module.exports=async function managementTab(page,tab){
 const group={management:'event',people:'event',settings:'event',bracket:'field',referee:'field',ladder:'ranking'}[tab];
 const rail=page.locator('[data-management-v2-group="'+group+'"]');
 await rail.waitFor({state:'visible'});
 const child=page.locator('[data-management-v2-tab="'+tab+'"]');
 if(!await child.isVisible())await rail.click();
 await child.waitFor({state:'visible'});
 if(!await child.evaluate(el=>el.classList.contains('active')))await child.click();
 await page.waitForFunction(key=>activeTab===key,tab);
};
