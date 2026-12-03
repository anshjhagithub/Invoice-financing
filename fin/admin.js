/* =====================================================================
   admin.js — Corporate admin portal (Zaggle corporate theme)
   Avail Financing: Overview · Suppliers   |   Invoice Financing: Invoices · Requests
   ===================================================================== */
'use strict';
const LOGO = '<span class="logo"><i>Z</i><span>Zaggle<small>Spends Simplified.</small></span></span>';

/* ---------------------------------------------------------------- Financing (SCF) overview */
const PRG_STEPS = ['Request created', 'Internal approval', 'Live'];
function progStepper() {
  const p = programme(), idx = p.lenders.some(lenderLive) ? 3 : p.approval === 'Pending' ? 1 : 2;
  return `<div class="steps${idx === 3 ? ' alllive' : ''}">${PRG_STEPS.map((s, i) => `<div class="stp ${i < idx || idx === 3 ? 'done' : i === idx ? 'cur' : ''}">${s}</div>`).join('')}</div>`;
}
const PRODUCTS = { PID: 'Purchase Invoice Discounting (PID)' };
function topSuppliers() {
  return db.suppliers.filter(s => s.status === 'Active').map(s => { const rq = db.requests.filter(r => r.vendorId === s.id), fin = rq.filter(r => r.status === 'Funded' || r.status === 'Settled'), h = s.hist || { used: 0, financed: 0, n: 0 };
    return [s.tradeName, s.limit, supplierUsed(s.id) + h.used, fin.reduce((x, r) => x + r.gross, 0) + h.financed, rq.length + h.n, s.id]; }).sort((x, y) => y[3] - x[3]).slice(0, 10);
}
const supCounts = () => ({ all: db.suppliers.length, active: db.suppliers.filter(s => s.status === 'Active').length, pending: db.suppliers.filter(s => ['Invited', 'Under review'].includes(s.status)).length });
const lakh = n => n === '' || n == null ? '' : '₹' + Number(n).toLocaleString('en-IN') + ' lakhs';
const LCOL = ['#d9232d', '#ef8a4c', '#e0b030', '#3a7d63', '#3b72b8', '#7b6be6'];
const top10Block = () => `<div class="sect-h" style="margin-top:26px">Top 10 suppliers <span class="mut sm">ranked by financing availed</span></div>
    <div class="tw"><table><thead><tr><th>#</th><th>Supplier</th><th class="num">Financing limit</th><th class="num">Utilised</th><th class="num">Financed to date</th><th class="num">Finance requests</th></tr></thead><tbody>${topSuppliers().map((x, k) => `<tr><td class="mut">${k + 1}</td><td class="b">${esc(x[0])}</td><td class="num">${cr(x[1])}</td><td class="num">${cr(x[2])}</td><td class="num b">${cr(x[3])}</td><td class="num">${x[4]}</td></tr>`).join('')}</tbody></table></div>`;
PAGES.admin.programme = () => {
  S.ltab = S.ltab || null;
  const p = programme();
  if (!p) return `<div class="page"><div class="ph"><div><h1>Avail Financing</h1><div class="sub">Enable financing for your suppliers and onboard them.</div></div></div>${availTabs('programme')}
    <div class="card empty"><b>Financing is not enabled for ${esc(db.client.name)}</b>Enable financing in four steps — corporate details, SCF details, lenders and contacts.<br><br><button class="btn pri" data-act="startProg">${ic('plus')} Enable financing</button></div></div>`;
  const t = progTotals(), st = progStatus(), F = p.form || {}, live = p.lenders.filter(lenderLive), pt = S.ptab || 'corporate', liveL = p.lenders.filter(lenderLive), progL = p.lenders.filter(l => !lenderLive(l)), lt = S.ltab || (liveL.length ? 'active' : 'progress'), shown = lt === 'active' ? liveL : progL;
  const funded = db.requests.filter(r => r.status === 'Funded' || r.status === 'Settled'), total = p.lenders.reduce((a, l) => a + l.limit, 0) || 1;
  const lcard = l => {
    const used = lenderUsed(l.id), on = lenderLive(l), i = p.lenders.indexOf(l);
    return `<div class="lcard" data-act="ov" data-t="lender" data-id="${l.id}"><div class="lc-h"><span class="dot" style="background:${LCOL[i % LCOL.length]}"></span><div><div class="b">${esc(l.name)}</div><div class="mut sm">${l.type} · ${l.id}</div></div><div style="margin-left:auto">${on ? liveBadge('Live') : badge(l.status)}</div></div>
      <div class="lc-lim"><div><small>${on ? 'Sanctioned limit' : 'Proposed limit'}</small><b>${cr(l.limit)}</b></div>${on ? `<div class="r"><small>Available</small><b style="color:var(--ok)">${cr(l.limit - used)}</b></div>` : ''}</div>
      ${on ? `${bar(used, l.limit)}<div class="mut sm" style="margin-top:5px">${cr(used)} utilised · ${pct(used, l.limit)}%</div>` : `<div class="mut sm">${l.status === 'Action needed' ? 'The lender needs more information from you.' : l.status === 'Awaiting approval' ? 'Goes to the lender after internal approval.' : 'The lender is working on your request.'}</div>`}
      <div class="lc-f"><div><small>Interest rate</small>${l.rate}% / mo</div><div><small>Processing fee</small>${l.fee}%</div><div><small>Max tenor</small>${l.tenor} d</div><div><small>Valid till</small>${on ? fd(l.validTo) : '—'}</div></div></div>`;
  };
  const sections = {
    corporate: kv([['Product', esc(PRODUCTS[F.product])], ['Lead onboarding mode', esc(F.mode)], ['Legal entity / anchor', esc(F.anchorName)], ['PAN', F.pan], ['Primary GSTIN', F.gstin], ['Constitution', esc(F.constitution)], ['Date of incorporation', F.doi ? fd(F.doi) : ''], ['Industry', esc(F.industry)], ['Registered address', esc(F.address)]], 'c3'),
    limits: kv([['Minimum financing limit', lakh(F.minLimit)], ['Maximum financing limit', lakh(F.maxLimit)], ['Credit period', F.creditPeriod + ' days'], ['Expected minimum interest rate', F.minRoi + '%'], ['Expected maximum interest rate', F.maxRoi + '%'], ['Prospective channel partners', F.cpCount], ['Average channel-partner limit', lakh(F.cpAvgLimit)]], 'c3'),
    rating: kv([['External rating available', F.ratingAvail], ['Rating', F.ratingAvail === 'Yes' ? esc(F.rating) : '—'], ['Rating agency', F.ratingAvail === 'Yes' ? esc(F.ratingAgency) : '—'], ['Rating date', F.ratingAvail === 'Yes' && F.ratingDate ? fd(F.ratingDate) : '—']], 'c3'),
    contacts: kv([['Authorised person', esc(F.contactName)], ['Mobile', F.contactMobile], ['Official email', esc(F.contactEmail)], ['Business vertical', esc(F.vertical)], ['Designation', esc(F.designation)], ['Use for onboarding', F.useForOnboarding], ['Sourcing SPOC', esc(F.spocName)], ['SPOC email', esc(F.spocEmail)], ['SPOC mobile', F.spocMobile], ['Customer reference ID', F.custRef], ['Approved by', esc(p.approvedBy || 'Pending')]], 'c3'),
  };
  const ptabs = [['corporate', 'Corporate'], ['limits', 'Limits & interest'], ['rating', 'Rating'], ['contacts', 'Contacts & references']];
  return `<div class="page"><div class="ph"><div><h1>Avail Financing</h1><div class="sub">${esc(db.client.name)} · Supply Chain Finance</div></div></div>${availTabs('programme')}
    ${p.approval === 'Pending' ? `<div class="banner"><div><b>Waiting for internal approval</b><div class="mut sm">The request goes to the selected lenders only after the authorised approver approves it.</div></div><div class="acts"><button class="btn pri" data-act="approveProg">${ic('check')} Approve as authorised approver</button></div></div>` : ''}
    <div class="hero"><div class="hero-t"><div><div class="hero-n">${live.length ? '<span class="orb big" title="Live"></span>' : ''}Supply Chain Finance</div><div class="mut sm">${p.id} · ${esc(PRODUCTS[F.product] || '')} · enabled ${fd(p.createdAt)}</div></div><div style="margin-left:auto">${live.length ? liveBadge('Live') : badge(st)}</div></div>
      <div class="hero-m"><div><small>${live.length ? 'Total sanctioned limit' : 'Proposed limit'}</small><b>${cr(live.length ? t.limit : total)}</b><span>${live.length ? `${live.length} live lender${live.length === 1 ? '' : 's'} of ${p.lenders.length}` : `${p.lenders.length} lenders selected`}</span></div><div><small>Utilised</small><b>${cr(t.used)}</b><span>${live.length ? `${pct(t.used, t.limit)}% of limit` : 'starts once a lender is live'}</span></div><div><small>Available to finance</small><b style="color:${live.length ? 'var(--ok)' : 'var(--mut)'}">${cr(live.length ? t.avail : total)}</b><span>${live.length ? 'across live lenders' : 'after the first lender goes live'}</span></div>
        <div><small>Suppliers onboarded</small><b>${supCounts().all}</b><span>${supCounts().active} active</span></div><div><small>Financed to date</small><b>${cr(funded.reduce((a, r) => a + r.gross, 0))}</b><span>${funded.length} request${funded.length === 1 ? '' : 's'}</span></div></div>
      <div class="hero-s">${progStepper()}</div></div>
    <div class="card"><h3>Limit allocation<span class="mut sm" style="font-weight:500;margin-left:6px">share of the proposed financing limit by lender</span></h3>
      <div class="segbar">${p.lenders.map((l, i) => `<i title="${esc(l.name)} · ${cr(l.limit)}" style="width:${l.limit / total * 100}%;background:${LCOL[i % LCOL.length]};opacity:${lenderLive(l) ? 1 : .35}"></i>`).join('')}</div>
      <div class="legend">${p.lenders.map((l, i) => `<span><i style="background:${LCOL[i % LCOL.length]};opacity:${lenderLive(l) ? 1 : .35}"></i>${esc(l.name)} <b>${cr(l.limit)}</b> <span class="mut">${Math.round(l.limit / total * 100)}%</span></span>`).join('')}</div></div>
    <div class="sect-h">Lenders <span class="mut sm">Click a lender for its full details and history</span></div>
    <div class="subtabs"><button class="tab ${lt === 'active' ? 'on' : ''}" data-act="ltab" data-k="active">Active lenders<span class="n">${liveL.length}</span></button><button class="tab ${lt === 'progress' ? 'on' : ''}" data-act="ltab" data-k="progress">Lenders in progress<span class="n">${progL.length}</span></button></div>
    <div class="lgrid">${shown.map(lcard).join('') || `<div class="card empty" style="grid-column:1/-1"><b>${lt === 'active' ? 'No active lenders yet' : 'No lenders in progress'}</b>${lt === 'active' ? 'A lender appears here as soon as it completes its process and goes live.' : 'Every selected lender is live.'}</div>`}</div>
    ${top10Block()}
    <div class="cols"><div class="card"><h3>Supply Chain Finance (SCF) details</h3><div class="tabs" style="gap:18px;margin-bottom:16px">${ptabs.map(([k, l]) => `<button class="tab ${pt === k ? 'on' : ''}" data-act="ptab" data-k="${k}">${l}</button>`).join('')}</div>${sections[pt]}</div>
      <div class="card"><h3>Financing timeline</h3><ul class="tl">${p.timeline.slice().reverse().map(x => `<li>${esc(x.text)}<small>${fdt(x.at)}</small></li>`).join('')}</ul></div></div></div>`;
};
ACT.ptab = el => { S.ptab = el.dataset.k; render(); };
ACT.supMore = () => { S.supMore = true; render(); };
ACT.ltab = el => { S.ltab = el.dataset.k; render(); };
Object.assign(ACT, { approveProg: () => { approveProgramme(); toast('Financing approved — leads sent to lenders'); render(); } });

OV.lender = o => {
  const l = getLender(o.id), used = lenderUsed(l.id), on = lenderLive(l);
  const reqs = db.requests.filter(r => r.lenderId === l.id);
  return { kind: 'right', html: `<div class="drawer">${mhead(esc(l.name), `${l.type} · ${p0().id}`)}<div style="margin:-6px 0 16px">${badge(l.status)}</div>
    ${kv([['Sanctioned limit', cr(l.limit)], ['Utilised', cr(used)], ['Available', on ? cr(l.limit - used) : '—'], ['Interest rate', l.rate + '% per month'], ['Processing fee', l.fee + '%'], ['Max tenor', l.tenor + ' days'], ['Valid from', fd(l.validFrom)], ['Valid till', on ? fd(l.validTo) : '—'], ['Sanction reference', esc(l.sanctionRef)], ['Relationship contact', esc(l.contact)]], 'c3')}
    ${on ? `<div style="margin-top:14px">${bar(used, l.limit)}<div class="mut sm" style="margin-top:4px">${pct(used, l.limit)}% utilised</div></div>` : ''}
    <h3 style="margin:24px 0 10px;font-size:15px">Financing through this lender</h3>
    ${reqs.length ? `<div class="tw"><table><thead><tr><th>Request</th><th>Supplier</th><th class="num">Amount</th><th>Status</th></tr></thead><tbody>${reqs.map(r => `<tr class="click" data-act="ov" data-t="request" data-id="${r.id}"><td class="b">${r.id}</td><td>${esc(getSupplier(r.vendorId).tradeName)}</td><td class="num">${INR(r.gross)}</td><td>${badge(r.status)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="mut">No financing routed to this lender yet.</div>'}
    <h3 style="margin:24px 0 12px;font-size:15px">History</h3><ul class="tl">${l.history.map(h => `<li>${esc(h.text)}<small>${fdt(h.at)}</small></li>`).join('')}</ul>
    ${!on && programme().approval !== 'Pending' ? `<div class="mf"><button class="btn sm" data-act="advLender" data-id="${l.id}">Demo: lender completes its process and goes live</button></div>` : ''}</div>` };
};
const p0 = () => programme();
Object.assign(ACT, {
  advLender: el => { const r = makeLenderLive(el.dataset.id); render(); if (r.ok) popLive(r.first ? 'Financing is now live!' : r.name + ' is now live', r.first ? r.name + ' has completed its process. Suppliers can now request financing.' : 'Its limit is now available for finance requests.'); },
});
FORMS.advLender = null;

/* ---------------------------------------------------------------- Suppliers */
const MODE = { admin: 'Added by admin', invite: 'Onboarding link', self: 'Self-onboarded' };
PAGES.admin.suppliers = () => {
  if (S.arg) return supplierPage(getSupplier(S.arg));
  const tab = S.tab || 'all', all = db.suppliers;
  const f = { all, active: all.filter(s => s.status === 'Active'), pending: all.filter(s => ['Invited', 'Under review'].includes(s.status)) };
  const CNT = supCounts(), LIM = S.supMore ? 1e9 : 25;
  const tb = (k, l) => `<button class="tab ${tab === k ? 'on' : ''}" data-act="nav" data-route="suppliers" data-tab="${k}">${l}<span class="n">${CNT[k]}</span></button>`;
  const row = s => `<tr class="click" data-act="nav" data-route="suppliers" data-arg="${s.id}"><td><div class="b">${esc(s.legalName)}</div><div class="t2">${esc(s.email)}</div></td><td>${s.pan || '<span class="mut">—</span>'}<div class="t2">${s.gstin || ''}</div></td><td>${MODE[s.mode]}</td><td>${badge(s.status)}</td>
    <td class="num">${cr(s.limit)}</td><td style="min-width:120px">${s.status === 'Active' ? bar(supplierUsed(s.id), s.limit) + `<div class="t2">${cr(supplierUsed(s.id))} used</div>` : '<span class="mut">—</span>'}</td></tr>`;
  return `<div class="page"><div class="ph"><div><h1>Avail Financing</h1><div class="sub">Suppliers who can request financing on their invoices.</div></div><div class="acts"><button class="btn pri" data-act="ov" data-t="addSupplier">${ic('plus')} Add supplier</button></div></div>${availTabs('suppliers')}
    <div class="kpis" style="grid-template-columns:repeat(4,1fr)"><div class="kpi"><small>Suppliers onboarded</small><b>${CNT.all}</b></div><div class="kpi"><small>Active suppliers</small><b>${CNT.active}</b></div><div class="kpi"><small>Pending onboarding</small><b>${CNT.pending}</b></div><div class="kpi"><small>Financed to date</small><b>${cr(db.requests.filter(r => r.status === 'Funded' || r.status === 'Settled').reduce((a, r) => a + r.gross, 0))}</b></div></div>
    ${top10Block()}
    <div class="sect-h" style="margin-top:26px">All suppliers <span class="mut sm">open one for its details, limit and invoices</span></div>
    <div class="tabs" style="gap:14px">${tb('all', 'All suppliers')}${tb('active', 'Active')}${tb('pending', 'Pending onboarding')}</div>
    <div class="tw"><table><thead><tr><th>Supplier</th><th>PAN / GSTIN</th><th>Onboarding</th><th>Status</th><th class="num">Financing limit</th><th>Utilisation</th></tr></thead><tbody>${f[tab].slice(0, LIM).map(row).join('') || `<tr><td colspan="6" class="empty">No suppliers here yet</td></tr>`}</tbody></table></div><div class="mut sm" style="margin-top:10px;display:flex;align-items:center;gap:12px">Showing ${Math.min(LIM, f[tab].length)} of ${f[tab].length} suppliers${f[tab].length > LIM ? '<button class="btn sm" data-act="supMore">Show all</button>' : ''}</div></div>`;
};
const inviteLink = s => `https://vendor.zaggle.in/onboard/${s.invite.token}`;
ACT.openVendor = el => { S.vendorId = el.dataset.id; S.ov = null; go('vendor', 'home'); render(); };

function supplierPage(s) {
  if (!s) return `<div class="page"><div class="empty">Supplier not found</div></div>`;
  const used = supplierUsed(s.id), reqs = db.requests.filter(r => r.vendorId === s.id), invs = db.invoices.filter(i => i.vendorId === s.id);
  const elig = invs.filter(i => eligibility(i).ok);
  let acts = '';
  if (s.status === 'Under review') acts = `<button class="btn" data-act="ov" data-t="supLimit" data-id="${s.id}">${ic('pen')} Edit limit</button><button class="btn bad" data-act="supReject" data-id="${s.id}">Reject</button><button class="btn pri" data-act="supApprove" data-id="${s.id}">${ic('check')} Approve for financing</button>`;
  if (s.status === 'Invited') acts = `<button class="btn" data-act="copy" data-v="${inviteLink(s)}">${ic('copy')} Copy link</button><button class="btn" data-act="resend" data-id="${s.id}">${ic('mail')} Resend</button><button class="btn pri" data-act="openVendor" data-id="${s.id}">Open as the supplier</button>`;
  if (s.status === 'Active') acts = `<button class="btn" data-act="ov" data-t="supLimit" data-id="${s.id}">${ic('pen')} Edit limit</button>`;
  const pend = s.status === 'Active' ? '' : 'p';
  const chk = (ok, label) => `<div class="check"><span class="d ${ok ? '' : 'p'}">${ic(ok ? 'check' : 'info')}</span><span>${label}</span><span class="mut sm" style="margin-left:auto">${ok ? 'Verified' : s.status === 'Invited' ? 'Awaiting supplier' : s.status === 'Rejected' ? 'Not verified' : 'Pending review'}</span></div>`;
  const ok = s.status === 'Active';
  return `<div class="page"><div class="crumb"><a data-act="nav" data-route="suppliers">Suppliers</a> / ${esc(s.legalName)}</div>
    <div class="ph"><div><h1>${esc(s.legalName)}</h1><div class="sub">${s.id} · ${MODE[s.mode]} ${badge(s.status)}</div></div><div class="acts">${acts}</div></div>
    ${s.status === 'Under review' ? note('The supplier submitted their details on ' + fdt(s.submittedAt) + '. Review them and approve to enable financing.', 'warn') : ''}
    ${s.status === 'Invited' ? note(`Waiting for the supplier to open the link and fill in their details. Link valid till ${fd(s.invite.expiresAt)}${s.invite.opened ? '' : ' · not opened yet'}.`) : ''}
    ${s.status === 'Rejected' ? note('Rejected: ' + esc(s.rejectNote), 'bad') : ''}
    <div class="kpis" style="grid-template-columns:repeat(4,1fr)"><div class="kpi"><small>Financing limit</small><b>${cr(s.limit)}</b></div><div class="kpi"><small>Utilised</small><b>${cr(used)}</b><div class="s">${pct(used, s.limit)}% of limit</div></div>
      <div class="kpi"><small>Available</small><b>${ok ? cr(s.limit - used) : '—'}</b></div><div class="kpi"><small>Invoices eligible now</small><b>${elig.length}</b><div class="s">${INR(elig.reduce((a, i) => a + i.amount, 0))}</div></div></div>
    <div class="cols"><div><div class="card"><h3>Business &amp; contact</h3>${kv([['Legal name', esc(s.legalName)], ['Trade name', esc(s.tradeName)], ['PAN', s.pan], ['GSTIN', s.gstin], ['Constitution', esc(s.constitution)], ['Date of incorporation', s.doi ? fd(s.doi) : ''], ['Industry', esc(s.industry)], ['MSME / Udyam', s.msme === 'Yes' ? 'Yes · ' + esc(s.udyam) : 'No'], ['Registered address', esc(s.address)], ['Supplier master ID', esc(s.masterId)]])}
        <div class="sech">Authorised contact</div>${kv([['Name', esc(s.contactName)], ['Email', esc(s.email)], ['Mobile', s.phone]], 'c3')}
        <div class="sech">Financials <span class="mut sm" style="font-weight:500">₹ lakhs, optional</span></div>${finTable(s)}</div>
      <div class="card" style="margin-top:20px"><h3>Bank account</h3>${kv([['Account holder', esc(s.bank.holder)], ['Bank', esc(s.bank.bankName)], ['Account number', mask(s.bank.account)], ['IFSC', s.bank.ifsc]])}</div>
      <div class="card" style="margin-top:20px"><h3>Finance requests</h3>${reqs.length ? `<div class="tw" style="border:0"><table><tbody>${reqs.map(r => `<tr class="click" data-act="ov" data-t="request" data-id="${r.id}"><td class="b">${r.id}</td><td>${r.lines.length} invoice(s)</td><td class="num">${INR(r.gross)}</td><td>${badge(r.status)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="mut">No requests yet.</div>'}</div></div>
    <div><div class="card"><h3>Checks</h3>${chk(ok, 'PAN verified')}${chk(ok, 'GSTIN active and matches PAN')}${chk(ok, 'Bank account verified')}${chk(!!s.consentAt, 'Data-sharing consent')}${chk(!!s.consentAt, 'Financing participation declaration')}
      <div class="mut sm" style="margin-top:10px">${s.consent ? esc(s.consent.by) + ' · ' + fdt(s.consent.at) + '<br>' + s.consent.data + ' · ' + s.consent.terms : ''}</div></div>
      <div class="card" style="margin-top:20px"><h3>Onboarding</h3>${kv([['Mode', MODE[s.mode]], ['Created', fdt(s.createdAt)], ['Approved', fdt(s.approvedAt)], ['Invitation', s.invite ? `Sent ${fd(s.invite.sentAt)}, valid till ${fd(s.invite.expiresAt)}` : '—']], 'c1')}</div></div></div></div>`;
}
OV.supLimit = o => { const s = getSupplier(o.id); return { kind: 'center', html: `<div class="modal"><form data-form="supLimit" data-id="${s.id}">${mhead('Edit financing limit', esc(s.legalName))}<div class="fg">${fld('Financing limit (₹)', 'limit', { type: 'number', val: s.limit, req: true, full: true, hint: `Currently in use: ${INR(supplierUsed(s.id))}` })}</div><div class="mf"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn pri">Save</button></div></form></div>` }; };
FORMS.supLimit = (_, form) => { const r = setSupplierLimit(form.dataset.id, readForm(form).limit); if (r.error) return showErrors(form, { limit: r.error }); toast('Limit updated'); closeOv(); };
OV.supReject = o => ({ kind: 'center', html: `<div class="modal"><form data-form="supReject" data-id="${o.id}">${mhead('Reject supplier')}${fld('Reason', 'note', { area: true, full: true, req: true })}<div class="mf"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn bad">Reject</button></div></form></div>` });
FORMS.supReject = (_, form) => { const f = readForm(form); if (!f.note) return showErrors(form, { note: 'Please give a reason' }); reviewSupplier(form.dataset.id, false, f.note); toast('Supplier rejected'); closeOv(); };
Object.assign(ACT, {
  supApprove: el => { reviewSupplier(el.dataset.id, true); toast('Supplier approved — financing enabled'); render(); },
  supReject: el => openOv({ t: 'supReject', id: el.dataset.id }),
  resend: el => { resendInvite(el.dataset.id); toast('Onboarding link re-sent'); render(); },
});

/* ---------------------------------------------------------------- Invoices */
PAGES.admin.invoices = () => {
  const F = S.f, live = progStatus() === 'Active';
  const all = db.invoices.map(i => ({ i, e: eligibility(i) }));
  const cnt = { all: all.length, eligible: all.filter(x => x.e.state === 'eligible').length, financed: all.filter(x => x.e.state === 'financed').length, blocked: all.filter(x => x.e.state === 'blocked').length };
  let rows = all.filter(x => F.chip === 'all' || x.e.state === F.chip).filter(x => !F.sup || x.i.vendorId === F.sup)
    .filter(x => !F.q || (x.i.number + x.i.id + x.i.po).toLowerCase().includes(F.q.toLowerCase()));
  const chip = (k, l) => `<button class="chip ${F.chip === k ? 'on' : ''}" data-act="chip" data-k="${k}">${l} · ${cnt[k]}</button>`;
  const row = ({ i, e }) => {
    const s = getSupplier(i.vendorId), d = daysTo(i.due);
    const st = e.state === 'eligible' ? badge('Eligible', 'ok') : e.state === 'financed' ? `<a data-act="ov" data-t="request" data-id="${i.financedBy}">${badge(e.reason)}</a>` : `<span class="mut sm">${esc(e.reason)}</span>`;
    return `<tr><td><input type="checkbox" data-act="toggle" data-id="${i.id}" ${S.sel.has(i.id) ? 'checked' : ''} ${e.ok ? '' : 'disabled'} title="${e.ok ? '' : esc(e.reason)}"></td>
      <td><div class="b">${esc(i.number)}</div><div class="t2">${i.id}</div></td><td>${esc(s.tradeName)}</td><td>${esc(i.po)}<div class="t2">${i.grn}</div></td><td>${fd(i.date)}</td>
      <td>${fd(i.due)}<div class="t2">${dueText(i.due)}</div></td><td class="num b">${INR(i.amount)}</td><td>${st}</td></tr>`;
  };
  const sel = [...S.sel].map(getInvoice), tot = sel.reduce((a, i) => a + i.amount, 0);
  return `<div class="page"><div class="ph"><div><h1>Invoice Financing</h1><div class="sub">Select invoices of a supplier and request financing for them in one go.</div></div></div>${finTabs('invoices')}
    ${live ? '' : note('Financing is not live yet, so no invoice can be financed. Enable financing and wait for a lender to go live.', 'warn')}
    <div class="toolbar"><div class="chips">${chip('all', 'All')}${chip('eligible', 'Eligible')}${chip('financed', 'In financing')}${chip('blocked', 'Not eligible')}</div><span style="flex:1"></span>
      <select class="sel" data-act="supFilter"><option value="">All suppliers</option>${db.suppliers.filter(s => s.status === 'Active').map(s => `<option value="${s.id}" ${F.sup === s.id ? 'selected' : ''}>${esc(s.tradeName)}</option>`).join('')}</select>
      <input class="in" placeholder="Search invoice or PO number" value="${esc(F.q)}" data-live="search"></div>
    <div class="tw"><table><thead><tr><th style="width:40px"></th><th>Invoice</th><th>Supplier</th><th>PO / GRN</th><th>Invoice date</th><th>Due date</th><th class="num">Amount</th><th>Financing</th></tr></thead><tbody>${rows.map(row).join('') || '<tr><td colspan="8" class="empty">No invoices match</td></tr>'}</tbody></table></div>
    ${sel.length ? `<div class="selbar"><b>${sel.length} invoice${sel.length > 1 ? 's' : ''} selected</b><span>${INR(tot)} · ${esc(getSupplier(sel[0].vendorId).tradeName)}</span><button class="btn" data-act="clearSel">Clear</button><button class="btn pri" data-act="startQuote">${ic('bolt')} Request financing</button></div>` : ''}</div>`;
};
Object.assign(ACT, {
  chip: el => { S.f.chip = el.dataset.k; render(); }, supFilter: el => { S.f.sup = el.value; render(); },
  search: el => { S.f.q = el.value; const pos = el.selectionStart; render(); const n = document.querySelector('[data-live="search"]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } },
});

/* ---------------------------------------------------------------- Requests */
const REQ_TABS = { pending: ['Pending approval'], progress: ['Approved', 'In progress', 'Funded'], completed: ['Settled'], rejected: ['Declined', 'Cancelled'] };
PAGES.admin.requests = () => {
  const tab = REQ_TABS[S.tab] ? S.tab : 'pending';
  const list = k => db.requests.filter(r => REQ_TABS[k].includes(r.status));
  const tb = (k, l) => `<button class="tab ${tab === k ? 'on' : ''}" data-act="nav" data-route="requests" data-tab="${k}">${l}<span class="n">${list(k).length}</span></button>`;
  const row = r => `<tr class="click" data-act="ov" data-t="request" data-id="${r.id}"><td><div class="b">${INR(r.gross)}</div><div class="t2">${r.lines.length} invoice(s) · ${r.raisedBy === 'Vendor' ? 'by supplier' : 'by admin'}</div></td><td class="b">${r.id}</td>
    <td>${esc(getSupplier(r.vendorId).tradeName)}</td><td>${esc(lenderName(r.lenderId))}</td><td>${r.rate}% / mo</td><td class="num b">${INR(r.net)}</td><td>${fd(r.createdAt)}</td><td>${badge(r.status)}</td></tr>`;
  return `<div class="page"><div class="ph"><div><h1>Invoice Financing</h1><div class="sub">Finance requests from suppliers and from your team.</div></div></div>${finTabs('requests')}
    <div class="tabs" style="gap:14px">${tb('pending', 'Pending')}${tb('progress', 'In progress')}${tb('completed', 'Completed')}${tb('rejected', 'Rejected')}</div>
    <div class="tw"><table><thead><tr><th>Request</th><th>Request ID</th><th>Supplier</th><th>Lender</th><th>Interest rate</th><th class="num">Net payable</th><th>Created</th><th>Status</th></tr></thead><tbody>${list(tab).map(row).join('') || '<tr><td colspan="8" class="empty">Nothing here</td></tr>'}</tbody></table></div></div>`;
};

function finTable(s) {
  const f = s.fin || blankFin(), v = x => x == null || x === '' ? '—' : Number(x).toLocaleString('en-IN');
  return `<div class="tw" style="margin-top:6px"><table><thead><tr><th></th>${FY.map(y => `<th class="num">${FY_LABEL[y]}</th>`).join('')}</tr></thead><tbody>${[['Purchases from anchor', 'purch'], ['Turnover', 'turn'], ['PAT', 'pat']].map(([l, g]) => `<tr><td>${l}</td>${FY.map(y => `<td class="num">${v(f[g][y])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
