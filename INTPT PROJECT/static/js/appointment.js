(function () {
  var S = window.STUDENT || {};
  var selectedDate    = null;
  var selectedCubicle = null;
  var selectedSlots   = [];
  var selectedType    = 'cubicle';

  function init() {
    buildDateStrip();
    loadDepartments();
    if (S.last_name)   document.getElementById('fLastName').value  = S.last_name;
    if (S.first_name)  document.getElementById('fFirstName').value = S.first_name;
    if (S.student_id)  document.getElementById('fStudentId').value = S.student_id;
  }

  document.getElementById('typeCubicle').addEventListener('click', function () { setType('cubicle'); });
  document.getElementById('typeTable').addEventListener('click',   function () { setType('table');   });

  function setType(t) {
    selectedType = t;
    document.getElementById('typeCubicle').classList.toggle('active', t === 'cubicle');
    document.getElementById('typeTable').classList.toggle('active',   t === 'table');
    document.getElementById('amountGroup').style.display = t === 'table' ? 'block' : 'none';
    selectedCubicle = null;
    selectedSlots   = [];
    clearSlotErrors();
    resetRight();
    if (selectedDate) {
      loadCubicles(selectedDate);
    } else {
      document.getElementById('cubicleGrid').innerHTML =
        '<div class="cubicle-placeholder">Select a date to view ' +
        (t === 'cubicle' ? 'cubicles' : 'tables') + '</div>';
    }
  }

  /* ── Date strip: show Mon–Fri of current week (past days grayed).
        On Sat/Sun show NEXT week so students can book ahead.          ── */
  function buildDateStrip() {
    var strip    = document.getElementById('dateStrip');
    strip.innerHTML = '';
    var fullDays = ['SUNDAY','MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY'];
    var months   = ['JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY',
                    'AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER'];

    var today = new Date();
    today.setHours(0, 0, 0, 0);
    var dow = today.getDay(); // 0=Sun … 6=Sat

    // Find Monday of the display week
    var monday = new Date(today);
    if (dow === 0) {                         // Sunday  → next Monday
      monday.setDate(today.getDate() + 1);
    } else if (dow === 6) {                  // Saturday → next Monday
      monday.setDate(today.getDate() + 2);
    } else {                                 // Mon–Fri  → this Monday
      monday.setDate(today.getDate() - (dow - 1));
    }

    for (var i = 0; i < 5; i++) {
      var d = new Date(monday);
      d.setDate(monday.getDate() + i);
      var isPast = d < today;
      (function (copy, past) {
        var card = document.createElement('div');
        card.className   = 'date-card' + (past ? ' past' : '');
        card.dataset.date = fmtDate(copy);
        card.innerHTML   =
          '<div class="day-name">'  + fullDays[copy.getDay()] + '</div>' +
          '<div class="date-info">' + months[copy.getMonth()] + ' ' + copy.getDate() + '</div>' +
          '<div class="time-range">8:00AM &ndash; 5:00PM</div>';
        if (!past) {
          card.addEventListener('click', function () { selectDate(card); });
        }
        strip.appendChild(card);
      })(new Date(d), isPast);
    }
  }

  function fmtDate(d) {
    return d.getFullYear() + '-' +
      String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0');
  }

  function selectDate(card) {
    document.querySelectorAll('.date-card').forEach(function (c) { c.classList.remove('active'); });
    card.classList.add('active');
    selectedDate    = card.dataset.date;
    selectedCubicle = null;
    selectedSlots   = [];
    clearSlotErrors();
    resetRight();
    loadCubicles(selectedDate);
  }

  function loadCubicles(date) {
    document.getElementById('cubicleGrid').innerHTML =
      '<div class="cubicle-placeholder">Loading...</div>';
    fetch('/api/cubicles/' + date + '?type=' + selectedType)
      .then(function (r) { return r.json(); })
      .then(renderCubicles);
  }

  function renderCubicles(list) {
    var grid = document.getElementById('cubicleGrid');
    grid.innerHTML = '';
    if (!list.length) {
      grid.innerHTML = '<div class="cubicle-placeholder">No seats available</div>';
      return;
    }
    list.forEach(function (c) {
      var btn = document.createElement('button');
      btn.type      = 'button';
      btn.className = 'cubicle-pill ' + c.color;
      btn.dataset.id = c.id;
      btn.textContent = c.number;
      if (c.color !== 'red' && c.color !== 'gray') {
        btn.addEventListener('click', function () { selectCubicle(btn, c); });
      }
      grid.appendChild(btn);
    });
  }

  function selectCubicle(btn, cubicle) {
    document.querySelectorAll('.cubicle-pill').forEach(function (b) { b.classList.remove('selected'); });
    btn.classList.add('selected');
    selectedCubicle = cubicle;
    selectedSlots   = [];
    clearSlotErrors();
    document.getElementById('hCubicleId').value   = cubicle.id;
    document.getElementById('hCubicleType').value = selectedType;
    loadSlots(cubicle.id, selectedDate);
    document.getElementById('slotsWrap').style.display    = 'block';
    document.getElementById('bookingForm').style.display  = 'none';
    document.getElementById('formHint').style.display     = 'block';
    document.getElementById('seatPlaceholder').style.display = 'block';
    document.getElementById('seatSelected').style.display    = 'none';
  }

  function loadSlots(cubicleId, date) {
    fetch('/api/slot_availability', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ cubicle_id: cubicleId, date: date })
    })
      .then(function (r) { return r.json(); })
      .then(renderSlots);
  }

  function renderSlots(slots) {
    var grid = document.getElementById('slotsGrid');
    grid.innerHTML = '';
    slots.forEach(function (s) {
      var btn = document.createElement('button');
      btn.type      = 'button';
      btn.className = 'slot-pill' + (s.is_booked ? ' booked' : '');
      btn.textContent = s.slot_label;
      btn.dataset.id  = s.id;
      if (!s.is_booked) {
        btn.addEventListener('click', function () { toggleSlot(btn, s); });
      }
      grid.appendChild(btn);
    });
  }

  function clearSlotErrors() {
    var maxErr = document.getElementById('slotsMaxError');
    var conErr = document.getElementById('slotsConsecError');
    if (maxErr) maxErr.classList.remove('show');
    if (conErr) conErr.classList.remove('show');
  }

  /* ── Slot toggle: max 2 + must be consecutive hours ── */
  function toggleSlot(btn, slot) {
    var idx = -1;
    for (var i = 0; i < selectedSlots.length; i++) {
      if (selectedSlots[i].id === slot.id) { idx = i; break; }
    }
    var maxErr = document.getElementById('slotsMaxError');
    var conErr = document.getElementById('slotsConsecError');

    if (idx >= 0) {
      // Deselect
      selectedSlots.splice(idx, 1);
      btn.classList.remove('selected');
      if (maxErr) maxErr.classList.remove('show');
      if (conErr) conErr.classList.remove('show');
    } else if (selectedSlots.length >= 2) {
      if (maxErr) maxErr.classList.add('show');
      return;
    } else if (selectedSlots.length === 1) {
      // Must be adjacent (±1 slot_order)
      var diff = Math.abs(slot.slot_order - selectedSlots[0].slot_order);
      if (diff !== 1) {
        if (conErr) conErr.classList.add('show');
        return;
      }
      if (conErr) conErr.classList.remove('show');
      selectedSlots.push(slot);
      btn.classList.add('selected');
    } else {
      selectedSlots.push(slot);
      btn.classList.add('selected');
    }
    updateSeatDisplay();
  }

  function updateSeatDisplay() {
    if (selectedSlots.length === 0) {
      document.getElementById('seatPlaceholder').style.display = 'block';
      document.getElementById('seatSelected').style.display    = 'none';
      document.getElementById('bookingForm').style.display     = 'none';
      document.getElementById('formHint').style.display        = 'block';
      document.getElementById('hTimeSlotId').value  = '';
      document.getElementById('hTimeSlotId2').value = '';
      return;
    }
    var prefix   = selectedType === 'table' ? 'Table ' : 'Cubicle ';
    var timeText = selectedSlots.map(function (s) { return s.slot_label; }).join(' + ');
    document.getElementById('selCubicle').textContent = prefix + selectedCubicle.number;
    document.getElementById('selTime').textContent    = timeText;
    document.getElementById('selDate').textContent    = selectedDate;
    document.getElementById('hTimeSlotId').value      = selectedSlots[0].id;
    document.getElementById('hTimeSlotId2').value     = selectedSlots.length > 1 ? selectedSlots[1].id : '';
    document.getElementById('hBookingDate').value     = selectedDate;
    document.getElementById('seatPlaceholder').style.display = 'none';
    document.getElementById('seatSelected').style.display    = 'block';
    document.getElementById('bookingForm').style.display     = 'block';
    document.getElementById('formHint').style.display        = 'none';
  }

  function resetRight() {
    document.getElementById('slotsWrap').style.display    = 'none';
    document.getElementById('bookingForm').style.display  = 'none';
    document.getElementById('formHint').style.display     = 'block';
    document.getElementById('seatPlaceholder').style.display = 'block';
    document.getElementById('seatSelected').style.display    = 'none';
  }

  function loadDepartments() {
    fetch('/api/departments')
      .then(function (r) { return r.json(); })
      .then(function (depts) {
        var sel = document.getElementById('fDepartment');
        sel.innerHTML = '<option value="">Select Department</option>';
        depts.forEach(function (d) {
          var opt = document.createElement('option');
          opt.value = d.id;
          opt.textContent = d.code + ' - ' + d.name;
          sel.appendChild(opt);
        });
      });
  }

  document.getElementById('fDepartment').addEventListener('change', function () {
    var id = this.value;
    var cs = document.getElementById('fCourse');
    cs.innerHTML = '<option value="">Select Course</option>';
    if (!id) return;
    fetch('/api/courses/' + id)
      .then(function (r) { return r.json(); })
      .then(function (courses) {
        courses.forEach(function (c) {
          var o = document.createElement('option');
          o.value = c.id;
          o.textContent = c.name;
          cs.appendChild(o);
        });
      });
  });

  document.getElementById('bookingForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var bookErr = document.getElementById('bookingError');
    if (bookErr) bookErr.style.display = 'none';

    var slotIds = selectedSlots.map(function (s) { return s.id; });
    var amount  = selectedType === 'cubicle'
      ? 1
      : (parseInt(document.getElementById('fAmount').value) || 2);

    var payload = {
      department_id: document.getElementById('fDepartment').value,
      course_id:     document.getElementById('fCourse').value,
      section:       document.getElementById('fSection').value,
      amount:        amount,
      reason:        document.getElementById('fReason').value,
      cubicle_id:    document.getElementById('hCubicleId').value,
      cubicle_type:  document.getElementById('hCubicleType').value,
      time_slot_ids: slotIds,
      booking_date:  document.getElementById('hBookingDate').value
    };

    fetch('/api/book', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(payload)
    })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data.success) {
          var timeText = selectedSlots.map(function (s) { return s.slot_label; }).join(' + ');
          var refLabel = data.booking_ref ? ' &nbsp;&bull;&nbsp; Ref: <strong>' + data.booking_ref + '</strong>' : '';
          document.getElementById('modalRef').innerHTML =
            'Booking #<strong>' + data.booking_id + '</strong>' + refLabel + '<br/>' +
            (selectedType === 'table' ? 'Table ' : 'Cubicle ') + selectedCubicle.number +
            ' &nbsp;&bull;&nbsp; ' + timeText + ' &nbsp;&bull;&nbsp; ' + selectedDate;
          document.getElementById('successModal').style.display = 'flex';
          loadCubicles(selectedDate);
          document.getElementById('fSection').value = '';
          document.getElementById('fAmount').value  = '2';
          document.getElementById('fReason').value  = '';
          selectedCubicle = null;
          selectedSlots   = [];
          resetRight();
          clearSlotErrors();
          document.querySelectorAll('.cubicle-pill').forEach(function (b) { b.classList.remove('selected'); });
        } else {
          if (bookErr) {
            bookErr.textContent  = data.message || 'Booking failed. Please try again.';
            bookErr.style.display = 'block';
          }
        }
      })
      .catch(function () {
        if (bookErr) {
          bookErr.textContent  = 'Network error. Please try again.';
          bookErr.style.display = 'block';
        }
      });
  });

  window.openStatusModal = function () {
    var modal = document.getElementById('statusModal');
    var body  = document.getElementById('statusBody');
    body.innerHTML = '<p style="color:#aaa;font-size:13px;padding:8px 0">Loading...</p>';
    modal.style.display = 'flex';
    fetch('/api/my_bookings')
      .then(function (r) { return r.json(); })
      .then(function (list) {
        if (!list.length) {
          body.innerHTML = '<p style="color:#aaa;font-size:13px">No bookings found.</p>';
          return;
        }
        body.innerHTML = list.map(function (b) {
          var timeLabel = b.slot_label + (b.slot_label_2 ? ' + ' + b.slot_label_2 : '');
          var seatLabel = (b.cubicle_type === 'table' ? 'Table ' : 'Cubicle ') + b.cubicle_number;
          var refTag = b.booking_ref ? '<span class="bk-ref"> &bull; ' + esc(b.booking_ref) + '</span>' : '';
          return '<div class="bk-card">' +
            '<div class="bk-row"><span class="bk-lbl">Ref:</span><strong>' + esc(b.booking_ref || ('#' + b.id)) + '</strong></div>' +
            '<div class="bk-row"><span class="bk-lbl">Date:</span>' + b.booking_date + ' &nbsp; ' + timeLabel + '</div>' +
            '<div class="bk-row"><span class="bk-lbl">Seat:</span>' + esc(seatLabel) + '</div>' +
            '<div class="bk-row"><span class="bk-lbl">Course:</span>' + esc(b.course) + '</div>' +
            '<div class="bk-row"><span class="bk-lbl">Reason:</span>' + esc(b.reason) + '</div>' +
            '<div class="bk-row"><span class="bk-lbl">Status:</span><span class="status-badge ' +
            b.status + '">' + b.status.toUpperCase() + '</span></div>' +
            '</div>';
        }).join('');
      });
  };

  /* ── NOTIFICATIONS ── */
  var _notifLoaded = false;

  function loadNotifCount() {
    fetch('/api/notifications')
      .then(function(r) { return r.json(); })
      .then(function(list) {
        var unread = list.filter(function(n) { return !n.is_read; }).length;
        var badge  = document.getElementById('notifBadge');
        if (unread > 0) {
          badge.textContent    = unread > 9 ? '9+' : unread;
          badge.style.display  = 'flex';
        } else {
          badge.style.display  = 'none';
        }
      })
      .catch(function() {});
  }

  window.openNotifications = function() {
    var modal = document.getElementById('notifModal');
    var body  = document.getElementById('notifBody');
    modal.style.display = 'flex';
    body.innerHTML = '<div class="notif-empty"><i class="fa fa-spinner fa-spin"></i>Loading…</div>';
    fetch('/api/notifications')
      .then(function(r) { return r.json(); })
      .then(function(list) {
        if (!list.length) {
          body.innerHTML = '<div class="notif-empty"><i class="fa fa-bell-slash"></i>No notifications yet.</div>';
          return;
        }
        body.innerHTML = list.map(function(n) {
          var isApproved = n.message.indexOf('APPROVED') !== -1;
          var isRejected = n.message.indexOf('REJECTED') !== -1;
          var iconClass  = isApproved ? 'approved' : (isRejected ? 'rejected' : 'default');
          var iconSymbol = isApproved ? 'fa-circle-check' : (isRejected ? 'fa-circle-xmark' : 'fa-bell');
          return '<div class="notif-item' + (n.is_read ? '' : ' unread') + '">' +
            '<div class="notif-icon ' + iconClass + '"><i class="fa ' + iconSymbol + '"></i></div>' +
            '<div class="notif-content">' +
              '<div class="notif-ref">' + esc(n.booking_ref || '') + '</div>' +
              '<div class="notif-msg">' + esc(n.message) + '</div>' +
              '<div class="notif-time">' + n.created_at + '</div>' +
            '</div>' +
          '</div>';
        }).join('');
        // Mark as read
        fetch('/api/notifications/read', { method: 'POST' });
        document.getElementById('notifBadge').style.display = 'none';
      })
      .catch(function() {
        body.innerHTML = '<div class="notif-empty">Failed to load notifications.</div>';
      });
  };

  window.closeNotifications = function() {
    document.getElementById('notifModal').style.display = 'none';
  };

  function esc(s) {
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  document.addEventListener('DOMContentLoaded', function() {
    init();
    loadNotifCount();
    // Poll every 30s for new notifications
    setInterval(loadNotifCount, 30000);
  });
})();
