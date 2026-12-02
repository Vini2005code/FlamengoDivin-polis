import { Download, FileSpreadsheet, Inbox, Search, X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
export function Modal({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={wide ? "wide" : ""}
      onCancel={onClose}
    >
      <header>
        <h2>{title}</h2>
        <button
          type="button"
          className="icon-button"
          aria-label="Fechar"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </header>
      {children}
    </dialog>
  );
}
export function Field({
  label,
  children,
  wide = false,
}: {
  label: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <label className={wide ? "field span-2" : "field"}>
      <span>{label}</span>
      {children}
    </label>
  );
}
export function Empty({
  title = "Nenhum registro por aqui",
  text = "Os dados que você cadastrar aparecerão aqui.",
  children,
}: {
  title?: string;
  text?: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Inbox size={30} />
      </div>
      <h3>{title}</h3>
      <p>{text}</p>
      {children}
    </div>
  );
}
export function Badge({ children }: { children: ReactNode }) {
  const t = String(children);
  return (
    <span
      className={
        "badge " +
        (/Atrasado|Alta|Falta|Inativo/.test(t)
          ? "red"
          : /Parcial|Pendente|Média|Aguardando/.test(t)
            ? "amber"
            : /Pago|Ativo|Isento|Presente|Realizado/.test(t)
              ? "green"
              : "neutral")
      }
    >
      {children}
    </span>
  );
}
export function SearchBox({
  value,
  onChange,
  placeholder = "Buscar…",
}: {
  value: string;
  onChange: (s: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="search">
      <Search size={18} />
      <input
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
export function ExportButtons({
  onExport,
}: {
  onExport: (format: "xlsx" | "csv") => void;
}) {
  return (
    <div className="button-group">
      <button className="secondary" onClick={() => onExport("xlsx")}>
        <FileSpreadsheet size={16} />
        Excel
      </button>
      <button className="secondary" onClick={() => onExport("csv")}>
        <Download size={16} />
        CSV
      </button>
    </div>
  );
}
export function Stats({
  items,
}: {
  items: {
    label: string;
    value: ReactNode;
    hint?: string;
    positive?: boolean;
  }[];
}) {
  return (
    <div className="stats">
      {items.map((i) => (
        <div className="stat" key={i.label}>
          <span>{i.label}</span>
          <strong className={i.positive ? "positive" : ""}>{i.value}</strong>
          {i.hint && <small>{i.hint}</small>}
        </div>
      ))}
    </div>
  );
}
export function Pagination({
  page,
  total,
  onChange,
}: {
  page: number;
  total: number;
  onChange: (n: number) => void;
}) {
  return (
    <footer className="pagination">
      <span>
        {total} registro(s) · página {page} de{" "}
        {Math.max(1, Math.ceil(total / 20))}
      </span>
      <div>
        <button
          className="secondary"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
        >
          Anterior
        </button>
        <button
          className="secondary"
          disabled={page * 20 >= total}
          onClick={() => onChange(page + 1)}
        >
          Próxima
        </button>
      </div>
    </footer>
  );
}
