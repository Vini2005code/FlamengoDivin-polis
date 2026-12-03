import {athleteInGroup} from "../memberships";
import {changeSeason,cohortName} from "../seasons";
import {Extras} from "./Extras";
import { Layers, Pencil, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import * as D from "../domain";
import { catName, formValue, type Common, type Mutate } from "../shared";
import { Badge, Empty, Field, Modal, SearchBox } from "../ui";
export const newCategory = (): D.Category => ({
  id: D.uid(), name: "", active: true, minAge: 0, maxAge: 99,
  teacher: "", schedule: "", location: "", notes: "", parentId: "",
});
export function Categories({
  s,
  mutate,
  go,
  focus,
  clearFocus,
}: Common & { go: (p: string, id?: string) => void; focus: string; clearFocus: () => void }) {
  const [edit, setEdit] = useState<D.Category | null>(null);
  const [query, setQuery] = useState("");
  const [view, setView] = useState("");
  const [season,setSeason]=useState(s.settings.season??2026);
  useEffect(() => {
    if (focus === "new") setEdit(newCategory());
    clearFocus();
  }, [focus]);
  return (
    <>
      <section className="insight"><div><strong>Temporada {s.settings.season??2026}</strong><p>O ano de nascimento permanece fixo. Ao mudar a temporada, os Subs de todas as categorias por ano são atualizados juntos, sem mover atletas ou alterar cobranças anteriores.</p></div><div className="inline"><input aria-label="Temporada das categorias" type="number" min="2000" max="2100" value={season} onChange={e=>setSeason(Number(e.target.value))}/><button disabled={season===(s.settings.season??2026)} onClick={()=>{if(window.confirm(`Atualizar os Subs para a temporada ${season}? Os cadastros e o histórico serão preservados.`))mutate(s=>changeSeason(s,season));}}>Atualizar temporada</button></div></section>
      <div className="toolbar">
        <SearchBox
          value={query}
          onChange={setQuery}
          placeholder="Buscar categoria ou turma"
        />
        <button onClick={() => setEdit(newCategory())}>
          <Plus size={18} />
          Nova categoria / turma
        </button>
      </div>
      <div className="category-grid">
        {s.categories
          .filter((c) => D.normalize(c.name).includes(D.normalize(query)))
          .map((c) => (
            <section className="panel category-card" key={c.id}>
              <div className="category-card-title">
                <div className="category-symbol">
                  <Layers size={24} />
                </div>
                <Badge>{c.active ? "Ativo" : "Inativo"}</Badge>
              </div>
              <h2>{c.name}</h2>
              <p>
                {c.parentId
                  ? "Turma de " + catName(s, c.parentId)
                  : "Categoria esportiva"}{" "}
                · {c.minAge} a {c.maxAge} anos
              </p>
              <div className="category-details">
                <span>
                  Professor <strong>{c.teacher || "Não definido"}</strong>
                </span>
                <span>
                  Horários <strong>{c.schedule || "Não definidos"}</strong>
                </span>
                <span>
                  Local <strong>{c.location || "Não definido"}</strong>
                </span>
              </div>
              {c.parentId && <Extras s={s} mutate={mutate} categoryId={c.id}/>}<div className="category-footer">
                <button className="text-button" onClick={() => setView(c.id)}>
                  {s.athletes.filter((a) => athleteInGroup(a,c.id)).length}{" "}
                  atletas
                </button>
                <button
                  className="secondary compact"
                  onClick={() => setEdit(c)}
                >
                  <Pencil size={15} />
                  Editar
                </button>
              </div>
            </section>
          ))}
      </div>
      {!s.categories.length && (
        <section className="panel">
          <Empty
            title="Dê espaço para cada grupo"
            text="Crie suas categorias e turmas, com professor, local e horários."
          />
        </section>
      )}
      {view && (
        <Modal
          title={catName(s, view) + " · atletas"}
          onClose={() => setView("")}
        >
          <div className="panel-padding">
            {s.athletes.filter((a) => athleteInGroup(a,view)).length ? (
              s.athletes
                .filter((a) => athleteInGroup(a,view))
                .map((a) => (
                  <button
                    className="list-button"
                    key={a.id}
                    onClick={() => {
                      setView("");
                      go("Atletas", a.id);
                    }}
                  >
                    {a.name}
                    <Badge>{a.status}</Badge>
                  </button>
                ))
            ) : (
              <p>Nenhum atleta associado.</p>
            )}
          </div>
        </Modal>
      )}
      {edit && <CategoryForm s={s} mutate={mutate} edit={edit} onClose={() => setEdit(null)} />}
    </>
  );
}

export function CategoryForm({ s, mutate, edit, onClose, onSaved }: {
  s: D.State;
  mutate: Mutate;
  edit: D.Category;
  onClose: () => void;
  onSaved?: (id: string) => void;
}) {
  return (
        <Modal title="Categoria ou turma" onClose={onClose} wide>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const item = {
                ...edit,
                birthYear: formValue(f,"parentId") ? undefined : (Number(f.get("birthYear")) || undefined),
                ...Object.fromEntries(
                  [
                    "name",
                    "teacher",
                    "schedule",
                    "location",
                    "notes",
                    "parentId",
                  ].map((k) => [k, formValue(f, k)]),
                ),
                active: f.get("active") === "on",
                minAge: Number(f.get("minAge")),
                maxAge: Number(f.get("maxAge")),
              };
              if(item.birthYear && item.birthYear !== edit.birthYear){item.name=cohortName(item.birthYear,s.settings.season??2026);item.minAge=Math.max(0,(s.settings.season??2026)-item.birthYear-1);item.maxAge=(s.settings.season??2026)-item.birthYear;}
              if (
                await mutate((s) => {
                  if (item.minAge > item.maxAge)
                    throw new Error(
                      "A idade mínima não pode superar a máxima.",
                    );
                  if (
                    s.categories.some(
                      (c) =>
                        c.id !== item.id &&
                        D.normalize(c.name) === D.normalize(item.name),
                    )
                  )
                    throw new Error("Já existe uma categoria com esse nome.");
                  if (
                    item.parentId &&
                    s.categories.find((c) => c.id === item.parentId)?.parentId
                  )
                    throw new Error(
                      "Associe a turma diretamente a uma categoria principal.",
                    );
                  const i = s.categories.findIndex((c) => c.id === item.id);
                  D.log(
                    s,
                    "Alteração de categoria",
                    item.id,
                    i < 0 ? null : s.categories[i],
                    item,
                  );
                  if (i < 0) s.categories.push(item);
                  else s.categories[i] = item;
                })
              ) {
                onSaved?.(item.id);
                onClose();
              }
            }}
          >
            <div className="form-grid">
              <Field label="Nome *">
                <input name="name" required defaultValue={edit.name} />
              </Field>
              {edit.birthYear&&<p className="form-hint">Ano da categoria: {edit.birthYear}. O nome do Sub pode ser ajustado aqui ou atualizado em lote pela temporada.</p>}
              <Field label="Ano de nascimento da categoria (opcional)"><input name="birthYear" type="number" min="1900" max={s.settings.season??2026} defaultValue={edit.birthYear} onChange={e=>{const field=e.currentTarget.form?.elements.namedItem("name") as HTMLInputElement|null;if(field&&e.target.value)field.value=cohortName(Number(e.target.value),s.settings.season??2026);}} placeholder="Ex.: 2014"/><small>Ao definir ou trocar o ano, o nome Sub / Cat. é preenchido ao salvar. Turmas extras não usam esse ano.</small></Field>
              <Field label="Vincular como turma de">
                <select name="parentId" defaultValue={edit.parentId}>
                  <option value="">Categoria principal</option>
                  {s.categories
                    .filter(
                      (c) =>
                        c.id !== edit.id &&
                        !c.parentId &&
                        !s.categories.some((x) => x.parentId === edit.id),
                    )
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </Field>
              <Field label="Idade mínima">
                <input
                  type="number"
                  min="0"
                  max="99"
                  name="minAge"
                  defaultValue={edit.minAge}
                  required
                />
              </Field>
              <Field label="Idade máxima">
                <input
                  type="number"
                  min="0"
                  max="99"
                  name="maxAge"
                  defaultValue={edit.maxAge}
                  required
                />
              </Field>
              <Field label="Professor responsável">
                <input name="teacher" defaultValue={edit.teacher} />
              </Field>
              <Field label="Horários">
                <input
                  name="schedule"
                  defaultValue={edit.schedule}
                  placeholder="Terças e quintas, 16h"
                />
              </Field>
              <Field label="Local" wide>
                <input name="location" defaultValue={edit.location} />
              </Field>
              <Field label="Observações" wide>
                <textarea name="notes" defaultValue={edit.notes} />
              </Field>
              <label className="check-label">
                <input
                  type="checkbox"
                  name="active"
                  defaultChecked={edit.active}
                />
                Categoria ativa
              </label>
              <p className="form-hint span-2">
                Desativar preserva os atletas e o histórico. Nenhum registro
                será excluído.
              </p>
            </div>
            <footer className="modal-footer">
              <button
                type="button"
                className="secondary"
                onClick={onClose}
              >
                Cancelar
              </button>
              <button>Salvar categoria</button>
            </footer>
          </form>
        </Modal>
  );
}
