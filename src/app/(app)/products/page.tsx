"use client";

import React, { useEffect, useState } from "react";
import { Plus, Pencil, Archive, Search, Coffee } from "lucide-react";
import {
  ConfirmDialog,
  EmptyState,
  LoadingState,
  Modal,
  PageHeader,
  StatusBadge,
  Toast,
} from "@/components/ui/primitives";
import { formatCurrency } from "@/lib/utils";
import type { Category, Product } from "@/types";

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<Product | null>(null);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const [form, setForm] = useState({
    name: "",
    sku: "",
    category_id: "",
    description: "",
    image_url: "",
    selling_price: "",
    cost_price: "",
    tax_rate: "5",
    is_available: true,
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/products");
      if (res.ok) {
        const d = await res.json();
        setProducts(d.products || []);
        setCategories(d.categories || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: "",
      sku: "",
      category_id: categories[0]?.id || "",
      description: "",
      image_url: "",
      selling_price: "",
      cost_price: "",
      tax_rate: "5",
      is_available: true,
    });
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({
      name: p.name,
      sku: p.sku,
      category_id: p.category_id,
      description: p.description,
      image_url: p.image_url || "",
      selling_price: String(p.selling_price),
      cost_price: String(p.cost_price),
      tax_rate: String(p.tax_rate),
      is_available: p.is_available,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      ...form,
      selling_price: Number(form.selling_price),
      cost_price: Number(form.cost_price || 0),
      tax_rate: Number(form.tax_rate || 5),
      tax_category: `GST ${form.tax_rate || 5}%`,
    };

    const res = editing
      ? await fetch(`/api/products/${editing.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })
      : await fetch("/api/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

    const data = await res.json();
    if (!res.ok) {
      setToast({ message: data.error || "Failed to save product", type: "error" });
      return;
    }
    setModalOpen(false);
    setToast({
      message: editing ? "Product updated successfully" : "Product added to menu",
      type: "success",
    });
    loadData();
  };

  const handleArchive = async () => {
    if (!archiveTarget) return;
    const res = await fetch(`/api/products/${archiveTarget.id}`, { method: "DELETE" });
    if (res.ok) {
      setToast({ message: `${archiveTarget.name} archived`, type: "success" });
      setArchiveTarget(null);
      loadData();
    } else {
      setToast({ message: "Failed to archive product", type: "error" });
    }
  };

  const toggleAvailability = async (p: Product) => {
    const res = await fetch(`/api/products/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_available: !p.is_available }),
    });
    if (res.ok) loadData();
  };

  const filtered = products.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Product Management"
        subtitle="Manage cafe menu items, prices, GST rates & live POS availability."
        actions={
          <button
            onClick={openCreate}
            className="orange-glow-btn flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm"
          >
            <Plus className="h-4 w-4" /> Add Product
          </button>
        }
      />

      <div className="relative max-w-sm">
        <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search product name or SKU..."
          className="input-glass h-10 w-full pl-10 pr-3 text-sm"
        />
      </div>

      {loading ? (
        <LoadingState label="Loading menu products..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Coffee className="h-6 w-6" />}
          title="No products found"
          description="Add your first cafe item to start billing."
        />
      ) : (
        <div className="glass-panel overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-zinc-400">
                <th className="p-4">Product</th>
                <th className="p-4">SKU</th>
                <th className="p-4">Category</th>
                <th className="p-4">Cost</th>
                <th className="p-4">Selling Price</th>
                <th className="p-4">GST</th>
                <th className="p-4">Availability</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {filtered.map((p) => {
                const catName =
                  categories.find((c) => c.id === p.category_id)?.name || "—";
                return (
                  <tr key={p.id} className="hover:bg-white/[0.03]">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        {p.image_url ? (
                          <img
                            src={p.image_url}
                            alt={p.name}
                            className="h-11 w-11 shrink-0 rounded-xl border border-white/10 object-cover"
                          />
                        ) : (
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#FF7900]/15 text-[#FF9A2E]">
                            <Coffee className="h-5 w-5" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="font-semibold text-white">{p.name}</div>
                          {p.description && (
                            <div className="max-w-xs truncate text-xs text-zinc-400">
                              {p.description}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="p-4 font-mono text-xs text-zinc-300">{p.sku}</td>
                    <td className="p-4 text-xs text-zinc-300">{catName}</td>
                    <td className="p-4 text-zinc-400">{formatCurrency(p.cost_price)}</td>
                    <td className="p-4 font-bold text-[#FF9A2E]">
                      {formatCurrency(p.selling_price)}
                    </td>
                    <td className="p-4 text-xs text-zinc-300">{p.tax_rate}%</td>
                    <td className="p-4">
                      <button onClick={() => toggleAvailability(p)}>
                        <StatusBadge status={p.is_available ? "ACTIVE" : "OUT"} />
                      </button>
                    </td>
                    <td className="p-4">
                      <div className="flex justify-end gap-1.5">
                        <button
                          onClick={() => openEdit(p)}
                          className="rounded-lg border border-white/10 bg-white/5 p-2 text-zinc-300 hover:border-[#FF7900]/40 hover:text-[#FF9A2E]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setArchiveTarget(p)}
                          className="rounded-lg border border-red-500/20 bg-red-500/10 p-2 text-red-400 hover:bg-red-500/20"
                        >
                          <Archive className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Product" : "Add New Product"}
        subtitle="Historical invoices keep their original prices even when you update selling prices."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-zinc-300">Product Name *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="input-glass h-10 w-full px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-300">SKU *</label>
              <input
                required
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                placeholder="TEA-010"
                className="input-glass h-10 w-full px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-zinc-300">Category *</label>
              <select
                required
                value={form.category_id}
                onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                className="input-glass h-10 w-full px-3 text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-300">Tax Rate (%)</label>
              <input
                type="number"
                step="0.5"
                value={form.tax_rate}
                onChange={(e) => setForm({ ...form, tax_rate: e.target.value })}
                className="input-glass h-10 w-full px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-zinc-300">Selling Price (₹) *</label>
              <input
                required
                type="number"
                step="0.01"
                value={form.selling_price}
                onChange={(e) => setForm({ ...form, selling_price: e.target.value })}
                className="input-glass h-10 w-full px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-300">Cost Price (₹)</label>
              <input
                type="number"
                step="0.01"
                value={form.cost_price}
                onChange={(e) => setForm({ ...form, cost_price: e.target.value })}
                className="input-glass h-10 w-full px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-zinc-300">Product Image URL</label>
            <input
              value={form.image_url}
              onChange={(e) => setForm({ ...form, image_url: e.target.value })}
              placeholder="/products/cutting-tea.jpg or https://..."
              className="input-glass h-10 w-full px-3 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-zinc-300">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="input-glass w-full p-3 text-sm"
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-zinc-300">
            <input
              type="checkbox"
              checked={form.is_available}
              onChange={(e) => setForm({ ...form, is_available: e.target.checked })}
              className="accent-[#FF7900]"
            />
            Available for POS billing
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-zinc-300"
            >
              Cancel
            </button>
            <button type="submit" className="orange-glow-btn rounded-xl px-5 py-2 text-sm">
              {editing ? "Save Changes" : "Create Product"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title="Archive Product"
        description={`Archive "${archiveTarget?.name}"? It will be hidden from POS billing while preserving historical invoice records.`}
        confirmLabel="Archive"
        danger
        onConfirm={handleArchive}
        onClose={() => setArchiveTarget(null)}
      />

      <Toast
        message={toast?.message || null}
        type={toast?.type}
        onClose={() => setToast(null)}
      />
    </div>
  );
}
