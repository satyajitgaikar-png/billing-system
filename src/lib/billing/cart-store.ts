"use client";

import { create } from "zustand";
import { roundMoney } from "@/lib/utils";
import type { OrderType, Product } from "@/types";

export interface CartItem {
  key: string;
  product_id: string;
  name: string;
  sku: string;
  unit_price: number;
  tax_rate: number;
  quantity: number;
  discount_amount: number;
  notes: string;
}

interface CartState {
  items: CartItem[];
  orderType: OrderType;
  tableId: string | null;
  customerId: string | null;
  customerName: string;
  billDiscount: number;
  orderNotes: string;

  addItem: (product: Product) => void;
  updateQuantity: (key: string, delta: number) => void;
  setQuantity: (key: string, qty: number) => void;
  updateItemDiscount: (key: string, discount: number) => void;
  updateItemNotes: (key: string, notes: string) => void;
  removeItem: (key: string) => void;
  setOrderType: (type: OrderType) => void;
  setTableId: (tableId: string | null) => void;
  setCustomer: (id: string | null, name: string) => void;
  setBillDiscount: (discount: number) => void;
  setOrderNotes: (notes: string) => void;
  clearCart: () => void;

  getTotals: (taxInclusive?: boolean) => {
    subtotal: number;
    itemDiscountTotal: number;
    billDiscount: number;
    taxableAmount: number;
    taxTotal: number;
    cgst: number;
    sgst: number;
    grandTotal: number;
    itemCount: number;
  };
}

export const useCartStore = create<CartState>((set, get) => ({
  items: [],
  orderType: "DINE_IN",
  tableId: null,
  customerId: null,
  customerName: "Walk-in Guest",
  billDiscount: 0,
  orderNotes: "",

  addItem: (product) => {
    const key = product.id;
    set((state) => {
      const existing = state.items.find((i) => i.key === key);
      if (existing) {
        return {
          items: state.items.map((i) =>
            i.key === key ? { ...i, quantity: i.quantity + 1 } : i
          ),
        };
      }
      return {
        items: [
          ...state.items,
          {
            key,
            product_id: product.id,
            name: product.name,
            sku: product.sku,
            unit_price: product.selling_price,
            tax_rate: product.tax_rate,
            quantity: 1,
            discount_amount: 0,
            notes: "",
          },
        ],
      };
    });
  },

  updateQuantity: (key, delta) => {
    set((state) => ({
      items: state.items
        .map((i) => (i.key === key ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0),
    }));
  },

  setQuantity: (key, qty) => {
    if (qty <= 0) {
      get().removeItem(key);
      return;
    }
    set((state) => ({
      items: state.items.map((i) => (i.key === key ? { ...i, quantity: qty } : i)),
    }));
  },

  updateItemDiscount: (key, discount) => {
    set((state) => ({
      items: state.items.map((i) => {
        if (i.key !== key) return i;
        const max = i.unit_price * i.quantity;
        return { ...i, discount_amount: Math.max(0, Math.min(max, discount)) };
      }),
    }));
  },

  updateItemNotes: (key, notes) => {
    set((state) => ({
      items: state.items.map((i) => (i.key === key ? { ...i, notes } : i)),
    }));
  },

  removeItem: (key) => {
    set((state) => ({ items: state.items.filter((i) => i.key !== key) }));
  },

  setOrderType: (orderType) => set({ orderType }),
  setTableId: (tableId) => set({ tableId }),
  setCustomer: (customerId, customerName) => set({ customerId, customerName }),
  setBillDiscount: (billDiscount) => set({ billDiscount: Math.max(0, billDiscount) }),
  setOrderNotes: (orderNotes) => set({ orderNotes }),

  clearCart: () =>
    set({
      items: [],
      tableId: null,
      customerId: null,
      customerName: "Walk-in Guest",
      billDiscount: 0,
      orderNotes: "",
    }),

  getTotals: (taxInclusive = false) => {
    const state = get();
    let subtotal = 0;
    let itemDiscountTotal = 0;
    let taxTotal = 0;
    let itemCount = 0;

    for (const item of state.items) {
      const gross = roundMoney(item.unit_price * item.quantity);
      const disc = Math.min(gross, item.discount_amount);
      const net = roundMoney(gross - disc);
      subtotal += gross;
      itemDiscountTotal += disc;
      itemCount += item.quantity;

      if (taxInclusive) {
        taxTotal += roundMoney(net - net / (1 + item.tax_rate / 100));
      } else {
        taxTotal += roundMoney((net * item.tax_rate) / 100);
      }
    }

    const afterItemDisc = Math.max(0, roundMoney(subtotal - itemDiscountTotal));
    const billDiscount = Math.min(afterItemDisc, roundMoney(state.billDiscount));
    const discountRatio = afterItemDisc > 0 ? billDiscount / afterItemDisc : 0;
    const adjustedTax = roundMoney(taxTotal * (1 - discountRatio));
    const taxableAmount = roundMoney(afterItemDisc - billDiscount);
    const grandTotal = taxInclusive
      ? taxableAmount
      : roundMoney(taxableAmount + adjustedTax);

    return {
      subtotal: roundMoney(subtotal),
      itemDiscountTotal: roundMoney(itemDiscountTotal),
      billDiscount,
      taxableAmount,
      taxTotal: adjustedTax,
      cgst: roundMoney(adjustedTax / 2),
      sgst: roundMoney(adjustedTax / 2),
      grandTotal,
      itemCount,
    };
  },
}));
