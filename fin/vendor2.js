/* =====================================================================
   vendor2.js — vendor portal with the full menu of billing/vendor-portal.html
   Home · Invoices (+ submit) · Invoice Financing · Proforma · Inputs · Requests · Offers · Ask Advance · Orders ·
   Ticketing · Settlements · Pre-Paid Cards · View Profile · Report · Notifications · Settings, and self-service onboarding
   ===================================================================== */
'use strict';
const VMENU = [
  { g: 'Quick Links' }, { k: 'home', t: 'Home', i: 'home' }, { k: 'invoices', t: 'Invoices', i: 'doc' }, { k: 'financing', t: 'Invoice Financing', i: 'bolt', b: 'elig' }, { k: 'proforma', t: 'Proforma Invoice', i: 'doc' }, { k: 'inputs', t: 'Inputs', i: 'doc' },
  { g: 'Procurement' }, { k: 'requests', t: 'Requests', i: 'list' }, { k: 'offers', t: 'Offers', i: 'list' }, { k: 'advance', t: 'Ask Advance', i: 'bank' }, { k: 'orders', t: 'Orders', i: 'file', b: 'orders' },
  { g: 'Ticketing' }, { k: 'ticketing', t: 'Ticketing', i: 'info' },
  { g: 'Account Links' }, { k: 'settlements', t: 'Settlements', i: 'bank' }, { k: 'prepaid', t: 'Pre-Paid Cards', i: 'list' }, { k: 'profile', t: 'View Profile', i: 'user' },
  { g: 'Reports' }, { k: 'report', t: 'Report', i: 'file' }, { g: 'Insights' }, { k: 'notifications', t: 'Notifications', i: 'info' }, { g: 'Settings' }, { k: 'settings', t: 'Settings', i: 'shield' },
];
function vendorShell() {
  let s = getSupplier(S.vendorId);
  if (!s) { const m = db.master.find(x => x.id === S.vendorId); if (m && !masterNotOnboarded().every(x => x.id !== m.id)) return masterShell(m); s = db.suppliers.find(x => x.status === 'Active') || db.suppliers[0]; S.vendorId = s.id; }
  if (s.status === 'Invited') return onboardPage(s);
  const ok = s.status === 'Active';
  const cnt = { elig: ok ? db.invoices.filter(i => i.vendorId === s.id && eligibility(i).ok).length : 0, orders: posList().filter(p => p.vendorId === s.id && !p.accepted).length };
  const nav = VMENU.map(m => m.g ? `<div class="grp">${m.g}</div>` : `<div class="vni ${S.route === m.k ? 'on' : ''}" data-act="nav" data-route="${m.k}">${ic(m.i)}<span>${m.t}</span>${cnt[m.b] ? `<span class="badge2">${cnt[m.b]}</span>` : ''}</div>`).join('');
  const page = ok ? (PAGES.vendor[S.route] || PAGES.vendor.home)(s) : gatePage(s);
  return `<div class="frame"><div id="rail"><div class="rb ${S.route === 'home' ? 'on' : ''}" data-act="nav" data-route="home" style="cursor:pointer">${ic('home')}</div><div class="rb" style="font-weight:700;font-size:13px">${esc((s.tradeName || 'S').slice(0, 2).toUpperCase())}</div></div>
    <nav class="vnav">${LOGO}${nav}</nav><div class="scroll">${page}</div></div>`;
}
const vh = (crumb, title, extra) => `<div class="crumb">${crumb}</div><h1>${title}</h1>${extra || ''}`;
const empty = (t, btn) => `<div class="card empty" style="margin-top:6px">${t}${btn ? `<br><br>${btn}` : ''}</div>`;
const vdate = fd;

/* ---------- Home ---------- */
PAGES.vendor.home = s => {
  const st = settlementsFor(s.id), out = st.filter(x => x.status === 'not').reduce((a, x) => a + x.amt, 0), paid = st.filter(x => x.status === 'settled').reduce((a, x) => a + x.amt, 0), used = supplierUsed(s.id);
  const orders = posList().filter(p => p.vendorId === s.id), mine = db.requests.filter(r => r.vendorId === s.id);
  return `<div class="vpage">${vh('Welcome back', 'Vendor Dashboard')}
    <div class="vk"><div class="kpi"><small>Outstanding settlements</small><b style="color:var(--bad)">${INR(out)}</b></div><div class="kpi g"><small>Received (settled)</small><b>${INR(paid)}</b></div><div class="kpi"><small>Open orders</small><b>${orders.filter(p => !p.accepted).length}</b></div><div class="kpi"><small>Open RFQs</small><b>${db.rfqs.filter(r => r.st === 'Open').length}</b></div></div>
    <div class="card" style="display:flex;align-items:center;gap:20px;margin-bottom:26px"><div class="opt" style="border:0;padding:0;cursor:default;background:none"><div class="ic">${ic('bolt')}</div></div><div><div class="b" style="font-size:17px">Get paid early on approved invoices</div><div class="mut">Available financing limit ${INR(s.limit - used)} of ${INR(s.limit)} · ${mine.filter(r => ['Pending approval', 'Approved'].includes(r.status)).length} request(s) in progress</div></div><button class="btn pri" style="margin-left:auto" data-act="nav" data-route="financing">Request financing</button></div>
    <div class="card" style="margin-bottom:22px"><h3>Pending settlements<a style="margin-left:auto;font-weight:600" data-act="nav" data-route="settlements">View all →</a></h3><div class="tw" style="box-shadow:none"><table><thead><tr><th>Ledger</th><th>Invoice</th><th>Due</th><th class="num">Amount</th></tr></thead><tbody>${st.filter(x => x.status === 'not').map(x => `<tr><td>${x.id}</td><td>${esc(x.ref)}</td><td>${vdate(x.due)}</td><td class="num b">${INR(x.amt)}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">Nothing outstanding</td></tr>'}</tbody></table></div></div>
    <div class="card"><h3>Latest orders</h3><div class="tw" style="box-shadow:none"><table><thead><tr><th>PO</th><th>Deliver by</th><th class="num">Value</th><th>Status</th></tr></thead><tbody>${orders.slice(0, 3).map(p => `<tr><td>${esc(p.po)}</td><td>${vdate(p.delivery)}</td><td class="num">${INR(p.value)}</td><td>${badge(p.accepted ? 'Accepted' : 'New', p.accepted ? 'ok' : 'warn')}</td></tr>`).join('')}</tbody></table></div></div></div>`;
};

/* ---------- Invoices ---------- */
const VINV = { '': 'All', 'Pending approval': 'Approval', Approved: 'Approved', Paid: 'Paid', Declined: 'Declined' };
const vstatus = v => v.paid ? 'Paid' : v.approval;
PAGES.vendor.invoices = s => {
  const f = S.vinf || '', q = (S.vinq || '').toLowerCase();
  const list = db.invoices.filter(v => v.vendorId === s.id && (!f || vstatus(v) === f) && (!q || (v.number + v.id + v.po).toLowerCase().includes(q)));
  return `<div class="vpage">${vh('Invoice', 'All Invoices')}
    <div style="margin-bottom:20px;display:flex;gap:12px"><button class="btn pri" data-act="ov" data-t="newInv">${ic('plus')} Submit Invoice</button><button class="btn" data-act="toastMsg" data-m="Submit invoice against a proforma (demo)">${ic('plus')} Submit Invoice Against PI</button></div>
    <div class="b sm" style="margin-bottom:8px">${list.length} Invoices</div><div class="toolbar"><input class="in" style="width:100%;max-width:520px" placeholder="Bill Number / Invoice Number / Order Ids" value="${esc(S.vinq || '')}" data-live="vsearch">
    <div class="chips">${Object.keys(VINV).map(k => `<button class="chip ${f === k ? 'on' : ''}" data-act="vinf" data-k="${k}">${VINV[k]}</button>`).join('')}</div></div>
    <div class="cards">${list.map(v => { const q2 = v.financedBy && getRequest(v.financedBy), st = vstatus(v), tone = { Approved: '', Paid: 'mute', Declined: 'bad', 'Pending approval': 'warn' }[st];
      return `<div class="vc" data-act="ov" data-t="vinvoice" data-id="${v.id}" style="cursor:pointer"><span class="tag ${tone}">${(st === 'Pending approval' ? 'APPROVAL' : st).toUpperCase()}</span><div class="body"><div class="amt">${INR(v.amount)}</div><div class="mut sm">${esc(db.client.name)}</div>
        <div class="meta"><div>Bill number<b>${esc(v.number)}</b></div><div>Date<b>${vdate(v.date)}</b></div><div>Due<b>${vdate(v.due)}</b></div><div>Invoice ID<b style="font-size:11px;word-break:break-all">${v.id}</b></div></div>
        ${q2 ? `<div class="why ok">Finance request · ${q2.status}</div>` : v.wantsEarly ? '<div class="why ok">Finance requested on submission</div>' : ''}</div></div>`; }).join('') || '<div class="card empty">No invoices match.</div>'}</div></div>`;
};
Object.assign(ACT, { vinf: el => { S.vinf = el.dataset.k; render(); }, vsearch: el => { S.vinq = el.value; const p = el.selectionStart; render(); const n = document.querySelector('[data-live="vsearch"]'); if (n) { n.focus(); n.setSelectionRange(p, p); } }, toastMsg: el => toast(el.dataset.m) });
OV.vinvoice = o => {
  const v = getInvoice(o.id), s = getSupplier(v.vendorId), q = v.financedBy && getRequest(v.financedBy), el = eligibility(v), tab = S.vtab || 'format';
  const tabs = ['format', 'insight', 'timeline', 'ticket', 'settlements'];
  let cta = '';
  if (el.ok) cta = `<div class="note ok">${ic('bolt')}<div><b>Need the money sooner?</b> Get paid early on this invoice.</div><button class="btn pri sm" style="margin-left:auto" data-act="claim" data-id="${v.id}">Request Financing</button></div>`;
  else if (q) cta = `<div class="note">${ic('bolt')}<div>Finance request <b>${q.id}</b> · ${badge(q.status)}</div><button class="btn sm" style="margin-left:auto" data-act="ov" data-t="request" data-id="${q.id}">View</button></div>`;
  const st = settlementsFor(s.id).find(x => x.invId === v.id);
  const body = {
    format: `<div class="card"><div class="kv"><div><b>Vendor</b><br>${esc(s.legalName)}<br><span class="mut sm">${esc(s.email)} · GSTIN ${s.gstin}</span></div><div style="text-align:right"><small>Date</small> ${vdate(v.date)}<br><small>Due date</small> ${vdate(v.due)}<br><small>Invoice number</small> ${esc(v.number)}<br><small>PO</small> ${esc(v.po)}</div></div>
      <div class="tw" style="margin:16px 0;box-shadow:none"><table><thead><tr><th>Description</th><th class="num">Price</th><th class="num">Qty</th><th class="num">Base amt</th><th class="num">Tax %</th><th class="num">Amount</th></tr></thead><tbody>${v.lines.map(l => { const b = r2(l.qty * l.price); return `<tr><td class="b">${esc(l.desc)}</td><td class="num">${INR(l.price)}</td><td class="num">${l.qty}</td><td class="num">${INR(b)}</td><td class="num">${l.gst}%</td><td class="num">${INR(b + r2(b * l.gst / 100))}</td></tr>`; }).join('')}</tbody></table></div>
      <div class="sumbox"><div class="sumrow"><span>Base amount</span><b>${INR(v.base)}</b></div><div class="sumrow"><span>Tax amount</span><b>${INR(v.tax)}</b></div><div class="sumrow tot"><span>Total payable</span><span>${INR(v.amount)}</span></div></div></div>`,
    insight: `<div class="card">${kv([['Status', badge(vstatus(v))], ['Payment terms', v.terms], ['Three-way match', v.threeWay ? 'Completed' : 'Pending'], ['Financing', el.ok ? 'Available' : esc(el.reason)]], 'c1')}</div>`,
    timeline: `<ul class="tl"><li>Invoice submitted<small>${vdate(v.date)}</small></li>${v.approval === 'Approved' ? '<li>Invoice approved by ' + esc(db.client.name) + '</li>' : ''}${v.approval === 'Declined' ? '<li>Invoice declined — ' + esc(v.declineReason) + '</li>' : ''}${q ? q.timeline.map(t => `<li>${esc(t.text)}<small>${fdt(t.at)}</small></li>`).join('') : ''}</ul>`,
    ticket: `<div class="card empty">No tickets raised for this invoice.<br><br><button class="btn" data-act="ov" data-t="ticketNew">Raise a ticket</button></div>`,
    settlements: st ? `<div class="tw"><table><thead><tr><th>Ledger</th><th class="num">Amount</th><th>Status</th></tr></thead><tbody><tr><td>${st.id}</td><td class="num">${INR(st.amt)}</td><td>${badge(st.status === 'settled' ? 'Settled' : 'Not settled', st.status === 'settled' ? 'ok' : 'warn')}</td></tr></tbody></table></div>` : '<div class="card empty">No information available</div>',
  }[tab];
  return { kind: 'center', html: `<div class="modal wide">${mhead(v.id, 'Invoice ' + esc(v.number))}<div class="tabs" style="gap:18px">${tabs.map(t => `<button type="button" class="tab ${t === tab ? 'on' : ''}" data-act="vtab" data-k="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div>${cta}${body}</div>` };
};
ACT.vtab = el => { S.vtab = el.dataset.k; render(); };
OV.newInv = () => {
  const s = getSupplier(S.vendorId), pos = posList().filter(p => p.vendorId === s.id && p.accepted);
  return { kind: 'right', html: `<div class="drawer"><form data-form="newInv">${mhead('Submit Invoice', 'Fill out the details')}
    <label class="chk" style="padding:14px 16px;background:#f9fafb;border-radius:10px;margin-bottom:16px"><input type="checkbox" name="early"><span><b>Request Financing</b><br><span class="mut sm">Once ${esc(db.client.name)} approves this invoice, finance is requested automatically.</span></span></label>
    <div class="fg">${fld('Order (PO)', 'po', { opts: pos.map(p => p.po), blank: 'Select order', req: true, full: true })}${fld('Bill number', 'number', { req: true, ph: 'Enter the bill number' })}${fld('GST %', 'gst', { opts: ['0', '5', '12', '18', '28'], val: '18' })}
    ${fld('Bill date', 'date', { type: 'date', val: today(), req: true })}${fld('Due date', 'due', { type: 'date', val: addDays(60), req: true })}
    ${fld('Line item description', 'desc', { req: true, full: true })}${fld('HSN / SAC code', 'hsn')}${fld('Quantity', 'qty', { type: 'number', req: true, val: 1, min: 1 })}${fld('Price per unit (₹)', 'price', { type: 'number', req: true, min: 0 })}</div>
    <div class="mf"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn pri">Submit invoice</button></div></form></div>` };
};
FORMS.newInv = (_, form) => { const r = addInvoice(S.vendorId, readForm(form)); if (r.errors) return showErrors(form, r.errors); S.ov = null; toast('Invoice submitted for approval'); S.vinf = ''; render(); };

/* ---------- Settlements ---------- */
PAGES.vendor.settlements = s => {
  const f = S.vset || 'not', all = settlementsFor(s.id), list = all.filter(x => x.status === f); S.vopen = S.vopen || new Set();
  return `<div class="vpage">${vh('Settlements', 'All Settlements')}<button class="btn" data-act="dlSettle" style="margin-bottom:18px">Download CSV</button>
    <div class="pills"><button class="pill ${f === 'settled' ? 'on' : ''}" data-act="vset" data-k="settled">Settled</button><button class="pill ${f === 'not' ? 'on' : ''}" data-act="vset" data-k="not">Not Settled</button></div>
    ${list.map(x => { const open = S.vopen.has(x.id); return `<section class="card" style="margin-bottom:18px;padding:0;overflow:hidden"><div style="background:var(--brand);color:#fff;padding:14px 22px;font-weight:600">Reference ID: ${esc(x.ref)}</div>
      <div style="display:flex;align-items:center;padding:20px 22px;gap:20px"><div style="flex:1;line-height:1.7"><b>#${x.id}</b><br>By ${esc(db.client.name)}<br>TDS amount ${x.tds}<br>${badge(x.status === 'settled' ? 'SETTLED' : 'NOT SETTLED', x.status === 'settled' ? 'ok' : 'bad')} ${x.early ? badge('PAID EARLY', 'info') : ''}</div><div class="b" style="font-size:18px">${INR(x.amt)}</div><button class="btn sm" data-act="vopen" data-id="${x.id}">${open ? '–' : '+'}</button></div>
      ${open ? `<div style="background:#fafbfa;padding:18px 22px;border-top:1px dashed var(--line)">${kv([['Invoice date', vdate(x.date)], ['Due date', vdate(x.due)], ['Net payable', INR(x.amt - x.tds)], [x.status === 'settled' ? 'Paid on' : 'Expected payment', x.status === 'settled' ? vdate(x.paid) : 'Within payment terms'], ['Payment mode', esc(x.via)]], 'c3')}<div style="margin-top:14px;display:flex;gap:10px"><button class="btn pri sm" data-act="ov" data-t="vinvoice" data-id="${x.invId}">View invoice</button><button class="btn sm" data-act="ov" data-t="ticketNew">Raise a query</button></div></div>` : ''}</section>`; }).join('') || empty('No settlements in this view.')}</div>`;
};
Object.assign(ACT, { vset: el => { S.vset = el.dataset.k; render(); }, vopen: el => { S.vopen.has(el.dataset.id) ? S.vopen.delete(el.dataset.id) : S.vopen.add(el.dataset.id); render(); },
  dlSettle: () => download('settlements.csv', [['Ledger', 'Invoice', 'Amount (INR)', 'TDS', 'Status', 'Invoice date'], ...settlementsFor(S.vendorId).map(x => [x.id, x.ref, x.amt, x.tds, x.status === 'settled' ? 'Settled' : 'Not settled', x.date])]) });
function download(name, rows) {
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); } catch (e) { /* no download in this environment */ }
  toast(name + ' downloaded');
}

/* ---------- Procurement, tickets, account, misc ---------- */
PAGES.vendor.proforma = () => `<div class="vpage">${vh('Quick Links', 'Proforma Invoice')}${empty('No proforma invoices yet.', '<button class="btn pri" data-act="toastMsg" data-m="Proforma invoice form (demo)">+ Create proforma</button>')}</div>`;
PAGES.vendor.inputs = () => `<div class="vpage">${vh('Quick Links', 'Inputs')}${empty('No pending input requests from ' + esc(db.client.name) + '.')}</div>`;
PAGES.vendor.requests = s => `<div class="vpage">${vh('Procurement', 'Requests')}<div class="tw"><table><thead><tr><th>RFQ</th><th>Item</th><th class="num">Qty</th><th>Respond by</th><th>Status</th><th></th></tr></thead><tbody>${db.rfqs.map(r => { const sent = db.quotes.some(q => q.rfq === r.id && q.vendorId === s.id); return `<tr><td class="b">${r.id}</td><td>${esc(r.item)}</td><td class="num">${r.qty}</td><td>${vdate(r.by)}</td><td>${badge(sent ? 'Quoted' : r.st, sent ? 'ok' : r.st === 'Open' ? 'warn' : 'mute')}</td><td class="r">${r.st === 'Open' && !sent ? `<button class="btn pri sm" data-act="ov" data-t="rfqQuote" data-id="${r.id}">Send quote</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div></div>`;
OV.rfqQuote = o => ({ kind: 'center', html: `<div class="modal"><form data-form="rfqQuote" data-id="${o.id}">${mhead('Send quote', o.id)}<div class="fg">${fld('Unit price (₹)', 'price', { type: 'number', req: true, min: 0 })}${fld('Delivery (days)', 'days', { type: 'number', val: 7, req: true, min: 1 })}</div><div class="mf"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn pri">Submit quote</button></div></form></div>` });
FORMS.rfqQuote = (_, form) => { const f = readForm(form); if (!(+f.price > 0)) return showErrors(form, { price: 'Enter a price' }); sendQuote(form.dataset.id, S.vendorId, f); S.ov = null; toast('Quote submitted'); render(); };
PAGES.vendor.offers = s => { const q = db.quotes.filter(x => x.vendorId === s.id); return `<div class="vpage">${vh('Procurement', 'Offers')}${q.length ? `<div class="tw"><table><thead><tr><th>Quote</th><th>RFQ</th><th class="num">Unit price</th><th class="num">Delivery</th><th>Sent</th></tr></thead><tbody>${q.map(x => `<tr><td class="b">${x.id}</td><td>${x.rfq}</td><td class="num">${INR(x.price)}</td><td class="num">${x.days} days</td><td>${vdate(x.d)}</td></tr>`).join('')}</tbody></table></div>` : empty('Quotes you submit will appear here.')}</div>`; };
PAGES.vendor.advance = s => { const pos = posList().filter(p => p.vendorId === s.id), a = db.advs.filter(x => x.vendorId === s.id);
  return `<div class="vpage">${vh('Procurement', 'Ask Advance')}<div class="card" style="max-width:720px"><h3>Request a vendor advance</h3><form data-form="adv"><div class="fg">${fld('Order', 'po', { opts: pos.map(p => p.po), req: true })}${fld('Amount (₹)', 'amount', { type: 'number', req: true, min: 1 })}${fld('Reason', 'reason', { area: true, full: true, ph: 'Why do you need an advance?' })}</div><div class="mf"><button class="btn pri">Submit request</button></div></form></div>
    ${a.length ? `<h3 style="margin:26px 0 12px">Your requests</h3><div class="tw"><table><thead><tr><th>Request</th><th>Order</th><th class="num">Amount</th><th>Status</th></tr></thead><tbody>${a.map(x => `<tr><td class="b">${x.id}</td><td>${esc(x.po)}</td><td class="num">${INR(x.amount)}</td><td>${badge(x.st, 'warn')}</td></tr>`).join('')}</tbody></table></div>` : ''}</div>`; };
FORMS.adv = (_, form) => { const f = readForm(form), e = {}; if (!f.po) e.po = 'Select an order'; if (!(+f.amount > 0)) e.amount = 'Enter an amount'; if (Object.keys(e).length) return showErrors(form, e); askAdvance(S.vendorId, f); toast('Advance request sent'); render(); };
PAGES.vendor.orders = s => `<div class="vpage">${vh('Procurement', 'Orders')}<div class="tw"><table><thead><tr><th>PO</th><th>PO date</th><th>Deliver by</th><th class="num">Value</th><th class="num">Billed</th><th>Status</th><th></th></tr></thead><tbody>${posList().filter(p => p.vendorId === s.id).map(p => `<tr><td class="b">${esc(p.po)}</td><td>${vdate(p.date)}</td><td>${vdate(p.delivery)}</td><td class="num">${INR(p.value)}</td><td class="num">${INR(p.billed)}</td><td>${badge(p.accepted ? p.status : 'New', p.accepted ? 'ok' : 'warn')}</td><td class="r">${p.accepted ? '' : `<button class="btn pri sm" data-act="acceptPO" data-id="${esc(p.po)}">Accept</button>`}</td></tr>`).join('')}</tbody></table></div></div>`;
ACT.acceptPO = el => { acceptPO(el.dataset.id); toast('Order accepted'); render(); };
PAGES.vendor.ticketing = s => `<div class="vpage">${vh('Ticketing', 'Ticketing')}<button class="btn pri" style="margin-bottom:18px" data-act="ov" data-t="ticketNew">+ New ticket</button><div class="tw"><table><thead><tr><th>Ticket</th><th>Subject</th><th>Raised</th><th>Status</th></tr></thead><tbody>${db.tickets.filter(t => t.vendorId === s.id).map(t => `<tr><td class="b">${t.id}</td><td>${esc(t.sub)}</td><td>${vdate(t.d)}</td><td>${badge(t.st, t.st === 'Resolved' ? 'ok' : 'warn')}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">No tickets</td></tr>'}</tbody></table></div></div>`;
OV.ticketNew = () => ({ kind: 'center', html: `<div class="modal"><form data-form="ticket">${mhead('Raise a query')}<div class="fg">${fld('Subject', 'sub', { val: 'Payment status', req: true, full: true })}${fld('Message', 'msg', { area: true, full: true })}</div><div class="mf"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn pri">Send</button></div></form></div>` });
FORMS.ticket = (_, form) => { const f = readForm(form); if (!f.sub) return showErrors(form, { sub: 'Required' }); addTicket(S.vendorId, f.sub, f.msg); S.ov = null; toast('Query sent to ' + db.client.name); render(); };
PAGES.vendor.prepaid = () => `<div class="vpage">${vh('Account Links', 'Pre-Paid Cards')}<div class="vk" style="grid-template-columns:repeat(3,1fr)"><div class="kpi"><small>Cards issued</small><b>0</b></div><div class="kpi g"><small>Active balance</small><b>${INR(0)}</b></div><div class="kpi"><small>Active cards</small><b>0</b></div></div>${empty('No pre-paid cards yet. When ' + esc(db.client.name) + ' settles an invoice by pre-paid card, one card per invoice appears here.')}</div>`;
PAGES.vendor.profile = s => `<div class="vpage">${vh('Account Links', 'View Profile')}
  <div class="card" style="margin-bottom:20px"><h3>Business ${badge(s.status)}</h3>${kv([['Legal name', esc(s.legalName)], ['Trade name', esc(s.tradeName)], ['PAN', s.pan], ['GSTIN', s.gstin], ['Constitution', esc(s.constitution)], ['Date of incorporation', s.doi ? vdate(s.doi) : ''], ['Industry', esc(s.industry)], ['MSME / Udyam', s.msme === 'Yes' ? 'Yes · ' + esc(s.udyam) : 'No'], ['Registered address', esc(s.address)]], 'c3')}
    <div class="sech">Authorised contact</div>${kv([['Name', esc(s.contactName)], ['Email', esc(s.email)], ['Mobile', s.phone]], 'c3')}<div class="sech">Financials <span class="mut sm" style="font-weight:500">₹ lakhs</span></div>${finTable(s)}</div>
  <div class="cols" style="grid-template-columns:1fr 1fr"><div class="card"><h3>Bank account for finance payouts</h3>${kv([['Account holder', esc(s.bank.holder)], ['Bank', esc(s.bank.bankName)], ['Account number', mask(s.bank.account)], ['IFSC', s.bank.ifsc], ['Status', '<span style="color:var(--ok)">Verified</span>']])}</div>
  <div class="card"><h3>Financing</h3>${kv([['Buyer', esc(db.client.name)], ['Financing limit', INR(s.limit)], ['Available', INR(s.limit - supplierUsed(s.id))], ['Consent', s.consent ? fdt(s.consent.at) : '—'], ['Consent version', s.consent ? s.consent.data + ' · ' + s.consent.terms : '—']])}</div></div></div>`;
PAGES.vendor.report = s => `<div class="vpage">${vh('Reports', 'Report')}<div class="card" style="max-width:640px"><h3>Statement of account</h3><div class="fg">${fld('From', 'from', { type: 'date', val: addDays(-120) })}${fld('To', 'to', { type: 'date', val: today() })}</div><div class="mf" style="justify-content:flex-start"><button class="btn pri" data-act="dlSettle">Download statement (CSV)</button></div></div></div>`;
PAGES.vendor.notifications = s => { const n = notesFor(s.id); return `<div class="vpage">${vh('Insights', 'Notifications')}<div class="card">${n.map(x => `<div class="check" style="align-items:flex-start"><span class="d">${ic('info')}</span><div><b>${esc(x.t)}</b><div class="mut sm">${esc(x.m)}</div><div class="mut sm">${fdt(x.at)}</div></div></div>`).join('') || '<div class="mut">No notifications</div>'}</div></div>`; };
PAGES.vendor.settings = s => `<div class="vpage">${vh('Settings', 'Settings')}<div class="card" style="max-width:640px"><h3>Preferences</h3><div class="fg">${fld('Notification email', 'ne', { val: s.email })}${fld('Language', 'lang', { opts: ['English', 'हिन्दी'] })}</div><div class="mf" style="justify-content:flex-start"><button class="btn pri" data-act="toastMsg" data-m="Settings saved">Save changes</button></div></div></div>`;

/* ---------- vendor-side onboarding: the same 3-step form as the corporate wizard ---------- */
const VSTEPS = ['Supplier Details', 'Financing Details', 'Review & Consent'];
function vwCard(st, who, title, sub, form, cancel) {
  const last = st.step === 3;
  return `<div class="card vwiz"><form data-form="${form}" data-id="${st.id}"><div class="mh"><div><h2>${title}</h2><div class="sub">${sub} · Step ${st.step} of 3</div></div></div>
    <div class="wst">${VSTEPS.map((s, i) => `<div class="${i + 1 === st.step ? 'on' : i + 1 < st.step ? 'done' : ''}"><b>${i + 1 < st.step ? '✓' : i + 1}</b>${s}</div>`).join('')}</div>
    ${wizBody(st.step, st.d, who)}
    <div class="mf split">${st.step > 1 ? '<button type="button" class="btn" data-act="vwNav" data-dir="back">← Back</button>' : cancel ? `<button type="button" class="btn" data-act="${cancel}">Cancel</button>` : '<span></span>'}
    <button type="button" class="btn pri" data-act="vwNav" data-dir="${last ? 'submit' : 'next'}">${last ? 'Submit for review' : 'Continue →'}</button></div></form></div>`;
}
function onboardPage(s) {
  if (!S.vd || S.vd.id !== s.id) S.vd = { id: s.id, step: 1, d: flat(s) };
  return `<div class="frame"><div class="scroll"><div class="onb"><div class="hd">${LOGO}<span class="mut sm">Secure onboarding link · valid till ${fd(s.invite.expiresAt)}</span></div>
    ${vwCard(S.vd, 'vendor', 'Welcome, ' + esc(s.legalName), esc(db.client.name) + ' invited you to get paid early on approved invoices', 'onboard')}</div></div></div>`;
}
ACT.vwNav = el => {
  const self = !!(S.selfOnb && S.sd), st = self ? S.sd : S.vd, who = self ? 'self' : 'vendor', dir = el.dataset.dir; wizMerge();
  const form = () => document.querySelector('form[data-form=' + (self ? 'selfOnb' : 'onboard') + ']');
  if (dir === 'back') { st.step--; return render(); }
  if (!self) { const s = getSupplier(st.id); st.d.email = s.email; st.d.legalName = s.legalName; }
  if (dir === 'next') { const e = validateSupplier(st.d, { steps: [st.step] }); if (Object.keys(e).length) return showErrors(form(), e); st.step++; return render(); }
  for (let n = 1; n <= 3; n++) { const e = validateSupplier(st.d, { steps: [n] }); if (Object.keys(e).length) { st.step = n; render(); return showErrors(form(), e); } }
  const r = self ? selfRegister(st.id, st.d) : supplierSubmit(st.id, st.d); if (r.errors) return showErrors(form(), r.errors);
  if (self) { S.vendorId = r.supplier.id; S.sd = null; S.selfOnb = null; } else S.vd = null;
  toast(self ? 'Application submitted — your buyer will review it' : 'Details submitted — your buyer will review them'); render();
};
FORMS.onboard = FORMS.selfOnb = (_, form) => { form.querySelector('[data-act=vwNav]:last-child').click(); };

/* ---------- a vendor that is not yet a financing supplier can onboard themselves ---------- */
function masterShell(m) {
  const nav = [['home', 'Home', 'home'], ['financing', 'Invoice Financing', 'bolt']].map(([k, t, i]) => `<div class="vni ${S.route === k || (k === 'home' && !['financing'].includes(S.route)) ? 'on' : ''}" data-act="nav" data-route="${k}">${ic(i)}<span>${t}</span></div>`).join('');
  const page = S.selfOnb === m.id ? selfOnboardPage(m) : `<div class="vpage">${vh('Welcome', 'Hello, ' + esc(m.tradeName))}
    <div class="card" style="max-width:820px"><div style="display:flex;gap:18px;align-items:flex-start"><div class="opt" style="border:0;padding:0;cursor:default;background:none"><div class="ic">${ic('bolt')}</div></div><div><div class="b" style="font-size:18px;margin-bottom:6px">Get paid early on your approved invoices</div>
      <p class="mut">${esc(db.client.name)} offers invoice financing to its suppliers. You are not enabled yet — onboard yourself in a few minutes and, once your buyer approves you, you can request financing on any approved invoice.</p>
      <ol class="mut" style="margin:12px 0 18px 18px;line-height:1.9"><li>Confirm your business and financial details</li><li>Add the bank account that receives finance payouts</li><li>Give consent — your buyer reviews and approves you</li></ol>
      <button class="btn pri" data-act="selfStart" data-id="${m.id}">${ic('user')} Onboard yourself as a supplier</button></div></div></div></div>`;
  return `<div class="frame"><div id="rail"><div class="rb on" style="cursor:default">${ic('home')}</div><div class="rb" style="font-weight:700;font-size:13px">${esc(m.tradeName.slice(0, 2).toUpperCase())}</div></div><nav class="vnav">${LOGO}<div class="grp">Quick links</div>${nav}</nav><div class="scroll">${page}</div></div>`;
}
function selfOnboardPage(m) {
  if (!S.sd || S.sd.id !== m.id) S.sd = { id: m.id, step: 1, d: flat({ masterId: m.id, legalName: m.legalName, tradeName: m.tradeName, pan: m.pan, gstin: m.gstin, address: m.address, constitution: m.constitution, doi: m.doi, industry: m.industry, contactName: m.contactName, email: m.email, phone: m.phone, msme: m.msme, udyam: m.udyam, bank: { holder: m.holder, bankName: m.bankName, ifsc: m.ifsc, account: '' } }) };
  return `<div class="vpage" style="max-width:980px"><div class="crumb"><a data-act="selfBack">← Back</a></div><h1>Onboard as a supplier</h1>
    ${vwCard(S.sd, 'self', 'Onboard as a supplier', 'Confirm the details we hold for <b>' + esc(m.legalName) + '</b> · ' + esc(db.client.name) + ' reviews your application', 'selfOnb', 'selfBack')}</div>`;
}
Object.assign(ACT, { selfStart: el => { S.selfOnb = el.dataset.id; S.sd = null; render(); }, selfBack: () => { S.selfOnb = null; render(); } });
