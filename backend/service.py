import os, hmac, uuid
from flask import Flask, request, jsonify
import psycopg

app = Flask(__name__)
app.config['MAX_CONTENT_LENGTH'] = 3 * 1024 * 1024 + 16384

@app.post('/enquiries')
def enquiries():
    token = os.environ.get('SOLE_CULT_ENQUIRY_TOKEN', '')
    if not token or not hmac.compare_digest(request.headers.get('Authorization',''), 'Bearer ' + token):
        return jsonify(error='Unauthorized'), 401
    f = request.form
    fields = {'name':100,'contact':254,'channel':10,'system':10,'size':12,'model':120,'notes':600,'link':1000}
    values = {k:f.get(k,'').strip() for k in fields}
    if any(len(values[k]) > n for k,n in fields.items()):
        return jsonify(error='Invalid fields'), 400
    if not all(values[k] for k in ('name','contact','size')) or values['channel'] not in ('email','whatsapp') or values['system'] not in ('EU','UK','US Men','US Women','US Kids'):
        return jsonify(error='Invalid fields'), 400
    photo = request.files.get('photo')
    data = photo.read(3*1024*1024+1) if photo else None
    if data and len(data)>3*1024*1024:
        return jsonify(error='Photo too large'), 413
    if not data and not values['link']:
        return jsonify(error='Reference required'), 400
    key = str(uuid.uuid4()) if data else None
    try:
        with psycopg.connect(os.environ['DATABASE_URL'], connect_timeout=5) as conn:
            with conn.cursor() as cur:
                if data:
                    cur.execute('INSERT INTO enquiry_photos (id, content, media_type) VALUES (%s,%s,%s)', (key,data,photo.mimetype))
                cur.execute('INSERT INTO enquiries (name,channel,contact,size_system,size,model,notes,product_link,photo_key) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s) RETURNING id', (values['name'],values['channel'],values['contact'],values['system'],values['size'],values['model'] or None,values['notes'] or None,values['link'] or None,key))
                enquiry_id = str(cur.fetchone()[0])
        return jsonify(received=True,id=enquiry_id), 201
    except Exception:
        app.logger.error('Enquiry persistence failed')
        return jsonify(error='Unable to save enquiry'), 503


# Private staff interface. Requires HTTPS and a configured session secret.
from flask import session, render_template_string, redirect, abort, Response
from werkzeug.security import check_password_hash
from psycopg.rows import dict_row
from urllib.parse import quote
import secrets

app.secret_key = os.environ.get('SOLE_CULT_SESSION_SECRET')
app.config.update(SESSION_COOKIE_SECURE=True, SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SAMESITE='Strict')

def staff_connection():
    return psycopg.connect(os.environ['STAFF_DATABASE_URL'], connect_timeout=5, row_factory=dict_row)

def staff_required():
    if not app.secret_key or not session.get('staff_id'):
        abort(401)
    with staff_connection() as conn:
        if not conn.execute('SELECT id FROM staff WHERE id=%s AND active', (session['staff_id'],)).fetchone():
            session.clear()
            abort(401)

def csrf():
    if not session.get('csrf') or not hmac.compare_digest(session['csrf'], request.form.get('csrf','')):
        abort(403)

@app.after_request
def private_headers(response):
    if request.path.startswith('/admin'):
        response.headers['Cache-Control'] = 'no-store'
        response.headers['X-Content-Type-Options'] = 'nosniff'
        response.headers['Content-Security-Policy'] = "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"
        response.headers['Referrer-Policy'] = 'no-referrer'
    return response

@app.route('/admin/login', methods=['GET','POST'])
def login():
    if not app.secret_key:
        abort(503)
    if request.method == 'POST':
        csrf()
        with staff_connection() as conn:
            row = conn.execute('SELECT id,password_hash FROM staff WHERE email=%s AND active', (request.form.get('email','').strip().lower(),)).fetchone()
        if row and check_password_hash(row['password_hash'], request.form.get('password','')):
            session.clear()
            session['staff_id'] = str(row['id'])
            session['csrf'] = secrets.token_urlsafe(32)
            return redirect('/admin')
        return 'Invalid credentials', 401
    session['csrf'] = secrets.token_urlsafe(32)
    return render_template_string('<meta name="viewport" content="width=device-width"><h1>SOLE CULT / Staff</h1><form method="post"><input type="hidden" name="csrf" value="{{csrf}}"><label>Email <input name="email" type="email" required></label><label>Password <input name="password" type="password" required></label><button>Sign in</button></form>', csrf=session['csrf'])

@app.get('/admin')
def admin():
    if not session.get('staff_id'):
        return redirect('/admin/login')
    staff_required()
    status = request.args.get('status','')
    statuses = ['new','sourcing','quoted','completed','closed']
    with staff_connection() as conn:
        rows = conn.execute('SELECT * FROM enquiries WHERE (%s = \'\' OR status=%s) ORDER BY created_at DESC LIMIT 200', (status,status)).fetchall()
    for row in rows:
        number = ''.join(c for c in row['contact'] if c.isascii() and c.isdigit())
        row['reply'] = 'https://wa.me/'+number+'?text='+quote('Hello, thank you for your SOLE CULT enquiry.') if row['channel']=='whatsapp' and number else None
    return render_template_string("""<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{background:#f4efe5;color:#191919;font:16px system-ui;margin:24px}article{border-top:1px solid #aaa;padding:20px 0}button,select{padding:10px}img{max-width:240px}a{color:inherit}header{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap}</style><header><h1>SOLE CULT / Enquiries</h1><form method="post" action="/admin/logout"><input type="hidden" name="csrf" value="{{csrf}}"><button>Sign out</button></form></header><form><select name="status"><option value="">All requests</option>{% for s in statuses %}<option {% if s==status %}selected{% endif %}>{{s}}</option>{% endfor %}</select><button>Filter</button></form>{% for r in rows %}<article><h2>{{r.model or 'Sneaker request'}}</h2><p>{{r.name}} · {{r.size_system}} {{r.size}} · {{r.status}}</p><p>{{r.channel}}: {{r.contact}}</p><p>{{r.notes or ''}}</p>{% if r.product_link %}<p>Reference: {{r.product_link}}</p>{% endif %}{% if r.photo_key %}<a href="/admin/photo/{{r.id}}">View private photo</a>{% endif %}{% if r.reply %}<p><a href="{{r.reply}}" rel="noreferrer">Reply on WhatsApp</a></p>{% endif %}<form method="post" action="/admin/status/{{r.id}}"><input type="hidden" name="csrf" value="{{csrf}}"><select name="status">{% for s in statuses %}<option {% if s==r.status %}selected{% endif %}>{{s}}</option>{% endfor %}</select><button>Save status</button></form></article>{% else %}<p>No requests found.</p>{% endfor %}""", rows=rows,statuses=statuses,status=status,csrf=session['csrf'])

@app.post('/admin/status/<uuid:enquiry_id>')
def update_status(enquiry_id):
    staff_required()
    csrf()
    status = request.form.get('status')
    if status not in ('new','sourcing','quoted','completed','closed'):
        abort(400)
    with staff_connection() as conn:
        conn.execute('UPDATE enquiries SET status=%s WHERE id=%s',(status,enquiry_id))
    return redirect('/admin')

@app.get('/admin/photo/<uuid:enquiry_id>')
def private_photo(enquiry_id):
    staff_required()
    with staff_connection() as conn:
        row = conn.execute('SELECT p.content,p.media_type FROM enquiry_photos p JOIN enquiries e ON p.id::text=e.photo_key WHERE e.id=%s',(enquiry_id,)).fetchone()
    if not row:
        abort(404)
    return Response(bytes(row['content']), mimetype=row['media_type'], headers={'Content-Disposition':'attachment; filename="sneaker-reference"'})

@app.post('/admin/logout')
def logout():
    staff_required()
    csrf()
    session.clear()
    return redirect('/admin/login')
