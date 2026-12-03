BEGIN;
CREATE TABLE IF NOT EXISTS staff (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 email text UNIQUE NOT NULL,
 password_hash text NOT NULL,
 role text NOT NULL CHECK (role IN ('owner','staff')),
 active boolean NOT NULL DEFAULT true
);
CREATE TABLE IF NOT EXISTS products (
 id text PRIMARY KEY, name text NOT NULL, brand text NOT NULL, colourway text NOT NULL,
 sku text, price_cents integer NOT NULL CHECK (price_cents >= 0),
 verified_reference text, model_key text, active boolean NOT NULL DEFAULT false
);
CREATE TABLE IF NOT EXISTS inventory (
 product_id text REFERENCES products(id), size_system text NOT NULL, size text NOT NULL,
 quantity integer NOT NULL DEFAULT 0 CHECK (quantity >= 0),
 PRIMARY KEY(product_id,size_system,size)
);
CREATE TABLE IF NOT EXISTS enquiries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now(),
 name text NOT NULL, channel text NOT NULL CHECK(channel IN ('email','whatsapp')),
 contact text NOT NULL, size_system text NOT NULL, size text NOT NULL,
 model text, notes text, product_link text, photo_key text,
 status text NOT NULL DEFAULT 'new' CHECK(status IN ('new','sourcing','quoted','completed','closed')),
 CHECK (product_link IS NOT NULL OR photo_key IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS enquiries_status_created ON enquiries(status,created_at DESC);
CREATE TABLE IF NOT EXISTS orders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now(),
 enquiry_id uuid REFERENCES enquiries(id), status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','confirmed','paid','shipped','completed','cancelled')),
 delivery_confirmed boolean NOT NULL DEFAULT false, delivery_cents integer CHECK(delivery_cents >= 0)
);
CREATE TABLE IF NOT EXISTS order_items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES orders(id),
 product_id text NOT NULL REFERENCES products(id), size text NOT NULL,
 quantity integer NOT NULL CHECK(quantity > 0), unit_price_cents integer NOT NULL CHECK(unit_price_cents >= 0)
);
REVOKE ALL ON staff, products, inventory, enquiries, orders, order_items FROM PUBLIC;
COMMIT;
