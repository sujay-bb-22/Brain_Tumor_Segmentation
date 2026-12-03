import { Activity, Brain, ChartNoAxesCombined, FileImage, ScanLine } from "lucide-react";
import type { ReactNode } from "react";
import type { HealthResponse } from "../types/api";
import { APIStatus } from "./Status";

export type ViewId = "dashboard" | "analysis" | "model";

interface NavigationProps {
  activeView: ViewId;
  onNavigate: (view: ViewId) => void;
}

const navigation: { id: ViewId; label: string; icon: typeof Activity }[] = [
  { id: "dashboard", label: "Dashboard", icon: ChartNoAxesCombined },
  { id: "analysis", label: "MRI analysis", icon: ScanLine },
  { id: "model", label: "Model information", icon: Brain },
];

export function Sidebar({ activeView, onNavigate }: NavigationProps) {
  return (
    <aside className="sidebar">
      <button className="brand-lockup" type="button" onClick={() => onNavigate("dashboard")} aria-label="Brain Tumor Segmentation dashboard">
        <span className="brand-mark"><Brain size={22} strokeWidth={1.8} /></span>
        <span className="brand-copy"><strong>Neuro<span>Scope</span></strong><small>RESEARCH WORKSPACE</small></span>
      </button>
      <div className="sidebar-rule" />
      <span className="sidebar-label">WORKSPACE</span>
      <nav className="side-nav" aria-label="Main navigation">
        {navigation.map(({ id, label, icon: Icon }) => (
          <button
            type="button"
            className={`side-nav__item ${activeView === id ? "is-active" : ""}`}
            key={id}
            onClick={() => onNavigate(id)}
            aria-label={label}
            title={label}
            aria-current={activeView === id ? "page" : undefined}
          >
            <Icon size={17} strokeWidth={1.8} />
            <span>{label}</span>
            {activeView === id && <span className="side-nav__indicator" />}
          </button>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <div className="sidebar-bottom__icon"><FileImage size={17} /></div>
        <div><strong>4-channel input</strong><span>Single aligned slice</span></div>
      </div>
      <div className="sidebar-status">
        <span className="sidebar-label">CONNECTION</span>
      </div>
    </aside>
  );
}

const pageCopy: Record<ViewId, { title: string; subtitle: string }> = {
  dashboard: { title: "Project overview", subtitle: "Brain tumor segmentation · academic research prototype" },
  analysis: { title: "MRI analysis", subtitle: "Prepare one aligned four-modality slice for inference" },
  model: { title: "Model information", subtitle: "Architecture, input contract, and current readiness" },
};

interface HeaderProps extends NavigationProps {
  health: HealthResponse | null;
  online: boolean | null;
}

export function Header({ activeView, onNavigate, health, online }: HeaderProps) {
  const copy = pageCopy[activeView];
  return (
    <header className="app-header">
      <div className="app-header__titles">
        <span className="header-kicker"><Activity size={13} /> BRAIN IMAGING LAB</span>
        <h1>{copy.title}</h1>
        <p>{copy.subtitle}</p>
      </div>
      <div className="header-actions">
        <APIStatus online={online} health={health} />
        <div className="header-divider" />
        <button className="header-action" type="button" onClick={() => onNavigate("analysis")}>
          <ScanLine size={16} /><span>New analysis</span>
        </button>
      </div>
    </header>
  );
}

interface AppLayoutProps extends NavigationProps {
  children: ReactNode;
  health: HealthResponse | null;
  online: boolean | null;
}

export function AppLayout({ activeView, onNavigate, children, health, online }: AppLayoutProps) {
  return (
    <div className="app-shell">
      <Sidebar activeView={activeView} onNavigate={onNavigate} />
      <div className="app-main">
        <Header activeView={activeView} onNavigate={onNavigate} health={health} online={online} />
        <main className="page-content" id="main-content">{children}</main>
      </div>
      <div className="mobile-nav" aria-label="Mobile navigation">
        {navigation.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" onClick={() => onNavigate(id)} className={activeView === id ? "is-active" : ""} aria-current={activeView === id ? "page" : undefined}>
            <Icon size={19} /><span>{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
