export type UserRole = "ADMIN" | "MANAGER" | "CASHIER";
export type OrderType = "DINE_IN" | "TAKEAWAY" | "ONLINE";
export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "PREPARING"
  | "READY"
  | "COMPLETED"
  | "CANCELLED";
export type PaymentMethod = "CASH" | "UPI" | "CARD" | "SPLIT" | "OTHER";
export type PaymentStatus =
  | "PENDING"
  | "SUCCESSFUL"
  | "FAILED"
  | "REFUNDED"
  | "PARTIALLY_REFUNDED";
export type TableStatus = "AVAILABLE" | "OCCUPIED" | "RESERVED";
export type StockMovementType =
  | "PURCHASE"
  | "SALE_DEDUCTION"
  | "ADJUSTMENT"
  | "WASTAGE"
  | "RETURN";

export interface StaffMember {
  id: string;
  employee_code: string;
  full_name: string;
  email: string;
  phone: string;
  role: UserRole;
  salary: number;
  joining_date: string;
  password_hash?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface SessionUser {
  id: string;
  employee_code: string;
  full_name: string;
  email: string;
  role: UserRole;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  name: string;
  sku_suffix: string;
  price_delta: number;
  is_default: boolean;
  is_available: boolean;
}

export interface Product {
  id: string;
  category_id: string;
  name: string;
  sku: string;
  description: string;
  image_url: string;
  selling_price: number;
  cost_price: number;
  tax_rate: number;
  tax_category: string;
  is_available: boolean;
  is_archived: boolean;
  variants?: ProductVariant[];
  created_at: string;
  updated_at: string;
}

export interface Customer {
  id: string;
  full_name: string;
  phone: string;
  email: string;
  loyalty_points: number;
  default_discount_pct: number;
  total_orders: number;
  total_spent: number;
  last_visit: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface DiningTable {
  id: string;
  table_number: string;
  name: string;
  capacity: number;
  status: TableStatus;
  section: string;
  current_order_id: string | null;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  variant_id: string | null;
  product_name: string;
  variant_name: string | null;
  quantity: number;
  unit_price: number;
  unit_cost: number;
  discount_amount: number;
  tax_rate: number;
  tax_amount: number;
  line_total: number;
  notes: string;
}

export interface Order {
  id: string;
  invoice_number: string;
  idempotency_key: string | null;
  order_type: OrderType;
  status: OrderStatus;
  table_id: string | null;
  table_number?: string | null;
  customer_id: string | null;
  customer_name?: string | null;
  cashier_id: string | null;
  cashier_name?: string | null;
  subtotal: number;
  item_discount_total: number;
  bill_discount: number;
  tax_total: number;
  grand_total: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  notes: string;
  cancel_reason: string | null;
  inventory_deducted: boolean;
  is_offline_synced: boolean;
  items: OrderItem[];
  created_at: string;
  updated_at: string;
}

export interface Invoice {
  id: string;
  invoice_number: string;
  order_id: string;
  customer_name: string;
  customer_phone: string;
  cashier_name: string;
  subtotal: number;
  discount_total: number;
  cgst_amount: number;
  sgst_amount: number;
  tax_total: number;
  grand_total: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  issued_at: string;
}

export interface Payment {
  id: string;
  order_id: string;
  invoice_id: string | null;
  invoice_number?: string;
  cashier_id: string | null;
  cashier_name?: string;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  transaction_ref: string | null;
  cash_received: number | null;
  change_due: number | null;
  provider_verified: boolean;
  notes: string;
  paid_at: string | null;
  created_at: string;
}

export interface PaymentRefund {
  id: string;
  payment_id: string;
  order_id: string;
  amount: number;
  reason: string;
  processed_by: string | null;
  refund_ref: string;
  created_at: string;
}

export interface Ingredient {
  id: string;
  name: string;
  sku: string;
  unit: string;
  unit_cost: number;
  min_stock_level: number;
  current_quantity: number;
  last_restocked_at: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductRecipe {
  id: string;
  product_id: string;
  ingredient_id: string;
  quantity_required: number;
  unit: string;
}

export interface StockMovement {
  id: string;
  ingredient_id: string;
  ingredient_name?: string;
  unit?: string;
  movement_type: StockMovementType;
  quantity_change: number;
  quantity_before: number;
  quantity_after: number;
  reference_type: string;
  reference_id: string | null;
  idempotency_key: string | null;
  notes: string;
  created_by: string | null;
  created_at: string;
}

export interface Supplier {
  id: string;
  name: string;
  contact_person: string;
  phone: string;
  email: string;
  address: string;
  gstin: string;
  is_active: boolean;
}

export interface Purchase {
  id: string;
  supplier_id: string | null;
  supplier_name?: string;
  invoice_ref: string;
  purchase_date: string;
  total_amount: number;
  payment_method: PaymentMethod;
  notes: string;
  items: {
    ingredient_id: string;
    ingredient_name?: string;
    quantity: number;
    unit_cost: number;
    line_total: number;
  }[];
  created_at: string;
}

export interface ExpenseCategory {
  id: string;
  name: string;
  description: string;
}

export interface Expense {
  id: string;
  category_id: string;
  category_name?: string;
  title: string;
  description: string;
  amount: number;
  expense_date: string;
  payment_method: PaymentMethod;
  receipt_url: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  actor_name: string;
  actor_role: UserRole | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

export interface CafeSettings {
  general: {
    cafeName: string;
    tagline: string;
    address: string;
    phone: string;
    email: string;
    gstin: string;
    currency: string;
    currencySymbol: string;
    timezone: string;
  };
  billing: {
    invoicePrefix: string;
    defaultTaxRate: number;
    taxInclusive: boolean;
    cgstRate: number;
    sgstRate: number;
    receiptWidth: "58mm" | "80mm" | "A4";
    autoPrintReceipt: boolean;
    thankYouMessage: string;
  };
  business: {
    openingTime: string;
    closingTime: string;
    businessDays: string[];
    allowNegativeStock: boolean;
    enableLoyaltyPoints: boolean;
    pointsPerHundred: number;
  };
}

export interface DatabaseSchema {
  staff: StaffMember[];
  categories: Category[];
  products: Product[];
  product_variants: ProductVariant[];
  customers: Customer[];
  tables: DiningTable[];
  orders: Order[];
  invoices: Invoice[];
  payments: Payment[];
  payment_refunds: PaymentRefund[];
  ingredients: Ingredient[];
  product_recipes: ProductRecipe[];
  stock_movements: StockMovement[];
  suppliers: Supplier[];
  purchases: Purchase[];
  expense_categories: ExpenseCategory[];
  expenses: Expense[];
  audit_logs: AuditLog[];
  settings: CafeSettings;
  invoice_counter: number;
}
