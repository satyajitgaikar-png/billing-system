-- ============================================================================
-- BASUNDI TEA CAFE — Complete PostgreSQL Schema (Supabase Ready)
-- All monetary columns use NUMERIC(12, 2) / NUMERIC(14, 2) — NEVER float.
-- All primary keys are UUID. Historical invoices & payments are immutable.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Custom Enums
CREATE TYPE user_role AS ENUM ('ADMIN', 'MANAGER', 'CASHIER');
CREATE TYPE order_type AS ENUM ('DINE_IN', 'TAKEAWAY', 'ONLINE');
CREATE TYPE order_status AS ENUM ('PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'COMPLETED', 'CANCELLED');
CREATE TYPE payment_method AS ENUM ('CASH', 'UPI', 'CARD', 'SPLIT', 'OTHER');
CREATE TYPE payment_status AS ENUM ('PENDING', 'SUCCESSFUL', 'FAILED', 'REFUNDED', 'PARTIALLY_REFUNDED');
CREATE TYPE table_status AS ENUM ('AVAILABLE', 'OCCUPIED', 'RESERVED');
CREATE TYPE stock_movement_type AS ENUM ('PURCHASE', 'SALE_DEDUCTION', 'ADJUSTMENT', 'WASTAGE', 'RETURN');

-- Utility trigger for updated_at
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. profiles (linked to auth.users)
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  role user_role NOT NULL DEFAULT 'CASHIER',
  avatar_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. staff
CREATE TABLE staff (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  employee_code TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  role user_role NOT NULL DEFAULT 'CASHIER',
  salary NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  joining_date DATE NOT NULL DEFAULT CURRENT_DATE,
  pin_hash TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. categories
CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  icon TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. products
CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  sku TEXT NOT NULL UNIQUE,
  description TEXT,
  image_url TEXT,
  selling_price NUMERIC(12, 2) NOT NULL CHECK (selling_price >= 0),
  cost_price NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (cost_price >= 0),
  tax_rate NUMERIC(5, 2) NOT NULL DEFAULT 5.00 CHECK (tax_rate >= 0 AND tax_rate <= 100),
  tax_category TEXT NOT NULL DEFAULT 'GST 5%',
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. product_variants
CREATE TABLE product_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  sku_suffix TEXT,
  price_delta NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. customers
CREATE TABLE customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  email TEXT,
  loyalty_points INTEGER NOT NULL DEFAULT 0,
  default_discount_pct NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
  total_orders INTEGER NOT NULL DEFAULT 0,
  total_spent NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
  last_visit TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. tables (dine-in tables)
CREATE TABLE tables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  table_number TEXT NOT NULL UNIQUE,
  name TEXT,
  capacity INTEGER NOT NULL DEFAULT 4 CHECK (capacity > 0),
  status table_status NOT NULL DEFAULT 'AVAILABLE',
  section TEXT NOT NULL DEFAULT 'Main Hall',
  current_order_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. orders
CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number TEXT NOT NULL UNIQUE,
  idempotency_key TEXT UNIQUE,
  order_type order_type NOT NULL DEFAULT 'DINE_IN',
  status order_status NOT NULL DEFAULT 'PENDING',
  table_id UUID REFERENCES tables(id) ON DELETE SET NULL,
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  cashier_id UUID REFERENCES staff(id) ON DELETE SET NULL,
  subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  item_discount_total NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  bill_discount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  tax_total NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  grand_total NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  payment_method payment_method NOT NULL DEFAULT 'CASH',
  payment_status payment_status NOT NULL DEFAULT 'PENDING',
  notes TEXT,
  cancel_reason TEXT,
  inventory_deducted BOOLEAN NOT NULL DEFAULT FALSE,
  is_offline_synced BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. order_items (stores historical price snapshot!)
CREATE TABLE order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  variant_id UUID REFERENCES product_variants(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  variant_name TEXT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0),
  unit_cost NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  tax_rate NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
  tax_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  line_total NUMERIC(12, 2) NOT NULL CHECK (line_total >= 0),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. invoices (immutable financial record)
CREATE TABLE invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number TEXT NOT NULL UNIQUE,
  order_id UUID NOT NULL UNIQUE REFERENCES orders(id) ON DELETE RESTRICT,
  customer_name TEXT,
  customer_phone TEXT,
  cashier_name TEXT,
  subtotal NUMERIC(12, 2) NOT NULL,
  discount_total NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  cgst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  sgst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  tax_total NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  grand_total NUMERIC(12, 2) NOT NULL,
  payment_method payment_method NOT NULL,
  payment_status payment_status NOT NULL,
  pdf_url TEXT,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. payments
CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  invoice_id UUID REFERENCES invoices(id) ON DELETE RESTRICT,
  cashier_id UUID REFERENCES staff(id) ON DELETE SET NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  method payment_method NOT NULL,
  status payment_status NOT NULL DEFAULT 'PENDING',
  transaction_ref TEXT,
  cash_received NUMERIC(12, 2),
  change_due NUMERIC(12, 2),
  provider_verified BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. payment_refunds
CREATE TABLE payment_refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id UUID NOT NULL REFERENCES payments(id) ON DELETE RESTRICT,
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  reason TEXT NOT NULL,
  processed_by UUID REFERENCES staff(id) ON DELETE SET NULL,
  refund_ref TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. ingredients
CREATE TABLE ingredients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  sku TEXT UNIQUE,
  unit TEXT NOT NULL, -- 'ml', 'g', 'pcs', 'kg', 'l'
  unit_cost NUMERIC(12, 4) NOT NULL DEFAULT 0.0000,
  min_stock_level NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. product_recipes (Bill of Materials)
CREATE TABLE product_recipes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  ingredient_id UUID NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE,
  quantity_required NUMERIC(12, 3) NOT NULL CHECK (quantity_required > 0),
  unit TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(product_id, ingredient_id)
);

-- 15. inventory (current stock per ingredient)
CREATE TABLE inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ingredient_id UUID NOT NULL UNIQUE REFERENCES ingredients(id) ON DELETE CASCADE,
  current_quantity NUMERIC(12, 3) NOT NULL DEFAULT 0.000,
  reserved_quantity NUMERIC(12, 3) NOT NULL DEFAULT 0.000,
  last_restocked_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. stock_movements
CREATE TABLE stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ingredient_id UUID NOT NULL REFERENCES ingredients(id) ON DELETE RESTRICT,
  movement_type stock_movement_type NOT NULL,
  quantity_change NUMERIC(12, 3) NOT NULL, -- negative for deductions
  quantity_before NUMERIC(12, 3) NOT NULL,
  quantity_after NUMERIC(12, 3) NOT NULL,
  reference_type TEXT, -- 'ORDER', 'PURCHASE', 'MANUAL'
  reference_id UUID,
  idempotency_key TEXT UNIQUE,
  notes TEXT,
  created_by UUID REFERENCES staff(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 17. suppliers
CREATE TABLE suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  contact_person TEXT,
  phone TEXT,
  email TEXT,
  address TEXT,
  gstin TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. purchases
CREATE TABLE purchases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id UUID REFERENCES suppliers(id) ON DELETE SET NULL,
  invoice_ref TEXT,
  purchase_date DATE NOT NULL DEFAULT CURRENT_DATE,
  total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  payment_method payment_method NOT NULL DEFAULT 'CASH',
  notes TEXT,
  created_by UUID REFERENCES staff(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 19. purchase_items
CREATE TABLE purchase_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_id UUID NOT NULL REFERENCES purchases(id) ON DELETE CASCADE,
  ingredient_id UUID NOT NULL REFERENCES ingredients(id) ON DELETE RESTRICT,
  quantity NUMERIC(12, 3) NOT NULL CHECK (quantity > 0),
  unit_cost NUMERIC(12, 4) NOT NULL CHECK (unit_cost >= 0),
  line_total NUMERIC(12, 2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 20. expense_categories
CREATE TABLE expense_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 21. expenses
CREATE TABLE expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES expense_categories(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  description TEXT,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  payment_method payment_method NOT NULL DEFAULT 'CASH',
  receipt_url TEXT,
  created_by UUID REFERENCES staff(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 22. shifts
CREATE TABLE shifts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id UUID NOT NULL REFERENCES staff(id) ON DELETE RESTRICT,
  opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at TIMESTAMPTZ,
  opening_cash NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  closing_cash NUMERIC(12, 2),
  expected_cash NUMERIC(12, 2),
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'CLOSED')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 23. cash_register_transactions
CREATE TABLE cash_register_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shift_id UUID NOT NULL REFERENCES shifts(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('OPENING', 'SALE', 'REFUND', 'EXPENSE', 'CASH_IN', 'CASH_OUT')),
  amount NUMERIC(12, 2) NOT NULL,
  reference_id UUID,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 24. settings
CREATE TABLE settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by UUID REFERENCES staff(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 25. audit_logs
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES staff(id) ON DELETE SET NULL,
  actor_name TEXT,
  actor_role user_role,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details JSONB,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Invoice sequence helper
CREATE SEQUENCE IF NOT EXISTS invoice_seq START 1;

CREATE OR REPLACE FUNCTION generate_invoice_number(prefix TEXT DEFAULT 'BTC')
RETURNS TEXT AS $$
DECLARE
  seq_val BIGINT;
  yr TEXT;
BEGIN
  yr := TO_CHAR(NOW(), 'YYYY');
  seq_val := NEXTVAL('invoice_seq');
  RETURN prefix || '-' || yr || '-' || LPAD(seq_val::TEXT, 6, '0');
END;
$$ LANGUAGE plpgsql;

-- Indexes for fast POS & Analytics queries
CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_products_available ON products(is_available, is_archived);
CREATE INDEX idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_invoice_number ON orders(invoice_number);
CREATE INDEX idx_orders_customer ON orders(customer_id);
CREATE INDEX idx_order_items_order ON order_items(order_id);
CREATE INDEX idx_order_items_product ON order_items(product_id);
CREATE INDEX idx_payments_order ON payments(order_id);
CREATE INDEX idx_payments_status ON payments(status);
CREATE INDEX idx_stock_movements_ingredient ON stock_movements(ingredient_id, created_at DESC);
CREATE INDEX idx_expenses_date ON expenses(expense_date DESC);
CREATE INDEX idx_audit_logs_created ON audit_logs(created_at DESC);

-- Triggers for updated_at
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOR tbl IN
    SELECT unnest(ARRAY[
      'profiles','staff','categories','products','product_variants',
      'customers','tables','orders','payments','ingredients',
      'product_recipes','inventory','suppliers','purchases','expenses','settings'
    ])
  LOOP
    EXECUTE format('CREATE TRIGGER trg_%s_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at()', tbl, tbl);
  END LOOP;
END;
$$;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_recipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE expense_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE cash_register_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Helper function to read current user's role safely
CREATE OR REPLACE FUNCTION current_user_role()
RETURNS user_role AS $$
  SELECT role FROM profiles WHERE id = auth.uid() LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Authenticated staff read access for POS catalog
CREATE POLICY "Authenticated read categories" ON categories FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated read products" ON products FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated read variants" ON product_variants FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated read tables" ON tables FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated read settings" ON settings FOR SELECT TO authenticated USING (true);

-- Admin & Manager catalog management
CREATE POLICY "Admin/Manager manage categories" ON categories FOR ALL TO authenticated
  USING (current_user_role() IN ('ADMIN', 'MANAGER'))
  WITH CHECK (current_user_role() IN ('ADMIN', 'MANAGER'));
CREATE POLICY "Admin/Manager manage products" ON products FOR ALL TO authenticated
  USING (current_user_role() IN ('ADMIN', 'MANAGER'))
  WITH CHECK (current_user_role() IN ('ADMIN', 'MANAGER'));
CREATE POLICY "Admin/Manager manage inventory" ON inventory FOR ALL TO authenticated
  USING (current_user_role() IN ('ADMIN', 'MANAGER'))
  WITH CHECK (current_user_role() IN ('ADMIN', 'MANAGER'));
CREATE POLICY "Admin/Manager manage ingredients" ON ingredients FOR ALL TO authenticated
  USING (current_user_role() IN ('ADMIN', 'MANAGER'))
  WITH CHECK (current_user_role() IN ('ADMIN', 'MANAGER'));

-- Orders: Admin/Manager see all; Cashiers see own or create new
CREATE POLICY "Read orders" ON orders FOR SELECT TO authenticated
  USING (current_user_role() IN ('ADMIN', 'MANAGER') OR cashier_id IN (SELECT id FROM staff WHERE profile_id = auth.uid()));
CREATE POLICY "Create orders" ON orders FOR INSERT TO authenticated
  WITH CHECK (current_user_role() IN ('ADMIN', 'MANAGER', 'CASHIER'));
CREATE POLICY "Update orders" ON orders FOR UPDATE TO authenticated
  USING (current_user_role() IN ('ADMIN', 'MANAGER'));

-- Staff & Expenses & Audit Logs restricted to Admin (and Manager read where authorized)
CREATE POLICY "Admin manage staff" ON staff FOR ALL TO authenticated
  USING (current_user_role() = 'ADMIN')
  WITH CHECK (current_user_role() = 'ADMIN');
CREATE POLICY "Admin manage settings" ON settings FOR ALL TO authenticated
  USING (current_user_role() = 'ADMIN')
  WITH CHECK (current_user_role() = 'ADMIN');
CREATE POLICY "Admin manage expenses" ON expenses FOR ALL TO authenticated
  USING (current_user_role() IN ('ADMIN', 'MANAGER'))
  WITH CHECK (current_user_role() IN ('ADMIN', 'MANAGER'));
CREATE POLICY "Admin read audit logs" ON audit_logs FOR SELECT TO authenticated
  USING (current_user_role() = 'ADMIN');

-- Atomic recipe deduction RPC (prevents duplicate deductions using idempotency_key)
CREATE OR REPLACE FUNCTION deduct_inventory_for_order(p_order_id UUID, p_actor_id UUID DEFAULT NULL)
RETURNS VOID AS $$
DECLARE
  v_already BOOLEAN;
  v_item RECORD;
  v_recipe RECORD;
  v_inv RECORD;
  v_deduct NUMERIC(12,3);
  v_idem TEXT;
BEGIN
  SELECT inventory_deducted INTO v_already FROM orders WHERE id = p_order_id FOR UPDATE;
  IF v_already IS TRUE THEN
    RETURN;
  END IF;

  FOR v_item IN SELECT product_id, quantity FROM order_items WHERE order_id = p_order_id LOOP
    FOR v_recipe IN SELECT ingredient_id, quantity_required FROM product_recipes WHERE product_id = v_item.product_id LOOP
      v_deduct := v_recipe.quantity_required * v_item.quantity;
      v_idem := 'order:' || p_order_id::TEXT || ':ing:' || v_recipe.ingredient_id::TEXT;

      IF EXISTS (SELECT 1 FROM stock_movements WHERE idempotency_key = v_idem) THEN
        CONTINUE;
      END IF;

      SELECT * INTO v_inv FROM inventory WHERE ingredient_id = v_recipe.ingredient_id FOR UPDATE;
      IF FOUND THEN
        UPDATE inventory
          SET current_quantity = GREATEST(0, current_quantity - v_deduct)
          WHERE ingredient_id = v_recipe.ingredient_id;

        INSERT INTO stock_movements (
          ingredient_id, movement_type, quantity_change, quantity_before, quantity_after,
          reference_type, reference_id, idempotency_key, notes, created_by
        ) VALUES (
          v_recipe.ingredient_id, 'SALE_DEDUCTION', -v_deduct, v_inv.current_quantity,
          GREATEST(0, v_inv.current_quantity - v_deduct),
          'ORDER', p_order_id, v_idem, 'Auto-deducted for completed order', p_actor_id
        );
      END IF;
    END LOOP;
  END LOOP;

  UPDATE orders SET inventory_deducted = TRUE WHERE id = p_order_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
