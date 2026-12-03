/* =====================================================================
   store.js — data model, seed and business rules for Invoice Financing
   (one client → one programme → many lenders → many suppliers → invoices → requests)
   ===================================================================== */
'use strict';
const KEY = 'zaggle.invfin.v5', DB_VERSION = 5;
const DAY = 864e5;
const r2 = x => Math.round((Number(x) + Number.EPSILON) * 100) / 100;
const isoOf = d => d.toISOString().slice(0, 10);
const today = () => isoOf(new Date());
const addDays = n => isoOf(new Date(Date.now() + n * DAY));
const daysTo = d => Math.round((new Date(d) - new Date(today())) / DAY);
const nowISO = () => new Date().toISOString();

const COMMITTED = ['Pending approval', 'Approved', 'In progress', 'Funded'];

let db = null;

function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* storage unavailable — keep in memory */ } }
/* saved data from an older build must never be able to break the page: anything that does not match today's shape is replaced by a fresh seed */
function validDb(x) {
  try {
    if (!x || x.v !== DB_VERSION || !Array.isArray(x.suppliers) || !Array.isArray(x.invoices) || !Array.isArray(x.requests) || !Array.isArray(x.master) || !x.poOpen) return false;
    if (x.programme && !(x.programme.form && Array.isArray(x.programme.timeline) && Array.isArray(x.programme.lenders) && x.programme.terms && x.programme.approval)) return false;
    return x.invoices.every(i => Array.isArray(i.lines)) && x.suppliers.every(s => s.bank && s.fin);
  } catch (e) { return false; }
}
function load() {
  try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { db = null; }
  if (!validDb(db)) { db = seed(); save(); }
  return db;
}
function reset(opts) { db = seed(opts); save(); return db; }

/* ---------------------------------------------------------------- ids */
function nextId(key, prefix, width, start) {
  db.seq[key] = (db.seq[key] || start) + 1;
  return prefix + String(db.seq[key]).padStart(width, '0');
}
function log(text) { db.activity.unshift({ at: nowISO(), text }); }

/* ---------------------------------------------------------------- programme */
function programme() { return db.programme; }
function lenderUsed(lenderId) {
  return r2(db.requests.filter(q => q.lenderId === lenderId && COMMITTED.includes(q.status)).reduce((s, q) => s + q.gross, 0));
}
function supplierUsed(supId) {
  return r2(db.requests.filter(q => q.vendorId === supId && COMMITTED.includes(q.status)).reduce((s, q) => s + q.gross, 0));
}
const lenderLive = l => l.status === 'Active';
function progStatus() {
  const p = db.programme; if (!p) return 'Not set up';
  if (p.approval === 'Pending') return 'Pending approval';
  if (p.lenders.some(lenderLive)) return 'Active';
  return 'In progress';
}
function progTotals() {
  const p = db.programme; if (!p) return { limit: 0, used: 0, avail: 0 };
  const live = p.lenders.filter(lenderLive);
  const limit = r2(live.reduce((s, l) => s + l.limit, 0));
  const used = r2(live.reduce((s, l) => s + lenderUsed(l.id), 0));
  return { limit, used, avail: r2(limit - used) };
}
/* One validator for the 4-step programme wizard (PGL lead). */
function validateProgramme(f, step) {
  const e = {}, req = (k, m) => { if (!String(f[k] ?? '').trim()) e[k] = m || 'Required'; }, up = k => String(f[k] || '').toUpperCase(), numGt = (k, m) => { if (!(+f[k] > 0)) e[k] = m || 'Enter a number above 0'; };
  if (step === 1) {
    req('anchorName'); req('constitution', 'Select the constitution'); req('industry', 'Select the industry'); req('address'); if (!f.doi) e.doi = 'Required'; else if (f.doi > today()) e.doi = 'Cannot be in the future';
    if (!RX.pan.test(up('pan'))) e.pan = 'Enter a valid PAN'; if (!RX.gstin.test(up('gstin'))) e.gstin = 'Enter a valid 15-character GSTIN'; else if (!e.pan && up('gstin').slice(2, 12) !== up('pan')) e.gstin = 'GSTIN does not match the PAN';
  }
  if (step === 2) {
    numGt('minLimit'); numGt('maxLimit'); if (!e.minLimit && !e.maxLimit && +f.maxLimit < +f.minLimit) e.maxLimit = 'Must be at least the minimum limit';
    numGt('minRoi'); numGt('maxRoi'); if (!e.minRoi && !e.maxRoi && +f.maxRoi < +f.minRoi) e.maxRoi = 'Must be at least the minimum ROI';
    numGt('creditPeriod', 'Enter the credit period in days');
    if (f.ratingAvail === 'Yes') { req('rating', 'Enter the external rating'); req('ratingAgency', 'Select the agency'); if (!f.ratingDate) e.ratingDate = 'Required'; }
    ['cpCount', 'cpAvgLimit'].forEach(k => { if (f[k] !== '' && f[k] != null && !(+f[k] >= 0)) e[k] = 'Enter a number'; });
  }
  if (step === 3) {
    const picked = (f.lenders || []).filter(l => l.on);
    if (!picked.length) e.lenders = 'Select at least one lender'; else if (picked.some(l => !(+l.limit > 0))) e.lenders = 'Enter a proposed limit for every selected lender';
  }
  if (step === 4) {
    req('contactName'); req('vertical'); req('designation'); req('spocName');
    if (!RX.phone.test(f.contactMobile || '')) e.contactMobile = 'Enter a 10-digit mobile number'; if (!RX.email.test(f.contactEmail || '')) e.contactEmail = 'Enter a valid email';
    if (!RX.phone.test(f.spocMobile || '')) e.spocMobile = 'Enter a 10-digit mobile number'; if (!RX.email.test(f.spocEmail || '')) e.spocEmail = 'Enter a valid email';
  }
  return e;
}
function createProgramme(f) {
  if (db.programme) return { error: 'Financing is already enabled for this client.' };
  const picked = (f.lenders || []).filter(l => l.on !== false);
  db.programme = {
    id: 'SCF-0001', createdAt: nowISO(), createdBy: f.contactName || 'Karan Sharma', approval: 'Pending',
    form: { ...f, lenders: undefined }, lenders: [], timeline: [{ at: nowISO(), text: 'Draft created — request ' + f.custRef }, { at: nowISO(), text: 'Submitted for internal approval' }],
    terms: { minInvoice: 10000, minDaysToDue: 7, maxTenor: +f.creditPeriod || 120, threeWay: true, blockPayment: true, requireApproval: true, settlement: 'Buyer pays the lender on invoice due date' },
  };
  picked.forEach(x => addLender(x, true, true));
  log('Financing request submitted for internal approval');
  save(); return { ok: true };
}
function approveProgramme() {
  const p = db.programme; if (!p || p.approval !== 'Pending') return;
  p.approval = 'Approved'; p.approvedBy = 'Neha Kapoor (authorised approver)'; p.approvedAt = nowISO();
  p.lenders.forEach(l => { l.status = 'In progress'; l.history.unshift({ at: nowISO(), text: 'Lead submitted to lender' }); });
  p.timeline.push({ at: nowISO(), text: 'Approved by authorised approver' }, { at: nowISO(), text: `Lead created and sent to ${p.lenders.length} lender(s)` });
  log('Financing approved — leads sent to lenders'); save();
}
function addLender(x, quiet, pending) {
  const p = db.programme;
  if (p.lenders.some(l => l.name === x.name)) return { error: `${x.name} is already added.` };
  const base = LENDER_CATALOG.find(c => c.name === x.name) || {};
  const l = {
    id: nextId('lender', 'LND-', 3, 0), name: x.name, type: base.type || 'Bank', limit: +x.limit, rate: +(x.rate || base.rate || 6), fee: +(x.fee ?? base.fee ?? 0.25),
    tenor: +(x.tenor || (p.terms && p.terms.maxTenor) || 120), validFrom: today(), validTo: addDays(365), status: pending ? 'Awaiting approval' : 'In progress', contact: base.contact || 'Relationship manager',
    sanctionRef: '', history: [{ at: nowISO(), text: pending ? 'Selected as a lender' : 'Lead submitted to lender' }],
  };
  p.lenders.push(l);
  if (!quiet) { log(`Lender ${l.name} added with limit ${l.limit}`); save(); }
  return { ok: true, lender: l };
}
function updateLender(id, f) {
  const l = db.programme.lenders.find(x => x.id === id); if (!l) return { error: 'Lender not found' };
  if (+f.limit < lenderUsed(id)) return { error: 'Limit cannot be lower than the amount already in use.' };
  Object.assign(l, { limit: +f.limit, rate: +f.rate, fee: +f.fee, tenor: +f.tenor });
  l.history.unshift({ at: nowISO(), text: 'Limit / pricing updated' }); log(`${l.name}: limit / pricing updated`); save(); return { ok: true };
}
function removeLender(id) {
  const p = db.programme; const l = p.lenders.find(x => x.id === id);
  if (lenderUsed(id) > 0) return { error: 'This lender has financing in use and cannot be removed.' };
  p.lenders = p.lenders.filter(x => x.id !== id); log(`Lender ${l.name} removed`); save(); return { ok: true };
}
function makeLenderLive(id) {                                   // demo control: the lender completes its process and goes live
  const l = db.programme.lenders.find(x => x.id === id); if (!l || lenderLive(l) || db.programme.approval === 'Pending') return { ok: false };
  const first = !db.programme.lenders.some(lenderLive);
  l.status = 'Active'; l.sanctionRef = 'SAN/' + new Date().getFullYear() + '/' + (1000 + Math.floor(Math.random() * 8999));
  l.history.unshift({ at: nowISO(), text: 'Limit sanctioned — lender is live' });
  if (first) db.programme.timeline.push({ at: nowISO(), text: `${l.name} is live — financing is available to suppliers` });
  log(`${l.name} is live`); save(); return { ok: true, first, name: l.name };
}
function updateTerms(f) {
  Object.assign(db.programme.terms, { minInvoice: +f.minInvoice, minDaysToDue: +f.minDaysToDue, maxTenor: +f.maxTenor }); if (f.threeWay) db.programme.terms.threeWay = f.threeWay === 'Yes';
  log('Financing terms updated'); save(); return { ok: true };
}

/* ---------------------------------------------------------------- suppliers */
const RX = { pan: /^[A-Z]{5}[0-9]{4}[A-Z]$/, gstin: /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, ifsc: /^[A-Z]{4}0[A-Z0-9]{6}$/, acct: /^[0-9]{9,18}$/, email: /^[^@\s]+@[^@\s]+\.[^@\s]+$/, phone: /^[6-9][0-9]{9}$/, udyam: /^UDYAM-[A-Z]{2}-[0-9]{2}-[0-9]{7}$/ };
const FY = ['cur', 'last', 'second'];
/* One validator for every onboarding path. steps: 1 = supplier, 2 = business + contact, 3 = bank + consent. */
function validateSupplier(f, o) {
  o = o || {}; const e = {}, steps = o.steps || [1, 2, 3], has = n => steps.includes(n);
  const req = (k, m) => { if (!String(f[k] || '').trim()) e[k] = m || 'Required'; };
  const up = k => String(f[k] || '').toUpperCase();
  if (has(1)) {
    req('legalName');
    if (!o.inviteOnly) {
      if (!RX.pan.test(up('pan'))) e.pan = 'Enter a valid PAN, e.g. AABCJ1234K';
      if (!RX.gstin.test(up('gstin'))) e.gstin = 'Enter a valid 15-character GSTIN';
      else if (!e.pan && up('gstin').slice(2, 12) !== up('pan')) e.gstin = 'GSTIN does not match the PAN';
      const dup = db.suppliers.find(s => s.pan && s.pan === up('pan') && s.id !== f.id);
      if (dup && !e.pan) e.pan = `Already onboarded as ${dup.legalName}`;
    }
    if (o.inviteOnly && !RX.email.test(f.email || '')) e.email = 'Enter a valid email';
    if (o.inviteOnly && f.phone && !RX.phone.test(f.phone)) e.phone = 'Enter a 10-digit mobile number';
    if (o.inviteOnly && db.suppliers.some(s => s.email.toLowerCase() === String(f.email || '').toLowerCase())) e.email = 'A supplier with this email already exists';
    if (o.needLimit && !(+f.limit > 0)) e.limit = 'Enter a financing limit';
  }
  if (has(2)) {
    req('address'); req('constitution', 'Select the constitution'); req('industry', 'Select the industry');
    if (!f.doi) e.doi = 'Required'; else if (f.doi > today()) e.doi = 'Date of incorporation cannot be in the future';
    if (f.msme === 'Yes' && !RX.udyam.test(up('udyam'))) e.udyam = 'Format: UDYAM-MH-26-0001234';
    ['purch', 'turn', 'pat'].forEach(g => FY.forEach(y => { const v = f[g + '_' + y]; if (v !== '' && v != null && !(+v >= 0)) e[g + '_' + y] = 'Enter a number ≥ 0'; }));
    if (f.vintage !== '' && f.vintage != null && !(+f.vintage >= 0)) e.vintage = 'Enter months';
  }
  if (has(3)) {
    req('contactName');
    if (!RX.email.test(f.email || '')) e.email = 'Enter a valid email';
    if (!RX.phone.test(f.phone || '')) e.phone = 'Enter a 10-digit mobile number';
    req('holder', 'Required'); req('bankName', 'Required');
    if (!RX.acct.test(f.account || '')) e.account = 'Account number must be 9–18 digits';
    if (!RX.ifsc.test(up('ifsc'))) e.ifsc = 'Enter a valid IFSC, e.g. HDFC0001234';
    if (!f.consentData) e.consentData = 'Consent to share data with the lender is required';
    if (!f.consentTerms) e.consentTerms = 'Please accept the programme financing participation declaration';
  }
  return e;
}
const num = v => (v === '' || v == null ? null : +v);
function fillSupplier(s, f) {
  Object.assign(s, {
    masterId: f.masterId || s.masterId || '', legalName: f.legalName.trim(), tradeName: (f.tradeName || f.legalName).trim(), pan: String(f.pan || '').toUpperCase(), gstin: String(f.gstin || '').toUpperCase(),
    email: f.email.trim(), phone: f.phone || '', contactName: (f.contactName || '').trim(), address: (f.address || '').trim(), constitution: f.constitution || '', doi: f.doi || '', industry: f.industry || '',
    msme: f.msme || 'No', udyam: f.msme === 'Yes' ? String(f.udyam || '').toUpperCase() : '',
    fin: { purch: {}, turn: {}, pat: {}, vintage: num(f.vintage) }, bank: { holder: (f.holder || '').trim(), account: f.account || '', ifsc: String(f.ifsc || '').toUpperCase(), bankName: (f.bankName || '').trim() },
  });
  ['purch', 'turn', 'pat'].forEach(g => FY.forEach(y => { s.fin[g][y] = num(f[g + '_' + y]); }));
}
function consentRec(by, channel) { return { data: 'CONSENT-DS-1.0', terms: 'TERMS-SB-1.0', at: nowISO(), by, channel }; }
function addSupplierDirect(f) {                                 // mode 1: the corporate admin fills every detail
  const e = validateSupplier(f, { needLimit: true }); if (Object.keys(e).length) return { errors: e };
  const s = { id: nextId('sup', 'SUP-', 3, 0), mode: 'admin', status: 'Active', limit: +f.limit, createdAt: nowISO(), approvedAt: nowISO(), consent: consentRec('Collected by corporate admin on the supplier’s behalf', 'Corporate portal') };
  s.consentAt = s.consent.at; s.consentBy = s.consent.by; fillSupplier(s, f); db.suppliers.push(s); log(`Supplier ${s.legalName} onboarded by admin`); save(); return { ok: true, supplier: s };
}
function inviteSupplier(f) {                                    // mode 2: send an onboarding link, the supplier fills in the rest
  const e = validateSupplier(f, { steps: [1], inviteOnly: true, needLimit: true }); if (Object.keys(e).length) return { errors: e };
  const token = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6);
  const s = {
    id: nextId('sup', 'SUP-', 3, 0), mode: 'invite', status: 'Invited', masterId: f.masterId || '', legalName: f.legalName.trim(), tradeName: (f.tradeName || f.legalName).trim(), email: f.email.trim(), contactName: f.contactName || '', phone: f.phone || '',
    pan: String(f.pan || '').toUpperCase(), gstin: String(f.gstin || '').toUpperCase(), address: f.address || '', constitution: f.constitution || '', doi: f.doi || '', industry: f.industry || '', msme: f.msme || 'No', udyam: f.udyam || '',
    fin: { purch: {}, turn: {}, pat: {} }, bank: { holder: '', account: '', ifsc: '', bankName: '' }, limit: +f.limit, createdAt: nowISO(), invite: { token, sentAt: nowISO(), expiresAt: addDays(7), opened: false },
  };
  db.suppliers.push(s); log(`Onboarding link sent to ${s.email}`); save(); return { ok: true, supplier: s };
}
function resendInvite(id) { const s = getSupplier(id); s.invite.sentAt = nowISO(); s.invite.expiresAt = addDays(7); log(`Onboarding link re-sent to ${s.email}`); save(); }
function supplierSubmit(id, f) {                                // supplier completes their own details from the link
  const s = getSupplier(id); f.id = id; const e = validateSupplier(f); if (Object.keys(e).length) return { errors: e };
  fillSupplier(s, f); s.status = 'Under review'; s.submittedAt = nowISO(); s.consent = consentRec(s.legalName + ' (supplier self-service)', 'Vendor portal'); s.consentAt = s.consent.at; s.consentBy = s.consent.by; s.invite.opened = true;
  log(`${s.legalName} submitted onboarding details`); save(); return { ok: true };
}
function reviewSupplier(id, approve, note) {
  const s = getSupplier(id);
  if (approve) { s.status = 'Active'; s.approvedAt = nowISO(); log(`${s.legalName} approved for financing`); }
  else { s.status = 'Rejected'; s.rejectNote = note || 'Rejected by corporate admin'; log(`${s.legalName} rejected`); }
  save();
}
function setSupplierLimit(id, limit) {
  const s = getSupplier(id); if (+limit < supplierUsed(id)) return { error: 'Limit cannot be lower than the amount already in use.' };
  s.limit = +limit; log(`${s.legalName}: limit set to ${limit}`); save(); return { ok: true };
}
const getSupplier = id => db.suppliers.find(s => s.id === id);

/* ---------------------------------------------------------------- invoices */
const getInvoice = id => db.invoices.find(i => i.id === id);
function eligibility(inv) {
  const s = getSupplier(inv.vendorId), p = db.programme, t = p && p.terms;
  if (inv.financedBy) { const q = getRequest(inv.financedBy); return { ok: false, state: 'financed', reason: q ? q.status : 'In financing' }; }
  if (!p || progStatus() !== 'Active') return { ok: false, state: 'blocked', reason: 'Financing not live' };
  if (!s || s.status !== 'Active') return { ok: false, state: 'blocked', reason: 'Supplier not onboarded' };
  if (inv.paid) return { ok: false, state: 'blocked', reason: 'Already paid' };
  if (inv.approval !== 'Approved') return { ok: false, state: 'blocked', reason: 'Awaiting invoice approval' };
  if (t.threeWay && !inv.threeWay) return { ok: false, state: 'blocked', reason: '3-way match pending' };
  if (inv.hold) return { ok: false, state: 'blocked', reason: 'On hold / disputed' };
  if (inv.amount < t.minInvoice) return { ok: false, state: 'blocked', reason: `Below minimum ${t.minInvoice.toLocaleString('en-IN')}` };
  const d = daysTo(inv.due);
  if (d < t.minDaysToDue) return { ok: false, state: 'blocked', reason: d < 0 ? 'Past due date' : `Due in under ${t.minDaysToDue} days` };
  if (d > t.maxTenor) return { ok: false, state: 'blocked', reason: `Due in over ${t.maxTenor} days` };
  return { ok: true, state: 'eligible', reason: 'Eligible' };
}
function pickLender(gross) {
  const live = db.programme ? db.programme.lenders.filter(lenderLive) : [];
  const fit = live.filter(l => r2(l.limit - lenderUsed(l.id)) >= gross).sort((a, b) => a.rate - b.rate);
  return { lender: fit[0] || null, anyLive: live.length > 0 };
}
function quote(invoiceIds) {
  const invs = invoiceIds.map(getInvoice).filter(Boolean); const errors = [];
  if (!invs.length) return { errors: ['Select at least one invoice'], lines: [] };
  const vendorId = invs[0].vendorId;
  if (invs.some(i => i.vendorId !== vendorId)) errors.push('Select invoices of a single supplier');
  invs.forEach(i => { const el = eligibility(i); if (!el.ok) errors.push(`${i.number}: ${el.reason}`); });
  const gross = r2(invs.reduce((s, i) => s + i.amount, 0));
  const { lender } = pickLender(gross);
  const s = getSupplier(vendorId);
  if (s && r2(s.limit - supplierUsed(vendorId)) < gross) errors.push('Amount exceeds the supplier’s available financing limit');
  if (!lender) errors.push('No lender has enough available limit for this amount');
  const rate = lender ? lender.rate : 0, feePct = lender ? lender.fee : 0;
  const lines = invs.map(i => { const d = Math.max(daysTo(i.due), 0); const disc = r2(i.amount * rate / 100 * d / 30); return { invoiceId: i.id, number: i.number, amount: i.amount, due: i.due, days: d, discount: disc, net: r2(i.amount - disc) }; });
  const discount = r2(lines.reduce((x, l) => x + l.discount, 0)), fee = r2(gross * feePct / 100);
  return { vendorId, lender, rate, feePct, lines, gross, discount, fee, net: r2(gross - discount - fee), errors };
}
function createRequest(invoiceIds, by) {
  const q = quote(invoiceIds); if (q.errors.length) return { error: q.errors[0], errors: q.errors };
  const id = nextId('req', 'IDR-', 6, 247);
  const r = {
    id, vendorId: q.vendorId, lenderId: q.lender.id, invoiceIds: invoiceIds.slice(), lines: q.lines, gross: q.gross, rate: q.rate, discount: q.discount, fee: q.fee, net: q.net,
    status: 'Pending approval', raisedBy: by, createdAt: nowISO(), timeline: [{ at: nowISO(), text: `Finance request raised by ${by === 'Vendor' ? 'supplier' : 'corporate admin'}` }],
  };
  db.requests.unshift(r); invoiceIds.forEach(i => { getInvoice(i).financedBy = id; });
  log(`${id}: ${invoiceIds.length} invoice(s) requested for early payment`); save(); return { ok: true, request: r };
}
const getRequest = id => db.requests.find(r => r.id === id);
function step(r, status, text) { r.status = status; r.timeline.push({ at: nowISO(), text }); }
function releaseInvoices(r) { r.invoiceIds.forEach(i => { const v = getInvoice(i); if (v && v.financedBy === r.id) v.financedBy = null; }); }
function approveRequest(id) { const r = getRequest(id); step(r, 'Approved', 'Approved by corporate admin — sent to ' + lenderName(r.lenderId) + ' for funding'); log(`${id} approved`); save(); }
function declineRequest(id, reason) { const r = getRequest(id); r.declineReason = reason || 'Declined by corporate admin'; step(r, 'Declined', 'Declined: ' + r.declineReason); releaseInvoices(r); log(`${id} declined`); save(); }
function cancelRequest(id) { const r = getRequest(id); if (r.status !== 'Pending approval') return { error: 'Only a pending request can be cancelled' }; step(r, 'Cancelled', 'Cancelled by supplier'); releaseInvoices(r); log(`${id} cancelled`); save(); return { ok: true }; }
function processRequest(id) { const r = getRequest(id); step(r, 'In progress', lenderName(r.lenderId) + ' is processing the payment'); log(`${id} in progress`); save(); }
function fundRequest(id) { const r = getRequest(id); r.fundedAt = nowISO(); r.utr = 'UTR' + Math.floor(1e11 + Math.random() * 9e11); step(r, 'Funded', `${lenderName(r.lenderId)} paid ${r.net.toLocaleString('en-IN')} to the supplier (${r.utr})`); log(`${id} funded`); save(); }
function settleRequest(id) { const r = getRequest(id); step(r, 'Settled', 'Buyer paid the lender on due date — financing closed'); r.invoiceIds.forEach(i => { getInvoice(i).paid = true; }); log(`${id} settled`); save(); }
const lenderName = id => { const l = db.programme && db.programme.lenders.find(x => x.id === id); return l ? l.name : '—'; };
const getLender = id => db.programme && db.programme.lenders.find(x => x.id === id);

/* ---------------------------------------------------------------- seed */
const LENDER_CATALOG = [
  { name: 'State Bank of India', type: 'Bank', rate: 5.5, fee: 0.25, contact: 'Anita Rao · anita.rao@sbi.example', note: 'PID partnership · Active' },
  { name: 'Canara Bank', type: 'Bank', rate: 6.0, fee: 0.30, contact: 'Rohit Verma · rohit.v@canarabank.example', note: 'PID partnership · Active' },
  { name: 'Bank of Baroda', type: 'Bank', rate: 6.25, fee: 0.20, contact: 'Meera Nair · meera.n@bob.example', note: 'PID partnership · Active' },
  { name: 'Indian Bank', type: 'Bank', rate: 6.5, fee: 0.35, contact: 'Sandeep Joshi · s.joshi@indianbank.example', note: 'PID partnership · Active' },
  { name: 'Bank of Maharashtra', type: 'Bank', rate: 6.75, fee: 0.30, contact: 'Pooja Shah · pooja.shah@bom.example', note: 'Product availability must be verified' },
  { name: 'UCO Bank', type: 'Bank', rate: 7.0, fee: 0.30, contact: 'Vikram Singh · v.singh@ucobank.example', note: 'Product availability must be verified' },
];
function seed(opts) {
  opts = opts || {};
  db = { v: DB_VERSION, seq: {}, client: { name: 'Indiana Industries Pvt Ltd', pan: 'AAACI1234F', gstin: '27AAACI1234F1Z5', city: 'Mumbai, Maharashtra', contact: 'Karan Sharma' }, programme: null, suppliers: [], invoices: [], requests: [], activity: [] };
  const sup = (legalName, tradeName, pan, gstin, email, phone, contactName, city, bank, ifsc, bankName, limit, mode) => {
    const s = { id: nextId('sup', 'SUP-', 3, 0), mode, status: 'Active', legalName, tradeName, pan, gstin, email, phone, contactName, address: city, bank: { holder: legalName, account: bank, ifsc, bankName }, limit, createdAt: nowISO(), approvedAt: nowISO(), consentAt: nowISO(), consentBy: mode === 'admin' ? 'Collected offline by corporate admin' : 'Supplier (self-service)' };
    if (mode === 'invite') s.invite = { token: 'seed' + s.id, sentAt: nowISO(), expiresAt: addDays(5), opened: true };
    db.suppliers.push(s); return s;
  };
  const s1 = sup('Jaguar Land Rover India Limited', 'Jaguar Land Rover India', 'AADCJ0039Q', '29AADCJ0039Q1Z6', 'accounts@jlr-india.example', '9876500011', 'Rahul Menon', 'Bengaluru, Karnataka', '1132323427427', 'SBIN0001234', 'State Bank of India', 5000000, 'admin');
  const s2 = sup('Tata AutoComp Systems Ltd', 'Tata AutoComp', 'AAACT5678K', '27AAACT5678K1Z3', 'finance@tataautocomp.example', '9876500022', 'Neha Kulkarni', 'Pune, Maharashtra', '50200012345678', 'HDFC0000123', 'HDFC Bank', 3000000, 'invite');
  const s3 = sup('A.G. Brothers', 'A.G. Brothers', 'AHKPG1168J', '06AHKPG1168J1ZA', 'agbrothers19@example.com', '9876500033', 'Amit Gupta', 'Gurugram, Haryana', '3456789012345', 'ICIC0004567', 'ICICI Bank', 1500000, 'admin');
  if (!opts.noProgramme) {
    createProgramme({ product: 'PID', mode: 'Assisted', anchorName: db.client.name, pan: db.client.pan, gstin: db.client.gstin, constitution: 'Company', doi: '1998-12-15', industry: 'Manufacturing', address: 'Level 4, Lodha Excelus, Mumbai, Maharashtra',
      minLimit: 500, maxLimit: 2500, minRoi: 8.5, maxRoi: 12, creditPeriod: 120, ratingAvail: 'Yes', rating: 'AA', ratingAgency: 'CRISIL', ratingDate: '2026-04-01', cpCount: 250, cpAvgLimit: 100,
      contactName: 'Priya Sharma', contactMobile: '9876543210', contactEmail: 'priya.sharma@indianaindustries.example', vertical: 'Finance', designation: 'Treasury Head', useForOnboarding: 'Yes', spocName: 'Zaggle Finance Operations', spocEmail: 'finance-ops@zaggle.example', spocMobile: '9000000000', custRef: 'ZAGPGL20261013001',
      lenders: [{ name: 'State Bank of India', limit: 150000000, on: true }, { name: 'Canara Bank', limit: 100000000, on: true }, { name: 'Bank of Baroda', limit: 50000000, on: true }, { name: 'Indian Bank', limit: 20000000, on: true }] });
    approveProgramme(); db.programme.createdAt = new Date(Date.now() - 50 * DAY).toISOString();
    const L = db.programme.lenders;
    L.forEach(l => { l.status = 'Active'; l.sanctionRef = 'SAN/2026/' + (2000 + L.indexOf(l) * 137); l.history = [{ at: nowISO(), text: 'Limit sanctioned — lender is live' }, { at: nowISO(), text: 'Lead submitted to lender' }]; });
    L[2].status = 'In progress'; L[2].history = [{ at: nowISO(), text: 'Lender is assessing the request' }, { at: nowISO(), text: 'Lead submitted to lender' }]; L[2].sanctionRef = '';
    L[3].status = 'Action needed'; L[3].history = [{ at: nowISO(), text: 'Lender asked for latest audited financials' }]; L[3].sanctionRef = '';
    L[0].validTo = addDays(310); L[1].validTo = addDays(270);
    db.activity = [];
    db.programme.timeline.push({ at: nowISO(), text: 'State Bank of India is live — financing is available to suppliers' });
    log('Financing is live');
  }
  const sup4 = { id: nextId('sup', 'SUP-', 3, 0), mode: 'invite', status: 'Under review', legalName: 'Bharat Packaging Co.', tradeName: 'Bharat Packaging', pan: 'AABFB4321M', gstin: '24AABFB4321M1Z9', email: 'accounts@bharatpack.example', phone: '9876500044', contactName: 'Hiren Patel', address: 'Ahmedabad, Gujarat', bank: { holder: 'Bharat Packaging Co.', account: '60123456789', ifsc: 'KKBK0001122', bankName: 'Kotak Mahindra Bank' }, limit: 1000000, createdAt: nowISO(), submittedAt: nowISO(), consentAt: nowISO(), consentBy: 'Supplier (self-service)', invite: { token: 'seedbharat', sentAt: nowISO(), expiresAt: addDays(4), opened: true } };
  const sup5 = { id: nextId('sup', 'SUP-', 3, 0), mode: 'invite', status: 'Invited', legalName: 'Sunrise Components LLP', tradeName: 'Sunrise Components', pan: '', gstin: '', email: 'ops@sunrisecomp.example', phone: '', contactName: '', address: '', bank: { holder: '', account: '', ifsc: '', bankName: '' }, limit: 800000, createdAt: nowISO(), invite: { token: 'seedsunrise', sentAt: nowISO(), expiresAt: addDays(6), opened: false } };
  db.suppliers.push(sup4, sup5);

  // invoices: vendor, number, issued (days ago), due (days from now), base, gst %, extra flags
  const inv = (v, number, ago, due, base, gst, po, x) => {
    const tax = r2(base * gst / 100);
    db.invoices.push(Object.assign({ id: 'VI-KARANDEVENV-' + String(6445 + db.invoices.length).padStart(9, '0'), number, vendorId: v.id, date: addDays(-ago), due: addDays(due), base, tax, amount: r2(base + tax), po, grn: 'GRN-' + (1090 + db.invoices.length), approval: 'Approved', threeWay: true, hold: false, paid: false, financedBy: null }, x || {}));
  };
  inv(s1, '45678', 12, 48, 100000, 18, 'PO/FY26-27/11/72');           // 0
  inv(s1, '45701', 9, 62, 250000, 18, 'PO/FY26-27/11/80');            // 1
  inv(s1, '45733', 5, 75, 480000, 18, 'PO/FY26-27/12/04');            // 2
  inv(s1, '45750', 3, 80, 90000, 18, 'PO/FY26-27/12/09', { threeWay: false }); // 3  not matched
  inv(s1, '45612', 40, 20, 150000, 18, 'PO/FY26-27/10/55');           // 4
  inv(s1, '45490', 70, 20, 120000, 18, 'PO/FY26-27/09/31');            // 5 settled earlier (due date patched below)
  inv(s2, 'TA-2211', 14, 45, 320000, 18, 'PO/FY26-27/11/66');         // 6
  inv(s2, 'TA-2219', 10, 55, 560000, 18, 'PO/FY26-27/11/91');         // 7
  inv(s2, 'TA-2234', 6, 4, 80000, 18, 'PO/FY26-27/12/01');            // 8 due too soon
  inv(s2, 'TA-2240', 2, 90, 210000, 18, 'PO/FY26-27/12/12', { approval: 'Pending approval', threeWay: false }); // 9
  inv(s3, 'AG/118', 11, 38, 60000, 12, 'PO/FY26-27/11/70');           // 10
  inv(s3, 'AG/121', 8, 52, 175000, 12, 'PO/FY26-27/11/88');           // 11
  inv(s3, 'AG/125', 4, 66, 45000, 12, 'PO/FY26-27/12/03', { hold: true }); // 12 disputed
  inv(s3, 'AG/127', 1, 85, 130000, 12, 'PO/FY26-27/12/14');           // 13

  if (!opts.noProgramme) {
    // a request in every state, built through the same code paths as live use
    const mk = (ids, by, finish) => { const r = createRequest(ids.map(i => db.invoices[i].id), by); if (r.request && finish) finish(r.request.id); return r.request; };
    const old = r => { r.createdAt = r.timeline[0].at = new Date(Date.now() - 30 * DAY).toISOString(); };
    const q0 = mk([5], 'Vendor', id => { approveRequest(id); fundRequest(id); settleRequest(id); }); if (q0) { old(q0); db.invoices[5].due = addDays(-3); }
    const q1 = mk([6, 7], 'Vendor', id => { approveRequest(id); fundRequest(id); });
    const q2 = mk([4], 'Vendor', id => { approveRequest(id); processRequest(id); });
    const q3 = mk([10], 'Vendor', id => declineRequest(id, 'Supplier GST return for the period not filed'));
    const q4 = mk([11], 'Corporate admin', id => approveRequest(id));
    void q1; void q2; void q3; void q4;
    db.activity = db.activity.slice(0, 12);
  }
  return db;
}
