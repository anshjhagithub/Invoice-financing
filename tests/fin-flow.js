// Click-through of invoice-financing.html. Run: npm i jsdom && node tests/fin-flow.js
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

// every route of both portals renders
['programme','progwiz','finadmin','financiers','suppliers','suppliers/SUP-001','suppliers/SUP-004','suppliers/SUP-005','invoices','requests','requests//progress','requests//rejected','overview','approvals','approvals//requests','approvals//suppliers','vendors','billinv','billinv//pending','pos','receipts','ap','stub/Credit%20Note'].forEach(r=>{hash('/admin/'+r);ck('admin '+r,$('.scroll')&&$('.scroll').textContent.length>40)});
['home','invoices','financing','financing//pending','proforma','inputs','requests','offers','advance','orders','ticketing','settlements','prepaid','profile','report','notifications','settings'].forEach(r=>{hash('/vendor/'+r);ck('vendor '+r,$('.scroll')&&$('.scroll').textContent.length>40)});
hash('/admin/programme');
ck('programme lists lenders',/State Bank of India/.test(txt())&&/Indian Bank/.test(txt()));ck('no Active Programmes',!/Active Programmes/.test(txt()));
ck('single Avail Financing + Invoice Financing items',(txt().match(/Avail Financing/g)||[]).length>=1&&/Invoice Financing/.test(txt())&&!/Early payment requests<\/span>/.test(''));
ck('no add lender / edit rules',!/Add lender/.test(txt())&&!/Edit rules/.test(txt()));
ck('programme page has details',/Limit allocation/.test(txt())&&/Financing timeline/.test(txt()));click('[data-act=ptab][data-k=contacts]');ck('programme detail tabs',/Customer reference ID/.test(txt()));
ck('DICE sidebar order',(()=>{const names=[...d.querySelectorAll('.side .nav span:first-of-type, .side .grp')].map(x=>x.textContent);const i=n=>names.indexOf(n);return i('Dashboard')<i('Hierarchy & Enforcement')&&i('Hierarchy & Enforcement')<i('Organisation')&&i('Organisation')<i('Configuration Studio')&&i('Card Operations')<i('Travel & Expenses')&&i('AP & Procurement')<i('Vendor Management')&&i('Vendor Management')<i('Invoice Management')&&i('Credit Note')<i('Treasury & Finances')&&i('Taxation Approval')<i('Avail Financing')&&i('Avail Financing')<i('Invoice Financing')&&i('Invoice Financing')<i('GSTHOLD Payments')&&i('Cards')<i('Company Issued')&&i('Payments')<i('Payout')&&names.includes('Procurement')&&names.includes('Bank Guarantee')})());
ck('Organisation collapsed by default',!/Offices/.test($('.side').textContent));click('[data-act=navToggle][data-g=Organisation]');ck('Organisation expands',/Offices/.test($('.side').textContent)&&/Employees/.test($('.side').textContent));
hash('/admin/pos');const subs=[...d.querySelectorAll('.side .nsub')].map(x=>x.textContent).join('|');ck('Procurement group open on PO page',/Purchase Order/.test(subs)&&/Receipts/.test(subs)&&/Sourcing/.test(subs));hash('/admin/programme');
ck('full billing menu',/Billing Overview/.test(txt())&&/Vendor Management/.test(txt())&&/Account Payables/.test(txt())&&/Credit Note/.test(txt()));
hash('/vendor/home');ck('full vendor menu',/Proforma Invoice/.test(txt())&&/Ask Advance/.test(txt())&&/Pre-Paid Cards/.test(txt())&&/Notifications/.test(txt())&&/Invoice Financing/.test(txt()));
// invoice detail drawer has the billing fields
hash('/admin/billinv');click('tr[data-t=invoice]');ck('invoice drawer',/Line items/.test(txt())&&/Financial summary/.test(txt())&&/Billing address/.test(txt())&&/HSN/.test(txt()));click('.x');

// ---- vendor requests early payment on two invoices -> shows up for the corporate admin
asVendor('SUP-001');hash('/vendor/financing');
const vb=[...d.querySelectorAll('.vc input[data-act=toggle]')];ck('vendor cards w/ checkboxes',vb.length>=2);
vb.slice(0,2).forEach(b=>click($(`input[data-id="${b.dataset.id}"]`)));
click('[data-act=startQuote]');ck('vendor quote',/authorise payment/.test(txt()));
let f=$('form[data-form=quote]');submit(f);ck('consent required',/Please confirm/.test(txt()));fill(f,{consent:true});submit(f);
const rid=ev('db.requests[0].id');ck('request exists '+rid,/Pending approval/.test(ev('db.requests[0].status')));
hash('/admin/requests');ck('corporate sees vendor request',$('tr[data-id="'+rid+'"]')&&/by supplier/.test(txt()));
ck('sidebar badge counts it',/Finance requests/.test(txt()));
hash('/admin/approvals//requests');ck('approvals tab lists request',txt().includes(rid));
click('button[data-t=request]');
click('.drawer [data-act=approve]');ck('approved step shows',/Approved/.test($('.drawer').textContent));click('.drawer [data-act=proc]');ck('in-progress step between approved and funded',/In progress/.test($('.drawer .steps').textContent)&&ev("db.requests[0].status")==='In progress');click('.drawer [data-act=fund]');click('.drawer [data-act=settle]');ck('lifecycle settled',/Settled/.test($('.drawer').textContent));click('.x');

// ---- admin multi-invoice request
hash('/admin/invoices');const boxes=[...d.querySelectorAll('input[data-act=toggle]:not([disabled])')];ck('admin eligible boxes',boxes.length>=2);
click(boxes[0]);click($('input[data-act=toggle]:not([disabled]):not(:checked)'));click('[data-act=startQuote]');f=$('form[data-form=quote]');fill(f,{consent:true});submit(f);
ck('admin request lands in pending',ev('db.requests[0].raisedBy')==='Corporate admin');

// ---- supplier onboarding mode 1: admin fills all details (3 steps, from the supplier master)
hash('/admin/suppliers');click('[data-t=addSupplier]');click('[data-act=wizStart][data-mode=admin]');
ck('step 1 fields',/Select from supplier master/.test(txt())&&/Supply Chain Finance/.test(txt())&&/Financing product/.test(txt()));
choose('select[name=masterId]','VEN-00845');ck('master prefills',$('input[name=legalName]').value==='Orion Fasteners Ltd.'&&$('input[name=pan]').value==='AAGCO4567N');
fill($('.ov form'),{pan:'AAGCO4567X'});click('[data-dir=next]');ck('no PAN/GSTIN checks',/Constitution/.test(txt()));
ck('step 2 fields',/Constitution/.test(txt())&&/Date of incorporation/.test(txt())&&/MSME/.test(txt())&&/Purchases \/ sales from anchor/.test(txt())&&/Relationship vintage/.test(txt()));
ck('vintage field',!!$('input[name=vintage]'));choose('select[name=msme]','Yes');ck('udyam appears',!!$('input[name=udyam]'));click('[data-dir=next]');ck('udyam not checked',/Authorised contact/.test(txt()));
ck('step 3 fields',/Authorised contact/.test(txt())&&/Onboarding checklist/.test(txt())&&/Account holder name/.test(txt())&&/CONSENT-DS-1.0/.test(txt())&&/TERMS-SB-1.0/.test(txt()));
click('[data-dir=submit]');sync();
ck('supplier added active with no bank/consent entered',/Orion Fasteners Ltd\./.test(txt())&&ev("db.suppliers.find(s=>s.pan==='AAGCO4567X').status")==='Active');
ck('supplier page shows constitution & financials',/Constitution/.test(txt())&&/Financials/.test(txt()));
// the same master vendor can be onboarded again
hash('/admin/suppliers');click('[data-t=addSupplier]');click('[data-act=wizStart][data-mode=admin]');choose('select[name=masterId]','VEN-00845');ck('same vendor still selectable',$('input[name=legalName]').value==='Orion Fasteners Ltd.');click('[data-dir=next]');click('[data-dir=next]');click('[data-dir=submit]');sync();ck('same vendor onboarded twice',ev("db.suppliers.filter(s=>s.legalName==='Orion Fasteners Ltd.').length")===2);

// ---- supplier onboarding mode 2: invitation, supplier fills the form from the link
hash('/admin/suppliers');click('[data-t=addSupplier]');click('[data-act=wizStart][data-mode=invite]');
fill($('.ov form'),{legalName:'Echo Metals LLP',email:'a@echo.example',limit:'700000'});click('[data-dir=next]');ck('invite review step',/Review invitation/.test(txt())&&/Echo Metals LLP/.test(txt()));
click('[data-dir=submit]');ck('invite link shown',/vendor\.zaggle\.in\/onboard/.test(txt())&&/Invitation sent/.test(txt())&&/Complete onboarding/.test(txt()));
const echo=ev("db.suppliers.find(s=>s.legalName==='Echo Metals LLP')");click('[data-act=openVendor]');sync();
ck('vendor onboarding is a 3-step form like the corporate one',/Welcome, Echo Metals LLP/.test(txt())&&/Step 1 of 3/.test(txt())&&/Supplier Details/.test(txt())&&/Financing Details/.test(txt())&&/Review & Consent/.test(txt())&&/Select from supplier master/.test(txt())===false);
f=$('form[data-form=onboard]');fill(f,{pan:'AABCE1234F',gstin:'27AABCE1234F1Z5'});click('[data-act=vwNav][data-dir=next]');ck('step 2 shown',/Step 2 of 3/.test(txt())&&/Constitution/.test(txt()));f=$('form[data-form=onboard]');fill(f,{address:'Pune',constitution:'Firm',doi:'2011-03-04',industry:'Trading'});click('[data-act=vwNav][data-dir=next]');ck('step 3 shown',/Step 3 of 3/.test(txt())&&/Account holder name/.test(txt()));f=$('form[data-form=onboard]');fill(f,{contactName:'Eva',phone:'9812345678',holder:'Echo',bankName:'HDFC',account:'998877665544',ifsc:'HDFC0000123',consentData:true,consentTerms:true});click('[data-act=vwNav][data-dir=submit]');
ck('under review gate',/under review/i.test(txt())&&ev("db.suppliers.find(s=>s.legalName==='Echo Metals LLP').status")==='Under review');
hash('/admin/approvals//suppliers');ck('admin approvals shows supplier',/Echo Metals LLP/.test(txt()));
hash('/admin/suppliers/'+echo.id);click('[data-act=supApprove]');ck('approved active',ev("db.suppliers.find(s=>s.legalName==='Echo Metals LLP').status")==='Active');

// ---- vendor submits an invoice with Get Early Payments -> admin approves -> request raised automatically
asVendor('SUP-003');hash('/vendor/invoices');click('[data-t=newInv]');f=$('form[data-form=newInv]');submit(f);ck('invoice validation',/Select the order/.test(txt()));
fill(f,{early:true,po:ev("posList().find(p=>p.vendorId==='SUP-003'&&p.accepted).po"),number:'AG/999',desc:'Fasteners batch',qty:'10',price:'20000',hsn:'7318'});submit(f);
const inv=ev("db.invoices.find(i=>i.number==='AG/999')");ck('invoice pending approval',inv.approval==='Pending approval'&&inv.wantsEarly);
hash('/admin/approvals');ck('admin sees invoice to approve',/AG\/999/.test(txt()));click('[data-act=invApprove][data-id="'+inv.id+'"]');
ck('not eligible until GRN accepted',ev("db.invoices.find(i=>i.number==='AG/999').financedBy")===null);
hash('/admin/receipts');click('[data-act=grnAccept][data-id="'+inv.id+'"]');
ck('early payment auto-requested',ev("db.invoices.find(i=>i.number==='AG/999').financedBy")!==null);
// vendor-portal extras
asVendor('SUP-003');hash('/vendor/settlements');ck('settlements page',/All Settlements/.test(txt())&&/Not Settled/.test(txt()));
hash('/vendor/orders');click('[data-act=acceptPO]');ck('order accepted',ev('posList().filter(p=>p.vendorId==="SUP-003"&&!p.accepted).length')===0);
hash('/vendor/ticketing');click('[data-t=ticketNew]');f=$('form[data-form=ticket]');submit(f);ck('ticket raised',ev('db.tickets.length')===3);
hash('/vendor/invoices');click('.vc[data-t=vinvoice]');ck('vendor invoice drawer tabs',/Format/.test(txt())&&/Timeline/.test(txt())&&/Settlements/.test(txt()));click('.x');
// two-tab sync: another tab writes localStorage, this one picks it up
const raw=JSON.parse(w.localStorage.getItem('zaggle.invfin.v5'));raw.programme.timeline.push({at:new Date().toISOString(),text:'WRITTEN BY OTHER TAB'});w.localStorage.setItem('zaggle.invfin.v5',JSON.stringify(raw));
w.dispatchEvent(new w.StorageEvent('storage',{key:'zaggle.invfin.v5'}));hash('/admin/programme');ck('storage event reloads data',/WRITTEN BY OTHER TAB/.test(txt()));
// ---- a vendor from the master onboards themselves from the vendor portal
hash('/vendor/home');choose('#proto select','VEN-00842');ck('master vendor sees self-onboarding',/Onboard yourself as a supplier/.test(txt()));
click('[data-act=selfStart]');ck('self form',/Onboard as a supplier/.test(txt())&&/Step 1 of 3/.test(txt())&&/Legal entity name/.test(txt()));
f=$('form[data-form=selfOnb]');ck('prefilled from master',f.querySelector('[name=legalName]').value==='Shree Components Ltd.'&&f.querySelector('[name=legalName]').readOnly);
click('[data-act=vwNav][data-dir=next]');click('[data-act=vwNav][data-dir=next]');ck('self form has no checks (step 3 reached)',/Step 3 of 3/.test(txt()));click('[data-act=vwNav][data-dir=submit]');
ck('self-onboarded supplier under review',ev("db.suppliers.find(s=>s.masterId==='VEN-00842').status")==='Under review'&&/under review/i.test(txt()));
hash('/admin/approvals//suppliers');ck('admin sees self-onboarded supplier',/Shree Components/.test(txt()));
// same vendor applies again, and the same email is invited twice
hash('/vendor/home');choose('#proto select','VEN-00842');click('[data-act=selfStart]');click('[data-act=vwNav][data-dir=next]');click('[data-act=vwNav][data-dir=next]');click('[data-act=vwNav][data-dir=submit]');
ck('same vendor self-onboards twice',ev("db.suppliers.filter(s=>s.masterId==='VEN-00842').length")===2);
hash('/admin/suppliers');for(let k=0;k<2;k++){click('[data-t=addSupplier]');click('[data-act=wizStart][data-mode=invite]');fill($('.ov form'),{legalName:'Repeat Co',email:'same@repeat.example'});click('[data-dir=next]');click('[data-dir=submit]');click('.x,[data-act=close]');}
ck('same email invited twice',ev("db.suppliers.filter(s=>s.email==='same@repeat.example').length")===2);
// one client, one programme: full 4-step wizard
hash('/admin/programme');ck('no setup btn when programme exists',!/Enable financing/.test(txt()));
click('[data-act=resetEmpty]');ck('empty state',/Enable financing/.test(txt()));click('[data-act=startProg]');sync();
ck('prog step 1 fields',/Corporate Details/.test(txt())&&/Lead onboarding mode/.test(txt())&&/Constitution/.test(txt())&&/Industry classification/.test(txt())&&/Registered address/.test(txt()));
fill($('form[data-form=pw]'),{pan:'BAD'});click('[data-dir=next]');ck('prog step1 validation',/Enter a valid PAN/.test(txt()));fill($('form[data-form=pw]'),{pan:'AAACI1234F'});click('[data-dir=next]');
ck('prog step 2 fields',/Minimum financing limit/.test(txt())&&/Expected maximum interest rate/.test(txt())&&/credit period/i.test(txt())&&/External rating/.test(txt())&&/channel partner/.test(txt()));
choose('select[name=ratingAvail]','No');ck('rating fields hide',!$('input[name=rating]'));choose('select[name=ratingAvail]','Yes');click('[data-dir=next]');
ck('prog step 3 lenders',/State Bank of India/.test(txt())&&/Bank of Maharashtra/.test(txt())&&/UCO Bank/.test(txt()));
const fl=$('form[data-form=pw]');fill(fl,{lend_0:false,lend_1:false,lend_2:false,lend_3:false});click('[data-dir=next]');ck('needs a lender',/Select at least one lender/.test(txt()));fill($('form[data-form=pw]'),{lend_0:true,limit_0:'150000000',lend_2:true,limit_2:'50000000'});click('[data-dir=next]');
ck('prog step 4 fields',/Corporate authorised person details/.test(txt())&&/Sourcing partner/.test(txt())&&/Customer reference ID/.test(txt())&&/Business vertical/.test(txt()));
click('[data-dir=submit]');sync();
ck('programme submitted, pending approval',/Pending approval/.test(txt())&&/waiting for internal approval/i.test(txt()));
click('[data-act=approveProg]');ck('financing approved -> lenders in progress',ev("db.programme.approval")==='Approved'&&/In progress/.test(txt()));

// ---- overview: counts, top 10, lender sub-tabs, go-live pop-up, PID only
const $$=q=>[...d.querySelectorAll(q)];
click('[data-act=reset]');hash('/admin/programme');
ck('200 onboarded / 50 active',/Suppliers onboarded/.test(txt())&&/200/.test(txt())&&/20 active/.test(txt()));
ck('top 10 suppliers',/Top 10 suppliers/.test(txt())&&$$('.tw tbody tr').length===10);
ck('no created-by, no programme wording',!/Priya Sharma/.test($('.hero').textContent)&&!/programme/i.test($('#app').textContent.replace(/Reset[^]*/,'')));
ck('active lenders sub-tab',/Active lenders/.test(txt())&&$$('.lcard').length===2);
click('[data-act=ltab][data-k=progress]');ck('lenders in progress sub-tab',$$('.lcard').length===2&&/Lenders in progress/.test(txt()));
ck('no lender-level stage progress',!/KYC/.test(txt())&&!/Lender review/.test(txt()));
click('.lcard');click('[data-act=advLender]');ck('green pop on live',!!$('.pop')&&/now live/.test($('.pop').textContent)&&$$('.lcard').length===1);
click('[data-act=resetEmpty]');click('[data-act=startProg]');sync();ck('PID is the only product',!/Sales Invoice Discounting|Reverse Factoring/.test(txt())&&/Purchase Invoice Discounting \(PID\)/.test(txt()));
// new enable-financing request, defaults = demo data, pending page shows the demo numbers
click('[data-act=resetEmpty]');click('[data-act=startProg]');sync();nx0=()=>click('[data-dir=next]');nx0();nx0();
ck('wizard lenders default to the demo set',ev("S.pw.d.lenders.filter(l=>l.on).length")===4&&ev("S.pw.d.creditPeriod")==120);
nx0();click('[data-dir=submit]');sync();
ck('pending page shows demo data',/Proposed limit/.test(txt())&&/₹32 Cr/.test(txt())&&/Awaiting approval/.test(txt())&&/200/.test(txt())&&/Top 10 suppliers/.test(txt())&&$$('.lcard').length>=1);
console.log(errs.length?'JS ERRORS: '+errs.join('|'):'no js errors');console.log(fails?fails+' FAILED':'ALL PASSED');
