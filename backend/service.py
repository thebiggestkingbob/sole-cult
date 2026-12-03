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
