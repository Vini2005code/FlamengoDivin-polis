import * as D from "./domain";
import { Modal } from "./ui";
export type Mutate = (
  action: (s: D.State) => void,
  message?: string,
) => Promise<boolean>;
export type Common = {
  s: D.State;
  mutate: Mutate;
  notify: (m: string) => void;
  safely: (fn: () => void) => void;
};
export const catName = (s: D.State, id: string) =>
  s.categories.find((c) => c.id === id)?.name || "Sem categoria";
export const athleteName = (s: D.State, id: string) =>
  s.athletes.find((a) => a.id === id)?.name || "—";
export const formValue = (f: FormData, k: string) => String(f.get(k) || "");
export function CategorySelect({
  s,
  value,
  onChange,
  all = true,
}: {
  s: D.State;
  value: string;
  onChange: (v: string) => void;
  all?: boolean;
}) {
  return (
    <select
      aria-label="Categoria esportiva"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">{all ? "Todas as categorias" : "Sem categoria"}</option>
      {s.categories.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
          {!c.active ? " (inativa)" : ""}
        </option>
      ))}
    </select>
  );
}
export function Confirm({
  title,
  text,
  onClose,
  onConfirm,
}: {
  title: string;
  text: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="panel-padding">{text}</p>
      <footer className="modal-footer">
        <button className="secondary" onClick={onClose}>
          Cancelar
        </button>
        <button onClick={onConfirm}>Confirmar</button>
      </footer>
    </Modal>
  );
}
