const {test, expect} = require('@playwright/test');
const path = require('node:path');

test('open and submit an appeal from a receipt far down the wallet on any screen', async ({page}) => {
  await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1"><style>tr{height:420px}td{display:block}</style><main></main>');
  await page.evaluate(() => {
    const room = 'PTN-ABC123';
    const rows = Array.from({length: 12}, (_, i) => {
      const id = (i + 1).toString(16).repeat(64);
      return {id, product:'tournament_activation_32', room, at:1, purchased:0, used:1,
        balance:null, note:'開賽核銷', startReceiptId:'registration-v2-start-' + id};
    });
    Object.assign(window, {esc:String, currentAuthUid:()=>'owner', engagementSessionEpoch:1,
      isSuperAdmin:()=>false, calls:[], render(){ document.querySelector('main').innerHTML = BXHAccountTickets.page(); },
      engagementService:{async commerce(input) {
        calls.push(input);
        switch(input.action) {
          case 'my-tickets': return {ok:true,tickets:[]};
          case 'my-expansion-balance': return {ok:true,quantity:0};
          case 'my-ticket-activity': return {ok:true,rows,nextCursor:null};
          case 'ptn-case-preview': await new Promise(resolve=>window.finishPreview=resolve); break;
          case 'ptn-case-submit': break;
          default: throw Error('Unexpected action '+input.action);
        }
        return {ok:true,case:{id:'PTN-C-'+'a'.repeat(24), room, receipt:input.receipt, status:'pending', at:1}};
      }}
    });
  });
  for (const file of ['ptn-case-ui.js','ticket-inventory-ui.js']) {
    await page.addScriptTag({path:path.resolve(__dirname,'../..',file)});
  }
  await page.evaluate(()=>render());
  await page.getByRole('button',{name:'查看交易紀錄'}).click();
  const trigger = page.getByRole('button',{name:'異常申訴'}).nth(9);
  await trigger.click();
  await expect(page.getByText('正在核對開賽收據……')).toBeInViewport();
  await expect(page.getByRole('table')).toHaveCount(0);
  await page.evaluate(()=>finishPreview());
  const reason = page.getByRole('textbox',{name:'異常說明'});
  await expect(reason).toBeInViewport();
  await page.getByRole('button',{name:'取消',exact:true}).click();
  await expect(page.getByRole('table')).toBeVisible();
  await trigger.click();
  await expect(page.getByText('正在核對開賽收據……')).toBeInViewport();
  await page.evaluate(()=>finishPreview());
  await reason.fill('請核對開賽核銷');
  await page.evaluate(()=>render());
  await expect(reason).toHaveValue('請核對開賽核銷');
  page.once('dialog',dialog=>dialog.accept());
  await page.getByRole('button',{name:'送件',exact:true}).click();
  await expect(page.getByText(/已收件　PTN-C-/)).toBeVisible();
  await page.getByRole('button',{name:'返回交易紀錄'}).click();
  await expect(page.getByRole('button',{name:'已申訴・待處理'})).toBeDisabled();
  expect(await page.evaluate(()=>calls.filter(q=>q.action==='ptn-case-submit').length)).toBe(1);
});
