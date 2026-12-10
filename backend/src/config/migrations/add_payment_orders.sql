-- Migration: Thêm bảng payment_orders cho tích hợp PayOS
-- Chạy lệnh: psql -U postgres -d db1509 -f add_payment_orders.sql

CREATE TABLE IF NOT EXISTS payment_orders (
  id                    SERIAL PRIMARY KEY,
  tenant_id             INTEGER NOT NULL,
  fee_item_id           INTEGER REFERENCES fee_collection_items(id),
  student_id            INTEGER REFERENCES users(id),
  order_code            BIGINT UNIQUE NOT NULL,
  amount                NUMERIC(12,2) NOT NULL,
  description           TEXT,
  status                VARCHAR(20) NOT NULL DEFAULT 'pending',
  -- pending | paid | cancelled | expired
  payos_payment_link_id TEXT,
  checkout_url          TEXT,
  qr_code               TEXT,
  cancel_url            TEXT,
  return_url            TEXT,
  paid_at               TIMESTAMP,
  expired_at            TIMESTAMP,
  created_at            TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMP NOT NULL DEFAULT NOW(),

  CONSTRAINT chk_status CHECK (status IN ('pending','paid','cancelled','expired'))
);

CREATE INDEX IF NOT EXISTS idx_payment_orders_tenant    ON payment_orders(tenant_id);
CREATE INDEX IF NOT EXISTS idx_payment_orders_fee_item  ON payment_orders(fee_item_id);
CREATE INDEX IF NOT EXISTS idx_payment_orders_student   ON payment_orders(student_id);
CREATE INDEX IF NOT EXISTS idx_payment_orders_order_code ON payment_orders(order_code);
CREATE INDEX IF NOT EXISTS idx_payment_orders_status    ON payment_orders(status);
