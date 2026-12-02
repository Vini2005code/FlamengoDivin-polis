import {Extras} from "./Extras";
import {
  Eye,
  Pencil,
  Plus,
  Save,
  ChevronDown,
  SlidersHorizontal,
  LayoutList,
  Layers,
} from "lucide-react";
import { useEffect, useState } from "react";
import * as D from "../domain";
import { athleteAge, compareAthletesByAge, groupAthletesByAge } from "../athlete-groups";
import { exportTable } from "../files";
import { CategoryForm, newCategory } from "./Categories";
import {
  CategorySelect,
  catName,
  Confirm,
  formValue,
  type Common,
  type Mutate,
} from "../shared";
import {
  Badge,
  Empty,
  ExportButtons,
  Field,
  Modal,
  Pagination,
  SearchBox,
} from "../ui";
export function Athletes({
  s,
  mutate,
  safely,
  focus,
  clearFocus,
}: Common & { focus: string; clearFocus: () => void }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("Ativo");
  const [financial, setFinancial] = useState("");
  const [review, setReview] = useState("");
  const [classification,setClassification]=useState("");
  const [sort, setSort] = useState("youngest");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<D.Athlete | null>(null);
  const [view, setView] = useState<D.Athlete | null>(null);
  const [retiring,setRetiring]=useState<D.Athlete|null>(null);
  const [grouped, setGrouped] = useState(false);
  const [moreFilters, setMoreFilters] = useState(false);
  const [groupPages, setGroupPages] = useState<Record<string, number>>({});
  useEffect(() => {
    if (focus === "new") setEditing(D.newAthlete(s.settings));
    else if (focus) {
      const a = s.athletes.find((a) => a.id === focus);
      if (a) setView(a);
    }
    clearFocus();
  }, [focus]);
  useEffect(() => {
    setPage(1);
    setGroupPages({});
  }, [query, category, status, financial, review, sort]);
  const situation = (a: D.Athlete) => {
    const charges = s.charges.filter((c) => c.athleteId === a.id);
    if (charges.some((c) => D.chargeStatus(s, c) === "Atrasado"))
      return "Atrasado";
    if (charges.some((c) => D.balance(s, c) > 0)) return "Pendente";
    return charges.length ? "Pago" : "Sem cobranças";
  };
  const rows = s.athletes
    .filter(
      (a) =>
        (!query ||
          D.normalize(
            [
              a.name,
              a.guardian,
              a.phone,
              a.alternate,
              a.legacy?.mother,
              a.legacy?.motherPhone,
            ].join(" "),
          ).includes(D.normalize(query))) &&
        (!classification || (classification === "waiting" ? !D.isClassified(a) : D.isClassified(a))) &&
        (!category || a.categoryId === category) &&
        (!status || a.status === status) &&
        (!financial || situation(a) === financial) &&
        (!review ||
          (review === "issues"
            ? !!a.legacy?.issues.length
            : review === "fee"
              ? !!(a.feeUnknown || a.legacy?.feeUnknown)
              : review === "birth"
                ? !a.birth
                : !a.categoryId)),
    )
    .sort((a, b) =>
      sort === "youngest" || sort === "oldest"
        ? compareAthletesByAge(a, b, sort)
        : sort === "fee"
        ? b.fee - a.fee
        : sort === "enrolled"
          ? b.enrolled.localeCompare(a.enrolled)
          : a.name.localeCompare(b.name, "pt-BR"),
    );
  const groups = groupAthletesByAge(rows);
  const exportRows = () =>
    rows.map((a) => ({
      "Identificador interno": a.id,
      "Nome do atleta": a.name,
      "Data de nascimento": a.birth ? D.dateBR(a.birth) : "",
      Idade: athleteAge(a).label,
      Categoria: a.categoryId ? catName(s, a.categoryId) : "",
      Responsável: a.guardian,
      Telefone: a.phone,
      "Data de matrícula": a.enrolled ? D.dateBR(a.enrolled) : "",
      "Mensalidade (R$)":
        a.feeUnknown || a.legacy?.feeUnknown ? "" : a.fee / 100,
      "Valor final (R$)":
        a.feeUnknown || a.legacy?.feeUnknown ? "" : D.finalAmount(a) / 100,
      Pai: a.legacy?.father || "",
      "Telefone do pai": a.legacy?.fatherPhone || "",
      Mãe: a.legacy?.mother || "",
      "Telefone da mãe": a.legacy?.motherPhone || "",
      "CPF ou RG do atleta": D.athleteDocument(a),
      "Documento do responsável": a.legacy?.guardianDocument || "",
      "Marcações de origem":
        a.legacy?.financial
          .filter((x) => x.value)
          .map(
            (x) =>
              `${x.period}: ${x.value} (${x.sheet.trim()}, linha ${x.row})`,
          )
          .join("; ") || "",
      "Conferência de origem": a.legacy?.issues.join("; ") || "",
      "Dia de vencimento": a.dueDay,
      "Tipo de desconto": a.discountType,
      Desconto: a.discountType === "Fixo" ? a.discount / 100 : a.discount,
      "Situação financeira": situation(a),
      Status: a.status,
    }));
  return (
    <>
      <section className="panel athlete-directory">
        <div className="directory-statusbar"><div className="directory-tabs" role="group" aria-label="Situação dos atletas">{[{value:'Ativo',label:'Ativos'},{value:'Inativo',label:'Retirados'},{value:'',label:'Todos'}].map(tab=><button key={tab.label} aria-label={tab.value==='Inativo'?'Ver retirados':tab.label} aria-pressed={status===tab.value} className={status===tab.value?'active':''} onClick={()=>setStatus(tab.value)}>{tab.label}<span>{s.athletes.filter(a=>!tab.value||a.status===tab.value).length}</span></button>)}</div><ExportButtons onExport={f=>safely(()=>exportTable(exportRows(),'atletas',f))}/></div>
        <div className="directory-heading">
          <div>
            <h2>{status==='Inativo'?'Atletas retirados':'Organização do elenco'}</h2>
            <p>
              {rows.length} {rows.length === 1 ? "atleta encontrado" : "atletas encontrados"} · {grouped || sort === "youngest" ? "Do mais novo ao mais velho" : sort === "oldest" ? "Do mais velho ao mais novo" : "Lista completa em uma só visualização"}
            </p>
          </div>
          <div
            className="view-switch"
            role="group"
            aria-label="Visualização dos atletas"
          >
            <button
              aria-pressed={grouped}
              className={grouped ? "selected" : ""}
              onClick={() => {
                setGrouped(true);
                setPage(1);
              }}
            >
              <Layers size={16} />
              Por idade
            </button>
            <button
              aria-pressed={!grouped}
              className={!grouped ? "selected" : ""}
              onClick={() => {
                setGrouped(false);
                setPage(1);
              }}
            >
              <LayoutList size={16} />
              Todos juntos
            </button>
          </div>
        </div>
        <div className="table-filters directory-search">
          <SearchBox
            value={query}
            onChange={setQuery}
            placeholder="Buscar nome, responsável ou telefone"
          />
          <CategorySelect s={s} value={category} onChange={setCategory} />
          <select aria-label="Classificação" value={classification} onChange={e=>{setClassification(e.target.value);setPage(1);}}><option value="">Todas as classificações</option><option value="waiting">Aguardando classificação</option><option value="confirmed">Categoria confirmada</option></select>
          {!grouped && <select aria-label="Ordenar atletas" value={sort} onChange={e => setSort(e.target.value)}>
            <option value="youngest">Mais novo ao mais velho</option>
            <option value="oldest">Mais velho ao mais novo</option>
            <option value="name">Nome A–Z</option>
            <option value="fee">Maior mensalidade</option>
            <option value="enrolled">Matrículas recentes</option>
          </select>}
          <button
            className="secondary"
            aria-expanded={moreFilters}
            onClick={() => setMoreFilters(!moreFilters)}
          >
            <SlidersHorizontal size={16} />
            Filtros
            {[financial, review].filter(Boolean).length > 0
              ? " (" + [financial, review].filter(Boolean).length + ")"
              : ""}
          </button>
        </div>
        <div className="directory-advanced" hidden={!moreFilters}>
          <select
            aria-label="Status do atleta"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">Todos os status</option>
            {["Ativo", "Inativo", "Aguardando matrícula"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <select
            aria-label="Situação financeira"
            value={financial}
            onChange={(e) => setFinancial(e.target.value)}
          >
            <option value="">Situação financeira</option>
            {["Pago", "Pendente", "Atrasado", "Sem cobranças"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <select
            aria-label="Conferência dos cadastros"
            value={review}
            onChange={(e) => setReview(e.target.value)}
          >
            <option value="">Conferência dos cadastros</option>
            <option value="issues">Com divergências na origem</option>
            <option value="fee">Mensalidade a definir</option>
            <option value="birth">Sem nascimento completo</option>
            <option value="category">Sem grupo definido</option>
          </select>
          {grouped && <select
            aria-label="Ordenar atletas"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="youngest">Mais novo ao mais velho</option>
            <option value="oldest">Mais velho ao mais novo</option>
            <option value="name">Nome A–Z</option>
            <option value="fee">Maior mensalidade</option>
            <option value="enrolled">Matrículas recentes</option>
          </select>}
        </div>
        {(query||category||financial||review)&&<div className="directory-filter-summary"><span>{rows.length} resultado(s) com os filtros selecionados</span><button className="text-button" onClick={()=>{setQuery('');setCategory('');setFinancial('');setReview('');setSort('youngest');}}>Limpar filtros</button></div>}
        {rows.length ? (
          <>
            {grouped ? (
              <div className="age-groups">
                {groups.map((g, index) => {
                  const current = groupPages[g.key] || 1;
                  return (
                    <details
                      key={g.key}
                      className={`age-group ${g.key === "unknown" ? "age-unconfirmed" : ""}`}
                      open={index === 0 || !!query}
                    >
                      <summary title={g.hint} aria-label={`${g.label} · ${g.athletes.length} ${g.athletes.length === 1 ? "atleta" : "atletas"} · ${g.hint}`}>
                        <span className="age-heading">
                          <span className="age-title"><strong>{g.label}</strong><span className="group-count">{g.athletes.length} {g.athletes.length === 1 ? "atleta" : "atletas"}</span>{g.estimated && <span className="age-estimate">Estimativa</span>}</span>
                        </span>
                        <ChevronDown size={18} className="group-chevron" />
                      </summary>
                      <AthleteTable
                        s={s}
                        athletes={g.athletes.slice(
                          (current - 1) * 20,
                          current * 20,
                        )}
                        situation={situation}
                        onView={setView}
                        onEdit={setEditing}
                        onRetire={setRetiring}
                      />
                      {g.athletes.length > 20 && (
                        <Pagination
                          page={current}
                          total={g.athletes.length}
                          onChange={(n) =>
                            setGroupPages({ ...groupPages, [g.key]: n })
                          }
                        />
                      )}
                    </details>
                  );
                })}
              </div>
            ) : (
              <>
                <AthleteTable
                  s={s}
                  athletes={rows.slice((page - 1) * 20, page * 20)}
                  situation={situation}
                  onView={setView}
                  onEdit={setEditing}
                  onRetire={setRetiring}
                  showAge
                />
                <Pagination
                  page={page}
                  total={rows.length}
                  onChange={setPage}
                />
              </>
            )}
          </>
        ) : (
          <Empty
            title={
              status==='Inativo'?'Nenhum atleta retirado':s.athletes.length
                ? "Nenhum atleta encontrado"
                : "Seu primeiro atleta começa aqui"
            }
            text={
              status==='Inativo'?'Ao retirar um atleta, seu histórico ficará disponível aqui.':s.athletes.length
                ? "Ajuste a busca e os filtros."
                : "Cadastre um atleta ou importe uma planilha existente."
            }
          >
            {status==='Inativo'?<button className="secondary" onClick={()=>setStatus('Ativo')}>Voltar aos ativos</button>:<button onClick={()=>setEditing(D.newAthlete(s.settings))}><Plus size={17}/>Cadastrar atleta</button>}
          </Empty>
        )}
      </section>
      {retiring&&<Confirm title="Retirar atleta?" text={`${retiring.name} sairá da lista de ativos. Seu cadastro, presenças e histórico financeiro serão preservados, inclusive pendências. Novas cobranças não serão geradas. Você poderá consultar e reativar o atleta em “Ver retirados”.`} onClose={()=>setRetiring(null)} onConfirm={async()=>{if(await mutate(s=>{const a=s.athletes.find(a=>a.id===retiring.id);if(!a)throw new Error('Atleta não encontrado.');D.saveAthlete(s,{...a,status:'Inativo'},true);},'Atleta retirado da lista de ativos. Histórico preservado.')){setRetiring(null);setPage(1);setGroupPages({});}}}/>}
      {editing && (
        <AthleteForm
          s={s}
          athlete={editing}
          mutate={mutate}
          onClose={() => setEditing(null)}
        />
      )}
      {view && (
        <AthleteDetail
          s={s}
          athlete={s.athletes.find((a) => a.id === view.id)!}
          mutate={mutate}
          onEdit={() => {
            setEditing(s.athletes.find((a) => a.id === view.id)!);
            setView(null);
          }}
          onClose={() => setView(null)}
        />
      )}
    </>
  );
}

function AthleteTable({
  s,
  athletes,
  situation,
  onView,
  onEdit,
  onRetire,
  showAge = false,
}: {
  s: D.State;
  athletes: D.Athlete[];
  situation: (a: D.Athlete) => string;
  onView: (a: D.Athlete) => void;
  onEdit: (a: D.Athlete) => void;
  onRetire: (a: D.Athlete) => void;
  showAge?: boolean;
}) {
  const displayName = (name: string) =>
    name
      .toLocaleLowerCase("pt-BR")
      .replace(/(^|[\s-])\p{L}/gu, (letter) =>
        letter.toLocaleUpperCase("pt-BR"),
      )
      .replace(/\b(Da|De|Do|Das|Dos|E)\b/g, (v) => v.toLowerCase());
  return (
    <div className="table-scroll athlete-table-wrap">
      <table className="athlete-table">
        <thead>
          <tr>
            <th>Atleta</th>
            <th>Responsável e contato</th>
            <th>Mensalidade</th>
            <th>
              <span className="sr-only">Ações do atleta</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {athletes.map((a) => (
            <tr key={a.id}>
              <td className="athlete-primary">
                <span className="athlete-avatar" aria-hidden="true">
                  {a.name
                    .split(/\s+/)
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((n) => n[0])
                    .join("")}
                </span>
                <div>
                  <button className="athlete-name" onClick={() => onView(a)}>
                    {displayName(a.name)}
                  </button>
                  <div className="athlete-meta">
                    {showAge && <span className="athlete-age" title={athleteAge(a).hint}>{athleteAge(a).label}{athleteAge(a).estimated ? " · estimativa" : ""}</span>}
                    <span
                      className={
                        "athlete-state " +
                        (a.status === "Ativo" ? "is-active" : "")
                      }
                    >
                      {a.status}
                    </span>
                    <span>
                      {D.isClassified(a) ? catName(s, a.categoryId) : "Aguardando classificação"}
                    </span>
                  </div>
                </div>
              </td>
              <td className="athlete-contact">
                <span>
                  {a.guardian
                    ? displayName(a.guardian)
                    : "Responsável não informado"}
                </span>
                <small>{a.phone || "Telefone não informado"}</small>
              </td>
              <td className="athlete-monthly">
                <strong>
                  {a.feeUnknown || a.legacy?.feeUnknown
                    ? "A definir"
                    : D.money(D.finalAmount(a))}
                </strong>
                {situation(a) === "Sem cobranças" ? (
                  <small>Sem cobranças</small>
                ) : (
                  <Badge>{situation(a)}</Badge>
                )}
              </td>
              <td className="athlete-actions">
                <button
                  className="edit-athlete"
                  aria-label={`Editar ${a.name}`}
                  onClick={() => onEdit(a)}
                >
                  <Pencil size={15} />
                  Editar
                </button>
                {a.status!=='Inativo'&&<button className="retire-athlete" aria-label={`Retirar ${a.name}`} onClick={()=>onRetire(a)}>Retirar</button>}
                <button
                  className="icon-button"
                  aria-label={`Ver ficha de ${a.name}`}
                  onClick={() => onView(a)}
                >
                  <Eye size={18} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AthleteForm({
  s,
  athlete: a,
  mutate,
  onClose,
}: {
  s: D.State;
  athlete: D.Athlete;
  mutate: Mutate;
  onClose: () => void;
}) {
  const [discountType, setDiscountType] = useState(a.discountType);
  const [categoryId, setCategoryId] = useState(a.categoryId);
  const [creatingCategory, setCreatingCategory] = useState<D.Category | null>(null);
  const [duplicateReview, setDuplicateReview] = useState<D.Athlete | null>(
    null,
  );
  return (
    <Modal
      title={
        s.athletes.some((x) => x.id === a.id) ? "Editar atleta" : "Novo atleta"
      }
      onClose={onClose}
      wide
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const updated = {
            ...a,
            categoryConfirmed: !!categoryId && f.get("categoryConfirmed") === "on",
            ...(a.feeUnknown !== undefined
              ? { feeUnknown: f.get("feeUnknown") === "on" }
              : {}),
            ...Object.fromEntries(
              [
                "name",
                "birth",
                "document",
                "categoryId",
                "enrolled",
                "status",
                "guardian",
                "phone",
                "alternate",
                "position",
                "notes",
                "financialNotes",
              ].map((k) => [k, formValue(f, k)]),
            ),
            fee: D.cents(f.get("fee")),
            ...(a.legacy
              ? {
                  legacy: {
                    ...a.legacy,
                    feeUnknown: f.get("feeUnknown") === "on",
                  },
                }
              : {}),
            dueDay: Number(f.get("dueDay")),
            discountType,
            discount:
              discountType === "Isento"
                ? 0
                : discountType === "Fixo"
                  ? D.cents(f.get("discount"))
                  : Number(f.get("discount")),
          } as D.Athlete;
          if (
            D.findDuplicates(s, updated).some(
              (other) => other.id !== updated.id,
            )
          ) {
            setDuplicateReview(updated);
            return;
          }
          if (await mutate((s) => D.saveAthlete(s, updated))) onClose();
        }}
      >
        <div className="form-grid">
          <h3 className="span-2">Informações do atleta</h3>
          <Field label="Nome completo *" wide>
            <input name="name" required autoFocus defaultValue={a.name} />
          </Field>
          <Field label="Data de nascimento">
            <input
              type="date"
              name="birth"
              max={D.today()}
              defaultValue={a.birth}
            />
          </Field>
          <Field label="CPF ou RG do atleta">
            <input name="document" defaultValue={D.athleteDocument(a)} placeholder="Número do CPF ou RG" />
          </Field>
          <Field label="Categoria / turma" wide>
            <div className="category-form-control">
            <select name="categoryId" aria-label="Categoria / turma" value={categoryId} onChange={e => setCategoryId(e.target.value)}>
              <option value="">Sem categoria</option>
              {s.categories
                .filter((c) => c.active || c.id === categoryId)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
            <button type="button" className="secondary" onClick={() => setCreatingCategory(newCategory())}><Plus size={16} />Nova categoria</button>
            </div>
          </Field>
          <label className="check-label span-2"><input name="categoryConfirmed" type="checkbox" defaultChecked={D.isClassified(a)}/>Categoria confirmada (sem confirmação: aguardando classificação)</label>
          <Field label="Data de matrícula">
            <input
              type="date"
              name="enrolled"
              required={false}
              max={D.today()}
              defaultValue={a.enrolled}
            />
          </Field>
          <Field label="Status">
            <select name="status" defaultValue={a.status}>
              {["Ativo", "Inativo", "Aguardando matrícula"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </Field>
          <h3 className="span-2">Responsáveis e contato</h3>
          <Field label="Nome do responsável">
            <input name="guardian" defaultValue={a.guardian} />
          </Field>
          <Field label="Telefone do responsável">
            <input type="tel" name="phone" defaultValue={a.phone} />
          </Field>
          <Field label="Contato alternativo" wide>
            <input name="alternate" defaultValue={a.alternate} />
          </Field>
          <h3 className="span-2">Mensalidade</h3>
          {(a.legacy || a.feeUnknown !== undefined) && (
            <label className="check-label span-2">
              <input
                name="feeUnknown"
                type="checkbox"
                defaultChecked={a.feeUnknown || a.legacy?.feeUnknown}
              />
              Valor ainda não informado (bloqueia geração de cobranças)
            </label>
          )}
          <Field label="Valor original (R$) *">
            <input
              name="fee"
              type="number"
              min="0"
              step="0.01"
              required
              defaultValue={a.fee / 100}
            />
          </Field>
          <Field label="Dia de vencimento *">
            <input
              name="dueDay"
              type="number"
              min="1"
              max="31"
              required
              defaultValue={a.dueDay}
            />
          </Field>
          <Field label="Condição">
            <select
              value={discountType}
              onChange={(e) =>
                setDiscountType(e.target.value as D.Athlete["discountType"])
              }
            >
              {["Fixo", "Percentual", "Bolsa parcial", "Isento"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </Field>
          <Field
            label={
              discountType === "Fixo" ? "Desconto (R$)" : "Desconto / bolsa (%)"
            }
          >
            <input
              key={discountType}
              name="discount"
              type="number"
              step="0.01"
              min="0"
              max={discountType === "Fixo" ? undefined : 100}
              disabled={discountType === "Isento"}
              defaultValue={
                discountType === a.discountType
                  ? discountType === "Fixo"
                    ? a.discount / 100
                    : a.discount
                  : 0
              }
            />
          </Field>
          <p className="form-hint span-2">
            Bolsa integral: selecione Isento ou informe 100%. Alterações afetam
            apenas mensalidades geradas no futuro.
          </p>
          <Field label="Condições e observações financeiras" wide>
            <textarea name="financialNotes" defaultValue={a.financialNotes} />
          </Field>
          <Field label="Posição em campo" wide>
            <input name="position" defaultValue={a.position} />
          </Field>
          <Field label="Observações" wide>
            <textarea name="notes" defaultValue={a.notes} />
          </Field>
        </div>
        <footer className="modal-footer">
          <button type="button" className="secondary" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit">
            <Save size={17} />
            Salvar atleta
          </button>
        </footer>
      </form>
      {creatingCategory && <CategoryForm s={s} mutate={mutate} edit={creatingCategory} onSaved={setCategoryId} onClose={() => setCreatingCategory(null)} />}
      {duplicateReview && (
        <Modal
          title="Revisar possível duplicata"
          onClose={() => setDuplicateReview(null)}
        >
          <div className="panel-padding">
            <p>
              Há cadastros com nome semelhante ou o mesmo telefone. Telefones de
              irmãos podem ser iguais. Confira antes de salvar.
            </p>
            <h3>Cadastro informado</h3>
            <p>
              {duplicateReview.name} · {D.dateBR(duplicateReview.birth)} ·{" "}
              {duplicateReview.phone || "Sem telefone"}
            </p>
            <h3>Cadastros encontrados</h3>
            {D.findDuplicates(s, duplicateReview)
              .filter((x) => x.id !== duplicateReview.id)
              .map((x) => (
                <p key={x.id}>
                  {x.name} · {D.dateBR(x.birth)} · {x.phone || "Sem telefone"}
                </p>
              ))}
          </div>
          <footer className="modal-footer">
            <button
              className="secondary"
              onClick={() => setDuplicateReview(null)}
            >
              Voltar e revisar
            </button>
            <button
              onClick={async () => {
                if (
                  await mutate(
                    (s) => D.saveAthlete(s, duplicateReview, true),
                    "Atleta salvo após revisão de duplicata.",
                  )
                )
                  onClose();
              }}
            >
              São pessoas distintas: salvar
            </button>
          </footer>
        </Modal>
      )}
    </Modal>
  );
}

function AthleteDetail({
  s,
  athlete: a,
  mutate,
  onEdit,
  onClose,
}: {
  s: D.State;
  athlete: D.Athlete;
  mutate: Mutate;
  onEdit: () => void;
  onClose: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const charges = s.charges.filter((c) => c.athleteId === a.id);
  const ids = charges.map((c) => c.id);
  const freq = D.frequency(s, a.id);
  return (
    <Modal title="Ficha do atleta" onClose={onClose} wide>
      <div className="detail">
        <div className="detail-title">
          <div className="avatar large">{a.name.slice(0, 2).toUpperCase()}</div>
          <div>
            <h2>{a.name}</h2>
            <p>
              {catName(s, a.categoryId)} · {D.age(a.birth)}
              {a.birth ? " anos" : ""}
            </p>
          </div>
          <Badge>{a.status}</Badge>
        </div>
        <Extras s={s} mutate={mutate} athleteId={a.id}/><div className="detail-grid">
          {[
            ["Nascimento", D.dateBR(a.birth)],
            ["CPF ou RG do atleta", D.athleteDocument(a)],
            ["Matrícula", D.dateBR(a.enrolled)],
            ["Responsável", a.guardian],
            ["Telefone", a.phone],
            ["Contato alternativo", a.alternate],
            ["Posição em campo", a.position],
            [
              "Mensalidade original",
              a.feeUnknown || a.legacy?.feeUnknown
                ? "Não informada"
                : D.money(a.fee),
            ],
            [
              "Valor final",
              a.feeUnknown || a.legacy?.feeUnknown
                ? "A definir"
                : D.money(D.finalAmount(a)),
            ],
            [
              "Vencimento",
              a.feeUnknown || a.legacy?.feeUnknown
                ? "Não informado"
                : `Dia ${a.dueDay}`,
            ],
            [
              "Saldo em aberto",
              D.money(charges.reduce((n, c) => n + D.balance(s, c), 0)),
            ],
            ["Frequência", freq === null ? "Sem chamadas" : `${freq}%`],
            [
              "Condição",
              a.feeUnknown || a.legacy?.feeUnknown
                ? "Não informada"
                : `${a.discountType}${a.discountType === "Fixo" ? " · " + D.money(a.discount) : " · " + a.discount + "%"}`,
            ],
          ].map(([label, value]) => (
            <div key={label}>
              <small>{label}</small>
              <strong>{value || "—"}</strong>
            </div>
          ))}
        </div>
        {a.legacy && (
          <section className="legacy-detail">
            <h3>Informações da gestão original</h3>
            <div className="detail-grid">
              {[
                ["Ano informado", a.legacy.birthYear],
                ["Pai", a.legacy.father],
                ["Contato do pai", a.legacy.fatherPhone],
                ["Mãe", a.legacy.mother],
                ["Contato da mãe", a.legacy.motherPhone],
                ["Documento do atleta", a.legacy.document],
                ["Documento do responsável", a.legacy.guardianDocument],
              ].map(([k, v]) => (
                <div key={k}>
                  <small>{k}</small>
                  <strong>{v || "Não informado"}</strong>
                </div>
              ))}
            </div>
            {a.legacy.issues.length > 0 && (
              <details>
                <summary>
                  Informações que precisam de conferência (
                  {a.legacy.issues.length})
                </summary>
                {a.legacy.issues.map((x, i) => (
                  <p key={i}>{x}</p>
                ))}
              </details>
            )}
            <h3>Marcações financeiras da planilha</h3>
            <p>
              Informações históricas sem valor confirmado. Não compõem receitas
              ou dívidas do sistema.
            </p>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Mês da coluna</th>
                    <th>Marcação original</th>
                    <th>Fonte</th>
                  </tr>
                </thead>
                <tbody>
                  {a.legacy.financial.map((x, i) => (
                    <tr key={i}>
                      <td>{x.period}</td>
                      <td>
                        <Badge>{x.value || "Sem marcação"}</Badge>
                      </td>
                      <td>
                        {x.sheet.trim()} · linha {x.row}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <details>
              <summary>
                Consultar todas as linhas originais ({a.legacy.sources.length})
              </summary>
              {a.legacy.sources.map((x, i) => (
                <div key={i}>
                  <strong>
                    {x.sheet.trim()} · linha {x.row}
                  </strong>
                  <p className="preserve">
                    {x.values
                      .map((v, j) => (v ? `${j + 1}: ${v}` : ""))
                      .filter(Boolean)
                      .join(" | ")}
                  </p>
                </div>
              ))}
            </details>
          </section>
        )}
        <h3>Observações</h3>
        <p className="preserve">{a.notes || "Nenhuma observação."}</p>
        <p className="preserve">{a.financialNotes}</p>
        <h3>Mensalidades e pendências</h3>
        {charges.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Competência</th>
                  <th>Original</th>
                  <th>Devido</th>
                  <th>Pago</th>
                  <th>Saldo</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {charges.map((c) => (
                  <tr key={c.id}>
                    <td>{c.month}</td>
                    <td>{D.money(c.original)}</td>
                    <td>{D.money(c.amount)}</td>
                    <td>{D.money(D.paid(s, c))}</td>
                    <td>{D.money(D.balance(s, c))}</td>
                    <td>
                      <Badge>{D.chargeStatus(s, c)}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">Nenhuma mensalidade gerada.</p>
        )}
        <h3>Histórico de pagamentos</h3>
        {s.payments
          .filter((p) => ids.includes(p.chargeId))
          .map((p) => (
            <div className="history-line" key={p.id}>
              <span>
                {D.dateBR(p.date)} · {p.method} · {p.notes}
              </span>
              <strong>
                {D.money(p.amount)} {p.cancelled ? "(estornado)" : ""}
              </strong>
            </div>
          ))}
        <h3>Histórico de alterações</h3>
        {s.audit
          .filter((x) => x.entityId === a.id || ids.includes(x.entityId))
          .slice()
          .reverse()
          .map((x) => (
            <details key={x.id}>
              <summary>
                {new Date(x.date).toLocaleString("pt-BR")} · {x.action}
              </summary>
              <pre>
                {JSON.stringify(
                  { anterior: x.before, atual: x.after },
                  null,
                  2,
                )}
              </pre>
            </details>
          ))}
      </div>
      <footer className="modal-footer">
        {a.status === "Ativo" && (
          <button className="danger secondary" onClick={() => setConfirm(true)}>
            Retirar atleta
          </button>
        )}
        <button className="secondary" onClick={onClose}>
          Fechar
        </button>
        <button onClick={onEdit}>
          <Pencil size={16} />
          Editar cadastro
        </button>
      </footer>
      {confirm && (
        <Confirm
          title="Retirar este atleta?"
          text="O histórico será preservado. Nenhuma nova mensalidade será gerada enquanto estiver inativo."
          onClose={() => setConfirm(false)}
          onConfirm={async () => {
            const ok = await mutate((s) =>
              D.saveAthlete(s, { ...a, status: "Inativo" }, true),
            );
            if (ok) {
              setConfirm(false);
              onClose();
            }
          }}
        />
      )}
    </Modal>
  );
}
