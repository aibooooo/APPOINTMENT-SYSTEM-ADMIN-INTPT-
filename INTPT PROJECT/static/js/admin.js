"use strict";

var seatType = (window.ADMIN_SEAT_TYPE || 'cubicle');

let currentCubicleId   = null;
let currentCubicleNum  = null;
let allCubicles        = [];
let allBookings        = [];

(function init() {
  const picker = document.getElementById('adminDatePicker');
  picker.value = todayStr();
  document.getElementById('topbarDate').textContent =
    new Date().toLocaleDateString('en-US', { weekday:'long', year:'numeric', month:'long', day:'numeric' });

  loadAdminData();

  picker.addEventListener('keydown', e => { if (e.key === 'Enter') loadAdminData(); });
})();


function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}


async function loadAdminData() {
  const date = document.getElementById('adminDatePicker').value || todayStr();

  try {
    const [cubicleRes, bookingRes] = await Promise.all([
      fetch(`/api/cubicles/${date}?type=${seatType}&approved_only=1`),
      fetch(`/api/admin/all_bookings?date=${date}&type=${seatType}`)
    ]);

    allCubicles = await cubicleRes.json();
    allBookings = await bookingRes.json();

    renderAdminGrid();
    renderBookingsTable();
    updateStats();
  } catch(e) {
    console.error('Failed to load admin data:', e);
    document.getElementById('adminCubicleGrid').innerHTML =
      '<p style="color:#e74c3c;grid-column:1/-1;">Failed to load data. Check connection.</p>';
  }
}

function updateStats() {
  const counts = { green: 0, yellow: 0, red: 0, gray: 0 };
  allCubicles.forEach(c => { counts[c.color] = (counts[c.color] || 0) + 1; });

  document.getElementById('statAvailable').textContent = counts.green  || 0;
  document.getElementById('statPartial').textContent   = counts.yellow || 0;
  document.getElementById('statFull').textContent      = counts.red    || 0;
  document.getElementById('statTotal').textContent     = allBookings.length;
}


function renderAdminGrid() {
  const grid = document.getElementById('adminCubicleGrid');
  grid.innerHTML = '';

  allCubicles.forEach(c => {
    const card = document.createElement('div');
    card.className = `admin-cubicle-card ${c.color}`;

    const statusLabel = {
      green:  'Available',
      yellow: 'Almost Full',
      red:    'Fully Booked',
      gray:   'Unavailable'
    }[c.color] || 'Available';

    card.innerHTML = `
      <span class="view-badge"><i class="fa fa-eye"></i> View</span>
      <div class="card-num">${c.number}</div>
      <div class="card-status">${statusLabel}</div>
      <div class="card-count">${c.booked_count} / ${c.total_slots} slots booked</div>`;

    card.addEventListener('click', () => openCubicleModal(c));
    grid.appendChild(card);
  });
}


function renderBookingsTable() {
  const tbody = document.getElementById('bookingsTableBody');
  const count = document.getElementById('tableCount');

  count.textContent = `${allBookings.length} booking${allBookings.length !== 1 ? 's' : ''}`;

  if (allBookings.length === 0) {
    tbody.innerHTML = '<tr><td colspan="12" style="text-align:center;padding:32px;color:#aaa;">No bookings found for this date.</td></tr>';
    return;
  }

  tbody.innerHTML = '';
  allBookings.forEach((b, i) => {
    const tr = document.createElement('tr');
    const statusClass = `status-${b.status || 'confirmed'}`;
    tr.innerHTML = `
      <td>${i + 1}</td>
      <td><strong>${b.cubicle_number}</strong></td>
      <td>${b.slot_label}</td>
      <td>${escHtml(b.student_id)}</td>
      <td>${escHtml(b.last_name)}, ${escHtml(b.first_name)}</td>
      <td>${escHtml(b.department)}</td>
      <td>${escHtml(b.course)}</td>
      <td>${escHtml(b.section)}</td>
      <td>${b.amount}</td>
      <td>${escHtml(b.reason)}</td>
      <td><span class="status-badge ${statusClass}">${b.status || 'confirmed'}</span></td>
      <td>${b.created_at ? b.created_at.substring(0,16) : '—'}</td>`;
    tbody.appendChild(tr);
  });
}


async function openCubicleModal(cubicle) {
  currentCubicleId  = cubicle.id;
  currentCubicleNum = cubicle.number;

  const date = document.getElementById('adminDatePicker').value || todayStr();

  var label = seatType === 'table' ? 'Table' : 'Cubicle';
  document.getElementById('adminModalTitle').textContent = `${label} ${cubicle.number} — Booking Archives`;
  document.getElementById('adminModalMeta').textContent  = `Date: ${date}  |  ${cubicle.booked_count}/${cubicle.total_slots} slots booked`;
  document.getElementById('adminModalBody').innerHTML    =
    '<div class="no-bookings-msg"><i class="fa fa-spinner fa-spin"></i>&nbsp;Loading archives…</div>';

  document.getElementById('adminCubicleModal').classList.add('open');

  try {
    const res = await fetch('/api/admin/slot_bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cubicle_id: cubicle.id, date })
    });
    const bookings = await res.json();
    renderModalArchives(bookings, cubicle);
  } catch(e) {
    document.getElementById('adminModalBody').innerHTML =
      '<div class="no-bookings-msg" style="color:#e74c3c;"><i class="fa fa-circle-xmark"></i><br>Failed to load archives.</div>';
  }
}

function renderModalArchives(bookings, cubicle) {
  const body = document.getElementById('adminModalBody');

  if (bookings.length === 0) {
    body.innerHTML = `
      <div class="no-bookings-msg">
        <i class="fa fa-calendar-xmark"></i>
        No bookings found for Cubicle ${cubicle.number} on this date.
      </div>`;
    return;
  }

  body.innerHTML = '';

  bookings.forEach(b => {
    const card = document.createElement('div');
    card.className = 'booking-archive-card';
    card.innerHTML = `
      <span class="archive-slot-tag"><i class="fa fa-clock"></i>&nbsp;${escHtml(b.slot_label)}</span>
      <div class="archive-grid">
        <div class="archive-field">
          <span class="field-label">Student ID</span>
          <span class="field-val">${escHtml(b.student_id)}</span>
        </div>
        <div class="archive-field">
          <span class="field-label">Last Name</span>
          <span class="field-val">${escHtml(b.last_name)}</span>
        </div>
        <div class="archive-field">
          <span class="field-label">First Name</span>
          <span class="field-val">${escHtml(b.first_name)}</span>
        </div>
        <div class="archive-field">
          <span class="field-label">Department</span>
          <span class="field-val">${escHtml(b.department)}</span>
        </div>
        <div class="archive-field">
          <span class="field-label">Course</span>
          <span class="field-val">${escHtml(b.course)}</span>
        </div>
        <div class="archive-field">
          <span class="field-label">Section</span>
          <span class="field-val">${escHtml(b.section)}</span>
        </div>
        <div class="archive-field">
          <span class="field-label">Amount (Persons)</span>
          <span class="field-val">${b.amount}</span>
        </div>
        <div class="archive-field">
          <span class="field-label">Status</span>
          <span class="field-val"><span class="status-badge status-${b.status}">${b.status}</span></span>
        </div>
        <div class="archive-field">
          <span class="field-label">Booked At</span>
          <span class="field-val">${b.created_at ? b.created_at.substring(0,16) : '—'}</span>
        </div>
        <div class="archive-field reason-full">
          <span class="field-label">Reason for Booking</span>
          <span class="field-val">${escHtml(b.reason)}</span>
        </div>
      </div>`;
    body.appendChild(card);
  });
}

function closeAdminModal() {
  document.getElementById('adminCubicleModal').classList.remove('open');
}

document.getElementById('adminCubicleModal').addEventListener('click', function(e) {
  if (e.target === this) closeAdminModal();
});

function escHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
