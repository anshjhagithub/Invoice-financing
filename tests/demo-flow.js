// Demo story end to end: enable financing -> approval -> lender live -> supplier requests financing -> approve -> in progress -> funded -> settled. Run: node tests/demo-flow.js
const {JSDOM}=require('jsdom');const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..');
let html=fs.readFileSync(root+'/invoice-financing.html','utf8').replace(/<link[^>]*>/g,'').replace(/<script src="([^"]+)"><\/script>/g,(m,s)=>'<script>'+fs.readFileSync(path.join(root,s),'utf8')+'</script>');
const errs=[];const dom=new JSDOM(html,{runScripts:'dangerously',url:'http://x/#/admin/programme',pretendToBeVisual:true,beforeParse(w){w.addEventListener('error',e=>errs.push(e.message));w.HTMLElement.prototype.scrollIntoView=()=>{};}});
const w=dom.window,d=w.document;let fails=0;
const ck=(n,c)=>{if(!c){fails++;console.log('FAIL',n)}else console.log('ok  ',n)};
const ev=s=>w.eval(s);
const $=s=>d.querySelector(s);
const click=sel=>{const e=typeof sel==='string'?$(sel):sel;if(!e)throw new Error('missing '+sel);e.dispatchEvent(new w.MouseEvent('click',{bubbles:true}))};
const txt=()=>$('#app').textContent;
const sync=()=>w.dispatchEvent(new w.HashChangeEvent('hashchange'));
const hash=h=>{w.location.hash=h;sync()};
const fill=(f,o)=>Object.entries(o).forEach(([k,v])=>{const e=f.querySelector(`[name=${k}]`);if(!e)throw new Error('no field '+k);if(e.type==='checkbox')e.checked=!!v;else e.value=v});
const submit=f=>{f.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));if(!ev('S.ov'))sync()};
const choose=(sel,val)=>{const e=$(sel);e.value=val;e.dispatchEvent(new w.Event('change',{bubbles:true}))};
const asVendor=id=>{hash('/vendor/home');choose('#proto select',id);};
const $$=q=>[...d.querySelectorAll(q)];
const nx=()=>click('[data-dir=next]');
// 1. enable financing (empty state), 4-step wizard
click('[data-act=resetEmpty]');ck('1. financing not enabled',/Enable financing/.test(txt()));
click('[data-act=startProg]');sync();nx();nx();
fill($('form[data-form=pw]'),{lend_0:true,limit_0:'150000000',lend_1:true,limit_1:'100000000'});nx();
click('[data-dir=submit]');sync();
ck('2. submitted, waiting for approval',/waiting for internal approval/i.test(txt())&&ev('progStatus()')==='Pending approval');
ck('   suppliers cannot be financed yet',ev("eligibility(db.invoices[0]).ok")===false);
// 2. approve -> lenders in progress, no live lender yet
click('[data-act=approveProg]');
ck('3. approved: lenders in progress, nothing live',ev("db.programme.lenders.every(l=>l.status==='In progress')")&&/Lenders in progress/.test(txt())&&!/Lender review/.test(txt()));
ck('   still not live',ev('progStatus()')==='In progress'&&ev("eligibility(db.invoices[0]).ok")===false);
// 3. first lender completes -> programme live, green pop-up
click('[data-act=ltab][data-k=progress]');click('.lcard');click('[data-act=advLender]');
ck('4. green "live" pop-up',!!$('.pop')&&/Financing is now live/.test($('.pop').textContent));click('.pop button');ck('   pop closes',!$('.pop'));
ck('   programme active, lender live',ev('progStatus()')==='Active'&&ev("db.programme.lenders.filter(lenderLive).length")===1);
click('.x');hash('/admin/programme');ck('   hero shows Active + 200/50 + top 10',/Live/.test($('.hero').textContent)&&/200/.test(txt())&&$$('.tw tbody tr').length===10);
// 4. add a supplier (admin fills), supplier appears with 200/50 strip
hash('/admin/suppliers');ck('5. suppliers tab shows 200 onboarded / 50 active + top 10',/Suppliers onboarded/.test(txt())&&/Active suppliers/.test(txt())&&/Top 10 suppliers/.test(txt()));
// 5. supplier requests financing
asVendor('SUP-001');hash('/vendor/financing');
const vb=$$('.vc input[data-act=toggle]');ck('6. vendor sees eligible invoices',vb.length>=1);
click($(`input[data-id="${vb[0].dataset.id}"]`));click('[data-act=startQuote]');
ck('   quote shows Interest + Processing fee',/Interest @/.test(txt())&&/Processing fee/.test(txt())&&/Request financing/.test(txt()));
let f=$('form[data-form=quote]');fill(f,{consent:true});submit(f);
const rid=ev('db.requests[0].id');ck('   request raised '+rid,ev('db.requests[0].status')==='Pending approval'&&ev("db.requests[0].raisedBy")==='Vendor');
// 6. corporate approves
hash('/admin/requests');ck('7. corporate sees it under Pending',$('tr[data-id="'+rid+'"]')&&/by supplier/.test(txt()));
click('tr[data-id="'+rid+'"]');click('.drawer [data-act=approve]');ck('8. Approved',ev('db.requests[0].status')==='Approved');
click('.drawer [data-act=proc]');ck('9. In progress (between approved and funded)',ev('db.requests[0].status')==='In progress'&&/In progress/.test($('.drawer .steps').textContent));
click('.drawer [data-act=fund]');ck('10. Funded with UTR',ev('db.requests[0].status')==='Funded'&&/UTR/.test(ev('db.requests[0].utr')));
asVendor('SUP-001');hash('/vendor/settlements');ck('11. supplier sees funded payout',/Finance|Early|Funded|financ/i.test($('#app').textContent));
hash('/admin/requests//progress');click('tr[data-id="'+rid+'"]');click('.drawer [data-act=settle]');ck('12. Settled on due date',ev('db.requests[0].status')==='Settled');
ck('    utilisation released after settlement',ev("lenderUsed(db.requests[0].lenderId)")===0);hash('/admin/programme');ck('13. live shows animated green circle',!!$('.hero .orb.big')&&!!$('.badge.live .orb'));
console.log(errs.length?'JS ERRORS: '+errs.join('|'):'no js errors');console.log(fails?fails+' FAILED':'DEMO FLOW PASSED');
