/* =====================================================================
   data.js — the rest of the procure-to-pay data (from the billing prototype and vendor-portal.html)
   supplier master, invoice lines / addresses, POs, GRNs, invoice approval, tickets, RFQs, advances, notifications
   ===================================================================== */
'use strict';
const CONSTITUTIONS = ['Sole Proprietorship', 'Hindu Undivided Family', 'Company', 'Firm', 'Association of Persons', 'Body of Individuals', 'Government Agency', 'Artificial Judicial Person', 'Local Authority', 'Trust'];
const INDUSTRIES = ['Metals & Mining', 'Manufacturing', 'Automotive & Components', 'Chemicals', 'Pharmaceuticals', 'FMCG', 'Textiles', 'Construction & Infrastructure', 'Energy & Utilities', 'Trading', 'Services', 'Other'];
const FY_LABEL = { cur: 'Current FY', last: 'Previous FY', second: 'Second previous FY' };

/* supplier master: vendors that exist in the buyer's ERP but are not yet enabled for financing */
const MASTER_SEED = [
  ['VEN-00842', 'Shree Components Ltd.', 'AAECS5678K', '24AAECS5678K1Z2', 'Company', '2008-09-02', 'Automotive & Components', '12 GIDC Estate, Vadodara, Gujarat', 'Neha Shah', 'neha@shree.example', '9898012345', 'Shree Components Ltd', 'ICICI Bank', 'ICIC0004567'],
  ['VEN-00843', 'Mahadev Industrial Supplies', 'AAFFM2345L', '24AAFFM2345L1ZP', 'Firm', '2015-01-20', 'Trading', 'Shop 7, Market Yard, Ahmedabad, Gujarat', 'Mahesh Patel', 'mahesh@mahadev.example', '9811122233', 'Mahadev Industrial Supplies', 'State Bank of India', 'SBIN0001122'],
  ['VEN-00844', 'Kiran Metals Pvt. Ltd.', 'ABCPK3456M', '27ABCPK3456M1Z9', 'Company', '2010-06-11', 'Metals & Mining', 'B-22, MIDC, Nashik, Maharashtra', 'Kiran Joshi', 'kiran@kiranmetals.example', '9822334455', 'Kiran Metals Pvt Ltd', 'Axis Bank', 'UTIB0002233'],
  ['VEN-00845', 'Orion Fasteners Ltd.', 'AAGCO4567N', '29AAGCO4567N1ZB', 'Company', '2005-03-30', 'Manufacturing', '88 Peenya Industrial Area, Bengaluru, Karnataka', 'Asha Rao', 'asha@orion.example', '9900112233', 'Orion Fasteners Ltd', 'Kotak Mahindra Bank', 'KKBK0003344'],
].map(([id, legalName, pan, gstin, constitution, doi, industry, address, contactName, email, phone, holder, bankName, ifsc]) => ({ id, legalName, tradeName: legalName.replace(/ (Pvt\. |Ltd\.|Limited).*/, ''), pan, gstin, constitution, doi, industry, address, contactName, email, phone, holder, bankName, ifsc, account: '', msme: 'No', udyam: '' }));

const blankFin = () => ({ purch: {}, turn: {}, pat: {} });

/* the rest of the supplier base: 200 suppliers in all — 50 active, 150 still to be onboarded (deterministic, so every reset gives the same list) */
function genSuppliers(d) {
  let seedN = 7; const rnd = () => (seedN = (seedN * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)], int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const A = ['Bharat', 'Sundaram', 'Apex', 'Omega', 'Kaveri', 'Navkar', 'Precision', 'Greenfield', 'Hindustan', 'Orbit', 'Vardhman', 'Shakti', 'Surya', 'Maruti', 'Ganga', 'Lotus', 'Techno', 'Prime', 'United', 'Eastern', 'Western', 'Deccan', 'Himalaya', 'Konkan', 'Malwa', 'Rajputana', 'Coastal', 'Metro', 'Zenith', 'Pioneer'];
  const B = ['Forge', 'Castings', 'Fasteners', 'Polymers', 'Packaging', 'Electricals', 'Logistics', 'Steel Traders', 'Textiles', 'Machine Tools', 'Chemicals', 'Components', 'Engineering', 'Auto Parts', 'Plastics', 'Industries', 'Metals', 'Hydraulics', 'Rubber Works', 'Tools'];
  const C = ['Pvt Ltd', 'Ltd', 'LLP', '& Co.', 'Enterprises'], city = [['Pune', 'Maharashtra', '27'], ['Mumbai', 'Maharashtra', '27'], ['Ahmedabad', 'Gujarat', '24'], ['Surat', 'Gujarat', '24'], ['Bengaluru', 'Karnataka', '29'], ['Chennai', 'Tamil Nadu', '33'], ['Gurugram', 'Haryana', '06'], ['Faridabad', 'Haryana', '06'], ['Ludhiana', 'Punjab', '03'], ['Coimbatore', 'Tamil Nadu', '33'], ['Hyderabad', 'Telangana', '36'], ['Nashik', 'Maharashtra', '27']];
  const banks = [['State Bank of India', 'SBIN000'], ['HDFC Bank', 'HDFC000'], ['ICICI Bank', 'ICIC000'], ['Axis Bank', 'UTIB000'], ['Kotak Mahindra Bank', 'KKBK000'], ['Canara Bank', 'CNRB000']];
  const L = 'ABCDEFGHJKLMNPRSTUVWXYZ', letter = () => L[Math.floor(rnd() * L.length)], names = new Set(d.suppliers.map(s => s.legalName));
  const people = ['Rahul Menon', 'Neha Kulkarni', 'Amit Gupta', 'Hiren Patel', 'Sunita Rao', 'Vikram Singh', 'Pooja Shah', 'Anil Verma', 'Meera Nair', 'Sandeep Joshi', 'Kavita Iyer', 'Rohit Mehta'];
  let active = d.suppliers.filter(s => s.status === 'Active').length, need = { Active: 20 - active, 'Under review': 10, Invited: 168 };
  const order = []; Object.entries(need).forEach(([st, n]) => { for (let i = 0; i < n; i++) order.push(st); });
  order.sort(() => rnd() - .5);
  order.forEach(status => {
    let legal; do { legal = `${pick(A)} ${pick(B)} ${pick(C)}`; } while (names.has(legal)); names.add(legal);
    const [cty, st, code] = pick(city), pan = letter() + letter() + letter() + 'P' + letter() + int(1000, 9999) + letter(), bank = pick(banks), mode = pick(['admin', 'invite', 'self']), slug = legal.toLowerCase().replace(/[^a-z]+/g, '').slice(0, 14);
    const s = { id: nextId('sup', 'SUP-', 3, 0), mode, status, legalName: legal, tradeName: legal.replace(/ (Pvt Ltd|Ltd|LLP|& Co\.|Enterprises)$/, ''), pan, gstin: code + pan + '1Z' + letter(), email: 'accounts@' + slug + '.example', phone: '9' + int(100000000, 999999999), contactName: pick(people), address: `${int(1, 120)}, Industrial Area, ${cty}, ${st}`,
      bank: { holder: legal, account: String(int(100000000000, 999999999999)), ifsc: bank[1] + int(1000, 9999) + '', bankName: bank[0] }, limit: int(5, 200) * 100000, createdAt: new Date(Date.now() - int(2, 160) * DAY).toISOString(),
      constitution: pick(['Company', 'Company', 'Firm', 'Sole Proprietorship']), doi: addDays(-int(900, 7000)), industry: pick(INDUSTRIES), msme: rnd() < .4 ? 'Yes' : 'No', udyam: '', fin: { purch: { cur: int(80, 900), last: int(60, 800), second: int(50, 700) }, turn: { cur: int(900, 9000), last: int(800, 8000), second: int(700, 7000) }, pat: { cur: int(40, 500), last: int(30, 450), second: int(20, 400) }, vintage: int(6, 120) }, masterId: '' };
    s.ifsc = undefined; delete s.ifsc; s.bank.ifsc = bank[1].slice(0, 4) + '0' + String(int(100000, 999999));
    if (s.msme === 'Yes') s.udyam = 'UDYAM-' + code.replace(/^27$/, 'MH') .replace(/^24$/, 'GJ').replace(/^29$/, 'KA').replace(/^33$/, 'TN').replace(/^06$/, 'HR').replace(/^03$/, 'PB').replace(/^36$/, 'TG') + '-26-' + int(1000000, 9999999);
    if (status === 'Invited') { s.pan = ''; s.gstin = ''; s.constitution = ''; s.doi = ''; s.industry = ''; s.msme = 'No'; s.udyam = ''; s.address = ''; s.contactName = ''; s.phone = ''; s.bank = { holder: '', account: '', ifsc: '', bankName: '' }; s.fin = { ...blankFin(), vintage: null }; s.mode = 'invite'; s.invite = { token: 'g' + s.id, sentAt: new Date(Date.now() - int(0, 4) * DAY).toISOString(), expiresAt: addDays(int(1, 6)), opened: rnd() < .5 }; }
    else { s.submittedAt = s.createdAt; s.consentAt = s.createdAt; s.consentBy = mode === 'admin' ? 'Collected offline by corporate admin' : 'Supplier (self-service)'; s.consent = { data: 'CONSENT-DS-1.0', terms: 'TERMS-SB-1.0', at: s.createdAt, by: s.consentBy, channel: mode === 'admin' ? 'Corporate portal' : 'Vendor portal' };
      if (mode === 'invite') s.invite = { token: 'g' + s.id, sentAt: s.createdAt, expiresAt: addDays(3), opened: true }; }
    if (status === 'Active') { s.approvedAt = s.createdAt; const used = Math.round(s.limit * (.05 + rnd() * .45) / 1000) * 1000; s.hist = { used, financed: Math.round(s.limit * (.6 + rnd() * 2.2) / 1000) * 1000, n: int(2, 38) }; }
    d.suppliers.push(s);
  });
}
const _seed = seed;
seed = function (opts) {
  const d = _seed(opts);
  d.master = MASTER_SEED.map(m => ({ ...m }));
  const ind = ['Automotive & Components', 'Automotive & Components', 'Trading', 'Manufacturing', 'Manufacturing'];
  d.suppliers.forEach((s, i) => {
    if (s.fin && s.fin.vintage === undefined) s.fin.vintage = [96, 60, 45, 30, 12][i % 5];
    Object.assign(s, { constitution: s.constitution || (i === 2 ? 'Firm' : 'Company'), doi: s.doi || ['2001-06-12', '2009-02-03', '2014-08-19', '2012-11-05', '2019-04-01'][i % 5], industry: s.industry || ind[i % 5], msme: s.msme || (i === 2 ? 'Yes' : 'No'), udyam: s.udyam || (i === 2 ? 'UDYAM-HR-06-0012345' : ''), fin: s.fin || { ...blankFin(), vintage: [96, 60, 45, 30, 12][i % 5] }, masterId: s.masterId || '' });
    if (s.status === 'Active' || s.status === 'Under review') s.consent = s.consent || { data: 'CONSENT-DS-1.0', terms: 'TERMS-SB-1.0', at: s.consentAt, by: s.consentBy, channel: s.mode === 'admin' ? 'Corporate portal' : 'Vendor portal' };
  });
  if (!(opts && opts.small)) genSuppliers(d);
  const s0 = d.suppliers[0]; s0.fin = { purch: { cur: 420, last: 380, second: 310 }, turn: { cur: 9800, last: 8700, second: 7600 }, pat: { cur: 640, last: 580, second: 470 } };
  const desc = { 'SUP-001': 'Automotive spare parts', 'SUP-002': 'Auto component assembly', 'SUP-003': 'Industrial fasteners' };
  d.invoices.forEach((v, i) => {
    const gst = v.base ? Math.round(v.tax / v.base * 100) : 18;
    Object.assign(v, { lines: [{ desc: desc[v.vendorId] || 'Goods supplied', hsn: '8708', qty: 10, price: r2(v.base / 10), gst }], glCode: '32456', terms: 'Net ' + Math.max(30, daysTo(v.due) + Math.round((new Date(today()) - new Date(v.date)) / DAY)), ou: 'testingOU', currency: 'INR', wantsEarly: false, grnDate: addDays(-Math.max(1, Math.round((new Date(today()) - new Date(v.date)) / DAY) - 2)) });
  });
  d.poOpen = {};                                                  // PO acceptance by the supplier
  d.invoices.forEach(v => { d.poOpen[v.po] = !['PO/FY26-27/12/12', 'PO/FY26-27/12/14'].includes(v.po); });
  d.tickets = [{ id: 'TCK-322', vendorId: 'SUP-001', sub: 'Payment status for invoice 45678', st: 'Open', d: addDays(-3) }, { id: 'TCK-321', vendorId: 'SUP-002', sub: 'GRN not reflecting', st: 'Resolved', d: addDays(-9) }];
  d.rfqs = [{ id: 'RFQ-1021', item: 'Brake pad set — OE grade', qty: 500, by: addDays(6), st: 'Open' }, { id: 'RFQ-1020', item: 'Hydraulic hose assembly', qty: 200, by: addDays(9), st: 'Open' }, { id: 'RFQ-1017', item: 'Fastener kit M8', qty: 3000, by: addDays(-4), st: 'Closed' }];
  d.quotes = []; d.advs = []; d.notes = [];
  return d;
};

/* ---------------------------------------------------------------- derived: POs and GRNs */
function posList() {
  const m = {};
  db.invoices.forEach(v => { (m[v.po] = m[v.po] || []).push(v); });
  return Object.keys(m).map(po => {
    const list = m[po], billed = r2(list.reduce((a, v) => a + v.amount, 0)), vendorId = list[0].vendorId, open = db.poOpen[po] !== false;
    const date = list.map(v => v.date).sort()[0], value = r2(Math.ceil(billed * 1.1 / 1000) * 1000);
    return { po, vendorId, date: addDaysTo(date, -6), delivery: addDaysTo(date, 14), value, billed, invoices: list, accepted: open, status: !open ? 'New' : billed >= value ? 'Closed' : list.some(v => v.threeWay) ? 'Partially billed' : 'Open' };
  }).sort((a, b) => b.date.localeCompare(a.date));
}
function addDaysTo(iso, n) { return isoOf(new Date(new Date(iso).getTime() + n * DAY)); }
function grnList() {
  return db.invoices.map(v => ({ id: v.grn, po: v.po, vendorId: v.vendorId, date: v.grnDate, qty: v.lines.reduce((a, l) => a + l.qty, 0), status: v.threeWay ? 'Accepted' : 'Pending inspection', invoice: v.number, invId: v.id }));
}
function acceptPO(po) { db.poOpen[po] = true; log(`PO ${po} accepted by supplier`); save(); }

/* ---------------------------------------------------------------- invoice approval (buyer) and supplier-submitted invoices */
function tryAutoEarly(v) {                                       // "Request Financing" ticked on submission: request as soon as the invoice becomes eligible
  if (!v.wantsEarly || !eligibility(v).ok) return;
  const r = createRequest([v.id], 'Vendor'); if (r.ok) { v.wantsEarly = false; log(`Finance requested at submission for ${v.number}`); }
}
function approveInvoice(id) { const v = getInvoice(id); v.approval = 'Approved'; log(`Invoice ${v.number} approved`); tryAutoEarly(v); save(); }
function acceptGRN(id) { const v = getInvoice(id); v.threeWay = true; log(`GRN ${v.grn} accepted — three-way match complete for ${v.number}`); tryAutoEarly(v); save(); }
function declineInvoice(id, reason) { const v = getInvoice(id); v.approval = 'Declined'; v.declineReason = reason || 'Declined by buyer'; v.wantsEarly = false; log(`Invoice ${v.number} declined`); save(); }
function addInvoice(vendorId, f) {
  const e = {};
  if (!f.po) e.po = 'Select the order'; if (!String(f.number || '').trim()) e.number = 'Required'; else if (db.invoices.some(i => i.vendorId === vendorId && i.number === f.number.trim())) e.number = 'This bill number already exists';
  if (!f.date) e.date = 'Required'; if (!f.due) e.due = 'Required'; else if (f.date && f.due < f.date) e.due = 'Due date is before the bill date';
  if (!String(f.desc || '').trim()) e.desc = 'Required'; if (!(+f.qty > 0)) e.qty = 'Enter a quantity'; if (!(+f.price > 0)) e.price = 'Enter a price';
  if (Object.keys(e).length) return { errors: e };
  const base = r2(+f.qty * +f.price), gst = +f.gst, tax = r2(base * gst / 100);
  const v = { id: 'VI-KARANDEVENV-' + String(6445 + db.invoices.length + 40).padStart(9, '0'), number: f.number.trim(), vendorId, date: f.date, due: f.due, base, tax, amount: r2(base + tax), po: f.po, grn: 'GRN-' + (1100 + db.invoices.length), approval: 'Pending approval', threeWay: false, hold: false, paid: false, financedBy: null,
    lines: [{ desc: f.desc.trim(), hsn: f.hsn || '', qty: +f.qty, price: +f.price, gst }], glCode: '32456', terms: 'Net ' + Math.max(0, Math.round((new Date(f.due) - new Date(f.date)) / DAY)), ou: 'testingOU', currency: 'INR', wantsEarly: !!f.early, grnDate: f.date };
  db.invoices.unshift(v); log(`Invoice ${v.number} submitted by ${getSupplier(vendorId).tradeName}`); save(); return { ok: true, invoice: v };
}

/* ---------------------------------------------------------------- vendor-side records */
function addTicket(vendorId, sub, msg) { db.tickets.unshift({ id: 'TCK-' + (323 + db.tickets.length), vendorId, sub: sub || 'Query', msg, st: 'Open', d: today() }); save(); }
function sendQuote(rfqId, vendorId, f) { db.quotes.unshift({ id: 'QT-' + (500 + db.quotes.length), rfq: rfqId, vendorId, price: +f.price, days: +f.days, d: today() }); save(); }
function askAdvance(vendorId, f) { db.advs.unshift({ id: 'ADV-' + (700 + db.advs.length), vendorId, po: f.po, amount: +f.amount, reason: f.reason, st: 'Requested', d: today() }); log(`Vendor advance of ${f.amount} requested against ${f.po}`); save(); }
function settlementsFor(vendorId) {
  return db.invoices.filter(v => v.vendorId === vendorId && v.approval === 'Approved').map((v, i) => {
    const q = v.financedBy && getRequest(v.financedBy), early = q && ['Funded', 'Settled'].includes(q.status);
    return { id: 'LEDGER-INDE-' + String(1000 + db.invoices.indexOf(v)).padStart(8, '0'), ref: v.number, invId: v.id, amt: v.amount, tds: 0, date: v.date, due: v.due, status: v.paid || (q && q.status === 'Settled') ? 'settled' : 'not', early, via: early ? 'Finance — ' + lenderName(q.lenderId) : 'Bank transfer', paid: q && q.fundedAt ? q.fundedAt.slice(0, 10) : v.due };
  });
}
function notesFor(vendorId) {
  const n = [];
  db.requests.filter(r => r.vendorId === vendorId).forEach(r => r.timeline.forEach(t => n.push({ t: r.id + ' · ' + r.status, m: t.text, at: t.at })));
  db.invoices.filter(v => v.vendorId === vendorId && v.approval !== 'Pending approval').forEach(v => n.push({ t: v.approval === 'Approved' ? 'Invoice approved' : 'Invoice declined', m: v.number + (v.approval === 'Approved' ? ' was approved by ' : ' was declined by ') + db.client.name, at: v.date + 'T10:00:00Z' }));
  return n.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 15);
}

/* ---------------------------------------------------------------- keep both portals in sync, even when open in two browser tabs */
function reloadFromStorage() { try { const x = JSON.parse(localStorage.getItem(KEY)); if (validDb(x)) db = x; } catch (e) { /* keep current */ } }
window.addEventListener('storage', e => { if (e.key === KEY && typeof render === 'function') { reloadFromStorage(); if (!(S.ov && document.querySelector('.ov form'))) render(); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && typeof render === 'function') { reloadFromStorage(); if (!(S.ov && document.querySelector('.ov form'))) render(); } });

/* a vendor from the buyer's master onboards themselves for financing (no invitation needed) */
function selfRegister(masterId, f) {
  const m = db.master.find(x => x.id === masterId); if (!m) return { errors: { legalName: 'Vendor not found' } };
  f.legalName = m.legalName; const e = validateSupplier(f); if (Object.keys(e).length) return { errors: e };
  const s = { id: nextId('sup', 'SUP-', 3, 0), mode: 'self', status: 'Under review', masterId, limit: 1000000, createdAt: nowISO(), submittedAt: nowISO() };
  fillSupplier(s, f); s.consent = consentRec(s.legalName + ' (supplier self-onboarding)', 'Vendor portal'); s.consentAt = s.consent.at; s.consentBy = s.consent.by;
  db.suppliers.push(s); log(`${s.legalName} applied for invoice financing from the vendor portal`); save(); return { ok: true, supplier: s };
}
const masterNotOnboarded = () => db.master.filter(m => !db.suppliers.some(s => s.masterId === m.id || s.pan === m.pan));
