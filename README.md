# BASUNDI TEA CAFE — POS & Cafe Management System

A full-stack, commercial-grade Point of Sale (POS), Billing, Inventory, Staff & Analytics platform built with **Next.js App Router, React, TypeScript, Tailwind CSS, Zustand, Recharts, Zod, IndexedDB**, and a **Supabase PostgreSQL** schema with Row Level Security (RLS).

## Visual Identity
- **Brand:** BASUNDI TEA CAFE
- **Theme:** Black (`#080808`) + Liquid Orange (`#FF7900` / `#FF9A2E`) + Frosted Liquid Glassmorphism
- **Printing:** Crisp black-on-white printer-friendly thermal receipts (`58mm`, `80mm`) and `A4` tax invoices, plus Kitchen Order Tickets (KOT).

## Demo Accounts (Out-of-the-box Local Persistent Store)
The app works immediately with zero external setup using a persistent server-side JSON database (`.data/basundi-db.json`) with `scrypt` password hashing and HMAC-signed `httpOnly` session cookies.

| Role    | Email                         | Password     | Access                                   |
|---------|-------------------------------|--------------|------------------------------------------|
| ADMIN   | `admin@basunditeacafe.in`     | `admin123`   | Full system, staff, settings, audit logs |
| MANAGER | `manager@basunditeacafe.in`   | `manager123` | Orders, products, inventory, expenses, reports |
| CASHIER | `cashier@basunditeacafe.in`   | `cashier123` | POS billing, own orders/payments, receipts |

## Running Locally
```bash
npm install
npm run dev
```
Open `http://localhost:3000`.

## Connecting Supabase PostgreSQL (Production)
1. Create a new Supabase project.
2. Run [`supabase/migrations/0001_initial_schema.sql`](supabase/migrations/0001_initial_schema.sql) in the SQL Editor (creates all 25 normalized tables with `NUMERIC` monetary columns, UUID keys, indexes, RLS policies, and the idempotent `deduct_inventory_for_order` RPC).
3. Run [`supabase/seed.sql`](supabase/seed.sql) for initial categories, tables, expense categories, and settings.
4. Copy `.env.example` to `.env.local` and fill in your Supabase keys and a strong `SESSION_SECRET`.

## Core Architecture & Security Highlights
- **Server-trusted pricing:** `POST /api/orders` never trusts client-submitted prices, discounts, or tax totals. Every line item is recalculated server-side from database records.
- **Idempotency keys:** Prevents duplicate invoices and duplicate recipe-based inventory deductions during retries or offline sync.
- **Online payment verification:** Unverified UPI/Card transactions remain `PENDING` until a gateway/UTR transaction reference is verified.
- **Immutable financial records:** Orders, invoices, and payments use cancellation and controlled refund workflows instead of destructive deletes.
- **Offline-first POS:** Menu catalog is cached in IndexedDB; orders created while offline are queued safely and synced automatically upon reconnection.
- **RBAC enforcement:** Every API route enforces role checks server-side (`ADMIN`, `MANAGER`, `CASHIER`).
