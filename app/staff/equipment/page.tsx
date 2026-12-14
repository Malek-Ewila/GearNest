"use client";

import Link from "next/link";
import { ArrowLeft, Boxes, Check, LoaderCircle, Pencil, Plus, RotateCcw, Save, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";

type Category = { id: number; name: string; description: string | null };
type Item = {
  id: number;
  name: string;
  categoryId: number;
  categoryName: string;
  description: string;
  usageGuidelines: string | null;
  quantity: number;
  imageUrl: string | null;
  archived: boolean;
};

const blankItem = { name: "", categoryId: "", description: "", usageGuidelines: "", quantity: "1", imageUrl: "" };

export default function StaffEquipmentPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState(blankItem);
  const [categoryName, setCategoryName] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [editingCategoryId, setEditingCategoryId] = useState<number | null>(null);
  const [editingCategoryName, setEditingCategoryName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const load = () =>
    Promise.all([
      fetch("/api/staff/equipment").then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        setItems(d.items.map(({ item, categoryName }: { item: Item; categoryName: string }) => ({ ...item, categoryName })));
      }),
      fetch("/api/staff/categories").then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        setCategories(d.items);
      }),
    ]).catch((e) => setError(e.message ?? "Could not load equipment."));

  useEffect(() => {
    load();
  }, []);

  function edit(item: Item) {
    setEditing(item.id);
    setForm({
      name: item.name,
      categoryId: String(item.categoryId),
      description: item.description,
      usageGuidelines: item.usageGuidelines ?? "",
      quantity: String(item.quantity),
      imageUrl: item.imageUrl ?? "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveItem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const response = await fetch(editing ? `/api/staff/equipment/${editing}` : "/api/staff/equipment", {
        method: editing ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...form, categoryId: Number(form.categoryId), quantity: Number(form.quantity) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setForm(blankItem);
      setEditing(null);
      setSuccess(editing ? "Equipment updated." : "Equipment added to the collection.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save equipment.");
    } finally {
      setBusy(false);
    }
  }

  async function archiveItem(item: Item) {
    if (!window.confirm(`Archive ${item.name}? It will disappear from the catalog, while reservation history stays available.`)) return;
    setError("");
    setSuccess("");
    try {
      const r = await fetch(`/api/staff/equipment/${item.id}`, { method: "DELETE" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setSuccess(`${item.name} archived.`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not archive equipment.");
    }
  }

  async function restoreItem(item: Item) {
    setError("");
    setSuccess("");
    try {
      const r = await fetch(`/api/staff/equipment/${item.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: item.name,
          categoryId: item.categoryId,
          description: item.description,
          usageGuidelines: item.usageGuidelines ?? "",
          quantity: item.quantity,
          imageUrl: item.imageUrl ?? "",
          archived: false,
        }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setSuccess(`${item.name} restored to the active catalog.`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not restore equipment.");
    }
  }

  async function addCategory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    try {
      const r = await fetch("/api/staff/categories", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: categoryName }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setCategoryName("");
      setSuccess("Category added.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not add category.");
    }
  }

  async function saveCategoryRename(id: number) {
    setError("");
    setSuccess("");
    try {
      const r = await fetch(`/api/staff/categories/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: editingCategoryName }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setEditingCategoryId(null);
      setEditingCategoryName("");
      setSuccess("Category renamed.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not rename category.");
    }
  }

  async function deleteCategory(category: Category) {
    setError("");
    setSuccess("");
    try {
      const r = await fetch(`/api/staff/categories?id=${category.id}`, { method: "DELETE" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setSuccess("Category removed.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not remove category.");
    }
  }

  return (
    <main className="page-wrap min-h-[70vh] py-10 sm:py-14">
      <Link href="/staff" className="mb-5 inline-flex items-center gap-2 text-[12px] font-bold text-[#718078] hover:text-[#246548]">
        <ArrowLeft size={15} /> Staff overview
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Staff workspace</p>
          <h1 className="mt-2 text-[36px] font-semibold tracking-[-.07em] sm:text-[44px]">Collection manager</h1>
          <p className="mt-2 text-[13px] text-[#78837a]">Keep the shared collection accurate and easy to explore.</p>
        </div>
        <span className="pill pill-approved">{items.filter((item) => !item.archived).length} active items</span>
      </div>

      {(error || success) && (
        <div className={`${error ? "error-box" : "success-box"} mt-5`} role={error ? "alert" : "status"}>
          {error || success}
        </div>
      )}

      <div className="mt-7 grid items-start gap-5 xl:grid-cols-[.85fr_1.15fr]">
        <form onSubmit={saveItem} className="card grid gap-4 p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="eyebrow">{editing ? "Edit collection item" : "Add to the collection"}</p>
              <h2 className="mt-1 text-[20px] font-bold tracking-[-.05em]">{editing ? "Update gear" : "New equipment"}</h2>
            </div>
            <span className="grid size-10 place-items-center rounded-[14px] bg-[#edf2e8] text-[#4e7957]">
              <Boxes size={19} />
            </span>
          </div>
          <label className="field">
            Equipment name
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Cordless drill set" required minLength={2} />
          </label>
          <label className="field">
            Category
            <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} required>
              <option value="">Choose a category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Description
            <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What is this gear useful for?" required minLength={10} />
          </label>
          <label className="field">
            Usage guidelines <span className="font-normal text-[#8b958d]">(optional)</span>
            <textarea value={form.usageGuidelines} onChange={(e) => setForm({ ...form, usageGuidelines: e.target.value })} placeholder="Anything members should know before borrowing?" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="field">
              Total quantity
              <input type="number" min={1} value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} required />
            </label>
            <label className="field">
              Photo URL <span className="font-normal text-[#8b958d]">(optional)</span>
              <input type="url" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} placeholder="https://…" />
            </label>
          </div>
          <div className="flex gap-2">
            <button disabled={busy || !categories.length} className="btn btn-primary flex-1">
              {busy ? <LoaderCircle size={15} className="animate-spin" /> : editing ? <Save size={15} /> : <Plus size={15} />}
              {editing ? "Save changes" : "Add equipment"}
            </button>
            {editing && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setEditing(null);
                  setForm(blankItem);
                }}
              >
                <X size={15} /> Cancel
              </button>
            )}
          </div>
        </form>

        <div className="grid gap-5">
          <section className="card p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="eyebrow">Your collection</p>
                <h2 className="mt-1 text-[20px] font-bold tracking-[-.05em]">Equipment & tools</h2>
              </div>
              <span className="text-[11px] text-[#849087]">{items.length} total</span>
            </div>
            <div className="mt-4 grid gap-2">
              {items.map((item) => (
                <div
                  key={item.id}
                  className={`flex flex-col gap-3 rounded-xl border border-[#e9ede6] p-3 sm:flex-row sm:items-center sm:justify-between ${
                    item.archived ? "opacity-70" : ""
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-[13px] font-bold">{item.name}</p>
                      {item.archived && <span className="pill pill-returned">Archived</span>}
                    </div>
                    <p className="mt-1 text-[10px] text-[#849087]">
                      {item.categoryName} · {item.quantity} available total
                    </p>
                  </div>
                  {item.archived ? (
                    <button className="btn btn-secondary min-h-9 px-3 text-[11px]" onClick={() => restoreItem(item)}>
                      <RotateCcw size={13} /> Restore
                    </button>
                  ) : (
                    <div className="flex shrink-0 gap-2">
                      <button className="btn btn-secondary min-h-9 px-3 text-[11px]" onClick={() => edit(item)}>
                        <Save size={13} /> Edit
                      </button>
                      <button aria-label={`Archive ${item.name}`} className="btn btn-danger min-h-9 px-3" onClick={() => archiveItem(item)}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )}
                </div>
              ))}
              {!items.length && <p className="py-6 text-center text-[12px] text-[#849087]">No equipment added yet.</p>}
            </div>
          </section>

          <section className="card p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="eyebrow">Organize the collection</p>
                <h2 className="mt-1 text-[20px] font-bold tracking-[-.05em]">Categories</h2>
              </div>
              <span className="text-[11px] text-[#849087]">{categories.length} categories</span>
            </div>
            <form onSubmit={addCategory} className="mt-4 flex gap-2">
              <input
                className="min-h-11 min-w-0 flex-1 rounded-xl border border-[#dce3db] bg-white px-3 text-[12px]"
                placeholder="New category name"
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                required
                minLength={2}
              />
              <button className="btn btn-secondary min-h-11 px-4">
                <Plus size={14} /> Add
              </button>
            </form>
            <div className="mt-4 flex flex-wrap gap-2">
              {categories.map((category) =>
                editingCategoryId === category.id ? (
                  <form
                    key={category.id}
                    onSubmit={(event) => {
                      event.preventDefault();
                      saveCategoryRename(category.id);
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-[#bad1bd] bg-white py-1 pl-3 pr-1.5"
                  >
                    <input
                      value={editingCategoryName}
                      onChange={(e) => setEditingCategoryName(e.target.value)}
                      minLength={2}
                      maxLength={120}
                      required
                      aria-label={`Rename ${category.name}`}
                      className="w-28 bg-transparent text-[11px] font-semibold outline-none"
                    />
                    <button type="submit" className="grid size-6 place-items-center rounded-full bg-[#e2f4e9] text-[#286347]" aria-label="Save category name">
                      <Check size={12} />
                    </button>
                    <button
                      type="button"
                      className="grid size-6 place-items-center rounded-full hover:bg-[#edf0ec]"
                      onClick={() => setEditingCategoryId(null)}
                      aria-label="Cancel rename"
                    >
                      <X size={12} />
                    </button>
                  </form>
                ) : (
                  <span
                    key={category.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#e5eae2] bg-[#f7f8f5] py-1 pl-3 pr-1.5 text-[11px] font-semibold text-[#536157]"
                  >
                    {category.name}
                    <button
                      type="button"
                      className="grid size-6 place-items-center rounded-full hover:bg-[#e2f4e9] hover:text-[#246548]"
                      onClick={() => {
                        setEditingCategoryId(category.id);
                        setEditingCategoryName(category.name);
                      }}
                      aria-label={`Rename ${category.name} category`}
                    >
                      <Pencil size={11} />
                    </button>
                    <button
                      type="button"
                      className="grid size-6 place-items-center rounded-full hover:bg-[#ffebe6] hover:text-[#a54b3b]"
                      onClick={() => deleteCategory(category)}
                      aria-label={`Delete ${category.name} category`}
                    >
                      <X size={12} />
                    </button>
                  </span>
                ),
              )}
            </div>
            <p className="mt-3 text-[10px] leading-5 text-[#8a948b]">Categories with equipment assigned can’t be deleted.</p>
          </section>
        </div>
      </div>
    </main>
  );
}
