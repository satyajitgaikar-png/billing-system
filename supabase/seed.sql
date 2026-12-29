-- ============================================================================
-- BASUNDI TEA CAFE — Realistic Development & Demo Seed Data
-- ============================================================================

INSERT INTO categories (id, name, slug, description, icon, sort_order) VALUES
  ('11111111-1111-1111-1111-111111111101', 'Tea', 'tea', 'Signature Indian chai & aromatic brews', 'Coffee', 1),
  ('11111111-1111-1111-1111-111111111102', 'Coffee', 'coffee', 'Hot filter coffee & artisan espresso blends', 'CupSoda', 2),
  ('11111111-1111-1111-1111-111111111103', 'Basundi', 'basundi', 'Slow-simmered saffron & dry fruit basundi specials', 'IceCream', 3),
  ('11111111-1111-1111-1111-111111111104', 'Cold Drinks', 'cold-drinks', 'Chilled lassi, rose milk, cold coffee & coolers', 'GlassWater', 4),
  ('11111111-1111-1111-1111-111111111105', 'Snacks', 'snacks', 'Classic tea-time bun maska, puff & samosa', 'Cookie', 5),
  ('11111111-1111-1111-1111-111111111106', 'Fast Food', 'fast-food', 'Grilled sandwiches, Maggi, vada pav & burgers', 'Sandwich', 6),
  ('11111111-1111-1111-1111-111111111107', 'Bakery', 'bakery', 'Freshly baked cookies, khari, toast & pastries', 'Croissant', 7),
  ('11111111-1111-1111-1111-111111111108', 'Special Combos', 'special-combos', 'Value combos crafted for daily chai lovers', 'Sparkles', 8)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO expense_categories (id, name, description) VALUES
  ('22222222-2222-2222-2222-222222222201', 'Milk Purchases', 'Daily fresh buffalo & cow milk deliveries'),
  ('22222222-2222-2222-2222-222222222202', 'Tea Powder Purchases', 'Assam CTC, cardamom & masala tea blends'),
  ('22222222-2222-2222-2222-222222222203', 'Electricity', 'Monthly power & chiller utility bills'),
  ('22222222-2222-2222-2222-222222222204', 'Rent', 'Cafe premises monthly lease'),
  ('22222222-2222-2222-2222-222222222205', 'Staff Salaries', 'Barista, kitchen & cashier monthly payroll'),
  ('22222222-2222-2222-2222-222222222206', 'Maintenance', 'Equipment service, RO filter & repairs'),
  ('22222222-2222-2222-2222-222222222207', 'Packaging', 'Kulhads, paper cups, boxes & carry bags'),
  ('22222222-2222-2222-2222-222222222208', 'Transportation', 'Local procurement & delivery fuel'),
  ('22222222-2222-2222-2222-222222222209', 'Other Expenses', 'Miscellaneous daily operational costs')
ON CONFLICT (name) DO NOTHING;

INSERT INTO tables (table_number, name, capacity, status, section) VALUES
  ('T-01', 'Window 1', 2, 'AVAILABLE', 'Main Hall'),
  ('T-02', 'Window 2', 2, 'AVAILABLE', 'Main Hall'),
  ('T-03', 'Lounge 1', 4, 'OCCUPIED', 'Main Hall'),
  ('T-04', 'Lounge 2', 4, 'AVAILABLE', 'Main Hall'),
  ('T-05', 'Family 1', 6, 'RESERVED', 'AC Cabin'),
  ('T-06', 'Corner Booth', 4, 'AVAILABLE', 'AC Cabin'),
  ('T-07', 'Patio 1', 4, 'AVAILABLE', 'Outdoor'),
  ('T-08', 'Patio 2', 2, 'AVAILABLE', 'Outdoor')
ON CONFLICT (table_number) DO NOTHING;

INSERT INTO settings (key, value) VALUES
  ('general', '{"cafeName":"BASUNDI TEA CAFE","tagline":"Artisan Chai & Royal Basundi","address":"Shop 12, Heritage Plaza, MG Road, Pune - 411001","phone":"+91 98230 45120","email":"hello@basunditeacafe.in","gstin":"27AABCB1234F1Z5","currency":"INR","currencySymbol":"₹","timezone":"Asia/Kolkata"}'::jsonb),
  ('billing', '{"invoicePrefix":"BTC","defaultTaxRate":5,"taxInclusive":false,"cgstRate":2.5,"sgstRate":2.5,"receiptWidth":"80mm","autoPrintReceipt":false,"thankYouMessage":"Thank you for visiting Basundi Tea Cafe! Come back soon for a warm sip."}'::jsonb),
  ('business', '{"openingTime":"07:00","closingTime":"23:00","businessDays":["Mon","Tue","Wed","Thu","Fri","Sat","Sun"],"allowNegativeStock":false,"enableLoyaltyPoints":true,"pointsPerHundred":5}'::jsonb)
ON CONFLICT (key) DO NOTHING;
