from flask import Flask, render_template, request, jsonify, redirect, url_for, session
from functools import wraps
import mysql.connector
from mysql.connector import Error
from datetime import datetime
import hashlib

app = Flask(__name__)
app.secret_key = 'umak_library_secret_key_2024'

DB_CONFIG = {
    'host': 'localhost',
    'user': 'root',
    'password': '',
    'database': 'umak_library'
}

def get_db():
    try:
        conn = mysql.connector.connect(**DB_CONFIG)
        return conn
    except Error as e:
        print(f"Database connection error: {e}")
        return None

def hash_password(pw):
    return hashlib.sha256(pw.encode()).hexdigest()

def login_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if 'student_id' not in session:
            return redirect(url_for('login'))
        return f(*args, **kwargs)
    return decorated

def admin_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if not session.get('admin_logged_in'):
            return redirect(url_for('admin_login'))
        return f(*args, **kwargs)
    return decorated

@app.route('/')
def index():
    return redirect(url_for('login'))

@app.route('/admin/login', methods=['GET', 'POST'])
def admin_login():
    error = None
    if request.method == 'POST':
        username = request.form.get('username', '').strip()
        password = request.form.get('password', '').strip()
        if username == 'umak123' and password == 'group4':
            session['admin_logged_in'] = True
            return redirect(url_for('admin_cubicles'))
        else:
            error = 'Invalid credentials.'
    return render_template('admin_login.html', error=error)

@app.route('/admin/logout')
def admin_logout():
    session.pop('admin_logged_in', None)
    return redirect(url_for('admin_login'))

@app.route('/login', methods=['GET', 'POST'])
def login():
    error = None
    if request.method == 'POST':
        sid = request.form.get('student_id', '').strip()
        pw  = request.form.get('password', '').strip()
        conn = get_db()
        if conn:
            cursor = conn.cursor(dictionary=True)
            cursor.execute("SELECT * FROM students WHERE student_id = %s", (sid,))
            student = cursor.fetchone()
            cursor.close()  
            conn.close()
            if student and student['password'] == pw:
                session['student_id']  = student['student_id']
                session['first_name']  = student['first_name']
                session['last_name']   = student['last_name']
                return redirect(url_for('appointment'))
            else:
                error = 'Invalid Student ID or password.'
        else:
            error = 'Database connection error.'
    return render_template('login.html', error=error)

@app.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('login'))



@app.route('/appointment')
@login_required
def appointment():
    return render_template('appointment.html', student=session)

@app.route('/api/departments')
def get_departments():
    conn = get_db()
    if not conn:
        return jsonify([])
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT id, code, name FROM departments ORDER BY name")
    depts = cursor.fetchall()
    cursor.close()
    conn.close()
    return jsonify(depts)

@app.route('/api/courses/<int:dept_id>')
def get_courses(dept_id):
    conn = get_db()
    if not conn:
        return jsonify([])
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT id, name FROM courses WHERE department_id = %s ORDER BY name", (dept_id,))
    courses = cursor.fetchall()
    cursor.close()
    conn.close()
    return jsonify(courses)

@app.route('/api/cubicles/<date>')
def get_cubicles(date):
    ctype         = request.args.get('type', 'cubicle')
    approved_only = request.args.get('approved_only', '0') == '1'
    conn = get_db()
    if not conn:
        return jsonify([])
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT * FROM cubicles WHERE is_active=1 AND type=%s ORDER BY id", (ctype,))
    cubicles = cursor.fetchall()
    cursor.execute("SELECT * FROM time_slots ORDER BY slot_order")
    slots = cursor.fetchall()
    if approved_only:
        cursor.execute("""
            SELECT cubicle_id, time_slot_id, time_slot_id_2
            FROM bookings
            WHERE booking_date = %s AND status = 'approved'
        """, (date,))
    else:
        cursor.execute("""
            SELECT cubicle_id, time_slot_id, time_slot_id_2, status
            FROM bookings
            WHERE booking_date = %s AND status NOT IN ('cancelled')
        """, (date,))
    bookings = cursor.fetchall()
    booked_slots = {}
    for b in bookings:
        key = b['cubicle_id']
        if key not in booked_slots:
            booked_slots[key] = set()
        booked_slots[key].add(b['time_slot_id'])
        if b['time_slot_id_2']:
            booked_slots[key].add(b['time_slot_id_2'])
    result = []
    for c in cubicles:
        occupied = len(booked_slots.get(c['id'], set()))
        total    = len(slots)
        if occupied == 0:
            color = 'green'
        elif occupied >= total:
            color = 'red'
        elif occupied >= total / 2:
            color = 'yellow'
        else:
            color = 'green'
        result.append({
            'id': c['id'], 'number': c['cubicle_number'],
            'type': c['type'], 'color': color,
            'booked_count': occupied, 'total_slots': total
        })
    cursor.close()
    conn.close()
    return jsonify(result)

@app.route('/api/slot_availability', methods=['POST'])
def slot_availability():
    data       = request.get_json()
    cubicle_id = data.get('cubicle_id')
    date       = data.get('date')
    conn = get_db()
    if not conn:
        return jsonify([])
    cursor = conn.cursor(dictionary=True)
    cursor.execute("""
        SELECT ts.id, ts.slot_label, ts.slot_order,
               EXISTS(
                   SELECT 1 FROM bookings b
                   WHERE b.cubicle_id = %s AND b.booking_date = %s
                   AND b.status NOT IN ('cancelled')
                   AND (b.time_slot_id = ts.id OR b.time_slot_id_2 = ts.id)
               ) AS is_booked
        FROM time_slots ts
        ORDER BY ts.slot_order
    """, (cubicle_id, date))
    slots = cursor.fetchall()
    cursor.close()
    conn.close()
    return jsonify(slots)

@app.route('/api/book', methods=['POST'])
@login_required
def book():
    data         = request.get_json()
    slot_ids     = data.get('time_slot_ids', [])
    cubicle_id   = data.get('cubicle_id')
    booking_date = data.get('booking_date')
    cubicle_type = data.get('cubicle_type', 'cubicle')

    if not slot_ids or len(slot_ids) > 2:
        return jsonify({'success': False, 'message': 'Select 1 or 2 time slots (max 2 hours)'}), 400

    required = ['department_id', 'course_id', 'section', 'reason', 'cubicle_id', 'booking_date']
    for field in required:
        if not data.get(field):
            return jsonify({'success': False, 'message': f'Missing field: {field}'}), 400

    amount = 1 if cubicle_type == 'cubicle' else int(data.get('amount', 2))
    if cubicle_type == 'table' and (amount < 2 or amount > 8):
        return jsonify({'success': False, 'message': 'Table booking requires 2 to 8 members'}), 400

    conn = get_db()
    if not conn:
        return jsonify({'success': False, 'message': 'Database error'}), 500
    cursor = conn.cursor(dictionary=True)

    cursor.execute("""
        SELECT id FROM bookings
        WHERE student_id=%s AND booking_date=%s AND status NOT IN ('cancelled')
    """, (session['student_id'], booking_date))
    if cursor.fetchone():
        cursor.close(); conn.close()
        return jsonify({'success': False, 'message': 'You already have a booking on this date.'}), 409

    # Max 2 bookings per week
    cursor.execute("""
        SELECT COUNT(*) AS cnt FROM bookings
        WHERE student_id=%s AND YEARWEEK(booking_date,1)=YEARWEEK(%s,1)
        AND status NOT IN ('cancelled')
    """, (session['student_id'], booking_date))
    if cursor.fetchone()['cnt'] >= 2:
        cursor.close(); conn.close()
        return jsonify({'success': False, 'message': 'You have reached your limit of 2 bookings this week.'}), 409

    for slot_id in slot_ids:
        cursor.execute("""
            SELECT id FROM bookings
            WHERE cubicle_id=%s AND booking_date=%s AND status NOT IN ('cancelled')
            AND (time_slot_id=%s OR time_slot_id_2=%s)
        """, (cubicle_id, booking_date, slot_id, slot_id))
        if cursor.fetchone():
            cursor.close(); conn.close()
            return jsonify({'success': False, 'message': 'One or more selected slots are already booked.'}), 409

    time_slot_id   = slot_ids[0]
    time_slot_id_2 = slot_ids[1] if len(slot_ids) > 1 else None

    # Get department code for booking_ref
    cursor.execute("SELECT code FROM departments WHERE id=%s", (data['department_id'],))
    dept_row = cursor.fetchone()
    dept_code = dept_row['code'] if dept_row else 'GEN'

    cursor.execute("""
        INSERT INTO bookings
        (student_id, last_name, first_name, department_id, course_id, section,
         amount, reason, cubicle_id, time_slot_id, time_slot_id_2, booking_date, status, created_at)
        VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,'pending',NOW())
    """, (
        session['student_id'], session['last_name'], session['first_name'],
        data['department_id'], data['course_id'], data['section'],
        amount, data['reason'],
        cubicle_id, time_slot_id, time_slot_id_2, booking_date
    ))
    conn.commit()
    booking_id = cursor.lastrowid
    booking_ref = f"{dept_code}-{1000 + booking_id}"
    cursor.execute("UPDATE bookings SET booking_ref=%s WHERE id=%s", (booking_ref, booking_id))
    conn.commit()
    cursor.close(); conn.close()
    return jsonify({'success': True, 'booking_id': booking_id, 'booking_ref': booking_ref})

@app.route('/api/my_bookings')
@login_required
def my_bookings():
    conn = get_db()
    if not conn:
        return jsonify([])
    cursor = conn.cursor(dictionary=True)
    cursor.execute("""
        SELECT b.id, b.booking_date,
               IFNULL(b.booking_ref, CONCAT(d.code, '-', 1000 + b.id)) AS booking_ref,
               ts.slot_label, ts2.slot_label AS slot_label_2,
               cu.cubicle_number, cu.type AS cubicle_type,
               b.status, d.name AS department, c.name AS course,
               b.section, b.amount, b.reason, b.created_at
        FROM bookings b
        JOIN time_slots ts ON ts.id = b.time_slot_id
        LEFT JOIN time_slots ts2 ON ts2.id = b.time_slot_id_2
        JOIN cubicles cu ON cu.id = b.cubicle_id
        JOIN departments d ON d.id = b.department_id
        JOIN courses c ON c.id = b.course_id
        WHERE b.student_id = %s
        ORDER BY b.booking_date DESC, ts.slot_order
    """, (session['student_id'],))
    rows = cursor.fetchall()
    for r in rows:
        r['booking_date'] = str(r['booking_date'])
        r['created_at']   = str(r['created_at'])
        if r['slot_label_2'] is None:
            r['slot_label_2'] = ''
    cursor.close(); conn.close()
    return jsonify(rows)

@app.route('/admin')
@admin_required
def admin():
    return redirect(url_for('admin_cubicles'))

@app.route('/admin/cubicles')
@admin_required
def admin_cubicles():
    return render_template('admin_cubicle.html')

@app.route('/admin/tables')
@admin_required
def admin_tables():
    return render_template('admin_tables.html')

@app.route('/admin/confirmation')
@admin_required
def admin_confirmation():
    return render_template('admin_confirmation.html')

@app.route('/api/admin/pending_bookings')
def admin_pending_bookings():
    conn = get_db()
    if not conn:
        return jsonify([])
    cursor = conn.cursor(dictionary=True)
    cursor.execute("""
        SELECT b.id, b.student_id, b.last_name, b.first_name,
               IFNULL(b.booking_ref, CONCAT(d.code, '-', 1000 + b.id)) AS booking_ref,
               d.name AS department, d.code AS dept_code, c.name AS course,
               b.section, b.amount, b.reason, b.booking_date,
               ts.slot_label, ts2.slot_label AS slot_label_2,
               cu.cubicle_number, cu.type AS cubicle_type,
               b.status, b.created_at
        FROM bookings b
        JOIN departments d ON d.id = b.department_id
        JOIN courses c ON c.id = b.course_id
        JOIN time_slots ts ON ts.id = b.time_slot_id
        LEFT JOIN time_slots ts2 ON ts2.id = b.time_slot_id_2
        JOIN cubicles cu ON cu.id = b.cubicle_id
        WHERE b.status = 'pending'
        ORDER BY b.created_at DESC
    """)
    rows = cursor.fetchall()
    for r in rows:
        r['booking_date'] = str(r['booking_date'])
        r['created_at']   = str(r['created_at'])
        if r['slot_label_2'] is None:
            r['slot_label_2'] = ''
    cursor.close(); conn.close()
    return jsonify(rows)

@app.route('/api/admin/approve_booking/<int:booking_id>', methods=['POST'])
def approve_booking(booking_id):
    conn = get_db()
    if not conn:
        return jsonify({'success': False}), 500
    cursor = conn.cursor(dictionary=True)
    cursor.execute("""
        SELECT b.student_id, b.first_name, b.last_name, b.booking_date,
               b.booking_ref, ts.slot_label, ts2.slot_label AS slot_label_2,
               cu.cubicle_number, cu.type AS cubicle_type
        FROM bookings b
        JOIN time_slots ts ON ts.id = b.time_slot_id
        LEFT JOIN time_slots ts2 ON ts2.id = b.time_slot_id_2
        JOIN cubicles cu ON cu.id = b.cubicle_id
        WHERE b.id = %s
    """, (booking_id,))
    bk = cursor.fetchone()
    cursor.execute("UPDATE bookings SET status='approved' WHERE id=%s", (booking_id,))
    if bk:
        ref   = bk['booking_ref'] or f'BK-{booking_id}'
        slots = bk['slot_label'] + ((' + ' + bk['slot_label_2']) if bk['slot_label_2'] else '')
        seat  = ('Table ' if bk['cubicle_type'] == 'table' else 'Cubicle ') + bk['cubicle_number']
        msg   = (f"Good day, {bk['first_name']}! ✅ Your booking {ref} "
                 f"for {seat} on {bk['booking_date']} at {slots} has been APPROVED. "
                 f"Please arrive on time and present this reference. \u2014 UMak Library")
        cursor.execute(
            "INSERT INTO notifications (student_id, message, booking_ref) VALUES (%s,%s,%s)",
            (bk['student_id'], msg, ref)
        )
    conn.commit()
    cursor.close(); conn.close()
    return jsonify({'success': True})

@app.route('/api/admin/reject_booking/<int:booking_id>', methods=['POST'])
def reject_booking(booking_id):
    conn = get_db()
    if not conn:
        return jsonify({'success': False}), 500
    cursor = conn.cursor(dictionary=True)
    cursor.execute("""
        SELECT b.student_id, b.first_name, b.last_name, b.booking_date,
               b.booking_ref, ts.slot_label, ts2.slot_label AS slot_label_2,
               cu.cubicle_number, cu.type AS cubicle_type
        FROM bookings b
        JOIN time_slots ts ON ts.id = b.time_slot_id
        LEFT JOIN time_slots ts2 ON ts2.id = b.time_slot_id_2
        JOIN cubicles cu ON cu.id = b.cubicle_id
        WHERE b.id = %s
    """, (booking_id,))
    bk = cursor.fetchone()
    cursor.execute("UPDATE bookings SET status='cancelled' WHERE id=%s", (booking_id,))
    if bk:
        ref   = bk['booking_ref'] or f'BK-{booking_id}'
        slots = bk['slot_label'] + ((' + ' + bk['slot_label_2']) if bk['slot_label_2'] else '')
        seat  = ('Table ' if bk['cubicle_type'] == 'table' else 'Cubicle ') + bk['cubicle_number']
        msg   = (f"Good day, {bk['first_name']}. ❌ We regret to inform you that your booking {ref} "
                 f"for {seat} on {bk['booking_date']} at {slots} has been REJECTED. "
                 f"Please visit the library or contact the librarian for assistance. \u2014 UMak Library")
        cursor.execute(
            "INSERT INTO notifications (student_id, message, booking_ref) VALUES (%s,%s,%s)",
            (bk['student_id'], msg, ref)
        )
    conn.commit()
    cursor.close(); conn.close()
    return jsonify({'success': True})

@app.route('/api/notifications')
@login_required
def get_notifications():
    conn = get_db()
    if not conn:
        return jsonify([])
    cursor = conn.cursor(dictionary=True)
    cursor.execute("""
        SELECT id, message, booking_ref, is_read, created_at
        FROM notifications WHERE student_id=%s
        ORDER BY created_at DESC LIMIT 30
    """, (session['student_id'],))
    rows = cursor.fetchall()
    for r in rows:
        r['created_at'] = str(r['created_at'])
    cursor.close(); conn.close()
    return jsonify(rows)

@app.route('/api/notifications/read', methods=['POST'])
@login_required
def mark_notifications_read():
    conn = get_db()
    if not conn:
        return jsonify({'success': False})
    cursor = conn.cursor()
    cursor.execute(
        "UPDATE notifications SET is_read=1 WHERE student_id=%s",
        (session['student_id'],)
    )
    conn.commit()
    cursor.close(); conn.close()
    return jsonify({'success': True})

@app.route('/api/admin/slot_bookings', methods=['POST'])
def admin_slot_bookings():
    data       = request.get_json()
    cubicle_id = data.get('cubicle_id')
    date       = data.get('date')
    conn = get_db()
    if not conn:
        return jsonify([])
    cursor = conn.cursor(dictionary=True)
    cursor.execute("""
        SELECT b.id, b.student_id, b.last_name, b.first_name,
               d.name AS department, c.name AS course,
               b.section, b.amount, b.reason, b.booking_date,
               ts.slot_label, ts2.slot_label AS slot_label_2,
               cu.type AS cubicle_type, b.status, b.created_at
        FROM bookings b
        JOIN departments d ON d.id = b.department_id
        JOIN courses c ON c.id = b.course_id
        JOIN time_slots ts ON ts.id = b.time_slot_id
        LEFT JOIN time_slots ts2 ON ts2.id = b.time_slot_id_2
        JOIN cubicles cu ON cu.id = b.cubicle_id
        WHERE b.cubicle_id = %s AND b.booking_date = %s AND b.status = 'approved'
        ORDER BY ts.slot_order
    """, (cubicle_id, date))
    rows = cursor.fetchall()
    for r in rows:
        r['booking_date'] = str(r['booking_date'])
        r['created_at']   = str(r['created_at'])
        if r['slot_label_2'] is None:
            r['slot_label_2'] = ''
    cursor.close(); conn.close()
    return jsonify(rows)

@app.route('/api/admin/all_bookings')
def admin_all_bookings():
    date  = request.args.get('date', datetime.now().strftime('%Y-%m-%d'))
    ctype = request.args.get('type', None)
    conn = get_db()
    if not conn:
        return jsonify([])
    cursor = conn.cursor(dictionary=True)
    query = """
        SELECT b.id, b.student_id, b.last_name, b.first_name,
               d.name AS department, c.name AS course,
               b.section, b.amount, b.reason, b.booking_date,
               ts.slot_label, ts2.slot_label AS slot_label_2,
               cu.cubicle_number, cu.type AS cubicle_type,
               b.status, b.created_at
        FROM bookings b
        JOIN departments d ON d.id = b.department_id
        JOIN courses c ON c.id = b.course_id
        JOIN time_slots ts ON ts.id = b.time_slot_id
        LEFT JOIN time_slots ts2 ON ts2.id = b.time_slot_id_2
        JOIN cubicles cu ON cu.id = b.cubicle_id
        WHERE b.booking_date = %s AND b.status = 'approved'
    """
    params = [date]
    if ctype:
        query += " AND cu.type = %s"
        params.append(ctype)
    query += " ORDER BY cu.cubicle_number, ts.slot_order"
    cursor.execute(query, params)
    rows = cursor.fetchall()
    for r in rows:
        r['booking_date'] = str(r['booking_date'])
        r['created_at']   = str(r['created_at'])
        if r['slot_label_2'] is None:
            r['slot_label_2'] = ''
    cursor.close(); conn.close()
    return jsonify(rows)

@app.route('/books')
@login_required
def books_page():
    conn = get_db()
    cursor = conn.cursor(dictionary=True)

    cursor.execute("""
        SELECT b.*,
        CASE 
            WHEN ib.book_id IS NULL THEN 1 
            ELSE 0 
        END AS available
        FROM books b
        LEFT JOIN issued_books ib ON b.book_id = ib.book_id
    """)

    books = cursor.fetchall()
    cursor.close()
    conn.close()

    return render_template('books.html', books=books, student=session)

@app.route("/my-books")
@login_required
def my_books_page():
    return render_template("my-books.html", student=session)

@app.route('/api/books')
@login_required
def get_books():
    conn = get_db()
    if not conn:
        return jsonify([])
    cursor = conn.cursor(dictionary=True)

    cursor.execute("""
        SELECT b.*,
        CASE 
            WHEN ib.book_id IS NULL THEN 1 
            ELSE 0 
        END AS available
        FROM books b
        LEFT JOIN issued_books ib ON b.book_id = ib.book_id
    """)

    books = cursor.fetchall()
    cursor.close()
    conn.close()
    return jsonify(books)


@app.route('/api/borrow', methods=['POST'])
@login_required
def borrow_book():
    data = request.get_json()
    book_id = data.get('book_id')
    user_id = session['student_id']

    conn = get_db()
    if not conn:
        return jsonify({'success': False, 'message': 'Database connection error'}), 500

    cursor = conn.cursor(dictionary=True)

    # check if book exists
    cursor.execute("""
    SELECT b.*,
    CASE
        WHEN ib.book_id IS NULL THEN 1
        ELSE 0
    END AS available
    FROM books b
    LEFT JOIN issued_books ib ON b.book_id = ib.book_id
    WHERE b.book_id = %s
""", (book_id,))
    if not cursor.fetchone():
        cursor.close(); conn.close()
        return jsonify({'success': False, 'message': 'Book not found'}), 404

    # check if already borrowed by anyone
    cursor.execute("""
        SELECT * FROM issued_books WHERE book_id=%s
    """, (book_id,))
    if cursor.fetchone():
        cursor.close(); conn.close()
        return jsonify({'success': False, 'message': 'Book already borrowed'}), 400

    # insert borrow
    cursor.execute("""
        INSERT INTO issued_books (book_id, user_id, due_date)
        VALUES (%s, %s, DATE_ADD(NOW(), INTERVAL 7 DAY))
    """, (book_id, user_id))

    conn.commit()
    cursor.close(); conn.close()

    return jsonify({'success': True, 'message': 'Book borrowed successfully'})


@app.route('/api/return', methods=['POST'])
@login_required
def return_book():
    data = request.get_json()
    book_id = data['book_id']
    user_id = session['student_id']

    conn = get_db()
    if not conn:
        return jsonify({'success': False, 'message': 'Database connection error'}), 500

    cursor = conn.cursor(dictionary=True)

    # Check if the user actually borrowed this book
    cursor.execute("SELECT * FROM issued_books WHERE book_id=%s AND user_id=%s", (book_id, user_id))
    if not cursor.fetchone():
        cursor.close(); conn.close()
        return jsonify({'success': False, 'message': 'No active borrow record found for this user.'}), 404

    # remove active borrow
    cursor.execute("""
        DELETE FROM issued_books 
        WHERE book_id=%s AND user_id=%s
    """, (book_id, user_id))

    # log history
    cursor.execute("""
        INSERT INTO return_history (book_id, user_id)
        VALUES (%s, %s)
    """, (book_id, user_id))

    conn.commit()
    cursor.close(); conn.close()

    return jsonify({'success': True, 'message': 'Book returned'})


@app.route('/api/my_books')
@login_required
def my_books():
    conn = get_db()
    if not conn:
        return jsonify([])
    cursor = conn.cursor(dictionary=True)

    cursor.execute("""
        SELECT b.book_id, b.title, b.author, ib.issue_date, ib.due_date
        FROM issued_books ib
        JOIN books b ON b.book_id = ib.book_id
        WHERE ib.user_id = %s
        ORDER BY ib.issue_date DESC
    """, (session['student_id'],))

    data = cursor.fetchall()
    cursor.close(); conn.close()
    return jsonify(data) 

@app.route("/books/<int:book_id>")
@login_required
def book_details(book_id):
    conn = get_db()
    cursor = conn.cursor(dictionary=True)

    cursor.execute("""
        SELECT b.*,
        CASE
            WHEN ib.book_id IS NULL THEN 1
            ELSE 0
        END AS available
        FROM books b
        LEFT JOIN issued_books ib ON b.book_id = ib.book_id
        WHERE b.book_id = %s
    """, (book_id,))

    book = cursor.fetchone()

    cursor.close()
    conn.close()

    if not book:
        return "Book not found", 404

    return render_template(
        "book-details.html",
        book=book,
        student=session
    )

    

if __name__ == '__main__':
    app.run(debug=True, port=5000)


   