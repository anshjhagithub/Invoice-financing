/* =====================================================================
   ui.js — state, router, shared widgets, shared overlays (request detail, early-payment quote)
   ===================================================================== */
'use strict';
const S = { portal: 'admin', vendorId: null, route: 'programme', arg: null, tab: null, sel: new Set(), ov: null, f: { q: '', sup: '', chip: 'all' } };
const PAGES = { admin: {}, vendor: {} }, OV = {}, ACT = {}, FORMS = {};
const $ = s => document.querySelector(s);

const ICONS = {
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>', layers: '<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.5 3-6 6.5-6s6.5 2.5 6.5 6"/><path d="M16 4.5a3.5 3.5 0 010 7M18 14c2 .8 3.5 2.8 3.5 6"/>',
  file: '<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>', bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>', check: '<path d="M5 12l5 5 9-10"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', link: '<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  bank: '<path d="M3 10l9-6 9 6M5 10v8M9 10v8M15 10v8M19 10v8M3 20h18"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>', shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  up: '<path d="M6 15l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>', search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>', out: '<path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9"/>',
  pulse: '<path d="M3 12h4l3-8 4 16 3-8h4"/>', lock: '<rect x="6" y="11" width="12" height="9" rx="2"/><path d="M9 11V8a3 3 0 016 0v3"/>', card: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 012-2h9"/>', pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', doc: '<path d="M7 3h10v18H7z"/><path d="M10 8h4M10 12h4M10 16h2"/>',
};
const ic = n => `<svg class="i" viewBox="0 0 24 24">${ICONS[n] || ''}</svg>`;

/* ---------- formatting ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const INR = n => '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(+n) ? 0 : 2, maximumFractionDigits: 2 });
const cr = n => n >= 1e7 ? '₹' + (n / 1e7).toFixed(2).replace(/\.?0+$/, '') + ' Cr' : n >= 1e5 ? '₹' + (n / 1e5).toFixed(2).replace(/\.?0+$/, '') + ' L' : INR(n);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fd = iso => { if (!iso) return '—'; const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number); return `${String(d).padStart(2, '0')} ${MON[m - 1]} ${y}`; };
const fdt = iso => { if (!iso) return '—'; const d = new Date(iso); let h = d.getHours(); const ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12; return `${fd(isoOf(d))}, ${h}:${String(d.getMinutes()).padStart(2, '0')} ${ap}`; };
const pct = (a, b) => b > 0 ? Math.min(100, Math.round(a / b * 100)) : 0;
const dueText = d => { const n = daysTo(d); return n < 0 ? `${-n}d overdue` : n === 0 ? 'Due today' : `in ${n} days`; };
const TONE = { Active: 'ok', Live: 'ok', Funded: 'ok', Settled: 'ok', Eligible: 'ok', Approved: 'info', Invited: 'info', 'In progress': 'warn', 'Pending approval': 'warn', 'Under review': 'warn', 'In review': 'warn', 'Action needed': 'bad', Declined: 'bad', Rejected: 'bad', Cancelled: 'mute', Draft: 'mute', 'Not set up': 'mute' };
const badge = (t, tone) => `<span class="badge ${tone || TONE[t] || 'mute'}">${esc(t)}</span>`;
const liveBadge = t => `<span class="badge ok live"><i class="orb"></i>${esc(t || 'Live')}</span>`;
const bar = (a, b) => `<div class="bar"><i style="width:${pct(a, b)}%"></i></div>`;
const kv = (pairs, cls) => `<div class="kv ${cls || ''}">${pairs.map(([k, v]) => `<div><small>${esc(k)}</small><b>${v == null || v === '' ? '—' : v}</b></div>`).join('')}</div>`;
const note = (msg, tone) => `<div class="note ${tone || ''}">${ic(tone === 'ok' ? 'check' : 'info')}<div>${msg}</div></div>`;
const mask = a => a ? '•'.repeat(Math.max(a.length - 4, 0)) + a.slice(-4) : '—';

/* ---------- form helpers ---------- */
function fld(label, name, o) {
  o = o || {}; const v = o.val ?? '';
  const ctl = o.opts ? `<select class="sel" name="${name}" ${o.act ? `data-act="${o.act}"` : ''}>${o.blank ? `<option value="">${esc(o.blank)}</option>` : ''}${o.opts.map(x => { const [val, lab] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(val)}" ${val === v ? 'selected' : ''}>${esc(lab)}</option>`; }).join('')}</select>`
    : o.area ? `<textarea name="${name}" placeholder="${esc(o.ph || '')}">${esc(v)}</textarea>`
      : `<input class="in" name="${name}" type="${o.type || 'text'}" value="${esc(v)}" placeholder="${esc(o.ph || '')}" ${o.up ? 'style="text-transform:uppercase"' : ''} ${o.max ? `maxlength="${o.max}"` : ''} ${o.dis ? 'readonly' : ''} ${o.min != null ? `min="${o.min}"` : ''}>`;
  return `<div class="fld ${o.full ? 'full' : ''}" data-f="${name}"><label>${esc(label)}${o.req ? ' <i>*</i>' : ''}</label>${ctl}${o.hint ? `<div class="hint">${esc(o.hint)}</div>` : ''}<div class="em" data-err="${name}"></div></div>`;
}
function readForm(form) {
  const o = {}; new FormData(form).forEach((v, k) => { o[k] = typeof v === 'string' ? v.trim() : v; });
  form.querySelectorAll('input[type=checkbox]').forEach(c => { o[c.name] = c.checked; });
  return o;
}
function showErrors(form, errs) {
  form.querySelectorAll('.em').forEach(e => { e.textContent = ''; }); form.querySelectorAll('.fld.err').forEach(e => e.classList.remove('err'));
  let first = null;
  Object.keys(errs).forEach(k => {
    const e = form.querySelector(`[data-err="${k}"]`); if (!e) return;
    e.textContent = errs[k]; const box = e.closest('.fld') || e.previousElementSibling || e;
    box.classList.add('err'); first = first || box;
  });
  if (first && first.scrollIntoView) first.scrollIntoView({ block: 'center', behavior: 'smooth' });
  else if (!first) toast(Object.values(errs)[0]);
}
/* green celebration pop-up — used when financing / a lender goes live */
function popLive(title, text) {
  const d = document.createElement('div'); d.className = 'pop';
  d.innerHTML = `<div class="pop-c"><div class="pop-ic">${ic('check')}</div><h2>${esc(title)}</h2><p>${esc(text)}</p><button class="btn pri">Great</button></div>`;
  const close = () => d.remove(); d.addEventListener('click', e => { if (e.target === d || e.target.closest('button')) close(); }); document.body.appendChild(d); setTimeout(close, 6000);
}
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2800); }

/* ---------- router ---------- */
function go(portal, route, arg, tab) { location.hash = ['', portal, route, arg || '', tab || ''].join('/').replace(/\/+$/, ''); }
function parseHash() {
  const p = location.hash.replace(/^#\/?/, '').split('/');
  S.portal = p[0] === 'vendor' ? 'vendor' : 'admin';
  S.route = p[1] || (S.portal === 'vendor' ? 'home' : 'programme'); S.arg = p[2] || null; S.tab = p[3] || null; S.ov = null;
  if (S.portal === 'vendor' && !S.vendorId) S.vendorId = (db.suppliers.find(s => s.status === 'Active') || db.suppliers[0]).id;
}
function render() {
  const keep = $('.scroll') ? $('.scroll').scrollTop : 0;
  document.body.className = S.portal === 'vendor' ? 't-vendor' : 't-admin';
  let html;
  try { html = protoBar() + (S.portal === 'vendor' ? vendorShell() : adminShell()) + (S.ov ? overlayHtml() : ''); }
  catch (err) {                                                    // never leave a blank page: show what failed and a way out
    console.error(err); S.ov = null;
    html = `<div style="max-width:560px;margin:80px auto;padding:0 20px"><h2 style="margin-bottom:8px">Something went wrong on this screen</h2><p class="mut" style="margin-bottom:14px">${esc(err.message)}</p>
      <button class="btn pri" data-act="reset">Reset demo data</button> <button class="btn" data-act="portal" data-p="${S.portal === 'vendor' ? 'admin' : 'vendor'}">Switch portal</button></div>`;
  }
  $('#app').innerHTML = html;
  if ($('.scroll')) $('.scroll').scrollTop = keep;
}
function protoBar() {
  return `<div id="proto"><b>Zaggle · Invoice Financing</b><span>Prototype — view as</span>
    <div class="seg"><button data-act="portal" data-p="admin" class="${S.portal === 'admin' ? 'on' : ''}">Corporate admin</button><button data-act="portal" data-p="vendor" class="${S.portal === 'vendor' ? 'on' : ''}">Vendor portal</button></div>
    ${S.portal === 'vendor' ? `<select data-act="vendorSel">${db.suppliers.map(s => `<option value="${s.id}" ${s.id === S.vendorId ? 'selected' : ''}>${esc(s.tradeName || s.legalName)} · ${s.status}</option>`).join('')}${masterNotOnboarded().map(m => `<option value="${m.id}" ${m.id === S.vendorId ? 'selected' : ''}>${esc(m.tradeName)} · not enabled</option>`).join('')}</select>` : ''}
    <span class="sp"></span><button class="lnk" data-act="reset">Reset demo data</button><button class="lnk" data-act="resetEmpty">Reset with financing not enabled</button></div>`;
}

/* ---------- overlays ---------- */
function openOv(o) { S.ov = o; render(); }
function closeOv() { S.ov = null; render(); }
function overlayHtml() {
  const o = OV[S.ov.t](S.ov);
  return `<div class="ov ${o.kind}" data-act="bg">${o.html}</div>`;
}
const mhead = (title, sub) => `<div class="mh"><div><h2>${title}</h2>${sub ? `<div class="sub">${sub}</div>` : ''}</div><button class="x" data-act="close" aria-label="Close">×</button></div>`;

/* ---------- request detail (shared by both portals) ---------- */
function reqSteps(r) {
  const ok = ['Requested', 'Approved', 'In progress', 'Funded', 'Settled'];
  if (r.status === 'Declined' || r.status === 'Cancelled') return `<div class="steps"><div class="stp done">Requested</div><div class="stp bad">${r.status}</div></div>`;
  const cur = { 'Pending approval': 0, Approved: 1, 'In progress': 2, Funded: 3, Settled: 4 }[r.status];
  return `<div class="steps">${ok.map((s, i) => `<div class="stp ${i < cur || (i === cur && cur === 4) ? 'done' : i === cur ? 'cur' : ''}">${s}</div>`).join('')}</div>`;
}
function calcTable(r) {
  return `<div class="tw" style="margin-top:12px"><table><thead><tr><th>Invoice</th><th>Due</th><th class="num">Amount</th><th class="num">Days</th><th class="num">Interest</th><th class="num">You receive</th></tr></thead><tbody>
    ${r.lines.map(l => `<tr><td class="b">${esc(l.number)}</td><td>${fd(l.due)}</td><td class="num">${INR(l.amount)}</td><td class="num">${l.days}</td><td class="num">${INR(l.discount)}</td><td class="num b">${INR(l.net)}</td></tr>`).join('')}</tbody></table></div>
    <div class="sumbox"><div class="sumrow"><span>Invoice total</span><b>${INR(r.gross)}</b></div><div class="sumrow"><span>Interest @ ${r.rate}% per month</span><b>− ${INR(r.discount)}</b></div>
    <div class="sumrow"><span>Processing fee</span><b>− ${INR(r.fee)}</b></div><div class="sumrow tot"><span>Net amount to supplier</span><span>${INR(r.net)}</span></div></div>`;
}
OV.request = o => {
  const r = getRequest(o.id), s = getSupplier(r.vendorId), l = getLender(r.lenderId), admin = S.portal === 'admin';
  let top = '';
  if (admin && r.status === 'Pending approval') top = `<div class="banner"><div><b>Finance request at ${r.rate}% interest per month</b><div class="mut sm">${r.lines.length} invoice(s) · ${INR(r.gross)} · routed to ${esc(l ? l.name : '—')}</div></div><div class="acts"><button class="ok" data-act="approve" data-id="${r.id}">Approve</button><button class="no" data-act="ov" data-t="decline" data-id="${r.id}">Decline</button></div></div>`;
  if (r.status === 'Declined') top = note('Declined: ' + esc(r.declineReason), 'bad');
  if (r.status === 'Approved') top = note(admin ? 'Approved. The lender will start processing the payment next.' : 'Approved by your buyer. The lender will start processing the payment.', 'ok');
  if (r.status === 'In progress') top = note(admin ? 'In progress. The lender is processing the payment to the supplier.' : 'The lender is processing your payment. Funds follow shortly.', 'ok');
  if (r.status === 'Funded') top = note(`Paid to the supplier’s bank account on ${fdt(r.fundedAt)} · ${r.utr}. The buyer repays the lender on the invoice due date.`, 'ok');
  const demo = admin && r.status === 'Approved' ? `<button class="btn sm" data-act="proc" data-id="${r.id}">Demo: lender starts processing</button>` : admin && r.status === 'In progress' ? `<button class="btn sm" data-act="fund" data-id="${r.id}">Demo: lender releases funds</button>` : admin && r.status === 'Funded' ? `<button class="btn sm" data-act="settle" data-id="${r.id}">Demo: buyer repays on due date</button>` : '';
  const cancel = !admin && r.status === 'Pending approval' ? `<button class="btn bad" data-act="cancelReq" data-id="${r.id}">Cancel finance request</button>` : '';
  const html = `${mhead(r.id, `Raised ${fdt(r.createdAt)} by ${r.raisedBy === 'Vendor' ? 'supplier' : 'corporate admin'}`)}
    <div style="margin:-6px 0 14px">${badge(r.status)}</div>${top}
    <div class="card" style="margin-bottom:16px">${reqSteps(r)}</div>
    ${kv([['Supplier', esc(s.legalName)], ['Lender', esc(l ? l.name : '—')], ['Interest rate', r.rate + '% per month'], ['Invoices', r.lines.length]], 'c3')}
    ${calcTable(r)}
    <h3 style="margin:24px 0 12px;font-size:15px">Timeline</h3><ul class="tl">${r.timeline.slice().reverse().map(t => `<li>${esc(t.text)}<small>${fdt(t.at)}</small></li>`).join('')}</ul>
    ${demo || cancel ? `<div class="mf split">${demo}${cancel}</div>` : ''}`;
  return { kind: admin ? 'right' : 'center', html: admin ? `<div class="drawer">${html}</div>` : `<div class="modal wide">${html}</div>` };
};
OV.decline = o => ({ kind: 'center', html: `<div class="modal"><form data-form="decline" data-id="${o.id}">${mhead('Decline finance request', o.id)}${fld('Reason (shown to the supplier)', 'reason', { area: true, req: true, full: true, ph: 'e.g. Invoice under dispute' })}<div class="mf"><button type="button" class="btn" data-act="ov" data-t="request" data-id="${o.id}">Back</button><button class="btn bad">Decline finance request</button></div></form></div>` });
FORMS.decline = (f, form, el) => { const r = readForm(form); if (!r.reason) return showErrors(form, { reason: 'Please give a reason' }); declineRequest(el.dataset.id, r.reason); toast('Finance request declined'); openOv({ t: 'request', id: el.dataset.id }); };

/* ---------- early-payment quote (multi-invoice) ---------- */
OV.quote = o => {
  const q = quote(o.ids), s = q.vendorId && getSupplier(q.vendorId), admin = S.portal === 'admin';
  const rows = q.lines.map(l => `<tr><td class="b">${esc(l.number)}</td><td>${fd(l.due)}</td><td class="num">${INR(l.amount)}</td><td class="num">${l.days}</td><td class="num">${INR(l.discount)}</td><td class="num b">${INR(l.net)}</td></tr>`).join('');
  const consent = admin ? `I confirm ${esc(s ? s.legalName : 'the supplier')} has agreed to receive finance on these invoices at the quoted rate.` : 'I agree to the financing terms and authorise payment of the net amount to my verified bank account. The invoices will be repaid by the buyer on the due date.';
  return { kind: 'center', html: `<div class="modal wide"><form data-form="quote">${mhead('Request financing', `${q.lines.length} invoice${q.lines.length > 1 ? 's' : ''} selected${s ? ' · ' + esc(s.tradeName) : ''}`)}
    ${q.errors.length ? `<div class="note bad">${ic('info')}<div>${q.errors.map(esc).join('<br>')}</div></div>` : ''}
    <div class="tw"><table><thead><tr><th>Invoice</th><th>Due</th><th class="num">Amount</th><th class="num">Days to due</th><th class="num">Interest</th><th class="num">You receive</th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="sumbox"><div class="sumrow"><span>Invoice total</span><b>${INR(q.gross)}</b></div><div class="sumrow"><span>Interest @ ${q.rate}% per month</span><b>− ${INR(q.discount)}</b></div>
    <div class="sumrow"><span>Processing fee (${q.feePct}%)</span><b>− ${INR(q.fee)}</b></div><div class="sumrow tot"><span>Net amount paid to supplier</span><span>${INR(q.net)}</span></div></div>
    ${q.lender ? `<p class="mut sm" style="margin-top:10px">Funded by <b>${esc(q.lender.name)}</b> · repaid by the buyer on each invoice’s due date.</p>` : ''}
    <label class="chk" style="margin-top:16px"><input type="checkbox" name="consent"><span>${consent}</span></label><div class="em" data-err="consent" style="color:var(--bad);font-size:12px;margin-top:3px"></div>
    <div class="mf"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn pri" ${q.errors.length ? 'disabled' : ''}>${ic('bolt')} Submit request</button></div></form></div>` };
};
FORMS.quote = (f, form) => {
  const r = readForm(form); if (!r.consent) return showErrors(form, { consent: 'Please confirm to continue' });
  const res = createRequest([...S.sel], S.portal === 'vendor' ? 'Vendor' : 'Corporate admin');
  if (res.error) return toast(res.error);
  S.sel.clear(); S.ov = null; toast(`Request ${res.request.id} submitted for approval`);
  if (S.portal === 'vendor') go('vendor', 'financing', null, 'pending'); else go('admin', 'requests', null, 'pending');
  render();
};

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el || el.tagName === 'SELECT' || el.tagName === 'FORM') return;
  const fn = ACT[el.dataset.act]; if (fn) fn(el, e);
});
document.addEventListener('change', e => { const el = e.target; if (el.tagName === 'SELECT' && el.dataset.act && ACT[el.dataset.act]) ACT[el.dataset.act](el, e); });
document.addEventListener('input', e => { const el = e.target; if (el.dataset && el.dataset.live && ACT[el.dataset.live]) ACT[el.dataset.live](el, e); });
document.addEventListener('submit', e => { const form = e.target.closest('form[data-form]'); if (!form) return; e.preventDefault(); const fn = FORMS[form.dataset.form]; if (fn) fn(null, form, form); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.ov) closeOv(); });
window.addEventListener('hashchange', () => { parseHash(); render(); const sc = $('.scroll'); if (sc) sc.scrollTop = 0; });

Object.assign(ACT, {
  bg: (el, e) => { if (e.target === el) closeOv(); }, close: closeOv,
  ov: el => openOv({ t: el.dataset.t, id: el.dataset.id, mode: el.dataset.mode }),
  nav: el => go(S.portal, el.dataset.route, el.dataset.arg, el.dataset.tab),
  portal: el => { S.sel.clear(); go(el.dataset.p, el.dataset.p === 'vendor' ? 'home' : 'programme'); if (location.hash === '') render(); },
  vendorSel: el => { S.vendorId = el.value; S.sel.clear(); go('vendor', 'home'); render(); },
  reset: () => { reset(); S.sel.clear(); S.vendorId = null; parseHash(); render(); toast('Demo data reset'); },
  resetEmpty: () => { reset({ noProgramme: true }); S.sel.clear(); S.vendorId = null; go('admin', 'programme'); parseHash(); render(); toast('Reset — financing not enabled'); },
  approve: el => { approveRequest(el.dataset.id); toast('Finance request approved'); render(); },
  proc: el => { processRequest(el.dataset.id); toast('Finance request is in progress'); render(); },
  fund: el => { fundRequest(el.dataset.id); toast('Funds released to the supplier'); render(); },
  settle: el => { settleRequest(el.dataset.id); toast('Finance request settled'); render(); },
  cancelReq: el => { cancelRequest(el.dataset.id); toast('Finance request cancelled'); render(); },
  copy: el => { try { navigator.clipboard.writeText(el.dataset.v); } catch (x) { /* ignore */ } toast('Copied'); },
  toggle: el => {
    const id = el.dataset.id, inv = getInvoice(id);
    if (S.sel.has(id)) S.sel.delete(id);
    else {
      const first = [...S.sel][0];
      if (first && getInvoice(first).vendorId !== inv.vendorId) { toast('Select invoices of one supplier at a time'); return render(); }
      S.sel.add(id);
    }
    render();
  },
  clearSel: () => { S.sel.clear(); render(); },
  startQuote: () => { if (S.sel.size) openOv({ t: 'quote', ids: [...S.sel] }); },
  claim: el => { S.sel = new Set([el.dataset.id]); openOv({ t: 'quote', ids: [el.dataset.id] }); },
});
