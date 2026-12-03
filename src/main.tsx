import {DataRecovery} from "./modules/DataRecovery";
import {navigationTarget,type Page,type Navigate} from "./navigation";
import {Roster} from "./modules/Roster";
import {Weekly} from "./modules/Weekly";
import {
  Bell,
  CalendarCheck,
  ChartNoAxesCombined,
  Layers,
  Shirt,
  LayoutDashboard,
  Menu,
  X,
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
import { Athletes,AthleteForm } from "./modules/Athletes";
import { Attendance } from "./modules/Attendance";
import { Categories } from "./modules/Categories";
import { Configuration } from "./modules/Configuration";
import { Dashboard } from "./modules/Dashboard";
import { Finance } from "./modules/Finance";
import { ImportDialog } from "./modules/ImportDialog";
import { Reports } from "./modules/Reports";
import { loadState, persistState, validateBackup, isExternalSave } from "./repository";
import { type Mutate } from "./shared";
import "./styles.css";
import "./design-system.css";
const nav = [
  ["Dashboard", LayoutDashboard],
  ["Atletas", Users],
  ["Calendário semanal", CalendarCheck],
  ["Financeiro", Wallet],
  ["Presença", CalendarCheck],
  ["Categorias e turmas", Shirt],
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
  const latestState=useRef<D.State|null>(null);
  const [saveError,setSaveError]=useState("");
  const [externalChange,setExternalChange]=useState(false);
  const [savedAt,setSavedAt]=useState("");
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const [fatal, setFatal] = useState("");
  const [notice, setNotice] = useState("");
  const [page, setPage] = useState<Page>("Dashboard");
  const [menu, setMenu] = useState(false);
  const [mobile,setMobile]=useState(()=>window.matchMedia("(max-width:700px)").matches);
  const [navigationKey,setNavigationKey]=useState(0);
  const drawer=useRef<HTMLElement>(null),menuButton=useRef<HTMLButtonElement>(null);
  useEffect(()=>{const mq=window.matchMedia("(max-width:700px)");const change=()=>{setMobile(mq.matches);if(!mq.matches)setMenu(false);};mq.addEventListener("change",change);return()=>mq.removeEventListener("change",change);},[]);
  useEffect(()=>{if(!menu||!mobile)return;const before=document.body.style.overflow;document.body.style.overflow="hidden";drawer.current?.querySelector<HTMLButtonElement>("button")?.focus();return()=>{document.body.style.overflow=before;menuButton.current?.focus();};},[menu,mobile]);
  useEffect(()=>{if(navigationKey)document.getElementById("main-content")?.focus();},[navigationKey]);
  const [athleteView,setAthleteView]=useState("categories");
  const [archiveOpen,setArchiveOpen]=useState(false);
  const [month, setMonth] = useState(D.today().slice(0, 7));
  const [category, setCategory] = useState("");
  const [financeMonth,setFinanceMonth]=useState(D.today().slice(0,7));
  const [financeCategory,setFinanceCategory]=useState("");
  const [focusCharge,setFocusCharge]=useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [creatingAthlete,setCreatingAthlete]=useState<D.Athlete|null>(null);
  const [focus, setFocus] = useState("");
  const schoolName = state?.settings.name || D.DEFAULT_SCHOOL_NAME;
  useEffect(() => {
    document.title = `${page} · ${schoolName}`;
  }, [page, schoolName]);
  useEffect(() => {
    loadState()
      .then((x) => {
        latestState.current=x.state;
        setState(x.state);
        rev.current = x.revision;
        setSavedAt(x.savedAt||"");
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
  useEffect(()=>{if(!("BroadcastChannel" in window))return;const channel=new BroadcastChannel("flamengo-data-saved");channel.onmessage=e=>{if(isExternalSave(e.data,rev.current))setExternalChange(true);};return()=>channel.close();},[]);
  const mutate: Mutate = async (
    action,
    message = "Alterações salvas neste navegador.",
  ) => {
    if (!latestState.current || locked.current) return false;
    if(externalChange){setSaveError("Há alterações salvas em outra aba. Recarregue antes de continuar.");return false;}
    locked.current = true;
    setBusy(true);
    try {
      const next = structuredClone(latestState.current);
      action(next);
      validateBackup(next);
      const revision = await persistState(next, rev.current);
      rev.current = revision;
      latestState.current=next;
      setState(next);
      setSaveError("");setSavedAt(new Date().toISOString());
      setNotice(message);
      return true;
    } catch (e) {
      const message=(e as Error).name==="QuotaExceededError"?"O navegador ficou sem espaço para gravar esta alteração. A base anterior foi preservada. Salve uma cópia de segurança antes de liberar espaço.":(e as Error).message;
      setSaveError(message);
      setNotice("Erro: " + message);
      return false;
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };
  const go:Navigate = (target,id="",context={}) => {
    if(!state)return;
    try{
      const next=navigationTarget(state,target,id,context);
      setPage(next.page);setFocus(next.focus);setFocusCharge(next.chargeId);
      setAthleteView(next.athleteView);setArchiveOpen(!!next.archived);
      if(next.page==="Financeiro"){setFinanceMonth(next.month);setFinanceCategory(next.category);}
      setImportOpen(false);setCreatingAthlete(null);setMenu(false);setNavigationKey(n=>n+1);
      window.scrollTo({top:0,behavior:"instant"});
    }catch(e){setNotice("Erro: "+(e as Error).message);}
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
        <DataRecovery onRecovered={()=>location.reload()}/>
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
      <a className="skip-link" href="#main-content">Ir para o conteúdo</a>
      <aside id="main-navigation" ref={drawer} aria-label="Navegação principal" inert={mobile&&!menu} className={menu ? "sidebar open" : "sidebar"} onKeyDown={e=>{
        if(!mobile||!menu)return;
        if(e.key==="Escape"){e.preventDefault();setMenu(false);}
        if(e.key==="Tab"){const buttons=Array.from(drawer.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")||[]);const first=buttons[0],last=buttons[buttons.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}
      }}>
        <button type="button" className="icon-button drawer-close" aria-label="Fechar navegação" onClick={()=>setMenu(false)}><X size={20}/></button>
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
        <nav aria-label="Seções do sistema">
          {nav.map(([label, Icon], index) => (
            <button
              key={label}
              className={page === label ? "active" : ""}
              aria-current={page===label?"page":undefined}
              onClick={() => go(label)}
            >
              <span className={`nav-icon nav-icon-${index}`} aria-hidden="true">{label === "Atletas" ? <img className="nav-athlete-image" src="/icons/athletes.png" alt="" width="23" height="23" /> : <Icon size={19} strokeWidth={1.8} />}</span>
              <span>{label}</span>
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
      {mobile&&menu && <button type="button" className="scrim" aria-label="Fechar menu lateral" tabIndex={-1} onClick={() => setMenu(false)} />}
      <div className="workspace" inert={mobile&&menu}>
        <header className="topbar">
          <div>
            <button
              className="icon-button mobile-menu"
              ref={menuButton}
              aria-controls="main-navigation"
              aria-expanded={menu}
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
        <main id="main-content" tabIndex={-1} key={navigationKey}>
          {(saveError||externalChange)&&<div className="save-problem" role="alert"><strong>{externalChange?"Dados atualizados em outra aba":"Esta alteração não foi salva"}</strong><p>{saveError||"Recarregue para trabalhar com a versão mais recente. Os dados já gravados foram preservados."}</p>{externalChange&&<button className="secondary" onClick={()=>location.reload()}>Recarregar dados</button>}</div>}
          <div className="save-status" role="status">{busy?"Salvando…":saveError?"Confira o aviso de salvamento acima":savedAt?`Última gravação neste navegador: ${new Date(savedAt).toLocaleString("pt-BR",{hourCycle:"h23"})}`:"Armazenamento local · cópias de segurança em Configurações"}</div>
          <div className="page-heading">
            <div>
              <div className="eyebrow">{page==='Dashboard'?'Visão da administração':schoolName}</div>
              <h1 className={page === "Atletas" ? "athlete-page-title" : undefined}>{page === "Atletas" && <span className="athlete-page-icon" aria-hidden="true"><img src="/icons/athletes.png" alt="" width="34" height="34" /></span>}{page === "Dashboard" ? "Visão geral" : page}</h1>
              <p>
                {
                  {
                    Dashboard: "Acompanhe a escolinha e cuide do que importa.",
                    Atletas: "Categorias confirmadas e controle financeiro.",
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
              {(page === "Dashboard" || page === "Atletas") && (
                <button
                  className="secondary"
                  onClick={() => setImportOpen(true)}
                >
                  <Upload size={17} />
                  Importar planilha
                </button>
              )}
              {(page === "Dashboard"||page === "Atletas") && (
                <button className="secondary" onClick={() => go("Categorias e turmas", "new")}>
                  <Layers size={17} />
                  Nova categoria
                </button>
              )}
              {(page === "Dashboard"||page === "Atletas") && (
                <button onClick={() => setCreatingAthlete(D.newAthlete(state.settings))}>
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
          {page === "Atletas" && <>
            <div className="tabs" role="group" aria-label="Visualização dos atletas"><button className={athleteView==="categories"?"active":""} aria-pressed={athleteView==="categories"} onClick={()=>{setAthleteView("categories");setArchiveOpen(false);}}>Ativos por categoria</button><button className={athleteView==="all"?"active":""} aria-pressed={athleteView==="all"} onClick={()=>{setAthleteView("all");setArchiveOpen(false);}}>Todos</button></div>
            <div hidden={archiveOpen||athleteView!=="categories"}><Roster {...common}/></div>
            <div hidden={archiveOpen||athleteView!=="all"}><Athletes {...common} focus={archiveOpen?"":focus} clearFocus={()=>setFocus("")}/></div>
            <details className="athlete-archive" open={archiveOpen} onToggle={e=>setArchiveOpen(e.currentTarget.open)}><summary>Registros arquivados</summary>{archiveOpen&&<Athletes {...common} archived focus={focus} clearFocus={()=>setFocus("")}/>}</details>
          </>}
          {page === "Calendário semanal" && <Weekly {...common}/>}
          {page === "Financeiro" && (
            <Finance
              {...common}
              month={financeMonth}
              setMonth={m=>{setFinanceMonth(m);setFocusCharge("");}}
              initialCategory={financeCategory}
              focus={focus}
              focusCharge={focusCharge}
              clearFocus={()=>{setFocus("");setFocusCharge("");}}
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
      {creatingAthlete&&<AthleteForm s={state} mutate={mutate} athlete={creatingAthlete} onClose={()=>setCreatingAthlete(null)}/>}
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
