// Tables and indexes. Runs once when the shop starts.
export const schema = `
CREATE TABLE sellers (id int PRIMARY KEY, name text NOT NULL);
CREATE TABLE products (
  id int PRIMARY KEY, seller_id int NOT NULL REFERENCES sellers(id), name text NOT NULL,
  description text, details text NOT NULL, price int NOT NULL, stock int NOT NULL
);
CREATE TABLE reviews (id int PRIMARY KEY, product_id int NOT NULL, rating int NOT NULL, body text NOT NULL);
CREATE TABLE orders (
  id serial PRIMARY KEY, idempotency_key text UNIQUE NOT NULL, user_id text NOT NULL,
  product_id int NOT NULL, qty int NOT NULL, total int NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reviews_product_idx ON reviews (product_id);
CREATE INDEX orders_user_idx ON orders (user_id);
`;
