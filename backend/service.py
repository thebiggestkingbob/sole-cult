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
    return render_template_string("""<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{background:#f4efe5;color:#191919;font:16px system-ui;margin:24px}article{border-top:1px solid #aaa;padding:20px 0}button,select{padding:10px}img{max-width:240px}a{color:inherit}header{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap}</style><header><h1>SOLE CULT / Enquiries</h1><a href="/admin/products">Products &amp; inventory</a> · <a href="/admin/orders">Orders</a> · <a href="/admin/assets">3D assets</a><form method="post" action="/admin/logout"><input type="hidden" name="csrf" value="{{csrf}}"><button>Sign out</button></form></header><form><select name="status"><option value="">All requests</option>{% for s in statuses %}<option {% if s==status %}selected{% endif %}>{{s}}</option>{% endfor %}</select><button>Filter</button></form>{% for r in rows %}<article><h2>{{r.model or 'Sneaker request'}}</h2><p>{{r.name}} · {{r.size_system}} {{r.size}} · {{r.status}}</p><p>{{r.channel}}: {{r.contact}}</p><p>{{r.notes or ''}}</p>{% if r.product_link %}<p>Reference: {{r.product_link}}</p>{% endif %}{% if r.photo_key %}<a href="/admin/photo/{{r.id}}">View private photo</a>{% endif %}{% if r.reply %}<p><a href="{{r.reply}}" rel="noreferrer">Reply on WhatsApp</a></p>{% endif %}<form method="post" action="/admin/status/{{r.id}}"><input type="hidden" name="csrf" value="{{csrf}}"><select name="status">{% for s in statuses %}<option {% if s==r.status %}selected{% endif %}>{{s}}</option>{% endfor %}</select><button>Save status</button></form></article>{% else %}<p>No requests found.</p>{% endfor %}""", rows=rows,statuses=statuses,status=status,csrf=session['csrf'])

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


@app.route('/admin/products', methods=['GET','POST'])
def manage_products():
    staff_required()
    if request.method == 'POST':
        csrf()
        import re
        product_id = request.form.get('id','').strip()
        name = request.form.get('name','').strip()
        brand = request.form.get('brand','').strip()
        colourway = request.form.get('colourway','').strip()
        sku = request.form.get('sku','').strip()
        reference = request.form.get('reference','').strip()
        try:
            price = int(request.form.get('price_cents',''))
        except ValueError:
            abort(400)
        if not re.fullmatch(r'[a-z0-9-]{1,64}',product_id) or not all(0<len(v)<=160 for v in (name,brand,colourway)) or not 0<=price<=100000000 or len(sku)>100 or len(reference)>1000:
            abort(400)
        if reference and not reference.startswith('https://'):
            abort(400)
        with staff_connection() as conn:
            conn.execute("""INSERT INTO products(id,name,brand,colourway,sku,price_cents,verified_reference)
                VALUES (%s,%s,%s,%s,%s,%s,%s)
                ON CONFLICT(id) DO UPDATE SET name=EXCLUDED.name,brand=EXCLUDED.brand,colourway=EXCLUDED.colourway,sku=EXCLUDED.sku,price_cents=EXCLUDED.price_cents,verified_reference=EXCLUDED.verified_reference,active=false""",
                (product_id,name,brand,colourway,sku or None,price,reference or None))
        return redirect('/admin/products')
    with staff_connection() as conn:
        products = conn.execute('SELECT * FROM products ORDER BY brand,name LIMIT 500').fetchall()
        stock = conn.execute('SELECT * FROM inventory ORDER BY product_id,size_system,size LIMIT 2000').fetchall()
    return render_template_string("""<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{background:#f4efe5;color:#191919;font:16px system-ui;margin:24px}form{display:grid;gap:8px;max-width:540px}input,select,button{padding:10px;font:inherit}article{border-top:1px solid #aaa;padding:12px 0}</style><a href="/admin">Enquiries</a><h1>SOLE CULT / Products</h1><p>Products remain unpublished until media and availability are verified.</p><h2>Add or update product</h2><form method="post"><input type="hidden" name="csrf" value="{{csrf}}">{% for key,label in [('id','Product ID (lowercase slug)'),('name','Model name'),('brand','Brand'),('colourway','Colourway'),('sku','Style code'),('price_cents','Price in cents (158000 = R1580)'),('reference','Verified HTTPS reference')] %}<label>{{label}}<input name="{{key}}" {% if key not in ['sku','reference'] %}required{% endif %}></label>{% endfor %}<button>Save draft</button></form><h2>Catalogue</h2>{% for p in products %}<article><strong>{{p.brand}} · {{p.name}}</strong><p>{{p.id}} · {{p.colourway}} · R{{'%.2f'|format(p.price_cents/100)}}</p><p>{{p.sku or 'SKU pending'}} · {{'Active' if p.active else 'Draft'}}</p><p>{{p.verified_reference or 'Reference pending'}}</p></article>{% else %}<p>No products yet.</p>{% endfor %}<h2>Inventory</h2><form method="post" action="/admin/inventory"><input type="hidden" name="csrf" value="{{csrf}}"><label>Product<select name="product_id" required>{% for p in products %}<option value="{{p.id}}">{{p.name}} · {{p.colourway}}</option>{% endfor %}</select></label><label>Size system<select name="system">{% for s in ['EU','UK','US Men','US Women','US Kids'] %}<option>{{s}}</option>{% endfor %}</select></label><label>Size<input name="size" required maxlength="12"></label><label>Quantity<input name="quantity" type="number" min="0" max="100000" required></label><button>Save stock</button></form>{% for s in stock %}<p>{{s.product_id}} · {{s.size_system}} {{s.size}} · {{s.quantity}} available</p>{% endfor %}""",products=products,stock=stock,csrf=session['csrf'])

@app.post('/admin/inventory')
def manage_inventory():
    staff_required()
    csrf()
    product_id=request.form.get('product_id','')
    system=request.form.get('system','')
    size=request.form.get('size','').strip()
    try:
        quantity=int(request.form.get('quantity',''))
    except ValueError:
        abort(400)
    if system not in ('EU','UK','US Men','US Women','US Kids') or not 0<len(size)<=12 or not 0<=quantity<=100000:
        abort(400)
    with staff_connection() as conn:
        if not conn.execute('SELECT id FROM products WHERE id=%s',(product_id,)).fetchone():
            abort(404)
        conn.execute('INSERT INTO inventory(product_id,size_system,size,quantity) VALUES (%s,%s,%s,%s) ON CONFLICT(product_id,size_system,size) DO UPDATE SET quantity=EXCLUDED.quantity',(product_id,system,size,quantity))
    return redirect('/admin/products')


@app.route('/admin/orders', methods=['GET','POST'])
def manage_orders():
    staff_required()
    if request.method == 'POST':
        csrf()
        import uuid
        try:
            enquiry_id = uuid.UUID(request.form.get('enquiry_id',''))
        except ValueError:
            abort(400)
        with staff_connection() as conn:
            if not conn.execute('SELECT id FROM enquiries WHERE id=%s FOR UPDATE',(enquiry_id,)).fetchone():
                abort(404)
            if not conn.execute('SELECT id FROM orders WHERE enquiry_id=%s',(enquiry_id,)).fetchone():
                conn.execute('INSERT INTO orders(enquiry_id) VALUES (%s)',(enquiry_id,))
        return redirect('/admin/orders')
    with staff_connection() as conn:
        orders=conn.execute('SELECT o.*,e.name,e.model FROM orders o LEFT JOIN enquiries e ON e.id=o.enquiry_id ORDER BY o.created_at DESC LIMIT 200').fetchall()
        enquiries=conn.execute('SELECT id,name,model FROM enquiries WHERE status IN (%s,%s) ORDER BY created_at DESC LIMIT 200',('quoted','completed')).fetchall()
    return render_template_string("""<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{background:#f4efe5;color:#191919;font:16px system-ui;margin:24px}article{border-top:1px solid #aaa;padding:16px 0}input,select,button{padding:10px;margin:4px;max-width:100%}</style><a href="/admin">Enquiries</a> · <a href="/admin/products">Products</a><h1>SOLE CULT / Orders</h1><p>Draft orders only. Payment and fulfilment are not automated.</p><form method="post"><input type="hidden" name="csrf" value="{{csrf}}"><select name="enquiry_id" required>{% for e in enquiries %}<option value="{{e.id}}">{{e.name}} · {{e.model or 'Request'}}</option>{% endfor %}</select><button>Create draft order</button></form>{% for o in orders %}<article><h2>{{o.name or 'Order'}} · {{o.model or ''}}</h2><p>{{o.id}} · {{o.status}}</p><p>Delivery: {% if o.delivery_confirmed %}R{{'%.2f'|format(o.delivery_cents/100)}}{% else %}Awaiting confirmation{% endif %}</p>{% if o.status=='pending' %}<form method="post" action="/admin/orders/{{o.id}}/delivery"><input type="hidden" name="csrf" value="{{csrf}}"><label>Confirmed delivery fee (cents; 0 = free)<input type="number" name="delivery_cents" min="0" max="1000000" required></label><button>Confirm delivery</button></form>{% endif %}</article>{% else %}<p>No orders yet.</p>{% endfor %}""",orders=orders,enquiries=enquiries,csrf=session['csrf'])

@app.post('/admin/orders/<uuid:order_id>/delivery')
def confirm_delivery(order_id):
    staff_required()
    csrf()
    try:
        cents=int(request.form.get('delivery_cents',''))
    except ValueError:
        abort(400)
    if not 0<=cents<=1000000:
        abort(400)
    with staff_connection() as conn:
        result=conn.execute('UPDATE orders SET delivery_confirmed=true,delivery_cents=%s WHERE id=%s AND status=%s',(cents,order_id,'pending'))
        if result.rowcount!=1:
            abort(409)
    return redirect('/admin/orders')

@app.route('/admin/assets', methods=['GET','POST'])
def manage_assets():
    staff_required()
    if request.method=='POST':
        csrf()
        import re
        product_id=request.form.get('product_id','')
        key=request.form.get('model_key','').strip()
        if not re.fullmatch(r'[a-zA-Z0-9_-]+(?:/[a-zA-Z0-9_-]+)*[.]glb',key) or len(key)>240:
            abort(400)
        with staff_connection() as conn:
            result=conn.execute('UPDATE products SET model_key=%s,active=false WHERE id=%s AND verified_reference IS NOT NULL AND sku IS NOT NULL',(key,product_id))
            if result.rowcount!=1:
                abort(409)
        return redirect('/admin/assets')
    with staff_connection() as conn:
        products=conn.execute('SELECT id,name,colourway,sku,verified_reference,model_key FROM products ORDER BY name LIMIT 500').fetchall()
    return render_template_string("""<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{background:#f4efe5;color:#191919;font:16px system-ui;margin:24px}article{border-top:1px solid #aaa;padding:16px 0}input,button{padding:10px;max-width:100%}</style><a href="/admin/products">Products</a><h1>SOLE CULT / 3D assets</h1><p>Register a GLB storage key for a verified SKU. This does not upload, validate or publish the model.</p>{% for p in products %}<article><h2>{{p.name}} · {{p.colourway}}</h2><p>{{p.sku or 'SKU pending'}} · {{p.model_key or 'No model registered'}}</p>{% if p.sku and p.verified_reference %}<form method="post"><input type="hidden" name="csrf" value="{{csrf}}"><input type="hidden" name="product_id" value="{{p.id}}"><label>GLB storage key <input name="model_key" value="{{p.model_key or ''}}" required></label><button>Save draft reference</button></form>{% else %}<p>Verify product reference and SKU first.</p>{% endif %}</article>{% endfor %}""",products=products,csrf=session['csrf'])
