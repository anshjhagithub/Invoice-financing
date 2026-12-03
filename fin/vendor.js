/* =====================================================================
   vendor.js — Vendor portal (layout of billing/vendor-portal.html, Zaggle green theme)
   Home · Invoice Financing (invoice cards, multi-select, requests) · Profile · self-service onboarding
   ===================================================================== */
'use strict';
function gatePage(s) {
  const rej = s.status === 'Rejected';
  return `<div class="vgate"><div class="ic">${ic(rej ? 'info' : 'clock')}</div><h1>${rej ? 'Onboarding not approved' : 'Your details are under review'}</h1>
    <p class="mut">${rej ? esc(s.rejectNote) : `Thanks ${esc(s.contactName)} — we received your details on ${fdt(s.submittedAt)}. ${esc(db.client.name)} will review them. You can request financing as soon as you are approved.`}</p></div>`;
}

const VTABS = { invoices: null, pending: ['Pending approval'], progress: ['Approved', 'In progress', 'Funded'], settled: ['Settled'], declined: ['Declined', 'Cancelled'] };
const VTAG = { 'Pending approval': ['AWAITING APPROVAL', 'warn'], Approved: ['APPROVED', ''], Funded: ['PAID TO YOU', ''], Settled: ['SETTLED', 'mute'], Declined: ['DECLINED', 'bad'], Cancelled: ['CANCELLED', 'mute'] };
PAGES.vendor.financing = s => {
  const tab = VTABS[S.tab] !== undefined ? S.tab : 'invoices', used = supplierUsed(s.id);
  const mine = db.requests.filter(r => r.vendorId === s.id), rl = k => mine.filter(r => VTABS[k].includes(r.status));
  const invs = db.invoices.filter(i => i.vendorId === s.id && !i.financedBy).map(i => ({ i, e: eligibility(i) })).sort((a, b) => b.e.ok - a.e.ok || new Date(a.i.due) - new Date(b.i.due));
  const pill = (k, l, n) => `<button class="pill ${tab === k ? 'on' : ''}" data-act="nav" data-route="financing" data-tab="${k}">${l}<span class="n">${n}</span></button>`;
  const invCard = ({ i, e }) => {
    const est = e.ok ? quote([i.id]) : null;
    return `<div class="vc"><span class="tag ${e.ok ? '' : 'warn'}">${e.ok ? 'ELIGIBLE' : 'NOT ELIGIBLE'}</span><div class="body"><div class="amt">${INR(i.amount)}${e.ok ? `<input type="checkbox" data-act="toggle" data-id="${i.id}" ${S.sel.has(i.id) ? 'checked' : ''} aria-label="Select invoice">` : ''}</div>
      <div class="meta"><div>Invoice number<b>${esc(i.number)}</b></div><div>Due<b>${fd(i.due)}</b></div><div>Invoice date<b>${fd(i.date)}</b></div><div>PO<b>${esc(i.po)}</b></div></div>
      ${e.ok ? `<div class="why ok">Get ${est && est.net ? INR(est.net) : '—'} now · due ${dueText(i.due)}</div>` : `<div class="why">${esc(e.reason)}</div>`}
      <button class="cta" data-act="claim" data-id="${i.id}" ${e.ok ? '' : 'disabled'}>Request Financing</button></div></div>`;
  };
  const reqCard = r => { const [t, tone] = VTAG[r.status]; return `<div class="vc"><span class="tag ${tone}">${t}</span><div class="body"><div class="amt">${INR(r.gross)}</div>
      <div class="meta"><div>Request ID<b>${r.id}</b></div><div>Invoices<b>${r.lines.length}</b></div><div>Raised<b>${fd(r.createdAt)}</b></div><div>Lender<b>${esc(lenderName(r.lenderId))}</b></div></div>
      <div class="why ok">${r.status === 'Declined' ? 'Declined' : r.status === 'Settled' ? 'You received ' + INR(r.net) : 'You receive ' + INR(r.net)}</div><button class="cta" data-act="ov" data-t="request" data-id="${r.id}">View details</button></div></div>`; };
  const sel = [...S.sel].map(getInvoice), tot = sel.reduce((a, i) => a + i.amount, 0);
  const body = tab === 'invoices' ? (invs.length ? `<div class="cards">${invs.map(invCard).join('')}</div>` : '<div class="card empty"><b>No invoices to finance</b>Invoices that are not already in a request appear here.</div>')
    : (rl(tab).length ? `<div class="cards">${rl(tab).map(reqCard).join('')}</div>` : '<div class="card empty"><b>Nothing here</b></div>');
  return `<div class="vpage"><div class="crumb">Invoice</div><h1>Invoice Financing</h1>
    <div class="pills">${pill('invoices', 'Invoices', invs.length)}${pill('pending', 'Pending', rl('pending').length)}${pill('progress', 'In Progress', rl('progress').length)}${pill('settled', 'Settled', rl('settled').length)}${pill('declined', 'Declined', rl('declined').length)}</div>
    ${tab === 'invoices' ? note(`Available limit <b>${INR(s.limit - used)}</b> of ${INR(s.limit)}. Select several invoices to request financing together.`) : ''}${body}
    ${tab === 'invoices' && sel.length ? `<div class="selbar"><b>${sel.length} invoice${sel.length > 1 ? 's' : ''} selected</b><span>${INR(tot)}</span><button class="btn" data-act="clearSel">Clear</button><button class="btn pri" data-act="startQuote">${ic('bolt')} Request financing</button></div>` : ''}</div>`;
};

