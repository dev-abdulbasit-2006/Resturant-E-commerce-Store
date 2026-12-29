import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api, type Category, type Paged, type Product } from "../lib";
import { ProductList, Status } from "../ui";

export default function Menu() {
  const [params, setParams] = useSearchParams();
  const category = params.get("category") ?? "";
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const categories = useQuery({ queryKey: ["categories"], queryFn: () => api<Category[]>("/categories") });
  const query = new URLSearchParams({ q, page: String(page), ...(category && { category_id: category }) });
  const products = useQuery({ queryKey: ["products", String(query)], queryFn: () => api<Paged<Product>>(`/products?${query}`) });
  const pick = (id: string) => { setPage(1); setParams(id ? { category: id } : {}); };

  return (
    <>
      <div id="menu" className="pt-8">
        <h2 className="mb-3 text-3xl font-extrabold">Our menu</h2>
        <input className="field" type="search" placeholder="Search the menu" aria-label="Search the menu"
          value={q} maxLength={60} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        <div className="flex gap-2 overflow-x-auto py-3">
          {[{ id: "", name: "All" }, ...(categories.data ?? [])].map((c) => (
            <button key={c.id} onClick={() => pick(String(c.id))} aria-pressed={category === String(c.id)}
              className="min-h-11 shrink-0 rounded-full border border-leaf px-4 aria-pressed:bg-leaf aria-pressed:text-white">
              {c.name}
            </button>
          ))}
        </div>
        <Status loading={products.isLoading} error={products.error} />
        {products.data && (
          <>
            <ProductList products={products.data.items} />
            {products.data.total === 0 && <p className="py-6">No dishes match. Try another search or category.</p>}
            {products.data.total > products.data.page_size && (
              <div className="flex justify-between py-6">
                <button className="btn" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
                <button className="btn" disabled={page * products.data.page_size >= products.data.total}
                  onClick={() => setPage(page + 1)}>Next</button>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
