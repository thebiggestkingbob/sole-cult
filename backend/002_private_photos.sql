BEGIN;
CREATE TABLE IF NOT EXISTS enquiry_photos (
 id uuid PRIMARY KEY,
 content bytea NOT NULL CHECK (octet_length(content) BETWEEN 1 AND 3145728),
 media_type text NOT NULL CHECK (media_type IN ('image/jpeg','image/png','image/webp','image/heic','image/heif','image/avif'))
);
REVOKE ALL ON enquiry_photos FROM PUBLIC;
COMMIT;
