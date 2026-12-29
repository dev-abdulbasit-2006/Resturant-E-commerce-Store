import { useState, type FormEvent } from "react";
import { rs, supabase, useGet, useSend } from "./lib";

type Product = {
  id: number; category_id: number; name: string; slug: string; description: string; ingredients: string; image_path: string | null;
  base_price: number; is_available: boolean; is_active: boolean;
  sizes: { name: string; extra_price: number }[]; add_ons: { id: number }[];
};
type Named = { id: number; name: string };

export default function Products({ isAdmin }: { isAdmin: boolean }) {
  const { data, error } = useGet<{ items: Product[] }>("/admin/products?page_size=100");
  const [editing, setEditing] = useState<Product | "new" | null>(null);
  const send = useSend();
  if (editing) return <Editor product={editing === "new" ? undefined : editing} done={() => setEditing(null)} />;
  return (
    <section className="mb-8">
      <h2 className="mb-2 text-2xl font-extrabold">Dishes</h2>
      {isAdmin && <button className="btn mb-3" onClick={() => setEditing("new")}>Add a dish</button>}
      {error && <p className="text-chili">{error.message}</p>}
      {data?.items.map((p) => (
        <div key={p.id} className="flex flex-wrap items-center gap-3 border-b border-ink/10 py-2">
          <span className="mr-auto"><b>{p.name}{!p.is_active && " (hidden)"}</b><span className="block text-sm text-ink/70">{p.ingredients || p.description}</span></span>
          <span>{rs(p.base_price)}</span>
          <button className={p.is_available ? "btn2" : "btn !bg-chili"}
            onClick={() => send.mutate([`/admin/products/${p.id}/availability`, "PATCH", { is_available: !p.is_available }])}>
            {p.is_available ? "Mark sold out" : "Sold out: put back"}
          </button>
          {isAdmin && <button className="btn2" onClick={() => setEditing(p)}>Edit price and details</button>}
        </div>
      ))}
    </section>
  );
}

function Editor({ product, done }: { product?: Product; done: () => void }) {
  const categories = useGet<Named[]>("/admin/categories").data;
  const addOns = useGet<Named[]>("/admin/add-ons").data;
  const [sizes, setSizes] = useState(product?.sizes.map(({ name, extra_price }) => ({ name, extra_price })) ?? []);
  const [picked, setPicked] = useState(product?.add_ons.map((a) => a.id) ?? []);
  const [busy, setBusy] = useState(false);
  const send = useSend();

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    try {
      let image = product?.image_path ?? null;
      const file = f.get("image") as File;
      if (file.size) {
        if (file.size > 2 * 1024 * 1024) throw new Error("Choose an image smaller than 2 MB.");
        image = `${crypto.randomUUID()}.${file.type.split("/")[1]}`;
        const { error } = await supabase.storage.from("menu").upload(image, file);
        if (error) throw error;
      }
      const name = String(f.get("name")).trim();
      const slug = product?.slug ?? (name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `dish-${Date.now()}`);
      await send.mutateAsync([product ? `/admin/products/${product.id}` : "/admin/products", product ? "PUT" : "POST", {
        name, slug, image_path: image, description: f.get("description"), ingredients: f.get("ingredients"), category_id: Number(f.get("category")),
        base_price: Number(f.get("price")), is_active: f.get("active") === "on",
        is_available: product?.is_available ?? true, sizes, add_on_ids: picked,
      }]);
      done();
    } catch (err) {
      if (!send.isError) alert((err as Error).message);
      setBusy(false);
    }
  }

  if (!categories || !addOns) return <p>Loading…</p>;
  return (
    <form onSubmit={save} className="card max-w-xl space-y-3">
      <label className="block">Name<input className="field" name="name" required minLength={2} defaultValue={product?.name} /></label>
      <label className="block">Category
        <select className="field" name="category" required defaultValue={product?.category_id}>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <label className="block">Price (Rs)<input className="field" name="price" type="number" min={0} required defaultValue={product?.base_price} /></label>
      <label className="block">Description<textarea className="field" name="description" maxLength={1000} defaultValue={product?.description} /></label>
      <label className="block">Ingredients (separate with commas)<input className="field" name="ingredients" maxLength={300} placeholder="Chicken, Cheese, Olives" defaultValue={product?.ingredients} /></label>
      <label className="block">Photo (JPG, PNG or WebP, under 2 MB)<input className="field py-2" name="image" type="file" accept="image/jpeg,image/png,image/webp" /></label>
      <fieldset><legend>Sizes (extra price is added to the price above)</legend>
        {sizes.map((s, i) => (
          <div key={i} className="mb-2 flex gap-2">
            <input className="field" aria-label="Size name" required value={s.name} onChange={(e) => setSizes(sizes.map((x, n) => (n === i ? { ...x, name: e.target.value } : x)))} />
            <input className="field" aria-label="Extra price" type="number" min={0} value={s.extra_price} onChange={(e) => setSizes(sizes.map((x, n) => (n === i ? { ...x, extra_price: Number(e.target.value) } : x)))} />
            <button type="button" className="btn2" onClick={() => setSizes(sizes.filter((_, n) => n !== i))}>Remove</button>
          </div>
        ))}
        <button type="button" className="btn2" onClick={() => setSizes([...sizes, { name: "", extra_price: 0 }])}>Add size</button>
      </fieldset>
      <fieldset><legend>Extras</legend>
        {addOns.map((a) => (
          <label key={a.id} className="mr-4 inline-flex min-h-11 items-center gap-2">
            <input type="checkbox" checked={picked.includes(a.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, a.id] : picked.filter((x) => x !== a.id))} />{a.name}
          </label>
        ))}
      </fieldset>
      <label className="flex gap-2"><input type="checkbox" name="active" defaultChecked={product?.is_active ?? true} />Show on the menu</label>
      <button className="btn mr-2" disabled={busy}>Save dish</button>
      <button type="button" className="btn2" onClick={done}>Back</button>
    </form>
  );
}
