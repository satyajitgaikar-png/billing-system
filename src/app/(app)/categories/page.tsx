"use client";

import React, { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Tags } from "lucide-react";
import {
  ConfirmDialog,
  LoadingState,
  Modal,
  PageHeader,
  StatusBadge,
  Toast,
} from "@/components/ui/primitives";
import type { Category } from "@/types";

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [form, setForm] = useState({ name: "", description: "", sort_order: "1", is_active: true });

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/categories");
      if (res.ok) {
        const d = await res.json();
        setCategories(d.categories || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/categories", {
      method: editing ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(editing ? { id: editing.id } : {}),
        name: form.name,
        description: form.description,
        sort_order: Number(form.sort_order || 0),
        is_active: form.is_active,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setToast({ message: d.error || "Failed to save category", type: "error" });
      return;
    }
    setModalOpen(false);
    setToast({ message: editing ? "Category updated" : "Category created", type: "success" });
    load();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const res = await fetch(`/api/categories?id=${deleteTarget.id}`, { method: "DELETE" });
    const d = await res.json();
    if (!res.ok) {
      setToast({ message: d.error || "Cannot delete category", type: "error" });
    } else {
      setToast({ message: "Category deleted", type: "success" });
      load();
    }
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Category Management"
        subtitle="Organize your POS menu into fast, easy-to-browse categories."
        actions={
          <button
            onClick={() => {
              setEditing(null);
              setForm({
                name: "",
                description: "",
                sort_order: String(categories.length + 1),
                is_active: true,
              });
              setModalOpen(true);
            }}
            className="orange-glow-btn flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm"
          >
            <Plus className="h-4 w-4" /> Add Category
          </button>
        }
      />

      {loading ? (
        <LoadingState label="Loading categories..." />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {categories.map((cat) => (
            <div key={cat.id} className="glass-panel-hover flex flex-col justify-between p-5">
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF7900]/15 text-[#FF9A2E]">
                    <Tags className="h-5 w-5" />
                  </div>
                  <StatusBadge status={cat.is_active ? "ACTIVE" : "INACTIVE"} />
                </div>
                <h3 className="text-base font-bold text-white">{cat.name}</h3>
                <p className="mt-1 text-xs text-zinc-400">
                  {cat.description || "Menu category"}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                <span className="text-[11px] text-zinc-500">Order #{cat.sort_order}</span>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => {
                      setEditing(cat);
                      setForm({
                        name: cat.name,
                        description: cat.description,
                        sort_order: String(cat.sort_order),
                        is_active: cat.is_active,
                      });
                      setModalOpen(true);
                    }}
                    className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-zinc-300 hover:text-[#FF9A2E]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => setDeleteTarget(cat)}
                    className="rounded-lg border border-red-500/20 bg-red-500/10 p-1.5 text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Category" : "New Category"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs text-zinc-300">Name *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="input-glass h-10 w-full px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-zinc-300">Description</label>
            <input
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="input-glass h-10 w-full px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-zinc-300">Sort Order</label>
            <input
              type="number"
              value={form.sort_order}
              onChange={(e) => setForm({ ...form, sort_order: e.target.value })}
              className="input-glass h-10 w-full px-3 text-sm"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-zinc-300">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              className="accent-[#FF7900]"
            />
            Active in POS
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-zinc-300"
            >
              Cancel
            </button>
            <button type="submit" className="orange-glow-btn rounded-xl px-5 py-2 text-sm">
              Save Category
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Category"
        description={`Delete "${deleteTarget?.name}"? Categories with active products cannot be deleted.`}
        confirmLabel="Delete"
        danger
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />

      <Toast
        message={toast?.message || null}
        type={toast?.type}
        onClose={() => setToast(null)}
      />
    </div>
  );
}
