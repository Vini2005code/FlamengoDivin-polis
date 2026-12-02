import { Plus, Save, ShieldCheck, Upload } from "lucide-react";
import { useState } from "react";
import * as D from "../domain";
import { exportTable } from "../files";
import { formValue, type Common } from "../shared";
import { Badge, Empty, ExportButtons, Field, Modal, Pagination } from "../ui";
export function Configuration({
  s,
  mutate,
  notify,
  safely,
  onImport,
}: Common & { onImport: () => void }) {
  const [cat, setCat] = useState<D.FinancialCategory | null>(null);
  const [storage, setStorage] = useState("");
  const [tab, setTab] = useState("Geral");
  const [auditPage, setAuditPage] = useState(1);
  const config = s.settings;
  return (
    <>
      <div className="tabs">
        {["Geral", "Categorias financeiras", "Dados locais", "Histórico"].map(
          (t) => (
            <button
              key={t}
              className={tab === t ? "active" : ""}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ),
        )}
      </div>
      {tab === "Geral" && (
        <section className="panel settings-panel">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const methods = formValue(f, "methods")
                .split(",")
                .map((x) => x.trim())
                .filter(Boolean);
              await mutate((s) => {
                if (!methods.length)
                  throw new Error("Informe ao menos uma forma de pagamento.");
                const before = { ...s.settings };
                s.settings = {
                  ...s.settings,
                  name: formValue(f, "name"),
                  info: formValue(f, "info"),
                  dueDay: Number(f.get("dueDay")),
                  tolerance: Number(f.get("tolerance")),
                  alertDays: Number(f.get("alertDays")),
                  lowAttendance: Number(f.get("lowAttendance")),
                  methods: [...new Set(methods)],
                  accent: formValue(f, "accent"),
                };
                D.log(
                  s,
                  "Alteração de configurações",
                  "settings",
                  before,
                  s.settings,
                );
              });
            }}
          >
            <div className="form-grid">
              <h2 className="span-2">Informações da escolinha</h2>
              <Field label="Nome do sistema" wide>
                <input
                  name="name"
                  defaultValue={config.name || D.DEFAULT_SCHOOL_NAME}
                  placeholder={D.DEFAULT_SCHOOL_NAME}
                />
              </Field>
              <Field label="Informações básicas" wide>
                <textarea name="info" defaultValue={config.info} />
              </Field>
              <Field label="Logo (imagem local, até 500 KB)" wide>
                <div className="logo-preview">
                  <div className="logo-preview-image"><img src={config.logo || D.DEFAULT_LOGO_URL} alt="Logo atual da escolinha" /></div>
                  <div><strong>Logo do projeto</strong><p>A imagem aparece na barra lateral. Altere o logo somente por esta configuração.</p></div>
                </div>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    if (
                      file.size > 500000 ||
                      !["image/png", "image/jpeg", "image/webp"].includes(
                        file.type,
                      )
                    ) {
                      notify("Erro: selecione PNG, JPEG ou WebP até 500 KB.");
                      return;
                    }
                    const reader = new FileReader();
                    reader.onload = () =>
                      mutate((s) => {
                        s.settings.logo = String(reader.result);
                        D.log(
                          s,
                          "Alteração de logo",
                          "settings",
                          null,
                          "Imagem local",
                        );
                      });
                    reader.readAsDataURL(file);
                  }}
                />
              </Field>
              {config.logo && (
                <button
                  type="button"
                  className="secondary"
                  onClick={() =>
                    mutate((s) => {
                      s.settings.logo = "";
                      D.log(s, "Remoção de logo", "settings", null, null);
                    })
                  }
                >
                  Restaurar logo padrão
                </button>
              )}
              <h2 className="span-2">Regras financeiras</h2>
              <Field label="Dia padrão de vencimento">
                <input
                  name="dueDay"
                  type="number"
                  min="1"
                  max="31"
                  required
                  defaultValue={config.dueDay}
                />
              </Field>
              <Field label="Tolerância após o vencimento (dias)">
                <input
                  name="tolerance"
                  type="number"
                  min="0"
                  max="365"
                  required
                  defaultValue={config.tolerance}
                />
              </Field>
              <Field label="Avisar antes do vencimento (dias)">
                <input
                  name="alertDays"
                  type="number"
                  min="0"
                  max="365"
                  required
                  defaultValue={config.alertDays}
                />
              </Field>
              <Field label="Alerta de frequência abaixo de (%)">
                <input
                  name="lowAttendance"
                  type="number"
                  min="0"
                  max="100"
                  required
                  defaultValue={config.lowAttendance}
                />
              </Field>
              <Field label="Formas de pagamento (separadas por vírgula)" wide>
                <input
                  name="methods"
                  required
                  defaultValue={config.methods.join(", ")}
                />
              </Field>
              <p className="form-hint span-2">
                O dia padrão vale para novos cadastros. A tolerância é aplicada
                às cobranças em aberto. Meses curtos usam seu último dia válido.
              </p>
              <h2 className="span-2">Aparência</h2>
              <Field label="Cor principal">
                <input
                  name="accent"
                  type="color"
                  defaultValue={config.accent}
                />
              </Field>
            </div>
            <footer className="modal-footer">
              <button type="submit">
                <Save size={17} />
                Salvar configurações
              </button>
            </footer>
          </form>
        </section>
      )}
      {tab === "Categorias financeiras" && (
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Organize suas receitas e despesas</h2>
              <p>
                Mensalidades são identificadas automaticamente nos relatórios.
              </p>
            </div>
            <button
              onClick={() =>
                setCat({ id: D.uid(), name: "", type: "Despesa", active: true })
              }
            >
              <Plus size={16} />
              Nova categoria
            </button>
          </div>
          {s.financialCategories.length ? (
            <table>
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Tipo</th>
                  <th>Status</th>
                  <th>Ação</th>
                </tr>
              </thead>
              <tbody>
                {s.financialCategories.map((c) => (
                  <tr key={c.id}>
                    <td>{c.name}</td>
                    <td>{c.type}</td>
                    <td>
                      <Badge>{c.active ? "Ativo" : "Inativo"}</Badge>
                    </td>
                    <td>
                      <button
                        className="secondary compact"
                        onClick={() => setCat(c)}
                      >
                        Editar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Empty
              title="Crie suas categorias financeiras"
              text="Use nomes como transporte ou materiais para organizar os lançamentos."
            />
          )}
        </section>
      )}
      {tab === "Dados locais" && (
        <>
          <div className="insight">
            <ShieldCheck size={26} />
            <div>
              <strong>Os dados pertencem a este navegador e endereço.</strong>
              <p>
                Não há sincronização entre computadores. Limpar os dados do
                navegador pode apagar a base. Os registros são salvos
                automaticamente neste dispositivo.
              </p>
            </div>
          </div>
          <div className="category-grid" style={{ marginTop: 20 }}>
            <section className="panel panel-padding">
              <h2>Importar planilhas</h2>
              <p>
                Incorpore atletas e pagamentos de arquivos Excel ou CSV com
                revisão de conflitos.
              </p>
              <button className="secondary" onClick={onImport}>
                <Upload size={17} />
                Abrir importação
              </button>
            </section>
            <section className="panel panel-padding">
              <h2>Proteção do armazenamento</h2>
              <p>
                Solicite ao navegador que reduza a remoção automática de dados
                por falta de espaço.
              </p>
              <button
                className="secondary"
                onClick={async () => {
                  try {
                    const ok = await navigator.storage?.persist?.();
                    setStorage(
                      ok
                        ? "Armazenamento persistente concedido."
                        : "O navegador não concedeu a proteção adicional.",
                    );
                  } catch {
                    setStorage("Recurso indisponível neste navegador.");
                  }
                }}
              >
                Solicitar proteção local
              </button>
              {storage && <p role="status">{storage}</p>}
            </section>
          </div>
        </>
      )}
      {tab === "Histórico" && (
        <section className="panel">
          <div className="panel-heading">
            <h2>Auditoria de alterações</h2>
            <ExportButtons
              onExport={(f) =>
                safely(() =>
                  exportTable(
                    s.audit.map((a) => ({
                      Data: new Date(a.date).toLocaleString("pt-BR"),
                      Ação: a.action,
                      Registro: a.entityId,
                      Anterior: JSON.stringify(a.before),
                      Atual: JSON.stringify(a.after),
                    })),
                    "historico",
                    f,
                  ),
                )
              }
            />
          </div>
          {s.audit.length ? (
            <>
              <div className="audit-list">
                {s.audit
                  .slice()
                  .reverse()
                  .slice((auditPage - 1) * 20, auditPage * 20)
                  .map((a) => (
                    <details key={a.id}>
                      <summary>
                        <strong>{a.action}</strong>
                        <span>{new Date(a.date).toLocaleString("pt-BR")}</span>
                      </summary>
                      <pre>
                        {JSON.stringify(
                          { anterior: a.before, atual: a.after },
                          null,
                          2,
                        )}
                      </pre>
                    </details>
                  ))}
              </div>
              <Pagination
                page={auditPage}
                total={s.audit.length}
                onChange={setAuditPage}
              />
            </>
          ) : (
            <Empty
              title="O histórico começa com suas ações"
              text="Cadastros, alterações e registros financeiros serão documentados aqui."
            />
          )}
        </section>
      )}
      {cat && (
        <Modal title="Categoria financeira" onClose={() => setCat(null)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const item = {
                ...cat,
                name: formValue(f, "name"),
                type: formValue(f, "type") as D.FinancialCategory["type"],
                active: f.get("active") === "on",
              };
              if (
                await mutate((s) => {
                  if (
                    s.financialCategories.some(
                      (c) =>
                        c.id !== item.id &&
                        c.type === item.type &&
                        D.normalize(c.name) === D.normalize(item.name),
                    )
                  )
                    throw new Error(
                      "Já existe uma categoria com esse nome e tipo.",
                    );
                  if (
                    item.type !== cat.type &&
                    s.movements.some((m) => m.financialCategoryId === item.id)
                  )
                    throw new Error(
                      "O tipo não pode mudar após lançamentos. Crie outra categoria.",
                    );
                  const i = s.financialCategories.findIndex(
                    (c) => c.id === item.id,
                  );
                  D.log(
                    s,
                    "Alteração de categoria financeira",
                    item.id,
                    i < 0 ? null : s.financialCategories[i],
                    item,
                  );
                  if (i < 0) s.financialCategories.push(item);
                  else s.financialCategories[i] = item;
                })
              )
                setCat(null);
            }}
          >
            <div className="form-grid">
              <Field label="Nome *" wide>
                <input name="name" required defaultValue={cat.name} />
              </Field>
              <Field label="Tipo">
                <select name="type" defaultValue={cat.type}>
                  <option>Receita</option>
                  <option>Despesa</option>
                </select>
              </Field>
              <label className="check-label">
                <input
                  type="checkbox"
                  name="active"
                  defaultChecked={cat.active}
                />
                Ativa
              </label>
            </div>
            <footer className="modal-footer">
              <button
                type="button"
                className="secondary"
                onClick={() => setCat(null)}
              >
                Cancelar
              </button>
              <button>Salvar categoria</button>
            </footer>
          </form>
        </Modal>
      )}
    </>
  );
}
