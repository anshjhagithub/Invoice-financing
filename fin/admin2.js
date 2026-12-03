/* =====================================================================
   admin2.js — corporate shell with the full DICE menu, supplier onboarding wizard (admin-filled / invite),
   and the billing tabs: Overview · Approvals · Vendor Management · Invoice Management · Purchase Order · Receipts · Account Payables
   ===================================================================== */
'use strict';
const stubs = (...n) => n.map(l => ({ stub: l }));
/* same order as the DICE corporate dashboard; Avail Financing / Invoice Financing sit below Taxation Approval */
const ADM_NAV = [
  ...stubs('Dashboard'),
  { sec: 'Hierarchy & Enforcement' }, { grp: 'Organisation', i: 'users', children: [{ stub: 'Offices' }, { stub: 'Employees' }] }, ...stubs('Configuration Studio', 'Agent Control', 'Approval Requests', 'Budget Management', 'Project', 'Cost Allocation'),
  { sec: 'Card Operations' }, ...stubs('Card Management', 'Card Issuance', 'Card Expenses', 'Accounting & GL', 'Report & Audit'),
  { sec: 'Travel & Expenses' }, ...stubs('Expenses', 'Advances', 'Travel'),
  { sec: 'AP & Procurement' }, { k: 'overview', l: 'Billing Overview', i: 'list' }, { k: 'approvals', l: 'Approvals', i: 'check', b: 'appr' }, { k: 'vendors', l: 'Vendor Management', i: 'user' }, ...stubs('Product & Stock', 'Stock & Transfer'),
  { k: 'billinv', l: 'Invoice Management', i: 'doc' }, ...stubs('Proforma Invoice'),
  { grp: 'Procurement', i: 'user', children: [{ stub: 'Purchase Request' }, { stub: 'Request for Quotation' }, { k: 'pos', l: 'Purchase Order' }, { k: 'receipts', l: 'Receipts (GRN / SRN)' }, { stub: 'Vendor Catalog' }, { stub: 'Sourcing', chev: true }] },
  ...stubs('Contract Management', 'Vendor Advance', 'ASN', 'Credit Note', 'Debit Note'),
  { sec: 'Treasury & Finances' }, ...stubs('Expense Vouchers'), { k: 'ap', l: 'Account Payables', i: 'bank' }, ...stubs('Taxation Approval'),
  { k: 'programme', l: 'Avail Financing', i: 'layers', b: 'sup', group: ['programme', 'suppliers', 'progwiz'] }, { k: 'invoices', l: 'Invoice Financing', i: 'bolt', b: 'req', group: ['invoices', 'requests', 'finadmin', 'financiers'] },
  ...stubs('GSTHOLD Payments', 'Travel Bookings', 'Booking Requisition', 'Employee Settlements', 'Vendor Settlements', 'Bank Guarantee'),
  { sec: 'Cards' }, ...stubs('Company Issued'),
  { sec: 'Payments' }, ...stubs('Payout', 'Utility Payments', 'Qr Payments', 'Gst 2B Report', 'Gst 2A Report', 'IMS'),
];
const pendingInvoices = () => db.invoices.filter(v => v.approval === 'Pending approval');
S.navOpen = S.navOpen || {};
function adminShell() {
  const b = { sup: db.suppliers.filter(s => s.status === 'Under review').length, req: db.requests.filter(r => r.status === 'Pending approval').length };
  b.appr = b.sup + b.req + pendingInvoices().length + (db.programme && db.programme.approval === 'Pending' ? 1 : 0);
  const childOn = c => c.stub ? S.route === 'stub' && S.arg === c.stub : S.route === c.k;
  const stubItem = n => `<div class="nav ${S.route === 'stub' && S.arg === n.stub ? 'on' : ''}" data-act="stub" data-name="${esc(n.stub)}">${ic(STUB_ICON[n.stub] || 'list')}<span>${esc(n.stub)}</span></div>`;
  const nav = ADM_NAV.map(n => {
    if (n.sec) return `<div class="grp">${n.sec}</div>`;
    if (n.stub) return stubItem(n);
    if (n.grp) {
      const open = S.navOpen[n.grp] ?? n.children.some(childOn);
      return `<div class="ngroup ${open ? 'open' : ''}"><div class="nav" data-act="navToggle" data-g="${n.grp}">${ic(n.i)}<span>${n.grp}</span><span class="chev">${ic(open ? 'up' : 'down')}</span></div>
        ${open ? `<div class="nsub">${n.children.map(c => c.stub ? `<div class="nsubi ${childOn(c) ? 'on' : ''}" data-act="stub" data-name="${esc(c.stub)}">${esc(c.stub)}${c.chev ? `<span class="chev">${ic('down')}</span>` : ''}</div>` : `<div class="nsubi ${childOn(c) ? 'on' : ''}" data-act="nav" data-route="${c.k}">${c.l}</div>`).join('')}</div>` : ''}</div>`;
    }
    const on = n.group ? n.group.includes(S.route) : S.route === n.k;
    return `<div class="nav ${on ? 'on' : ''}" data-act="nav" data-route="${n.k}">${ic(n.i)}<span>${n.l}</span>${b[n.b] ? `<span class="cnt">${b[n.b]}</span>` : ''}</div>`;
  }).join('');
  const head = `<div class="ent">${LOGO}<div class="ent-n">INDIAN - Indiana</div><div class="ent-e">karan.sharma@indianaindustries.example</div><div class="ent-b"><span class="rb" data-act="stub" data-name="Settings">${ic('gear')}</span><span class="rb" data-act="stub" data-name="Search">${ic('search')}</span><span class="rb" data-act="portal" data-p="vendor">${ic('out')}</span></div></div>`;
  const page = (PAGES.admin[S.route] || PAGES.admin.programme)();
  return `<div class="frame"><aside class="side">${head}${nav}</aside><div class="scroll">${page}</div></div>`;
}
const STUB_ICON = { Dashboard: 'pulse', 'Configuration Studio': 'lock', 'Agent Control': 'lock', 'Card Management': 'lock', 'Card Issuance': 'lock', 'Approval Requests': 'check', 'Travel': 'user', 'Company Issued': 'card', 'Payout': 'user', 'Utility Payments': 'user', 'Qr Payments': 'search', 'Gst 2B Report': 'file', 'Gst 2A Report': 'file', 'IMS': 'file' };
ACT.navToggle = el => { const g = el.dataset.g, ch = ADM_NAV.find(n => n.grp === g).children, cur = S.navOpen[g] ?? ch.some(c => c.stub ? S.route === 'stub' && S.arg === c.stub : S.route === c.k); S.navOpen[g] = !cur; render(); };
const tabBar = items => `<div class="tabs">${items.map(([k, l, route, n, on]) => `<button class="tab ${on ? 'on' : ''}" data-act="nav" data-route="${route}">${l}${n != null ? `<span class="n">${n}</span>` : ''}</button>`).join('')}</div>`;
const availTabs = a => tabBar([['programme', 'Overview', 'programme', null, a === 'programme'], ['suppliers', 'Suppliers', 'suppliers', db.suppliers.length, a === 'suppliers']]);
const finTabs = a => tabBar([['invoices', 'Invoices', 'invoices', null, a === 'invoices'], ['requests', 'Finance requests', 'requests', db.requests.length, a === 'requests'], ['finadmin', 'Admin', 'finadmin', null, a === 'finadmin'], ['financiers', 'Financiers', 'financiers', programme() ? programme().lenders.length : 0, a === 'financiers']]);
ACT.stub = el => go('admin', 'stub', el.dataset.name);
PAGES.admin.stub = () => `<div class="page"><div class="ph"><div><h1>${esc(S.arg)}</h1></div></div><div class="card empty stubp"><b>${esc(S.arg)}</b>This DICE module is outside the invoice-financing prototype. It is shown here so the menu matches the platform.</div></div>`;

/* ---------------------------------------------------------------- supplier onboarding wizard */
const flat = s => {
  const d = { masterId: s.masterId || '', legalName: s.legalName || '', tradeName: s.tradeName || '', pan: s.pan || '', gstin: s.gstin || '', address: s.address || '', constitution: s.constitution || '', doi: s.doi || '', industry: s.industry || '', msme: s.msme || 'No', udyam: s.udyam || '',
    contactName: s.contactName || '', email: s.email || '', phone: s.phone || '', holder: s.bank ? s.bank.holder : '', bankName: s.bank ? s.bank.bankName : '', account: s.bank ? s.bank.account : '', ifsc: s.bank ? s.bank.ifsc : '', consentData: false, consentTerms: false, limit: s.limit || 1000000, vintage: s.fin && s.fin.vintage != null ? s.fin.vintage : '', message: '' };
  ['purch', 'turn', 'pat'].forEach(g => FY.forEach(y => { d[g + '_' + y] = s.fin && s.fin[g] && s.fin[g][y] != null ? s.fin[g][y] : ''; }));
  return d;
};
const WIZ_STEPS = { admin: ['Select Supplier', 'Financing Details', 'Review & Consent'], invite: ['Select Supplier', 'Review & Send'] };
const progBox = prg => `<div class="fg"><div class="fld"><label>Supply Chain Finance</label><div class="roval">${prg ? prg.id : 'Not enabled yet'}</div></div><div class="fld"><label>Financing product</label><div class="roval">${prg && prg.form ? esc(PRODUCTS[prg.form.product]) : 'Purchase Invoice Discounting (PID)'}</div></div></div>`;
function wizBody(step, d, who) {
  const v = k => d[k] ?? '', prg = programme(), invite = who === 'invite', lockName = who === 'vendor' || who === 'self';
  if (step === 1) {
    const master = who === 'self' ? [] : masterNotOnboarded();
    return `${lockName ? '' : `<div class="sech">Select from supplier master</div><div class="fg">${fld('Supplier', 'masterId', { opts: master.map(m => [m.id, `${m.legalName} · ${m.pan}`]), blank: '— Not in the master — enter details below —', val: v('masterId'), act: 'wizMaster', full: true, hint: 'Picking a supplier pre-fills everything you already hold for them.' })}</div>`}
      <div class="sech">${lockName ? 'Your company' : 'Supplier details'}</div><div class="fg">${fld('Legal entity name', 'legalName', { val: v('legalName'), req: true, dis: lockName })}${fld('Trade name', 'tradeName', { val: v('tradeName') })}
      ${fld('PAN', 'pan', { val: v('pan'), req: !invite, up: true, max: 10, ph: 'AABCJ1234K', hint: invite ? 'Optional — the supplier confirms it' : '' })}${fld('Primary GSTIN', 'gstin', { val: v('gstin'), req: !invite, up: true, max: 15, ph: '29AABCJ1234K1Z6', hint: invite ? 'Optional — the supplier confirms it' : '' })}</div>
      ${invite ? `<div class="sech">Send the link to</div><div class="fg3">${fld('Contact name', 'contactName', { val: v('contactName') })}${fld('Email', 'email', { val: v('email'), req: true, type: 'email' })}${fld('Mobile (optional)', 'phone', { val: v('phone'), max: 10 })}</div>` : ''}
      ${lockName ? '' : `<div class="sech">Financing &amp; limit</div>${progBox(prg)}<div class="fg" style="margin-top:14px">${fld('Financing limit for this supplier (₹)', 'limit', { type: 'number', val: v('limit'), req: true, min: 1 })}${invite ? fld('Link valid for', 'valid', { opts: ['7 days'], val: '7 days' }) : ''}</div>`}`;
  }
  if (step === 2) {
    return `<div class="sech">Business details ${who === 'vendor' || who === 'self' ? '' : '<span class="badge mute" style="margin-left:6px">Prefilled from the master</span>'}</div><div class="fg3">${fld('Registered address', 'address', { val: v('address'), req: true, area: true, full: true })}
      ${fld('Constitution', 'constitution', { opts: CONSTITUTIONS, blank: 'Select', val: v('constitution'), req: true })}${fld('Date of incorporation', 'doi', { type: 'date', val: v('doi'), req: true })}${fld('Industry', 'industry', { opts: INDUSTRIES, blank: 'Select', val: v('industry'), req: true })}
      ${fld('MSME / Udyam registered?', 'msme', { opts: ['No', 'Yes'], val: v('msme'), act: 'wizField' })}${v('msme') === 'Yes' ? fld('Udyam registration number', 'udyam', { val: v('udyam'), req: true, up: true, ph: 'UDYAM-MH-26-0001234' }) : ''}</div>
      <div class="sech">Financial details <span class="mut sm" style="font-weight:500">₹ lakhs · optional — only if the selected lender asks</span></div>
      <div class="fin-grid"><div></div>${FY.map(y => `<div class="h">${FY_LABEL[y]}</div>`).join('')}${['purch:Purchases / sales from anchor', 'turn:Turnover', 'pat:PAT'].map(x => { const [g, l] = x.split(':'); return `<div class="b sm">${l}</div>${FY.map(y => `<div class="fld" data-f="${g}_${y}"><input class="in" type="number" min="0" step="any" name="${g}_${y}" value="${esc(v(g + '_' + y))}"><div class="em" data-err="${g}_${y}"></div></div>`).join('')}`; }).join('')}</div>
      <div class="fg3" style="margin-top:14px">${fld('Relationship vintage with anchor (months)', 'vintage', { type: 'number', val: v('vintage'), min: 0 })}</div>
      <div class="note warn" style="margin-top:14px">${ic('info')}<div>These fields mirror the generic channel-partner journey. They are stored in Zaggle and shared with a lender only if its onboarding asks for them.</div></div>`;
  }
  const who3 = who === 'vendor' || who === 'self';
  return `<div class="sech">Onboarding checklist</div><div class="fg">${[['Business details reviewed', 'Prefilled data confirmed by the supplier / buyer.', true], ['Bank account verification', 'Account status to be confirmed by the financing partner.', true], ['KYC / KYB and AML checks', 'Completed by the lender / partner as required.', false], ['Financing terms and consent', 'Supplier accepts data sharing and financing terms.', false]].map(([t, s, ok]) => `<div class="check" style="border:1px solid var(--line);border-radius:10px;padding:10px 12px"><span class="d ${ok ? '' : 'p'}">${ic(ok ? 'check' : 'clock')}</span><div><div class="b">${t}</div><div class="mut sm">${s}</div></div></div>`).join('')}</div>
    <div class="sech">Authorised contact</div><div class="fg3">${fld('Contact name', 'contactName', { val: v('contactName'), req: true })}${fld('Official email', 'email', { val: v('email'), req: true, type: 'email', dis: who === 'vendor' })}${fld('Mobile number', 'phone', { val: v('phone'), req: true, max: 10 })}</div>
    <div class="sech">Bank account for finance payouts <span class="mut sm" style="font-weight:500">account number is masked after save</span></div><div class="fg">${fld('Account holder name', 'holder', { val: v('holder'), req: true })}${fld('Bank name', 'bankName', { val: v('bankName'), req: true })}
    ${fld('Account number', 'account', { val: v('account'), req: true, max: 18, ph: '9–18 digits' })}${fld('IFSC', 'ifsc', { val: v('ifsc'), req: true, up: true, max: 11, ph: 'HDFC0001234' })}</div>
    <div class="sech">Consent</div>
    <label class="chk"><input type="checkbox" name="consentData" ${d.consentData ? 'checked' : ''}><span>${who3 ? 'I consent to my company’s data being shared' : 'The supplier has consented to its company data being shared'} with the financing partner and selected lenders for verification and financing. <span class="mut sm">(CONSENT-DS-1.0)</span></span></label><div class="em" data-err="consentData" style="color:var(--bad);font-size:12px;margin:3px 0 10px"></div>
    <label class="chk"><input type="checkbox" name="consentTerms" ${d.consentTerms ? 'checked' : ''}><span>${who3 ? 'I have' : 'The supplier has'} read the financing participation declaration. <span class="mut sm">(TERMS-SB-1.0) — financing parameters are indicative, not a financing offer.</span></span></label><div class="em" data-err="consentTerms" style="color:var(--bad);font-size:12px;margin-top:3px"></div>
    <div class="note" style="margin-top:14px">${ic('info')}<div>Submitting starts the provider / lender onboarding route. It does not by itself approve the supplier or finance an invoice.</div></div>`;
}
OV.addSupplier = o => {
  if (!o.mode) return { kind: 'center', html: `<div class="modal">${mhead('Add supplier', 'How would you like to onboard this supplier?')}<div class="opts">
    <button class="opt" data-act="wizStart" data-mode="admin"><div class="ic">${ic('pen')}</div><b>I’ll fill in the details</b><span>Enter the supplier’s business, financial, contact and bank details yourself in three steps. The supplier is active immediately.</span></button>
    <button class="opt" data-act="wizStart" data-mode="invite"><div class="ic">${ic('mail')}</div><b>Send an onboarding link</b><span>Email a secure link. The supplier completes their own details, bank account and consent, then you approve.</span></button></div></div>` };
  const w = S.wiz, steps = WIZ_STEPS[w.mode], last = w.step === steps.length, inv = w.mode === 'invite';
  const review = inv && last ? `<div class="sech">Review invitation</div><div class="card" style="background:#fafafa">${kv([['Supplier', esc(w.d.legalName)], ['Send to', `${esc(w.d.contactName || 'Supplier')} · ${esc(w.d.email)}`], ['Financing limit', INR(w.d.limit)], ['Financing', 'Supply Chain Finance'], ['Link valid for', '7 days'], ['Link is bound to', 'This supplier only']], 'c3')}</div>
    <div class="fg" style="margin-top:14px">${fld('Personal message (optional)', 'message', { area: true, full: true, val: w.d.message, ph: 'Hello, please complete your onboarding so you can get paid early on approved invoices.' })}</div>
    <div class="note" style="margin-top:14px">${ic('mail')}<div>The supplier will fill in: <b>business &amp; financial details, authorised contact, bank account and consent</b>. They appear as “Invited” until they submit, then you review and approve.</div></div>` : '';
  return { kind: 'center', html: `<div class="modal wide"><form data-form="wiz">${mhead(inv ? 'Send onboarding link' : 'Add supplier — enter details', inv ? 'The supplier fills in the rest from the link.' : 'You are filling these in on behalf of the supplier · Step ' + w.step + ' of 3')}
    <div class="wst">${steps.map((s, i) => `<div class="${i + 1 === w.step ? 'on' : i + 1 < w.step ? 'done' : ''}"><b>${i + 1 < w.step ? '✓' : i + 1}</b>${s}</div>`).join('')}</div>
    ${review || wizBody(w.step, w.d, inv ? 'invite' : 'admin')}
    <div class="mf split">${w.step > 1 ? '<button type="button" class="btn" data-act="wizNav" data-dir="back">← Back</button>' : '<button type="button" class="btn" data-act="close">Cancel</button>'}
    <button type="button" class="btn pri" data-act="wizNav" data-dir="${last ? 'submit' : 'next'}">${last ? (inv ? ic('mail') + ' Send invitation' : 'Add supplier') : 'Continue →'}</button></div></form></div>` };
};
OV.inviteSent = o => { const s = getSupplier(o.id), link = inviteLink(s); return { kind: 'center', html: `<div class="modal"><div style="text-align:center;margin-bottom:18px"><div class="vgate" style="margin:0"><div class="ic" style="background:var(--ok-bg);color:var(--ok);width:52px;height:52px;margin-bottom:10px">${ic('check')}</div></div><h2>Invitation sent</h2><div class="mut">Emailed to <b>${esc(s.email)}</b> · valid till ${fd(s.invite.expiresAt)}</div></div>
  <div class="mailprev"><div class="mp-h"><div><small>From</small> Zaggle Invoice Financing &lt;no-reply@zaggle.in&gt;</div><div><small>To</small> ${esc(s.email)}</div><div><small>Subject</small> <b>${esc(db.client.name)} invites you to get paid early</b></div></div>
    <div class="mp-b"><p>Hello ${esc(s.contactName || s.legalName)},</p><p>${esc(db.client.name)} has enabled invoice financing. Complete your onboarding once and you can request financing on approved invoices.</p><p><span class="mailbtn">Complete onboarding</span></p><p class="mut sm">This link works for 7 days and is only for ${esc(s.legalName)}.</p></div></div>
  <div class="linkbox" style="margin-top:14px"><span style="flex:1">${link}</span><button type="button" class="btn sm" data-act="copy" data-v="${link}">${ic('copy')} Copy link</button></div>
  <div class="mf split"><button type="button" class="btn" data-act="openVendor" data-id="${s.id}">Open as the supplier (prototype)</button><button type="button" class="btn pri" data-act="close">Done</button></div></div>` }; };
const wizMerge = () => {
  const of = document.querySelector('.ov form'); if (of) { if (S.wiz) Object.assign(S.wiz.d, readForm(of)); return; }
  const f = document.querySelector('form[data-form=onboard]') || document.querySelector('form[data-form=selfOnb]'), d = f && (f.dataset.form === 'onboard' ? S.vd && S.vd.d : S.sd && S.sd.d);
  if (f && d) Object.assign(d, readForm(f));
};
Object.assign(ACT, {
  wizStart: el => { const m = el.dataset.mode; S.wiz = { mode: m, step: 1, d: flat({ limit: 1000000 }) }; openOv({ t: 'addSupplier', mode: m }); },
  wizField: () => { wizMerge(); render(); },
  wizMaster: el => {
    wizMerge(); const m = db.master.find(x => x.id === el.value);
    if (m) Object.assign(S.wiz.d, { masterId: m.id, legalName: m.legalName, tradeName: m.tradeName, pan: m.pan, gstin: m.gstin, constitution: m.constitution, doi: m.doi, industry: m.industry, address: m.address, contactName: m.contactName, email: m.email, phone: m.phone, holder: m.holder, bankName: m.bankName, ifsc: m.ifsc, msme: m.msme, udyam: m.udyam });
    else S.wiz.d.masterId = '';
    render();
  },
  wizNav: el => {
    const w = S.wiz, dir = el.dataset.dir; wizMerge();
    if (dir === 'back') { w.step--; return render(); }
    const inv = w.mode === 'invite', opt = n => (n === 1 ? { steps: [1], needLimit: true, inviteOnly: inv } : { steps: [n] });
    if (dir === 'next') { const e = validateSupplier(w.d, opt(w.step)); if (Object.keys(e).length) return showErrors(document.querySelector('.ov form'), e); w.step++; return render(); }
    for (let n = 1; n <= (inv ? 1 : 3); n++) { const e = validateSupplier(w.d, opt(n)); if (Object.keys(e).length) { w.step = n; render(); return showErrors(document.querySelector('.ov form'), e); } }
    const r = inv ? inviteSupplier(w.d) : addSupplierDirect(w.d);
    if (r.errors) return toast(Object.values(r.errors)[0]);
    if (inv) return openOv({ t: 'inviteSent', id: r.supplier.id });
    toast(`${r.supplier.legalName} added and active`); S.ov = null; go('admin', 'suppliers', r.supplier.id); render();
  },
});
FORMS.wiz = (_, form) => { const b = [...form.querySelectorAll('[data-act=wizNav]')].pop(); ACT.wizNav({ dataset: { dir: b.dataset.dir } }); };

/* ---------------------------------------------------------------- Billing overview, approvals, vendors */
PAGES.admin.overview = () => {
  const inv = db.invoices, by = st => inv.filter(v => v.approval === st), pos = posList();
  const act = [...(db.programme && db.programme.approval === 'Pending' ? [['Financing awaits internal approval', 'programme', null]] : []), ...pendingInvoices().map(v => [`Invoice ${v.number} awaits approval`, 'billinv', v.id]), ...db.requests.filter(r => r.status === 'Pending approval').map(r => [`Finance request ${r.id} awaits approval`, 'requests', null]), ...db.suppliers.filter(s => s.status === 'Under review').map(s => [`${s.legalName} onboarding awaits review`, 'suppliers', s.id])];
  return `<div class="page"><div class="ph"><div><h1>Billing Overview</h1><div class="sub">${esc(db.client.name)} · procure-to-pay at a glance</div></div></div>
    <div class="kpis"><div class="kpi"><small>Invoices</small><b>${inv.length}</b><div class="s">${cr(inv.reduce((a, v) => a + v.amount, 0))}</div></div><div class="kpi"><small>Pending approval</small><b>${by('Pending approval').length}</b></div>
      <div class="kpi"><small>Open purchase orders</small><b>${pos.filter(p => p.status !== 'Closed').length}</b><div class="s">${pos.length} total</div></div><div class="kpi"><small>Goods received (GRN)</small><b>${grnList().filter(g => g.status === 'Accepted').length}</b><div class="s">${grnList().length} receipts</div></div>
      <div class="kpi"><small>Financed to date</small><b>${cr(db.requests.filter(r => ['Funded', 'Settled'].includes(r.status)).reduce((a, r) => a + r.gross, 0))}</b></div></div>
    <div class="cols"><div class="card"><h3>Needs your action</h3>${act.length ? act.map(([t, r, a]) => `<div class="check"><span>${esc(t)}</span><a style="margin-left:auto" data-act="nav" data-route="${r}" ${a ? `data-arg="${a}"` : ''}>Open</a></div>`).join('') : '<div class="mut">Nothing is waiting for you.</div>'}</div>
      <div class="card"><h3>Invoices by status</h3>${['Approved', 'Pending approval', 'Declined'].map(st => `<div class="check"><span>${st}</span><b style="margin-left:auto">${by(st).length}</b></div>`).join('')}</div></div></div>`;
};
PAGES.admin.approvals = () => {
  const tab = S.tab || 'invoices', L = { invoices: pendingInvoices(), requests: db.requests.filter(r => r.status === 'Pending approval'), suppliers: db.suppliers.filter(s => s.status === 'Under review') };
  const tb = (k, l) => `<button class="tab ${tab === k ? 'on' : ''}" data-act="nav" data-route="approvals" data-tab="${k}">${l}<span class="n">${L[k].length}</span></button>`;
  const body = tab === 'invoices' ? `<thead><tr><th>Invoice</th><th>Supplier</th><th>PO</th><th>Due</th><th class="num">Amount</th><th></th></tr></thead><tbody>${L.invoices.map(v => `<tr><td class="b click" data-act="ov" data-t="invoice" data-id="${v.id}">${esc(v.number)}${v.wantsEarly ? `<div class="t2">${badge('Finance requested', 'info')}</div>` : ''}</td><td>${esc(getSupplier(v.vendorId).tradeName)}</td><td>${esc(v.po)}</td><td>${fd(v.due)}</td><td class="num b">${INR(v.amount)}</td>
      <td class="r nowrap"><button class="btn sm" data-act="ov" data-t="invoice" data-id="${v.id}">View</button> <button class="btn sm bad" data-act="ov" data-t="invDecline" data-id="${v.id}">Decline</button> <button class="btn sm pri" data-act="invApprove" data-id="${v.id}">Approve</button></td></tr>`).join('')}`
    : tab === 'requests' ? `<thead><tr><th>Request</th><th>Supplier</th><th>Lender</th><th class="num">Net payable</th><th></th></tr></thead><tbody>${L.requests.map(r => `<tr><td><div class="b">${r.id}</div><div class="t2">${r.lines.length} invoice(s) · ${INR(r.gross)}</div></td><td>${esc(getSupplier(r.vendorId).tradeName)}</td><td>${esc(lenderName(r.lenderId))}</td><td class="num b">${INR(r.net)}</td><td class="r nowrap"><button class="btn sm" data-act="ov" data-t="request" data-id="${r.id}">View</button> <button class="btn sm pri" data-act="approve" data-id="${r.id}">Approve</button></td></tr>`).join('')}`
      : `<thead><tr><th>Supplier</th><th>PAN</th><th>Submitted</th><th></th></tr></thead><tbody>${L.suppliers.map(s => `<tr class="click" data-act="nav" data-route="suppliers" data-arg="${s.id}"><td class="b">${esc(s.legalName)}</td><td>${s.pan}</td><td>${fdt(s.submittedAt)}</td><td class="r"><button class="btn sm pri">Review</button></td></tr>`).join('')}`;
  return `<div class="page"><div class="ph"><div><h1>Approvals</h1><div class="sub">Everything waiting for a decision from your team.</div></div></div><div class="tabs">${tb('invoices', 'Invoices')}${tb('requests', 'Finance requests')}${tb('suppliers', 'Supplier onboarding')}</div>
    <div class="tw"><table>${body}${L[tab].length ? '' : '<tr><td colspan="6" class="empty">Nothing to approve</td></tr>'}</tbody></table></div></div>`;
};
Object.assign(ACT, { grnAccept: el => { acceptGRN(el.dataset.id); toast('GRN accepted — three-way match complete'); render(); }, invApprove: el => { approveInvoice(el.dataset.id); toast('Invoice approved'); render(); } });
OV.invDecline = o => ({ kind: 'center', html: `<div class="modal"><form data-form="invDecline" data-id="${o.id}">${mhead('Decline invoice', esc(getInvoice(o.id).number))}${fld('Reason (shown to the supplier)', 'reason', { area: true, req: true, full: true })}<div class="mf"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn bad">Decline invoice</button></div></form></div>` });
FORMS.invDecline = (_, form) => { const f = readForm(form); if (!f.reason) return showErrors(form, { reason: 'Please give a reason' }); declineInvoice(form.dataset.id, f.reason); toast('Invoice declined'); closeOv(); };
PAGES.admin.vendors = () => {
  const rows = [...db.suppliers.map(s => ({ n: s.legalName, pan: s.pan, gstin: s.gstin, ind: s.industry, st: s.status, id: s.id, sup: true })), ...db.master.filter(m => !db.suppliers.some(s => s.masterId === m.id || s.pan === m.pan)).map(m => ({ n: m.legalName, pan: m.pan, gstin: m.gstin, ind: m.industry, st: 'Not enabled', id: m.id }))];
  return `<div class="page"><div class="ph"><div><h1>Vendor Management</h1><div class="sub">Your vendor master and each vendor’s invoice-financing status.</div></div></div>
    <div class="tw"><table><thead><tr><th>Vendor</th><th>PAN</th><th>GSTIN</th><th>Industry</th><th>Financing</th><th></th></tr></thead><tbody>${rows.map(r => `<tr><td class="b">${esc(r.n)}</td><td>${r.pan || '—'}</td><td>${r.gstin || '—'}</td><td>${esc(r.ind)}</td><td>${r.sup ? badge(r.st) : '<span class="mut">Not enabled</span>'}</td>
      <td class="r">${r.sup ? `<a data-act="nav" data-route="suppliers" data-arg="${r.id}">View</a>` : `<button class="btn sm" data-act="enableVendor" data-id="${r.id}">Enable financing</button>`}</td></tr>`).join('')}</tbody></table></div></div>`;
};
ACT.enableVendor = el => { S.wiz = { mode: 'admin', step: 1, d: flat({ limit: 1000000 }) }; ACT.wizStart({ dataset: { mode: 'admin' } }); S.wiz.d.masterId = el.dataset.id; ACT.wizMaster({ value: el.dataset.id }); };

/* ---------------------------------------------------------------- Invoice Management, PO, GRN, AP */
const APPR_TAB = { all: null, pending: 'Pending approval', approved: 'Approved', declined: 'Declined' };
PAGES.admin.billinv = () => {
  const tab = APPR_TAB[S.tab] !== undefined ? S.tab : 'all', list = k => db.invoices.filter(v => !APPR_TAB[k] || v.approval === APPR_TAB[k]);
  const tb = (k, l) => `<button class="tab ${tab === k ? 'on' : ''}" data-act="nav" data-route="billinv" data-tab="${k}">${l}<span class="n">${list(k).length}</span></button>`;
  return `<div class="page"><div class="ph"><div><h1>Invoice Management</h1><div class="sub">All supplier invoices. Open one to see the full invoice and its financing.</div></div></div>
    <div class="tabs">${tb('all', 'All')}${tb('pending', 'Pending approval')}${tb('approved', 'Approved')}${tb('declined', 'Declined')}</div>
    <div class="tw"><table><thead><tr><th>Details</th><th>Invoice ID</th><th>Supplier</th><th>PO</th><th>Created</th><th>Due</th><th>Approval</th><th>Financing</th></tr></thead><tbody>${list(tab).map(v => { const q = v.financedBy && getRequest(v.financedBy);
      return `<tr class="click" data-act="ov" data-t="invoice" data-id="${v.id}"><td><div class="b">${INR(v.amount)}</div><div class="t2">Bill ${esc(v.number)}</div></td><td>${v.id}</td><td>${esc(getSupplier(v.vendorId).tradeName)}</td><td>${esc(v.po)}</td><td>${fd(v.date)}</td><td>${fd(v.due)}</td><td>${badge(v.approval)}</td><td>${q ? badge(q.status) : '<span class="mut">—</span>'}</td></tr>`; }).join('')}</tbody></table></div></div>`;
};
function invoiceDoc(v) {
  const s = getSupplier(v.vendorId), c = db.client, half = r2(v.tax / 2), q = v.financedBy && getRequest(v.financedBy);
  return `<div class="card" style="margin-bottom:16px"><h3>Vendor</h3>${kv([['Vendor', esc(s.legalName)], ['Vendor code', 'CONTACT-KARANDEVENV-' + String(s.id.slice(4)).padStart(7, '0')], ['Email', esc(s.email)], ['GSTIN', s.gstin], ['PAN', s.pan], ['GSTIN status', 'Active'], ['Tax payer type', 'Regular'], ['MSME / Udyam', s.msme === 'Yes' ? esc(s.udyam) : 'NA'], ['IFSC', s.bank.ifsc], ['Account', mask(s.bank.account)], ['Account name', esc(s.bank.holder)], ['Bank', esc(s.bank.bankName)], ['Address', esc(s.address)]], 'c3')}</div>
    <div class="card" style="margin-bottom:16px"><h3>Invoice details</h3>${kv([['Date', fd(v.date)], ['Due date', fd(v.due)], ['Invoice number', esc(v.number)], ['PO number', esc(v.po)], ['GRN', esc(v.grn)], ['Payment terms', v.terms], ['GL code', v.glCode], ['Operating unit', v.ou], ['Amount', INR(v.amount)], ['Total payable', INR(v.amount)]], 'c3')}</div>
    <div class="cols" style="margin:0 0 16px;grid-template-columns:1fr 1fr"><div class="card"><h3>Billing address</h3><div class="b">${esc(c.name)}</div><div class="mut">${esc(c.city)}</div><div class="mut sm" style="margin-top:6px">GSTIN: ${c.gstin}</div></div><div class="card"><h3>Shipping address</h3><div class="b">${esc(c.name)}</div><div class="mut">${esc(c.city)}</div><div class="mut sm" style="margin-top:6px">GSTIN: ${c.gstin}</div></div></div>
    <div class="card" style="padding:0;margin-bottom:16px"><h3 style="padding:18px 20px 0">Line items</h3><div class="tw" style="border:0"><table><thead><tr><th>Description</th><th class="num">Price / unit</th><th class="num">Qty</th><th class="num">Base amt</th><th class="num">Tax %</th><th class="num">Tax amt</th><th class="num">Amount (INR)</th></tr></thead><tbody>${v.lines.map(l => { const b = r2(l.qty * l.price), t = r2(b * l.gst / 100); return `<tr><td><div class="b">${esc(l.desc)}</div><div class="t2">HSN/SAC ${esc(l.hsn || '—')} · PO ${esc(v.po)}</div></td><td class="num">${INR(l.price)}</td><td class="num">${l.qty}</td><td class="num">${INR(b)}</td><td class="num">${l.gst}%</td><td class="num">${INR(t)}</td><td class="num b">${INR(b + t)}</td></tr>`; }).join('')}</tbody></table></div></div>
    <div class="card"><h3>Financial summary</h3><div class="sumrow"><span>Base amount</span><b>${INR(v.base)}</b></div><div class="sumrow"><span>SGST / UTGST</span><b>${INR(half)}</b></div><div class="sumrow"><span>CGST</span><b>${INR(half)}</b></div><div class="sumrow"><span>IGST</span><b>${INR(0)}</b></div><div class="sumrow"><span>Tax amount</span><b>${INR(v.tax)}</b></div><div class="sumrow tot"><span>Total payable</span><span>${INR(v.amount)}</span></div></div>
    ${q ? `<div class="note" style="margin-top:16px">${ic('bolt')}<div>Financed under <a data-act="ov" data-t="request" data-id="${q.id}">${q.id}</a> · ${badge(q.status)} · net ${INR(q.net)} via ${esc(lenderName(q.lenderId))}</div></div>` : ''}`;
}
OV.invoice = o => {
  const v = getInvoice(o.id), el = eligibility(v), q = v.financedBy && getRequest(v.financedBy);
  const top = v.approval === 'Pending approval' ? `<div class="banner"><div><b>Invoice awaiting your approval</b>${v.wantsEarly ? '<div class="mut sm">Supplier asked for finance at submission — it is requested automatically once approved.</div>' : ''}</div><div class="acts"><button class="ok" data-act="invApprove" data-id="${v.id}">Approve</button><button class="no" data-act="ov" data-t="invDecline" data-id="${v.id}">Decline</button></div></div>`
    : q && q.status === 'Pending approval' ? `<div class="banner"><div><b>Finance requested at ${q.rate}% per month</b><div class="mut sm">${q.id} · ${INR(q.gross)}</div></div><div class="acts"><button class="ok" data-act="approve" data-id="${q.id}">Approve</button><button class="no" data-act="ov" data-t="decline" data-id="${q.id}">Decline</button></div></div>` : '';
  return { kind: 'right', html: `<div class="drawer wide">${mhead(v.id, 'Invoice ' + esc(v.number))}<div style="margin:-6px 0 14px;display:flex;gap:8px">${badge(v.approval)}${el.ok ? badge('Eligible for financing', 'ok') : badge(el.reason, 'mute')}</div>${top}
    ${note(v.threeWay ? 'Three way match completed' : 'Three way match pending — GRN not yet accepted', v.threeWay ? 'ok' : 'warn')}${invoiceDoc(v)}</div>` };
};
PAGES.admin.pos = () => `<div class="page"><div class="ph"><div><h1>Purchase Order</h1><div class="sub">Purchase orders raised to your suppliers. Invoices are raised against these.</div></div></div>
  <div class="tw"><table><thead><tr><th>PO number</th><th>Supplier</th><th>PO date</th><th>Deliver by</th><th class="num">PO value</th><th class="num">Billed</th><th>Status</th></tr></thead><tbody>${posList().map(p => `<tr class="click" data-act="ov" data-t="po" data-id="${esc(p.po)}"><td class="b">${esc(p.po)}</td><td>${esc(getSupplier(p.vendorId).tradeName)}</td><td>${fd(p.date)}</td><td>${fd(p.delivery)}</td><td class="num">${INR(p.value)}</td><td class="num">${INR(p.billed)}</td><td>${badge(p.status, { Closed: 'ok', 'Partially billed': 'info', Open: 'info', New: 'warn' }[p.status])}</td></tr>`).join('')}</tbody></table></div></div>`;
OV.po = o => { const p = posList().find(x => x.po === o.id); return { kind: 'right', html: `<div class="drawer">${mhead(esc(p.po), esc(getSupplier(p.vendorId).legalName))}<div style="margin:-6px 0 14px">${badge(p.status, { Closed: 'ok', 'Partially billed': 'info', Open: 'info', New: 'warn' }[p.status])}</div>
  ${kv([['PO date', fd(p.date)], ['Deliver by', fd(p.delivery)], ['PO value', INR(p.value)], ['Billed so far', INR(p.billed)], ['Supplier acceptance', p.accepted ? 'Accepted' : 'Awaiting supplier'], ['Currency', 'INR']], 'c3')}
  <h3 style="margin:22px 0 10px;font-size:15px">Invoices against this PO</h3><div class="tw"><table><thead><tr><th>Invoice</th><th>Date</th><th class="num">Amount</th><th>Status</th></tr></thead><tbody>${p.invoices.map(v => `<tr class="click" data-act="ov" data-t="invoice" data-id="${v.id}"><td class="b">${esc(v.number)}</td><td>${fd(v.date)}</td><td class="num">${INR(v.amount)}</td><td>${badge(v.approval)}</td></tr>`).join('')}</tbody></table></div></div>` }; };
PAGES.admin.receipts = () => `<div class="page"><div class="ph"><div><h1>Receipts (GRN / SRN)</h1><div class="sub">Goods receipts used for the three-way match.</div></div></div>
  <div class="tw"><table><thead><tr><th>GRN</th><th>PO</th><th>Supplier</th><th>Received on</th><th class="num">Qty</th><th>Invoice</th><th>Status</th><th></th></tr></thead><tbody>${grnList().map(g => `<tr><td class="b">${esc(g.id)}</td><td>${esc(g.po)}</td><td>${esc(getSupplier(g.vendorId).tradeName)}</td><td>${fd(g.date)}</td><td class="num">${g.qty}</td><td>${esc(g.invoice)}</td><td>${badge(g.status, g.status === 'Accepted' ? 'ok' : 'warn')}</td><td class="r">${g.status === 'Accepted' ? '' : `<button class="btn sm pri" data-act="grnAccept" data-id="${g.invId}">Accept GRN</button>`}</td></tr>`).join('')}</tbody></table></div></div>`;
PAGES.admin.ap = () => {
  const rows = db.invoices.filter(v => v.approval === 'Approved' && !v.paid).sort((a, b) => a.due.localeCompare(b.due));
  const pay = v => { const q = v.financedBy && getRequest(v.financedBy); return q && ['Approved', 'In progress', 'Funded'].includes(q.status) ? `<span class="b">Pay ${esc(lenderName(q.lenderId))} on due date</span><div class="t2">Financed · ${q.id}</div>` : q && q.status === 'Pending approval' ? '<span class="mut">On hold — finance request pending</span>' : `Pay supplier`; };
  return `<div class="page"><div class="ph"><div><h1>Account Payables</h1><div class="sub">Approved invoices still to be paid. Financed invoices are paid to the lender on the due date.</div></div></div>
    <div class="tw"><table><thead><tr><th>Invoice</th><th>Supplier</th><th>Due date</th><th class="num">Amount</th><th>Pay to</th></tr></thead><tbody>${rows.map(v => `<tr class="click" data-act="ov" data-t="invoice" data-id="${v.id}"><td class="b">${esc(v.number)}</td><td>${esc(getSupplier(v.vendorId).tradeName)}</td><td>${fd(v.due)}<div class="t2">${dueText(v.due)}</div></td><td class="num b">${INR(v.amount)}</td><td>${pay(v)}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">No payables</td></tr>'}</tbody></table></div></div>`;
};

/* ---------------------------------------------------------------- Enable-financing wizard (4 steps, PGL lead) */
const PW_STEPS = ['Corporate Details', 'SCF Details', 'Lender Selection', 'Contact Details'];
const newPw = () => ({ step: 1, d: { product: 'PID', mode: 'Assisted', anchorName: db.client.name, pan: db.client.pan, gstin: db.client.gstin, constitution: 'Company', doi: '1998-12-15', industry: 'Manufacturing', address: 'Level 4, Lodha Excelus, Mumbai, Maharashtra',
  minLimit: 500, maxLimit: 2500, minRoi: 8.5, maxRoi: 12, creditPeriod: 120, ratingAvail: 'Yes', rating: 'AA', ratingAgency: 'CRISIL', ratingDate: '2026-04-01', cpCount: 250, cpAvgLimit: 100,
  contactName: 'Priya Sharma', contactMobile: '9876543210', contactEmail: 'priya.sharma@indianaindustries.example', vertical: 'Finance', designation: 'Treasury Head', useForOnboarding: 'Yes', spocName: 'Zaggle Finance Operations', spocEmail: 'finance-ops@zaggle.example', spocMobile: '9000000000',
  custRef: 'ZAGPGL' + today().replace(/-/g, '') + '001', lenders: LENDER_CATALOG.map((c, i) => ({ name: c.name, on: i < 4, limit: [150000000, 100000000, 50000000, 20000000][i] || '' })) } });
function pwBody(step, d) {
  const v = k => d[k] ?? '';
  if (step === 1) return `<div class="card"><div class="cardtitle" style="display:flex;margin-bottom:14px"><h3 style="margin:0">Corporate Details</h3><span class="badge info" style="margin-left:auto">PGL · Program Lead</span></div><div class="fg3">
    ${fld('Product', 'product', { opts: Object.entries(PRODUCTS), val: v('product'), req: true, hint: 'Product code sent to the lender platform' })}${fld('Lead onboarding mode', 'mode', { opts: ['Assisted', 'Self'], val: v('mode'), req: true })}<div></div>
    ${fld('Legal entity / anchor name', 'anchorName', { val: v('anchorName'), req: true })}${fld('PAN', 'pan', { val: v('pan'), req: true, up: true, max: 10, ph: 'ABCDE1234F' })}${fld('Primary GSTIN', 'gstin', { val: v('gstin'), req: true, up: true, max: 15 })}
    ${fld('Constitution', 'constitution', { opts: CONSTITUTIONS, blank: 'Select', val: v('constitution'), req: true })}${fld('Date of incorporation', 'doi', { type: 'date', val: v('doi'), req: true })}${fld('Industry classification', 'industry', { opts: INDUSTRIES, blank: 'Select', val: v('industry'), req: true })}
    ${fld('Registered address', 'address', { val: v('address'), req: true, full: true })}</div></div>`;
  if (step === 2) return `<div class="card"><h3>Financing limit required</h3><div class="fg">${fld('Minimum financing limit (₹ lakhs)', 'minLimit', { type: 'number', val: v('minLimit'), req: true, min: 1 })}${fld('Maximum financing limit (₹ lakhs)', 'maxLimit', { type: 'number', val: v('maxLimit'), req: true, min: 1 })}
    ${fld('Expected minimum interest rate (%)', 'minRoi', { type: 'number', val: v('minRoi'), req: true, min: 0 })}${fld('Expected maximum interest rate (%)', 'maxRoi', { type: 'number', val: v('maxRoi'), req: true, min: 0 })}</div>
    <div class="sech">Additional SCF details</div><div class="fg3">${fld('Credit period (days)', 'creditPeriod', { type: 'number', val: v('creditPeriod'), req: true, min: 1 })}${fld('External rating available?', 'ratingAvail', { opts: ['Yes', 'No'], val: v('ratingAvail'), req: true, act: 'pwField' })}<div></div>
    ${v('ratingAvail') === 'Yes' ? `${fld('External rating', 'rating', { val: v('rating'), req: true })}${fld('Rating agency', 'ratingAgency', { opts: ['CRISIL', 'ICRA', 'CARE', 'India Ratings', 'Other'], blank: 'Select', val: v('ratingAgency'), req: true })}${fld('Rating date', 'ratingDate', { type: 'date', val: v('ratingDate'), req: true })}` : ''}
    ${fld('Prospective number of channel partners', 'cpCount', { type: 'number', val: v('cpCount'), min: 0 })}${fld('Average channel partner limit (₹ lakhs)', 'cpAvgLimit', { type: 'number', val: v('cpAvgLimit'), min: 0 })}</div>
    <div class="note warn" style="margin-top:14px">${ic('info')}<div>ROI and requested limit are expectations for lender evaluation. They are not a sanctioned limit or a committed interest rate.</div></div></div>`;
  if (step === 3) return `<div class="card"><h3>Select partnered lenders</h3><div class="note">${ic('info')}<div>Lenders shown are those with an active partnership for the selected product. Enter the limit you propose for each — the lender confirms the sanctioned limit after review.</div></div>
    ${d.lenders.map((l, i) => { const c = LENDER_CATALOG[i]; return `<div class="lrow" style="grid-template-columns:24px 1fr 220px"><input type="checkbox" name="lend_${i}" ${l.on ? 'checked' : ''}><div><div class="b">${c.name}</div><div class="mut sm">${c.note}</div></div><div class="fld"><input class="in" type="number" min="1" name="limit_${i}" value="${esc(l.limit)}" placeholder="Proposed limit (₹)"></div></div>`; }).join('')}
    <div class="em" data-err="lenders" style="color:var(--bad);font-size:12px;margin-top:8px"></div></div>`;
  return `<div class="card"><h3>Corporate authorised person details</h3><div class="fg3">${fld('Authorised person name', 'contactName', { val: v('contactName'), req: true })}${fld('Mobile number', 'contactMobile', { val: v('contactMobile'), req: true, max: 10 })}${fld('Official email', 'contactEmail', { val: v('contactEmail'), req: true, type: 'email' })}
    ${fld('Business vertical', 'vertical', { val: v('vertical'), req: true })}${fld('Designation', 'designation', { val: v('designation'), req: true })}${fld('Use this contact for onboarding?', 'useForOnboarding', { opts: ['Yes', 'No'], val: v('useForOnboarding'), req: true })}</div>
    <div class="sech">Sourcing partner contact</div><div class="fg3">${fld('Sourcing partner SPOC name', 'spocName', { val: v('spocName'), req: true })}${fld('Sourcing partner email', 'spocEmail', { val: v('spocEmail'), req: true, type: 'email' })}${fld('Sourcing partner mobile', 'spocMobile', { val: v('spocMobile'), req: true, max: 10 })}
    ${fld('Customer reference ID', 'custRef', { val: v('custRef'), dis: true, hint: 'Generated by Zaggle for correlation with the lender platform.' })}</div>
    <div class="note warn" style="margin-top:14px">${ic('info')}<div>Before the request goes to the lenders, the authorised approver must approve it.</div></div></div>`;
}
PAGES.admin.progwiz = () => {
  if (programme()) return `<div class="page"><div class="card empty"><b>Financing is already enabled</b>Financing is enabled once per client.<br><br><button class="btn pri" data-act="nav" data-route="programme">Go to Avail Financing</button></div></div>`;
  const w = S.pw || (S.pw = newPw()), last = w.step === 4;
  return `<div class="page"><div class="ph"><div><h1>Enable Financing</h1><div class="sub">Create the financing request · Step ${w.step} of 4</div></div><div class="acts"><button class="btn" data-act="pwClose">✕ Close</button></div></div>
    <form data-form="pw"><div class="wst">${PW_STEPS.map((s, i) => `<div class="${i + 1 === w.step ? 'on' : i + 1 < w.step ? 'done' : ''}"><b>${i + 1 < w.step ? '✓' : i + 1}</b>${s}</div>`).join('')}</div>
    ${pwBody(w.step, w.d)}
    <div class="mf split" style="margin-top:18px">${w.step > 1 ? '<button type="button" class="btn" data-act="pwNav" data-dir="back">← Back</button>' : '<button type="button" class="btn" data-act="pwClose">Cancel</button>'}<button type="button" class="btn" data-act="pwNav" data-dir="draft">Save draft</button>
    <button type="button" class="btn pri" data-act="pwNav" data-dir="${last ? 'submit' : 'next'}">${last ? 'Submit for internal approval →' : 'Save &amp; Next →'}</button></div></form></div>`;
};
const pwMerge = () => {
  const f = document.querySelector('form[data-form=pw]'); if (!f || !S.pw) return; const r = readForm(f), d = S.pw.d;
  if (S.pw.step === 3) d.lenders.forEach((l, i) => { l.on = !!r['lend_' + i]; l.limit = r['limit_' + i] ?? l.limit; }); else Object.assign(d, r);
};
Object.assign(ACT, {
  startProg: () => { S.pw = newPw(); go('admin', 'progwiz'); render(); }, pwClose: () => { S.pw = null; go('admin', 'programme'); render(); }, pwField: () => { pwMerge(); render(); },
  pwNav: el => {
    const w = S.pw, dir = el.dataset.dir; pwMerge(); const form = document.querySelector('form[data-form=pw]');
    if (dir === 'back') { w.step--; return render(); }
    if (dir === 'draft') return toast('Draft saved — you can continue later');
    const e = validateProgramme(w.d, w.step); if (Object.keys(e).length) return showErrors(form, e);
    if (dir === 'next') { w.step++; return render(); }
    for (let n = 1; n <= 4; n++) { const x = validateProgramme(w.d, n); if (Object.keys(x).length) { w.step = n; render(); return showErrors(document.querySelector('form[data-form=pw]'), x); } }
    const r = createProgramme(w.d); if (r.error) return toast(r.error);
    S.pw = null; toast('Financing request submitted for internal approval'); go('admin', 'programme'); render();
  },
});
FORMS.pw = () => ACT.pwNav({ dataset: { dir: S.pw.step === 4 ? 'submit' : 'next' } });

/* ---------------------------------------------------------------- Invoice Financing: Admin and Financiers tabs */
PAGES.admin.finadmin = () => {
  const p = programme(), t = p && p.terms;
  return `<div class="page"><div class="ph"><div><h1>Invoice Financing</h1><div class="sub">Rules applied to every invoice before it can be financed.</div></div></div>${finTabs('finadmin')}
    ${!p ? note('Enable financing first — these rules belong to it.', 'warn') : `<div class="card" style="max-width:860px"><h3>Invoice financing settings</h3><form data-form="finSettings"><div class="fg">
      ${fld('Minimum invoice amount (₹)', 'minInvoice', { type: 'number', val: t.minInvoice, req: true, min: 0 })}${fld('Minimum days to due date', 'minDaysToDue', { type: 'number', val: t.minDaysToDue, req: true, min: 0 })}
      ${fld('Maximum days to due date (financing window)', 'maxTenor', { type: 'number', val: t.maxTenor, req: true, min: 1 })}${fld('Require approved 3-way match', 'threeWay', { opts: ['Yes', 'No'], val: t.threeWay ? 'Yes' : 'No' })}
      <div class="fld"><label>Block normal payment after financing request</label><div class="roval">Yes — the invoice is locked until the request fails or settles</div></div><div class="fld"><label>Request approval</label><div class="roval">Corporate admin approves each request</div></div></div>
      <div class="mf"><button class="btn pri">Save settings</button></div></form></div>`}</div>`;
};
FORMS.finSettings = (_, form) => { const f = readForm(form); if (!(+f.maxTenor >= +f.minDaysToDue)) return showErrors(form, { maxTenor: 'Must be at least the minimum days' }); updateTerms(f); toast('Settings saved'); render(); };
PAGES.admin.financiers = () => {
  const p = programme();
  return `<div class="page"><div class="ph"><div><h1>Invoice Financing</h1><div class="sub">Lenders available for financing.</div></div></div>${finTabs('financiers')}
    <div class="tw"><table><thead><tr><th>Lender</th><th>Product</th><th>Status</th><th class="num">Limit</th><th class="num">Available</th><th class="num">Interest rate</th><th class="num">Processing fee</th></tr></thead><tbody>${p ? p.lenders.map(l => `<tr class="click" data-act="ov" data-t="lender" data-id="${l.id}"><td class="b">${esc(l.name)}</td><td>${p.form ? esc(p.form.product) : 'PID'}</td><td>${badge(l.status)}</td><td class="num">${cr(l.limit)}</td><td class="num">${lenderLive(l) ? cr(l.limit - lenderUsed(l.id)) : '—'}</td><td class="num">${l.rate}% / mo</td><td class="num">${l.fee}%</td></tr>`).join('') : '<tr><td colspan="7" class="empty">No lenders yet</td></tr>'}</tbody></table></div></div>`;
};
