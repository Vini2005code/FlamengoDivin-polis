import {Roster} from "./modules/Roster";
import {Weekly} from "./modules/Weekly";
import {
  Bell,
  CalendarCheck,
  ChartNoAxesCombined,
  Layers,
  LayoutDashboard,
  Menu,
  Plus,
  Settings,
  ShieldCheck,
  Upload,
  Users,
  Wallet,
} from "lucide-react";
import React, { useEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import * as D from "./domain";
import { Alerts } from "./modules/Alerts";
import { Athletes } from "./modules/Athletes";
import { Attendance } from "./modules/Attendance";
import { Categories } from "./modules/Categories";
import { Configuration } from "./modules/Configuration";
import { Dashboard } from "./modules/Dashboard";
import { Finance } from "./modules/Finance";
import { ImportDialog } from "./modules/ImportDialog";
import { Reports } from "./modules/Reports";
import { loadState, persistState, validateBackup } from "./repository";
import { type Mutate } from "./shared";
import "./styles.css";
import "./design-system.css";
type Page =
  | "Dashboard"
  | "Atletas"
  | "Todos os atletas"
  | "Calendário semanal"
  | "Financeiro"
  | "Presença"
  | "Categorias e turmas"
  | "Relatórios"
  | "Alertas"
  | "Configurações";
const nav = [
  ["Dashboard", LayoutDashboard],
  ["Atletas", Users],
  ["Todos os atletas", Users],
  ["Calendário semanal", CalendarCheck],
  ["Financeiro", Wallet],
  ["Presença", CalendarCheck],
  ["Categorias e turmas", Layers],
  ["Relatórios", ChartNoAxesCombined],
  ["Alertas", Bell],
  ["Configurações", Settings],
] as const;
function App() {
  const [state, setState] = useState<D.State | null>(null);
  const [, refreshDates] = useState(0);
  useEffect(() => {
    const id = setInterval(() => refreshDates((n) => n + 1), 60000);
    return () => clearInterval(id);
  }, []);
  const rev = useRef(0);
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const [fatal, setFatal] = useState("");
  const [notice, setNotice] = useState("");
  const [page, setPage] = useState<Page>("Dashboard");
  const [menu, setMenu] = useState(false);
  const [month, setMonth] = useState(D.today().slice(0, 7));
  const [category, setCategory] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [focus, setFocus] = useState("");
  const schoolName = state?.settings.name || D.DEFAULT_SCHOOL_NAME;
  useEffect(() => {
    document.title = `${page} · ${schoolName}`;
  }, [page, schoolName]);
  useEffect(() => {
    loadState()
      .then((x) => {
        setState(x.state);
        rev.current = x.revision;
      })
      .catch((e) =>
        setFatal("Não foi possível abrir os dados locais: " + e.message),
      );
  }, []);
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => setNotice(""), 7000);
      return () => clearTimeout(t);
    }
  }, [notice]);
  const mutate: Mutate = async (
    action,
    message = "Alterações salvas neste navegador.",
  ) => {
    if (!state || locked.current) return false;
    locked.current = true;
    setBusy(true);
    try {
      const next = structuredClone(state);
      action(next);
      validateBackup(next);
      const revision = await persistState(next, rev.current);
      rev.current = revision;
      setState(next);
      setNotice(message);
      return true;
    } catch (e) {
      setNotice("Erro: " + (e as Error).message);
      return false;
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };
  const go = (p: string, id = "") => {
    if (p === "Financeiro" && state) {
      const charge =
        state.charges.find((c) => c.id === id) ||
        state.charges
          .filter((c) => c.athleteId === id && D.balance(state, c) > 0)
          .sort((a, b) => a.due.localeCompare(b.due))[0];
      if (charge) {
        setMonth(charge.month);
        id = charge.athleteId;
      }
    }
    if(p==="Atletas"&&id)p="Todos os atletas";
    setPage(p as Page);
    setFocus(id);
    setMenu(false);
    window.scrollTo({top:0,behavior:"instant"});
  };
  const safely = (fn: () => void) => {
    try {
      fn();
    } catch (e) {
      setNotice("Erro: " + (e as Error).message);
    }
  };
  if (fatal)
    return (
      <main className="loading">
        <h1>Não foi possível carregar</h1>
        <p>{fatal}</p>
        <button onClick={() => location.reload()}>Tentar novamente</button>
      </main>
    );
  if (!state)
    return <main className="loading">Abrindo seus dados locais…</main>;
  const common = { s: state, mutate, notify: setNotice, safely };
  const count = D.alerts(state).length;
  return (
    <div
      className="app"
      style={{ "--accent": state.settings.accent } as React.CSSProperties}
    >
      <aside className={menu ? "sidebar open" : "sidebar"}>
        <div className="identity">
          <div className="brand-logo has-logo">
            <img src={state.settings.logo || D.DEFAULT_LOGO_URL} alt="Logo Flamengo Divinópolis" />
          </div>
          <div>
            <strong>{schoolName}</strong>
            <span>PAINEL ADMINISTRATIVO</span>
          </div>
        </div>
        <div className="nav-label">PRINCIPAL</div>
        <nav>
          {nav.map(([label, Icon], index) => (
            <button
              key={label}
              className={page === label ? "active" : ""}
              aria-current={page===label?"page":undefined}
              onClick={() => go(label)}
            >
              <span className={`nav-icon nav-icon-${index}`} aria-hidden="true">{label === "Atletas" ? <img className="nav-athlete-image" src="/icons/athletes.png" alt="" width="23" height="23" /> : <Icon size={19} strokeWidth={1.8} />}</span>
              <span>{label === "Atletas" ? "Atletas por categoria" : label}</span>
              {label === "Alertas" && count > 0 && <b>{count}</b>}
            </button>
          ))}
        </nav>
        <div className="local-note">
          <ShieldCheck size={20} />
          <div>
            <strong>Seus dados, neste dispositivo</strong>
            <p>Alterações salvas automaticamente.</p>
          </div>
        </div>
        <div className="sidebar-footer">
          <div className="avatar">AD</div>
          <div>
            <strong>Administração</strong>
            <span>Armazenamento local</span>
          </div>
        </div>
      </aside>
      {menu && <div className="scrim" onClick={() => setMenu(false)} />}
      <div className="workspace">
        <header className="topbar">
          <div>
            <button
              className="icon-button mobile-menu"
              aria-label="Abrir navegação"
              onClick={() => setMenu(!menu)}
            >
              <Menu />
            </button>
            <span>Área de gestão</span>
            <span className="breadcrumb">/</span>
            <strong>{page}</strong>
          </div>
          <div>
            <span className="local-pill">
              <span /> Modo local
            </span>
            <button
              className="icon-button notification"
              aria-label={`Ver ${count} alertas`}
              onClick={() => go("Alertas")}
            >
              <Bell size={20} />
              {count > 0 && <i />}
            </button>
            <div className="avatar small">AD</div>
          </div>
        </header>
        <main>
          <div className="page-heading">
            <div>
              <div className="eyebrow">{page==='Dashboard'?'Visão da administração':schoolName}</div>
              <h1 className={page === "Atletas" ? "athlete-page-title" : undefined}>{page === "Atletas" && <span className="athlete-page-icon" aria-hidden="true"><img src="/icons/athletes.png" alt="" width="34" height="34" /></span>}{page === "Dashboard" ? "Visão geral" : page === "Atletas" ? "Atletas por categoria" : page}</h1>
              <p>
                {
                  {
                    Dashboard: "Acompanhe a escolinha e cuide do que importa.",
                    Atletas: "Categorias confirmadas e controle financeiro.",
                    "Todos os atletas": "Gerencie e classifique seus atletas.",
                    "Calendário semanal": "Planeje atividades, treinos e personal.",
                    Financeiro:
                      "Mensalidades, recebimentos e despesas sob controle.",
                    Presença: "Uma chamada simples para cada treino.",
                    "Categorias e turmas":
                      "Organize os grupos e a rotina de treinos.",
                    Relatórios: "Transforme seus registros em decisões.",
                    Alertas: "Pendências e informações que merecem atenção.",
                    Configurações:
                      "Deixe a gestão com o jeito da sua escolinha.",
                  }[page]
                }
              </p>
            </div>
            <div className="heading-actions">
              {(page === "Dashboard" || (page === "Atletas" || page === "Todos os atletas")) && (
                <button
                  className="secondary"
                  onClick={() => setImportOpen(true)}
                >
                  <Upload size={17} />
                  Importar planilha
                </button>
              )}
              {(page === "Dashboard"||(page === "Atletas" || page === "Todos os atletas")) && (
                <button className="secondary" onClick={() => go("Categorias e turmas", "new")}>
                  <Layers size={17} />
                  Nova categoria
                </button>
              )}
              {(page === "Dashboard"||(page === "Atletas" || page === "Todos os atletas")) && (
                <button onClick={() => go("Todos os atletas", "new")}>
                  <Plus size={18} />
                  Novo atleta
                </button>
              )}
            </div>
          </div>
          {page === "Dashboard" && (
            <Dashboard
              {...common}
              month={month}
              setMonth={setMonth}
              category={category}
              setCategory={setCategory}
              go={go}
            />
          )}
          {page === "Atletas" && <Roster {...common} go={go}/>}
          {page === "Calendário semanal" && <Weekly {...common}/>}
          {page === "Todos os atletas" && (
            <Athletes
              {...common}
              focus={focus}
              clearFocus={() => setFocus("")}
            />
          )}
          {page === "Financeiro" && (
            <Finance
              {...common}
              month={month}
              setMonth={setMonth}
              focus={focus}
            />
          )}
          {page === "Categorias e turmas" && <Categories {...common} go={go} focus={focus} clearFocus={() => setFocus("")} />}
          {page === "Presença" && <Attendance {...common} focus={focus} />}
          {page === "Relatórios" && <Reports {...common} />}
          {page === "Alertas" && <Alerts {...common} go={go} />}
          {page === "Configurações" && (
            <Configuration {...common} onImport={() => setImportOpen(true)} />
          )}
        </main>
        <footer className="app-footer">
          {schoolName}{" "}
          <span>Dados locais · Nenhum envio a serviços externos</span>
        </footer>
      </div>
      {busy && (
        <div className="saving" role="status">
          Salvando…
        </div>
      )}
      {notice && (
        <div
          className={"toast " + (notice.startsWith("Erro") ? "error" : "")}
          role="status"
          onClick={() => setNotice("")}
        >
          {notice}
          <button aria-label="Fechar aviso" onClick={() => setNotice("")}>
            ×
          </button>
        </div>
      )}
      {importOpen && (
        <ImportDialog
          s={state}
          mutate={mutate}
          onClose={() => setImportOpen(false)}
          notify={setNotice}
        />
      )}
    </div>
  );
}
class ErrorBoundary extends React.Component<
  { children: ReactNode },
  { error: boolean }
> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    return this.state.error ? (
      <main className="loading">
        <h1>Não foi possível exibir esta tela</h1>
        <p>Seus dados salvos continuam no navegador.</p>
        <button onClick={() => location.reload()}>Recarregar</button>
      </main>
    ) : (
      this.props.children
    );
  }
}
const root = createRoot(document.getElementById("root")!);
if (import.meta.hot) import.meta.hot.dispose(() => root.unmount());
root.render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
