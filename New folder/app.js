/**
 * ═══════════════════════════════════════════════════
 *  app.js — Learn Easy Academy Payment Management
 *  Database: localStorage (no backend required)
 * ═══════════════════════════════════════════════════
 */

/* ─────────────────────────────────────────
   CONFIG
───────────────────────────────────────── */
const ADMIN_USERNAME = 'admin';
const ADMIN_PASSWORD = 'admin@123';

const LS_STUDENTS = 'lea_students';   // key for students array
const LS_PAYMENTS = 'lea_payments';   // key for payments array

/* ─────────────────────────────────────────
   STATE
───────────────────────────────────────── */
let currentUser      = null;   // { role, id, name, ... }
let allStudentsCache = [];     // cached for search/filter

/* ─────────────────────────────────────────
   LOCAL STORAGE HELPERS
───────────────────────────────────────── */

/** Load all students from localStorage */
function getStudents() {
  try {
    return JSON.parse(localStorage.getItem(LS_STUDENTS)) || [];
  } catch { return []; }
}

/** Save students array to localStorage */
function saveStudents(students) {
  localStorage.setItem(LS_STUDENTS, JSON.stringify(students));
}

/** Load all payment records from localStorage */
function getPayments() {
  try {
    return JSON.parse(localStorage.getItem(LS_PAYMENTS)) || [];
  } catch { return []; }
}

/** Save payments array to localStorage */
function savePayments(payments) {
  localStorage.setItem(LS_PAYMENTS, JSON.stringify(payments));
}

/** Find a student by ID (case-insensitive) */
function findStudent(id) {
  return getStudents().find(s => s.studentId.toUpperCase() === id.toUpperCase());
}

/** Get all payments for a specific student ID */
function getStudentPayments(studentId) {
  return getPayments().filter(p => p.studentId.toUpperCase() === studentId.toUpperCase());
}

/** Calculate total paid for a student */
function totalPaidFor(studentId) {
  return getStudentPayments(studentId).reduce((sum, p) => sum + (p.paidAmount || 0), 0);
}

/* ─────────────────────────────────────────
   FORMATTING HELPERS
───────────────────────────────────────── */

function fmt(n) {
  return 'BDT ' + Number(n || 0).toLocaleString();
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function currentMonth() {
  return new Date().toISOString().slice(0, 7);
}

function statusBadge(paid, fee) {
  const due = fee - paid;
  if (paid === 0)   return '<span class="badge badge-due">Unpaid</span>';
  if (due <= 0)     return '<span class="badge badge-paid">Paid</span>';
  return '<span class="badge badge-partial">Partial</span>';
}

function setFeedback(id, msg, isError = true) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = msg;
  el.style.color = isError ? 'var(--danger)' : 'var(--accent)';
}

/* ─────────────────────────────────────────
   SCREEN NAVIGATION
───────────────────────────────────────── */

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

/* ─────────────────────────────────────────
   LOGIN
───────────────────────────────────────── */

function switchLoginTab(tab) {
  const isAdmin = tab === 'admin';
  document.getElementById('adminLoginForm').style.display   = isAdmin ? 'block' : 'none';
  document.getElementById('studentLoginForm').style.display = isAdmin ? 'none'  : 'block';
  document.getElementById('tabAdmin').classList.toggle('active', isAdmin);
  document.getElementById('tabStudent').classList.toggle('active', !isAdmin);
  setFeedback('loginError', '');
}

function loginAdmin() {
  const user = document.getElementById('adminUser').value.trim();
  const pass = document.getElementById('adminPass').value;

  if (!user || !pass) {
    setFeedback('loginError', 'Please enter username and password.');
    return;
  }
  if (user !== ADMIN_USERNAME || pass !== ADMIN_PASSWORD) {
    setFeedback('loginError', 'Invalid username or password.');
    return;
  }

  currentUser = { role: 'admin' };
  setFeedback('loginError', '');
  showScreen('adminPanel');
  loadDashboard();
}

function loginStudent() {
  const id     = document.getElementById('stuLoginId').value.trim().toUpperCase();
  const mobile = document.getElementById('stuLoginMobile').value.trim();

  if (!id || !mobile) {
    setFeedback('loginError', 'Please enter Student ID and mobile number.');
    return;
  }

  const stu = findStudent(id);
  if (!stu || stu.mobile !== mobile) {
    setFeedback('loginError', 'Invalid Student ID or mobile number.');
    return;
  }

  currentUser = { role: 'student', ...stu };
  document.getElementById('stuNavName').textContent = stu.name;
  setFeedback('loginError', '');
  showScreen('studentPanel');
  populateStudentPanel(stu);
}

function logout() {
  currentUser = null;
  allStudentsCache = [];
  document.getElementById('adminUser').value    = '';
  document.getElementById('adminPass').value    = '';
  document.getElementById('stuLoginId').value   = '';
  document.getElementById('stuLoginMobile').value = '';
  showScreen('loginScreen');
}

/* ─────────────────────────────────────────
   ADMIN — NAVIGATION
───────────────────────────────────────── */

function showAdminSection(id, el) {
  document.querySelectorAll('#adminPanel .page-section').forEach(s => s.classList.remove('active'));
  document.getElementById(id + 'Section').classList.add('active');
  document.querySelectorAll('#adminPanel .sidebar-nav a').forEach(a => a.classList.remove('active'));
  if (el) el.classList.add('active');
  if (id === 'dashboard') loadDashboard();
  if (id === 'students')  loadAllStudents();
}

/* ─────────────────────────────────────────
   ADMIN — DASHBOARD
───────────────────────────────────────── */

function loadDashboard() {
  const students = getStudents();
  const payments = getPayments();

  const totalStudents  = students.length;
  const totalCollected = payments.reduce((s, p) => s + (p.paidAmount || 0), 0);

  let totalDue = 0;
  students.forEach(stu => {
    const paid = payments
      .filter(p => p.studentId.toUpperCase() === stu.studentId.toUpperCase())
      .reduce((s, p) => s + (p.paidAmount || 0), 0);
    totalDue += Math.max(0, (stu.monthlyFee || 0) - paid);
  });

  document.getElementById('dashTotal').textContent     = totalStudents;
  document.getElementById('dashCollected').textContent = fmt(totalCollected);
  document.getElementById('dashDue').textContent       = fmt(totalDue);

  // Recent 5 payments
  const recent = [...payments].reverse().slice(0, 5);
  const tbody  = document.getElementById('recentPaymentsBody');
  tbody.innerHTML = '';

  if (!recent.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty-cell">No payments yet</td></tr>';
    return;
  }

  recent.forEach(p => {
    const stu = findStudent(p.studentId);
    const fee = stu ? (stu.monthlyFee || 0) : 0;
    tbody.innerHTML += `
      <tr>
        <td>${p.studentId}</td>
        <td>${stu ? stu.name : '–'}</td>
        <td>${fmt(p.paidAmount)}</td>
        <td>${p.payDate || '–'}</td>
        <td>${statusBadge(p.paidAmount, fee)}</td>
      </tr>`;
  });
}

/* ─────────────────────────────────────────
   ADMIN — ADD STUDENT
───────────────────────────────────────── */

function addStudent() {
  const id     = document.getElementById('newStuId').value.trim().toUpperCase();
  const name   = document.getElementById('newStuName').value.trim();
  const cls    = document.getElementById('newStuClass').value.trim();
  const mobile = document.getElementById('newStuMobile').value.trim();
  const fee    = parseFloat(document.getElementById('newStuFee').value) || 0;
  const pass   = document.getElementById('newStuPass').value.trim();

  if (!id || !name || !cls || !mobile || !fee || !pass) {
    setFeedback('addStudentMsg', 'All fields are required.');
    return;
  }

  const students = getStudents();
  if (students.find(s => s.studentId.toUpperCase() === id)) {
    setFeedback('addStudentMsg', 'Student ID already exists: ' + id);
    return;
  }

  students.push({
    studentId:  id,
    name,
    class:      cls,
    mobile,
    monthlyFee: fee,
    password:   pass,
    createdAt:  new Date().toISOString()
  });

  saveStudents(students);
  setFeedback('addStudentMsg', '✔ Student added successfully!', false);
  clearAddForm();
}

function clearAddForm() {
  ['newStuId','newStuName','newStuClass','newStuMobile','newStuFee','newStuPass']
    .forEach(id => { document.getElementById(id).value = ''; });
}

/* ─────────────────────────────────────────
   ADMIN — ALL STUDENTS TABLE
───────────────────────────────────────── */

function loadAllStudents() {
  allStudentsCache = getStudents();
  renderStudentsTable(allStudentsCache);
}

function renderStudentsTable(list) {
  const tbody = document.getElementById('allStudentsBody');
  tbody.innerHTML = '';

  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="9" class="empty-cell">No students found</td></tr>';
    return;
  }

  list.forEach(stu => {
    const paid = totalPaidFor(stu.studentId);
    const fee  = stu.monthlyFee || 0;
    const due  = Math.max(0, fee - paid);

    tbody.innerHTML += `
      <tr>
        <td><strong>${stu.studentId}</strong></td>
        <td>${stu.name}</td>
        <td>${stu.class}</td>
        <td>${stu.mobile}</td>
        <td>${fmt(fee)}</td>
        <td style="color:var(--accent); font-weight:600;">${fmt(paid)}</td>
        <td style="color:var(--danger); font-weight:600;">${fmt(due)}</td>
        <td>${statusBadge(paid, fee)}</td>
        <td>
          <button class="btn btn-primary btn-sm"
            onclick='openPayModal(${JSON.stringify({ studentId: stu.studentId, name: stu.name })})'>
            Pay
          </button>
        </td>
      </tr>`;
  });
}

function filterStudents() {
  const q = document.getElementById('stuSearch').value.toLowerCase();
  const filtered = allStudentsCache.filter(s =>
    s.name.toLowerCase().includes(q) ||
    s.studentId.toLowerCase().includes(q)
  );
  renderStudentsTable(filtered);
}

/* ─────────────────────────────────────────
   ADMIN — UPDATE PAYMENT (form section)
───────────────────────────────────────── */

function updatePaymentFromForm() {
  const studentId = document.getElementById('payStudentId').value.trim().toUpperCase();
  const month     = document.getElementById('payMonth').value;
  const amount    = parseFloat(document.getElementById('payAmount').value) || 0;
  const payDate   = document.getElementById('payDate').value;

  if (!studentId || !month || !amount || !payDate) {
    setFeedback('paymentMsg', 'All fields are required.');
    return;
  }
  if (!findStudent(studentId)) {
    setFeedback('paymentMsg', 'Student not found: ' + studentId);
    return;
  }

  savePaymentRecord(studentId, month, amount, payDate);
  setFeedback('paymentMsg', '✔ Payment saved!', false);
}

/* ─────────────────────────────────────────
   PAYMENT RECORD — SHARED LOGIC
───────────────────────────────────────── */

/**
 * Add or update a payment record.
 * If a record for that student+month already exists, it's overwritten.
 */
function savePaymentRecord(studentId, month, amount, payDate) {
  const payments = getPayments();
  const idx = payments.findIndex(
    p => p.studentId.toUpperCase() === studentId.toUpperCase() && p.month === month
  );

  const record = { studentId: studentId.toUpperCase(), month, paidAmount: amount, payDate, updatedAt: new Date().toISOString() };

  if (idx > -1) {
    payments[idx] = record;
  } else {
    payments.push(record);
  }

  savePayments(payments);
}

/* ─────────────────────────────────────────
   PAYMENT MODAL (from student table)
───────────────────────────────────────── */

function openPayModal(stu) {
  document.getElementById('modalStuName').textContent  = stu.name;
  document.getElementById('modalStuId').value          = stu.studentId;
  document.getElementById('modalPayMonth').value       = currentMonth();
  document.getElementById('modalPayDate').value        = today();
  document.getElementById('modalPayAmount').value      = '';
  setFeedback('modalMsg', '');
  document.getElementById('payModal').classList.add('open');
}

function closeModal() {
  document.getElementById('payModal').classList.remove('open');
}

function submitModalPayment() {
  const studentId = document.getElementById('modalStuId').value;
  const month     = document.getElementById('modalPayMonth').value;
  const amount    = parseFloat(document.getElementById('modalPayAmount').value) || 0;
  const payDate   = document.getElementById('modalPayDate').value;

  if (!month || !amount || !payDate) {
    setFeedback('modalMsg', 'All fields are required.');
    return;
  }

  savePaymentRecord(studentId, month, amount, payDate);
  setFeedback('modalMsg', '✔ Saved!', false);
  setTimeout(() => {
    closeModal();
    loadAllStudents();
    loadDashboard();
  }, 800);
}

/* ─────────────────────────────────────────
   STUDENT PANEL — NAVIGATION
───────────────────────────────────────── */

function showStudentSection(id, el) {
  document.querySelectorAll('#studentPanel .page-section').forEach(s => s.classList.remove('active'));
  document.getElementById(id + 'Section').classList.add('active');
  document.querySelectorAll('#studentPanel .sidebar-nav a').forEach(a => a.classList.remove('active'));
  if (el) el.classList.add('active');
}

/* ─────────────────────────────────────────
   STUDENT PANEL — POPULATE
───────────────────────────────────────── */

function populateStudentPanel(stu) {
  const payments  = getStudentPayments(stu.studentId);
  const fee       = stu.monthlyFee || 0;
  const totalPaid = totalPaidFor(stu.studentId);
  const totalDue  = Math.max(0, fee - totalPaid);

  // Avatar initials
  const initials = stu.name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
  document.getElementById('stuAvatar').textContent = initials;

  // Profile card
  document.getElementById('stuProfileName').textContent   = stu.name;
  document.getElementById('stuProfileClass').textContent  = stu.class;
  document.getElementById('stuProfileId').textContent     = stu.studentId;
  document.getElementById('stuProfileMobile').textContent = stu.mobile;
  document.getElementById('stuProfileFee').textContent    = fmt(fee);

  // Stat cards
  document.getElementById('stuStatFee').textContent  = fmt(fee);
  document.getElementById('stuStatPaid').textContent = fmt(totalPaid);
  document.getElementById('stuStatDue').textContent  = fmt(totalDue);

  // Payment history table
  const tbody = document.getElementById('stuPayHistoryBody');
  tbody.innerHTML = '';

  if (!payments.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="empty-cell">No payment records yet</td></tr>';
  } else {
    // Sort by month descending
    const sorted = [...payments].sort((a, b) => b.month.localeCompare(a.month));
    sorted.forEach(p => {
      const paidAmt = p.paidAmount || 0;
      const due     = Math.max(0, fee - paidAmt);
      tbody.innerHTML += `
        <tr>
          <td>${p.month}</td>
          <td>${fmt(fee)}</td>
          <td style="color:var(--accent); font-weight:600;">${fmt(paidAmt)}</td>
          <td style="color:var(--danger); font-weight:600;">${fmt(due)}</td>
          <td>${p.payDate || '–'}</td>
          <td>${statusBadge(paidAmt, fee)}</td>
        </tr>`;
    });
  }

  // Pre-fill slip month picker
  document.getElementById('slipMonthPicker').value = currentMonth();
}

/* ─────────────────────────────────────────
   PAYMENT SLIP
───────────────────────────────────────── */

function showSlipPreview() {
  const stu   = currentUser;
  const month = document.getElementById('slipMonthPicker').value;

  if (!month) { alert('Please select a month.'); return; }

  const payments = getStudentPayments(stu.studentId);
  const record   = payments.find(p => p.month === month) || {};
  const fee      = stu.monthlyFee || 0;
  const paid     = record.paidAmount || 0;
  const due      = Math.max(0, fee - paid);

  // Fill slip fields
  document.getElementById('slipName').textContent       = stu.name;
  document.getElementById('slipStudentId').textContent  = stu.studentId;
  document.getElementById('slipClass').textContent      = stu.class;
  document.getElementById('slipMobile').textContent     = stu.mobile;
  document.getElementById('slipPayMonth').textContent   = month;
  document.getElementById('slipPayDate').textContent    = record.payDate || '–';
  document.getElementById('slipMonthlyFee').textContent = fmt(fee);
  document.getElementById('slipPaid').textContent       = fmt(paid);
  document.getElementById('slipDue').textContent        = fmt(due);
  document.getElementById('slipTotal').textContent      = fmt(fee);
  document.getElementById('slipGenDate').textContent    = new Date().toLocaleDateString();

  // Status stamp
  const stamp = document.getElementById('slipStamp');
  if (paid > 0 && due <= 0) {
    stamp.textContent = '✔ PAID';
    stamp.style.cssText = 'border-color:#0e9f6e; color:#0e9f6e;';
  } else if (paid > 0) {
    stamp.textContent = '⚠ PARTIAL';
    stamp.style.cssText = 'border-color:#d97706; color:#d97706;';
  } else {
    stamp.textContent = '✖ UNPAID';
    stamp.style.cssText = 'border-color:#e02424; color:#e02424;';
  }

  document.getElementById('slipContent').style.display = 'block';
}

function downloadSlip() {
  showSlipPreview();

  const el  = document.getElementById('slipContent');
  const stu = currentUser;
  const month = document.getElementById('slipMonthPicker').value || currentMonth();

  const opt = {
    margin:    [0.4, 0.4, 0.4, 0.4],
    filename:  `PaymentSlip_${stu.studentId}_${month}.pdf`,
    image:     { type: 'jpeg', quality: 0.98 },
    html2canvas: { scale: 2, useCORS: true },
    jsPDF:     { unit: 'in', format: 'a5', orientation: 'portrait' }
  };

  html2pdf().set(opt).from(el).save();
}

/* ─────────────────────────────────────────
   INIT — seed demo data & set defaults
───────────────────────────────────────── */

function seedDemoData() {
  // Only seed if no students exist yet
  if (getStudents().length > 0) return;

  const demoStudents = [
    { studentId: 'STU001', name: 'Rahim Uddin', class: 'Class 8', mobile: '01712345678', monthlyFee: 2000, password: '1234', createdAt: new Date().toISOString() },
    { studentId: 'STU002', name: 'Nusrat Jahan', class: 'Class 9', mobile: '01898765432', monthlyFee: 2500, password: '1234', createdAt: new Date().toISOString() },
    { studentId: 'STU003', name: 'Karim Hossain', class: 'Class 7', mobile: '01611223344', monthlyFee: 1800, password: '1234', createdAt: new Date().toISOString() }
  ];

  const demoPayments = [
    { studentId: 'STU001', month: '2025-03', paidAmount: 2000, payDate: '2025-03-05', updatedAt: new Date().toISOString() },
    { studentId: 'STU001', month: '2025-04', paidAmount: 1500, payDate: '2025-04-07', updatedAt: new Date().toISOString() },
    { studentId: 'STU002', month: '2025-03', paidAmount: 2500, payDate: '2025-03-03', updatedAt: new Date().toISOString() },
    { studentId: 'STU003', month: '2025-03', paidAmount: 1000, payDate: '2025-03-10', updatedAt: new Date().toISOString() }
  ];

  saveStudents(demoStudents);
  savePayments(demoPayments);
}

window.addEventListener('DOMContentLoaded', () => {
  seedDemoData();

  // Set default date/month fields
  document.getElementById('payDate').value  = today();
  document.getElementById('payMonth').value = currentMonth();
});
