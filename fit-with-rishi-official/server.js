// Fit With Rishi — standalone Node.js server (zero dependencies, Node >= 18)
// Data: JSON file DB at DATA_DIR/db.json (default ./data). On hosts with
// ephemeral disks (Render free, Vercel) data resets on redeploy/restart —
// use a persistent disk or external DB for production. See README.md.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const PORT = process.env.PORT || 8080;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const PUBLIC_DIR = path.join(__dirname, 'public');
const SECRET = process.env.SESSION_SECRET || 'change-me-in-env-' + crypto.createHash('sha256').update(__dirname).digest('hex');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const EMPTY = () => ({
  gym_settings: { gymName: 'Fit With Rishi', tagline: '', address: '', timings: '', email: '', ownerName: '', ownerPhone: '', whatsappNumber: '', mapsUrl: '', faqs: [] },
  users: [], members: [], trainers: [], membership_plans: [], pt_packages: [],
  payments: [], attendance: [], workouts: [], diets: [], gallery: [],
  chat_messages: [], notifications: [], support_tickets: [], otp_requests: []
});
let db;
try { db = { ...EMPTY(), ...JSON.parse(fs.readFileSync(DB_PATH, 'utf8')) }; }
catch { db = EMPTY(); save(); }
function save() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DB_PATH + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_PATH);
}
const id = (p) => p + '-' + crypto.randomBytes(4).toString('hex');
const today = () => new Date().toISOString().slice(0, 10);
const normPhone = (s) => String(s || '').replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');

// --- auth helpers ---
function hashPw(pw) { const salt = crypto.randomBytes(16).toString('hex');
  return salt + ':' + crypto.scryptSync(pw, salt, 64).toString('hex'); }
function checkPw(pw, stored) { if (!stored || !stored.includes(':')) return false;
  const [salt, h] = stored.split(':');
  return crypto.timingSafeEqual(Buffer.from(h, 'hex'), crypto.scryptSync(pw, salt, 64)); }
const b64u = (b) => Buffer.from(b).toString('base64url');
function token(user) {
  const payload = b64u(JSON.stringify({ id: user.id, role: user.role, entityId: user.entityId,
    name: user.name, email: user.email, phone: user.phone, exp: Date.now() + 7 * 864e5 }));
  const sig = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
  return payload + '.' + sig;
}
function claims(req) {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || ''); if (!m) return null;
  const [payload, sig] = m[1].split('.'); if (!payload || !sig) return null;
  const expect = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
  if (sig.length !== expect.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expect))) return null;
  try { const c = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return c.exp > Date.now() ? c : null; } catch { return null; }
}
const publicUser = (u) => ({ id: u.id, role: u.role, entityId: u.entityId, name: u.name, email: u.email, phone: u.phone });
function computed(m) {
  if (!m) return null;
  const daysLeft = m.expiryDate ? Math.round((new Date(m.expiryDate) - new Date(today())) / 864e5) : 0;
  const att = db.attendance.filter(a => a.memberId === m.id);
  const month = today().slice(0, 7);
  const monthPresent = new Set(att.filter(a => (a.date || '').startsWith(month)).map(a => a.date)).size;
  const trainer = db.trainers.find(t => t.id === m.assignedTrainerId);
  return { ...m, daysLeft, membershipStatus: daysLeft < 0 ? 'Expired' : daysLeft <= 14 ? 'Expiring Soon' : 'Active',
    totalDaysAttended: new Set(att.map(a => a.date)).size, monthPresentDays: monthPresent,
    monthAbsentDays: Math.max(0, new Date().getDate() - monthPresent),
    todayAttendance: att.filter(a => a.date === today()).pop() || null,
    assignedTrainerName: trainer ? trainer.name : 'Self Training' };
}
async function sendSms(phone, code) {
  // SMS provider hook: set MSG91_AUTH_KEY + MSG91_TEMPLATE_ID in env to enable.
  if (!process.env.MSG91_AUTH_KEY) return false;
  try {
    const r = await fetch('https://control.msg91.com/api/v5/otp?template_id=' +
      encodeURIComponent(process.env.MSG91_TEMPLATE_ID || '') + '&mobile=91' + phone + '&otp=' + code,
      { method: 'POST', headers: { authkey: process.env.MSG91_AUTH_KEY, 'content-type': 'application/json' }, body: '{}' });
    return r.ok;
  } catch { return false; }
}

// --- HTTP plumbing ---
const MIME = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json',
  '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.ico':'image/x-icon' };
function send(res, status, data) { const b = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(b); }
function body(req) { return new Promise((resolve) => { let s = '';
  req.on('data', c => { s += c; if (s.length > 6e6) req.destroy(); });
  req.on('end', () => { try { resolve(s ? JSON.parse(s) : {}); } catch { resolve(null); } }); }); }

const COLLECTIONS = { members:'members', trainers:'trainers', plans:'membership_plans', payments:'payments',
  gallery:'gallery', workouts:'workouts', diets:'diets', support:'support_tickets' };

async function api(req, res, url) {
  const p = url.pathname, method = req.method;
  const b = method === 'GET' ? {} : await body(req);
  if (b === null) return send(res, 400, { error: 'Invalid JSON.' });

  if (method === 'GET' && p === '/api/public') return send(res, 200, {
    gym_settings: db.gym_settings, membership_plans: db.membership_plans, pt_packages: db.pt_packages,
    trainers: db.trainers, gallery: db.gallery,
    setupRequired: !db.users.some(u => u.role === 'owner'),
    stats: { totalMembers: db.members.length, totalTrainers: db.trainers.length, galleryCount: db.gallery.length } });

  if (method === 'POST' && p === '/api/auth/setup') {
    if (db.users.some(u => u.role === 'owner')) return send(res, 409, { error: 'Owner account pehle se bana hai.' });
    if (!b.name || !b.phone || !b.email || !b.password || String(b.password).length < 8)
      return send(res, 400, { error: 'Naam, mobile, email aur 8+ character password chahiye.' });
    const user = { id: id('user'), role: 'owner', entityId: 'owner', name: b.name,
      phone: normPhone(b.phone), email: String(b.email).toLowerCase(), username: String(b.email).toLowerCase(),
      passwordHash: hashPw(String(b.password)) };
    db.users.push(user);
    Object.assign(db.gym_settings, { ownerName: b.name, ownerPhone: user.phone, email: user.email });
    save(); return send(res, 200, { token: token(user), user: publicUser(user) });
  }

  if (method === 'POST' && p === '/api/auth/login') {
    if (b.role === 'member') return send(res, 403, { error: 'Member login sirf OTP se hota hai.' });
    const ident = String(b.identifier || '').trim().toLowerCase();
    const user = db.users.find(u => u.role !== 'member' &&
      (u.email === ident || normPhone(u.phone) === normPhone(ident) || u.username === ident || u.entityId === ident));
    if (!user || !checkPw(String(b.password || ''), user.passwordHash))
      return send(res, 401, { error: 'Invalid credentials. ID/Phone aur password check karo.' });
    if (b.role && user.role !== b.role)
      return send(res, 403, { error: 'Ye account ' + user.role.toUpperCase() + ' portal ka hai.' });
    return send(res, 200, { token: token(user), user: publicUser(user) });
  }

  if (method === 'POST' && p === '/api/auth/otp/request') {
    const phone = normPhone(b.phone);
    const member = db.members.find(m => normPhone(m.phone) === phone);
    if (!member) return send(res, 404, { error: 'Ye mobile number registered nahi hai. Gym owner se sampark karo.' });
    const recent = db.otp_requests.find(o => o.phone === phone && Date.now() - o.createdAt < 30000 && !o.used);
    if (recent) return send(res, 429, { error: 'OTP abhi bheja hai, 30 second ruk kar dobara try karo.' });
    const code = String(crypto.randomInt(100000, 1000000));
    const smsSent = await sendSms(phone, code);
    db.otp_requests = db.otp_requests.filter(o => o.phone !== phone);
    db.otp_requests.push({ id: id('otp'), phone, memberId: member.id, memberName: member.name,
      codeHash: crypto.createHash('sha256').update(code).digest('hex'),
      codeForOwner: smsSent ? null : code, // owner-relay until SMS provider connected
      createdAt: Date.now(), expiresAt: Date.now() + 5 * 60000, attempts: 0, used: false });
    save();
    return send(res, 200, { message: smsSent ? 'OTP SMS se bheja gaya hai.'
      : 'OTP gym owner ke dashboard par bheja gaya hai — owner se OTP lekar yahan daalo.' });
  }

  if (method === 'POST' && p === '/api/auth/otp/verify') {
    const phone = normPhone(b.phone);
    const rec = db.otp_requests.find(o => o.phone === phone && !o.used);
    if (!rec || rec.expiresAt < Date.now()) return send(res, 400, { error: 'OTP expire ho gaya, naya OTP maango.' });
    if (rec.attempts >= 5) return send(res, 429, { error: 'Bahut galat try hue, naya OTP maango.' });
    const ok = crypto.createHash('sha256').update(String(b.code || '')).digest('hex') === rec.codeHash;
    if (!ok) { rec.attempts++; save(); return send(res, 401, { error: 'Galat OTP.' }); }
    rec.used = true; rec.codeForOwner = null; save();
    const member = db.members.find(m => m.id === rec.memberId);
    const user = { id: 'member-' + member.id, role: 'member', entityId: member.id,
      name: member.name, email: member.email || '', phone: member.phone };
    return send(res, 200, { token: token(user), user });
  }

  const c = claims(req);
  if (!c) return send(res, 401, { error: 'Authentication required. Please log in.' });
  const { role, entityId } = c;

  if (method === 'GET' && p === '/api/auth/me') return send(res, 200, { user: c,
    unreadNotifications: db.notifications.filter(n => !n.read && n.targetRole === role &&
      (n.targetId === entityId || n.targetId === 'all')).length, gym_settings: db.gym_settings });

  if (method === 'GET' && p === '/api/otp-requests') {
    if (role !== 'owner') return send(res, 403, { error: 'Sirf owner dekh sakta hai.' });
    return send(res, 200, { requests: db.otp_requests.filter(o => !o.used && o.expiresAt > Date.now())
      .map(o => ({ memberName: o.memberName, phone: o.phone, code: o.codeForOwner, expiresAt: o.expiresAt })) });
  }

  if (method === 'POST' && p === '/api/upload') {
    if (!b.dataUrl || !b.fileName) return send(res, 400, { error: 'fileName and dataUrl required.' });
    const buf = Buffer.from(String(b.dataUrl).split(',').pop(), 'base64');
    if (buf.length > 4 * 1024 * 1024) return send(res, 400, { error: 'File 4 MB se badi hai.' });
    const safe = path.basename(String(b.fileName)).replace(/[^a-zA-Z0-9._-]/g, '_') || 'upload.bin';
    const name = Date.now() + '-' + safe;
    fs.writeFileSync(path.join(UPLOAD_DIR, name), buf);
    return send(res, 200, { url: './uploads/' + name, fileName: safe, size: buf.length });
  }

  if (method === 'GET' && p === '/api/dashboard') {
    if (role === 'owner') {
      const members = db.members.map(computed), month = today().slice(0, 7);
      const paid = db.payments.filter(x => x.status === 'Paid');
      const sum = (arr) => arr.reduce((s, x) => s + Number(x.amount || 0), 0);
      const trend = [...Array(7)].map((_, i) => { const d = new Date(Date.now() - (6 - i) * 864e5);
        const iso = d.toISOString().slice(0, 10);
        return { date: iso, label: d.toLocaleDateString('en', { weekday: 'short' }),
          count: db.attendance.filter(a => a.date === iso).length }; });
      return send(res, 200, { kpis: { totalMembers: members.length,
          activeMembers: members.filter(m => m.membershipStatus !== 'Expired').length,
          expiredMembers: members.filter(m => m.membershipStatus === 'Expired').length,
          newRegistrations: members.filter(m => (m.createdAt || '').startsWith(month)).length,
          todayAttendance: db.attendance.filter(a => a.date === today()).length,
          monthlyRevenue: sum(paid.filter(x => (x.date || '').startsWith(month))),
          membershipRevenue: sum(paid.filter(x => x.category === 'membership')),
          ptRevenue: sum(paid.filter(x => x.category === 'pt')),
          pendingPaymentsAmount: sum(db.payments.filter(x => x.status === 'Pending')),
          pendingPaymentsCount: db.payments.filter(x => x.status === 'Pending').length },
        attendanceTrend: trend,
        trainerPerformance: db.trainers.map(t => ({ id: t.id, name: t.name, rating: t.rating || 0,
          reviewCount: t.reviewCount || 0, clientsCount: db.members.filter(m => m.assignedTrainerId === t.id).length,
          monthlyPtFee: t.monthlyPtFee, badges: t.badges || [] })),
        expiringSoon: members.filter(m => m.membershipStatus !== 'Active'),
        recentPayments: db.payments.slice(0, 6),
        pendingOtps: db.otp_requests.filter(o => !o.used && o.expiresAt > Date.now())
          .map(o => ({ memberName: o.memberName, phone: o.phone, code: o.codeForOwner })) });
    }
    if (role === 'trainer') {
      const clients = db.members.filter(m => m.assignedTrainerId === entityId).map(computed);
      return send(res, 200, { trainer: db.trainers.find(t => t.id === entityId) || null, clients,
        workoutsCount: db.workouts.filter(w => w.trainerId === entityId).length,
        dietsCount: db.diets.filter(w => w.trainerId === entityId).length,
        unreadMessages: db.chat_messages.filter(m => m.receiverId === entityId && !m.read).length,
        todayClientCheckins: clients.filter(m => m.todayAttendance).length });
    }
    const member = computed(db.members.find(m => m.id === entityId));
    if (!member) return send(res, 404, { error: 'Member record not found.' });
    return send(res, 200, { member, trainer: db.trainers.find(t => t.id === member.assignedTrainerId) || null,
      attendance: db.attendance.filter(a => a.memberId === entityId),
      payments: db.payments.filter(x => x.memberId === entityId),
      workouts: db.workouts.filter(w => (w.assignedMemberIds || []).includes(entityId)),
      diets: db.diets.filter(w => (w.assignedMemberIds || []).includes(entityId)),
      unreadMessages: db.chat_messages.filter(m => m.receiverId === entityId && !m.read).length,
      membership_plans: db.membership_plans, gym_settings: db.gym_settings });
  }

  if (p === '/api/attendance' && method === 'GET') {
    let list = db.attendance;
    if (role === 'member') list = list.filter(a => a.memberId === entityId);
    if (role === 'trainer') { const ids = db.members.filter(m => m.assignedTrainerId === entityId).map(m => m.id);
      list = list.filter(a => ids.includes(a.memberId)); }
    return send(res, 200, { attendance: list, members: db.members.map(computed) });
  }
  if (method === 'POST' && (p === '/api/attendance/checkin' || p === '/api/attendance/checkout')) {
    const memberId = role === 'member' ? entityId : b.memberId;
    if (!db.members.some(m => m.id === memberId)) return send(res, 404, { error: 'Member not found.' });
    if (p.endsWith('checkin')) {
      const rec = { id: id('att'), memberId, date: today(), checkIn: new Date().toISOString(),
        checkOut: null, status: 'Present', durationMin: null };
      db.attendance.push(rec); save(); return send(res, 200, { record: rec });
    }
    const rec = db.attendance.filter(a => a.memberId === memberId && a.date === today() && !a.checkOut).pop();
    if (!rec) return send(res, 400, { error: 'Aaj ka check-in nahi mila.' });
    rec.checkOut = new Date().toISOString();
    rec.durationMin = Math.round((new Date(rec.checkOut) - new Date(rec.checkIn)) / 60000);
    save(); return send(res, 200, { record: rec });
  }

  if (p === '/api/chat') {
    if (method === 'GET') { const peer = url.searchParams.get('peerId');
      const msgs = db.chat_messages.filter(m => [m.senderId, m.receiverId].includes(entityId) &&
        (!peer || [m.senderId, m.receiverId].includes(peer)));
      return send(res, 200, { messages: msgs }); }
    if (method === 'POST') { const msg = { id: id('msg'), senderId: entityId, senderRole: role,
        receiverId: b.receiverId || b.peerId, text: b.text || '', timestamp: new Date().toISOString(), read: false };
      db.chat_messages.push(msg); save(); return send(res, 200, { message: msg }); }
  }
  if (p === '/api/notifications' && method === 'GET')
    return send(res, 200, { notifications: db.notifications.filter(n => n.targetRole === role &&
      (n.targetId === entityId || n.targetId === 'all')) });
  if (p === '/api/notifications/read' && method === 'POST') {
    db.notifications.forEach(n => { if (n.targetRole === role) n.read = true; }); save();
    return send(res, 200, { ok: true }); }
  if (p === '/api/settings' && method === 'PUT') {
    if (role !== 'owner') return send(res, 403, { error: 'Sirf owner settings badal sakta hai.' });
    Object.assign(db.gym_settings, b); save(); return send(res, 200, { gym_settings: db.gym_settings }); }

  // generic collections: /api/<name> and /api/<name>/<id>[/<action>]
  const seg = p.split('/').filter(Boolean); // ['api', name, id?, action?]
  const collName = COLLECTIONS[seg[1]];
  if (collName) {
    const coll = db[collName], itemId = seg[2] && decodeURIComponent(seg[2]), action = seg[3];
    if (method === 'GET' && !itemId) {
      let list = coll;
      if (seg[1] === 'members') {
        if (role === 'trainer') list = list.filter(m => m.assignedTrainerId === entityId);
        if (role === 'member') list = list.filter(m => m.id === entityId);
        list = list.map(computed);
      }
      if (seg[1] === 'payments' && role === 'member') list = list.filter(x => x.memberId === entityId);
      const key = seg[1] === 'plans' ? 'plans' : seg[1] === 'support' ? 'tickets' : seg[1];
      const out = { [key]: list };
      if (seg[1] === 'plans') { out.membership_plans = list; out.pt_packages = db.pt_packages; }
      if (seg[1] === 'payments') { out.members = db.members.map(computed); out.membership_plans = db.membership_plans; out.pt_packages = db.pt_packages; }
      if (seg[1] === 'members') { out.trainers = db.trainers; out.membership_plans = db.membership_plans; out.pt_packages = db.pt_packages; }
      return send(res, 200, out);
    }
    if (method === 'POST' && !itemId) {
      if (seg[1] !== 'support' && role !== 'owner' && !(seg[1] === 'trainers' && false))
        return send(res, 403, { error: 'Sirf owner add kar sakta hai.' });
      const item = { ...b };
      if (seg[1] === 'members') {
        if (!b.name || !b.phone) return send(res, 400, { error: 'Name aur phone chahiye.' });
        if (db.members.some(m => normPhone(m.phone) === normPhone(b.phone)))
          return send(res, 409, { error: 'Ye mobile number pehle se registered hai.' });
        const num = Math.max(1000, ...db.members.map(m => parseInt(String(m.id).replace(/\D/g, '')) || 1000)) + 1;
        item.id = 'FWR-' + num; item.phone = normPhone(b.phone);
        item.createdAt = item.createdAt || today(); item.startDate = item.startDate || today();
        if (!item.expiryDate && item.planMonths) { const d = new Date();
          d.setMonth(d.getMonth() + Number(item.planMonths)); item.expiryDate = d.toISOString().slice(0, 10); }
        item.progressLogs = item.progressLogs || [];
      } else if (seg[1] === 'trainers') {
        item.id = item.id || id('tr'); item.rating = item.rating || 0; item.reviewCount = item.reviewCount || 0;
        item.reviews = item.reviews || [];
        if (b.password) { db.users.push({ id: id('user'), role: 'trainer', entityId: item.id,
          name: b.name, email: String(b.email || '').toLowerCase(), phone: normPhone(b.phone),
          username: String(b.email || '').toLowerCase(), passwordHash: hashPw(String(b.password)) });
          delete item.password; }
      } else if (seg[1] === 'payments') {
        item.id = item.id || id('pay'); item.date = item.date || today();
        item.receiptNo = item.receiptNo || 'REC-' + new Date().getFullYear() + '-' +
          String(db.payments.length + 1).padStart(4, '0');
      } else item.id = item.id || id(seg[1].slice(0, 3));
      if (seg[1] === 'support') { item.userId = entityId; item.userName = c.name;
        item.status = 'Open'; item.createdAt = new Date().toISOString(); }
      coll.unshift(item); save();
      return send(res, 200, { [seg[1].slice(0, -1)]: seg[1] === 'members' ? computed(item) : item, item });
    }
    const item = coll.find(x => x.id === itemId);
    if (!item) return send(res, 404, { error: 'Record not found.' });
    if (method === 'POST' && action === 'mark-paid') {
      item.status = 'Paid'; item.method = b.method || item.method || 'Cash'; save();
      return send(res, 200, { payment: item }); }
    if (method === 'POST' && action === 'renew') {
      const months = Number(b.months || b.planMonths || item.planMonths || 1);
      const base = item.expiryDate && item.expiryDate > today() ? new Date(item.expiryDate) : new Date();
      base.setMonth(base.getMonth() + months);
      item.expiryDate = base.toISOString().slice(0, 10); item.planMonths = months;
      if (b.planId) item.planId = b.planId; if (b.planName) item.planName = b.planName;
      save(); return send(res, 200, { member: computed(item) }); }
    if (method === 'POST' && action === 'progress') {
      item.progressLogs = item.progressLogs || [];
      item.progressLogs.unshift({ ...b, date: b.date || today() }); save();
      return send(res, 200, { member: computed(item) }); }
    if (method === 'POST' && action === 'review') {
      item.reviews = item.reviews || [];
      item.reviews.unshift({ ...b, by: c.name, date: today() });
      item.reviewCount = item.reviews.length;
      item.rating = item.reviews.reduce((s, r) => s + Number(r.rating || 0), 0) / item.reviewCount;
      save(); return send(res, 200, { trainer: item }); }
    if (method === 'PUT') {
      if (role !== 'owner' && !(seg[1] === 'support')) return send(res, 403, { error: 'Sirf owner edit kar sakta hai.' });
      const { password, ...rest } = b; Object.assign(item, rest);
      if (seg[1] === 'trainers' && password) {
        const u = db.users.find(x => x.entityId === item.id);
        if (u) u.passwordHash = hashPw(String(password));
        else db.users.push({ id: id('user'), role: 'trainer', entityId: item.id, name: item.name,
          email: String(item.email || '').toLowerCase(), phone: normPhone(item.phone),
          username: String(item.email || '').toLowerCase(), passwordHash: hashPw(String(password)) });
      }
      save(); return send(res, 200, { item, member: seg[1] === 'members' ? computed(item) : undefined }); }
    if (method === 'DELETE') {
      if (role !== 'owner') return send(res, 403, { error: 'Sirf owner delete kar sakta hai.' });
      db[collName] = coll.filter(x => x.id !== itemId); save(); return send(res, 200, { ok: true }); }
  }
  // PT packages (owner-managed, shown on gallery-plans page)
  if (p === '/api/pt-packages' && method === 'POST' && role === 'owner') {
    const item = { ...b, id: b.id || id('pt') }; db.pt_packages.unshift(item); save();
    return send(res, 200, { item }); }
  return send(res, 404, { error: 'Route not found.' });
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    let file;
    if (url.pathname.startsWith('/uploads/'))
      file = path.join(UPLOAD_DIR, path.basename(url.pathname));
    else file = path.join(PUBLIC_DIR, url.pathname === '/' ? 'index.html' : url.pathname);
    if (!file.startsWith(PUBLIC_DIR) && !file.startsWith(UPLOAD_DIR)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, data) => {
      if (err) { // SPA fallback
        return fs.readFile(path.join(PUBLIC_DIR, 'index.html'), (e2, d2) => {
          res.writeHead(e2 ? 404 : 200, { 'Content-Type': 'text/html' }); res.end(d2 || 'Not found'); });
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
      res.end(data);
    });
  } catch (e) { send(res, 500, { error: 'Server error.' }); }
}).listen(PORT, () => console.log('Fit With Rishi chal raha hai: http://localhost:' + PORT));
