import { useState, type FormEvent } from "react";
import { useGet, useSend } from "./lib";

type Field = { key: string; label: string; type: "text" | "number" | "checkbox"; start: string | number | boolean };
type Row = Record<string, string | number | boolean> & { id: number };

/** Add and edit rows of one small table (categories, extras, delivery areas). */
export default function Simple({ title, path, fields }: { title: string; path: string; fields: Field[] }) {
  const { data } = useGet<Row[]>(path);
  return (
    <section className="mb-8">
      <h2 className="mb-2 text-2xl font-extrabold">{title}</h2>
      {data?.map((row) => <Form key={row.id} path={path} fields={fields} row={row} />)}
      <Form path={path} fields={fields} />
    </section>
  );
}

function Form({ path, fields, row }: { path: string; fields: Field[]; row?: Row }) {
  const blank = () => Object.fromEntries(fields.map((f) => [f.key, row ? row[f.key] : f.start]));
  const [values, setValues] = useState(blank);
  const send = useSend();
  async function save(e: FormEvent) {
    e.preventDefault();
    await send.mutateAsync(row ? [`${path}/${row.id}`, "PUT", values] : [path, "POST", values]);
    if (!row) setValues(blank());
  }
  return (
    <form onSubmit={save} className="mb-2 flex flex-wrap items-end gap-2">
      {fields.map((f) => (
        <label key={f.key} className="text-sm">{f.label}
          {f.type === "checkbox" ? (
            <input type="checkbox" className="mb-3 block size-5" checked={Boolean(values[f.key])}
              onChange={(e) => setValues({ ...values, [f.key]: e.target.checked })} />
          ) : (
            <input className="field block" type={f.type} min={0} required value={String(values[f.key])}
              onChange={(e) => setValues({ ...values, [f.key]: f.type === "number" ? Number(e.target.value) : e.target.value })} />
          )}
        </label>
      ))}
      <button className={row ? "btn2" : "btn"} disabled={send.isPending}>{row ? "Save" : "Add"}</button>
    </form>
  );
}
