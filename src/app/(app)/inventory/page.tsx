"use client";

import React, { useEffect, useState } from "react";
import { Plus, AlertTriangle, ArrowUpDown, Trash2 } from "lucide-react";
import {
  LoadingState,
  Modal,
  PageHeader,
  StatusBadge,
  Toast,
} from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";
import type { Ingredient, Product, ProductRecipe, StockMovement } from "@/types";

export default function InventoryPage() {
  const [tab, setTab] = useState<"stock" | "recipes" | "movements">("stock");
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [recipes, setRecipes] = useState<ProductRecipe[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const [ingModal, setIngModal] = useState(false);
  const [adjModal, setAdjModal] = useState<Ingredient | null>(null);
  const [recipeModal, setRecipeModal] = useState(false);

  const [ingForm, setIngForm] = useState({
    name: "",
    unit: "g",
    unit_cost: "",
    min_stock_level: "",
    current_quantity: "",
  });
  const [adjForm, setAdjForm] = useState({
    movement_type: "PURCHASE",
    quantity_change: "",
    notes: "",
  });
  const [recipeForm, setRecipeForm] = useState({
    product_id: "",
    ingredient_id: "",
    quantity_required: "",
    unit: "ml",
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/inventory");
      if (res.ok) {
        const d = await res.json();
        setIngredients(d.ingredients || []);
        setMovements(d.stock_movements || []);
        setRecipes(d.product_recipes || []);
        setProducts(d.products || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAddIngredient = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(ingForm),
    });
    if (res.ok) {
      setIngModal(false);
      setToast({ message: "Ingredient added", type: "success" });
      load();
    }
  };

  const handleAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjModal) return;
    const res = await fetch("/api/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "ADJUST_STOCK",
        ingredient_id: adjModal.id,
        ...adjForm,
      }),
    });
    if (res.ok) {
      setAdjModal(null);
      setAdjForm({ movement_type: "PURCHASE", quantity_change: "", notes: "" });
      setToast({ message: "Stock updated & logged", type: "success" });
      load();
    }
  };

  const handleSaveRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "SAVE_RECIPE", ...recipeForm }),
    });
    if (res.ok) {
      setRecipeModal(false);
      setToast({ message: "Recipe saved — auto-deduction active!", type: "success" });
      load();
    }
  };

  const deleteRecipe = async (id: string) => {
    const res = await fetch(`/api/inventory?recipeId=${id}`, { method: "DELETE" });
    if (res.ok) load();
  };

  const lowStock = ingredients.filter((i) => i.current_quantity <= i.min_stock_level);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Inventory & Recipe BOM"
        subtitle="Track ingredients, low-stock alerts, purchases & automatic order deductions."
        actions={
          <>
            <button
              onClick={() => {
                setRecipeForm({
                  product_id: products[0]?.id || "",
                  ingredient_id: ingredients[0]?.id || "",
                  quantity_required: "",
                  unit: ingredients[0]?.unit || "ml",
                });
                setRecipeModal(true);
              }}
              className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-white hover:border-[#FF7900]/40"
            >
              + Link Recipe
            </button>
            <button
              onClick={() => setIngModal(true)}
              className="orange-glow-btn flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm"
            >
              <Plus className="h-4 w-4" /> Add Ingredient
            </button>
          </>
        }
      />

      {lowStock.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400" />
          <span>
            <strong>{lowStock.length} ingredient(s) below minimum stock:</strong>{" "}
            {lowStock.map((i) => `${i.name} (${i.current_quantity} ${i.unit})`).join(", ")}
          </span>
        </div>
      )}

      <div className="flex gap-2">
        {(
          [
            { id: "stock", label: "Current Stock" },
            { id: "recipes", label: "Product Recipes (BOM)" },
            { id: "movements", label: "Movement History" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-xl border px-4 py-2 text-xs font-semibold transition ${
              tab === t.id
                ? "border-[#FF7900] bg-[#FF7900]/20 text-[#FF9A2E]"
                : "border-white/10 bg-white/[0.04] text-zinc-400 hover:text-white"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingState label="Loading inventory data..." />
      ) : tab === "stock" ? (
        <div className="glass-panel overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-zinc-400">
                <th className="p-4">Ingredient</th>
                <th className="p-4">Current Stock</th>
                <th className="p-4">Min Level</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Adjust</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {ingredients.map((ing) => {
                const isLow = ing.current_quantity <= ing.min_stock_level;
                return (
                  <tr key={ing.id} className="hover:bg-white/[0.03]">
                    <td className="p-4">
                      <div className="font-semibold text-white">{ing.name}</div>
                      <div className="font-mono text-[11px] text-zinc-500">{ing.sku}</div>
                    </td>
                    <td className="p-4 font-bold text-white">
                      {ing.current_quantity} <span className="text-xs font-normal text-zinc-400">{ing.unit}</span>
                    </td>
                    <td className="p-4 text-zinc-400">
                      {ing.min_stock_level} {ing.unit}
                    </td>
                    <td className="p-4">
                      <StatusBadge status={isLow ? "LOW" : "ACTIVE"} />
                    </td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => setAdjModal(ing)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-[#FF7900]/40 hover:text-[#FF9A2E]"
                      >
                        <ArrowUpDown className="h-3.5 w-3.5" /> Restock / Adjust
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : tab === "recipes" ? (
        <div className="glass-panel overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-zinc-400">
                <th className="p-4">Product</th>
                <th className="p-4">Ingredient Consumed</th>
                <th className="p-4">Qty Per Unit Sold</th>
                <th className="p-4 text-right">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {recipes.map((r) => {
                const prod = products.find((p) => p.id === r.product_id);
                const ing = ingredients.find((i) => i.id === r.ingredient_id);
                return (
                  <tr key={r.id} className="hover:bg-white/[0.03]">
                    <td className="p-4 font-semibold text-white">{prod?.name || r.product_id}</td>
                    <td className="p-4 text-zinc-300">{ing?.name || r.ingredient_id}</td>
                    <td className="p-4 font-mono text-[#FF9A2E]">
                      {r.quantity_required} {r.unit}
                    </td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => deleteRecipe(r.id)}
                        className="rounded-lg p-1.5 text-zinc-500 hover:bg-red-500/15 hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="glass-panel overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-zinc-400">
                <th className="p-4">Date</th>
                <th className="p-4">Ingredient</th>
                <th className="p-4">Type</th>
                <th className="p-4">Change</th>
                <th className="p-4">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {movements.map((m) => (
                <tr key={m.id} className="hover:bg-white/[0.03]">
                  <td className="p-4 text-xs text-zinc-400">{formatDateTime(m.created_at)}</td>
                  <td className="p-4 font-medium text-white">{m.ingredient_name}</td>
                  <td className="p-4">
                    <StatusBadge status={m.movement_type} />
                  </td>
                  <td
                    className={`p-4 font-mono font-bold ${
                      m.quantity_change >= 0 ? "text-emerald-400" : "text-red-400"
                    }`}
                  >
                    {m.quantity_change >= 0 ? "+" : ""}
                    {m.quantity_change} {m.unit}
                  </td>
                  <td className="p-4 text-xs text-zinc-400">{m.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add Ingredient Modal */}
      <Modal open={ingModal} onClose={() => setIngModal(false)} title="Add Ingredient">
        <form onSubmit={handleAddIngredient} className="space-y-4">
          <input
            required
            placeholder="Ingredient name (e.g. Cardamom)"
            value={ingForm.name}
            onChange={(e) => setIngForm({ ...ingForm, name: e.target.value })}
            className="input-glass h-10 w-full px-3 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={ingForm.unit}
              onChange={(e) => setIngForm({ ...ingForm, unit: e.target.value })}
              className="input-glass h-10 px-3 text-sm"
            >
              <option value="g">grams (g)</option>
              <option value="ml">milliliters (ml)</option>
              <option value="pcs">pieces (pcs)</option>
              <option value="kg">kilograms (kg)</option>
              <option value="l">liters (l)</option>
            </select>
            <input
              type="number"
              step="0.01"
              placeholder="Unit cost (₹)"
              value={ingForm.unit_cost}
              onChange={(e) => setIngForm({ ...ingForm, unit_cost: e.target.value })}
              className="input-glass h-10 px-3 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              placeholder="Opening quantity"
              value={ingForm.current_quantity}
              onChange={(e) => setIngForm({ ...ingForm, current_quantity: e.target.value })}
              className="input-glass h-10 px-3 text-sm"
            />
            <input
              type="number"
              placeholder="Min alert level"
              value={ingForm.min_stock_level}
              onChange={(e) => setIngForm({ ...ingForm, min_stock_level: e.target.value })}
              className="input-glass h-10 px-3 text-sm"
            />
          </div>
          <button type="submit" className="orange-glow-btn h-10 w-full rounded-xl text-sm">
            Save Ingredient
          </button>
        </form>
      </Modal>

      {/* Adjust Stock Modal */}
      <Modal
        open={Boolean(adjModal)}
        onClose={() => setAdjModal(null)}
        title={`Update Stock: ${adjModal?.name}`}
        subtitle={`Current: ${adjModal?.current_quantity} ${adjModal?.unit}`}
      >
        <form onSubmit={handleAdjust} className="space-y-4">
          <select
            value={adjForm.movement_type}
            onChange={(e) => setAdjForm({ ...adjForm, movement_type: e.target.value })}
            className="input-glass h-10 w-full px-3 text-sm"
          >
            <option value="PURCHASE">Purchase / Restock (+)</option>
            <option value="WASTAGE">Wastage (-)</option>
            <option value="ADJUSTMENT">Manual Adjustment (+/-)</option>
            <option value="RETURN">Return (+)</option>
          </select>
          <input
            required
            type="number"
            step="0.01"
            placeholder={`Quantity (${adjModal?.unit})`}
            value={adjForm.quantity_change}
            onChange={(e) => setAdjForm({ ...adjForm, quantity_change: e.target.value })}
            className="input-glass h-10 w-full px-3 text-sm"
          />
          <input
            placeholder="Notes / Supplier Invoice"
            value={adjForm.notes}
            onChange={(e) => setAdjForm({ ...adjForm, notes: e.target.value })}
            className="input-glass h-10 w-full px-3 text-sm"
          />
          <button type="submit" className="orange-glow-btn h-10 w-full rounded-xl text-sm">
            Apply Stock Update
          </button>
        </form>
      </Modal>

      {/* Link Recipe Modal */}
      <Modal
        open={recipeModal}
        onClose={() => setRecipeModal(false)}
        title="Link Product Recipe (BOM)"
        subtitle="Automatically deducted once when a paid order is completed."
      >
        <form onSubmit={handleSaveRecipe} className="space-y-4">
          <select
            value={recipeForm.product_id}
            onChange={(e) => setRecipeForm({ ...recipeForm, product_id: e.target.value })}
            className="input-glass h-10 w-full px-3 text-sm"
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            value={recipeForm.ingredient_id}
            onChange={(e) => {
              const ing = ingredients.find((i) => i.id === e.target.value);
              setRecipeForm({
                ...recipeForm,
                ingredient_id: e.target.value,
                unit: ing?.unit || "g",
              });
            }}
            className="input-glass h-10 w-full px-3 text-sm"
          >
            {ingredients.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name} ({i.unit})
              </option>
            ))}
          </select>
          <input
            required
            type="number"
            step="0.1"
            placeholder={`Qty per unit (${recipeForm.unit})`}
            value={recipeForm.quantity_required}
            onChange={(e) => setRecipeForm({ ...recipeForm, quantity_required: e.target.value })}
            className="input-glass h-10 w-full px-3 text-sm"
          />
          <button type="submit" className="orange-glow-btn h-10 w-full rounded-xl text-sm">
            Save Recipe Link
          </button>
        </form>
      </Modal>

      <Toast
        message={toast?.message || null}
        type={toast?.type}
        onClose={() => setToast(null)}
      />
    </div>
  );
}
