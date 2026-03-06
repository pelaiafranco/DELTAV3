import { useState, useEffect, useMemo } from "react";

const CATEGORIES = [
  "Origination Fees",
  "Extension Fees",
  "Property Management",
  "Broker Fees",
  "Realtor Fees",
  "Other Deals",
];

const DEAL_STAGES = [
  "Lead / Prospecto",
  "En Negociación",
  "Due Diligence",
  "Aprobado / Por Cerrar",
  "Cerrado / Funded",
  "Vencido / Lost",
];

const STAGE_COLORS = {
  "Lead / Prospecto": "#64748b",
  "En Negociación": "#f59e0b",
  "Due Diligence": "#3b82f6",
  "Aprobado / Por Cerrar": "#8b5cf6",
  "Cerrado / Funded": "#10b981",
  "Vencido / Lost": "#ef4444",
};

const CAT_COLORS = {
  "Origination Fees": "#0ea5e9",
  "Extension Fees": "#8b5cf6",
  "Property Management": "#10b981",
  "Broker Fees": "#f59e0b",
  "Realtor Fees": "#ef4444",
  "Other Deals": "#64748b",
};

const MONTHS = ["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
}

function formatCurrency(n) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n);
}

function formatDate(d) {
  const date = new Date(d);
  return date.toLocaleDateString("es-AR", { day: "2-digit", month: "short", year: "numeric" });
}

function calcPartnerShare(totalRevenue) {
  let share = 0;
  if (totalRevenue <= 100000) {
    share = totalRevenue * 0.10;
  } else if (totalRevenue <= 200000) {
    share = 100000 * 0.10 + (totalRevenue - 100000) * 0.15;
  } else {
    share = 100000 * 0.10 + 100000 * 0.15 + (totalRevenue - 200000) * 0.20;
  }
  return share;
}

function getCurrentTier(totalRevenue) {
  if (totalRevenue <= 100000) return { pct: 10, label: "Hasta $100K", next: 100000 };
  if (totalRevenue <= 200000) return { pct: 15, label: "$100K–$200K", next: 200000 };
  return { pct: 20, label: "$200K+", next: null };
}

// ─── localStorage helpers ───
function loadData(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch (e) { return []; }
}

function saveData(key, data) {
  try { localStorage.setItem(key, JSON.stringify(data)); } catch (e) { console.error("Save error", e); }
}

const STORAGE_KEYS = { invoices: "dc-invoices", deals: "dc-deals" };

// ─── Tiny chart components ───
function BarChart({ data, height = 200 }) {
  const max = Math.max(...data.map(d => d.value), 1);
  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: 4, height, padding: "0 4px" }}>
      {data.map((d, i) => (
        <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", height: "100%" }}>
          <div style={{ flex: 1, display: "flex", alignItems: "flex-end", width: "100%" }}>
            <div
              style={{
                width: "100%",
                height: `${Math.max((d.value / max) * 100, 2)}%`,
                background: d.color || "var(--accent)",
                borderRadius: "4px 4px 0 0",
                transition: "height 0.4s ease",
                position: "relative",
              }}
              title={`${d.label}: ${formatCurrency(d.value)}`}
            />
          </div>
          <span style={{ fontSize: 10, color: "var(--text-dim)", marginTop: 4, whiteSpace: "nowrap" }}>{d.label}</span>
        </div>
      ))}
    </div>
  );
}

function DonutChart({ segments, size = 160 }) {
  const total = segments.reduce((s, sg) => s + sg.value, 0) || 1;
  let cum = 0;
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  return (
    <svg width={size} height={size} viewBox="0 0 160 160">
      {segments.filter(s => s.value > 0).map((seg, i) => {
        const pct = seg.value / total;
        const offset = cum * circumference;
        cum += pct;
        return (
          <circle
            key={i} cx="80" cy="80" r={radius} fill="none"
            stroke={seg.color} strokeWidth="20"
            strokeDasharray={`${pct * circumference} ${circumference}`}
            strokeDashoffset={-offset}
            style={{ transition: "all 0.4s ease" }}
          />
        );
      })}
      <text x="80" y="76" textAnchor="middle" fill="var(--text)" fontSize="18" fontWeight="700">{formatCurrency(total)}</text>
      <text x="80" y="94" textAnchor="middle" fill="var(--text-dim)" fontSize="11">Total</text>
    </svg>
  );
}

// ─── Modal ───
function Modal({ open, onClose, title, children }) {
  if (!open) return null;
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div onClick={e => e.stopPropagation()} style={{ background: "var(--card)", borderRadius: 16, padding: "28px 32px", maxWidth: 520, width: "100%", maxHeight: "85vh", overflowY: "auto", boxShadow: "0 24px 64px rgba(0,0,0,0.3)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <h3 style={{ margin: 0, fontSize: 18, color: "var(--text)" }}>{title}</h3>
          <button onClick={onClose} style={{ background: "none", border: "none", color: "var(--text-dim)", fontSize: 22, cursor: "pointer" }}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ─── Form Field ───
function Field({ label, children }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <label style={{ display: "block", fontSize: 12, color: "var(--text-dim)", marginBottom: 4, fontWeight: 600, letterSpacing: 0.5 }}>{label}</label>
      {children}
    </div>
  );
}

const inputStyle = {
  width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid var(--border)",
  background: "var(--input-bg)", color: "var(--text)", fontSize: 14, boxSizing: "border-box", outline: "none",
};

const btnPrimary = {
  padding: "10px 20px", borderRadius: 8, border: "none", background: "var(--accent)",
  color: "#fff", fontWeight: 700, fontSize: 14, cursor: "pointer", letterSpacing: 0.3,
};

const btnSecondary = {
  padding: "10px 20px", borderRadius: 8, border: "1px solid var(--border)",
  background: "transparent", color: "var(--text)", fontWeight: 600, fontSize: 14, cursor: "pointer",
};

// ─── Export / Import ───
function ExportImportBar({ invoices, deals, onImport }) {
  const handleExport = () => {
    const data = JSON.stringify({ invoices, deals, exportedAt: new Date().toISOString() }, null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `deal-command-backup-${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        if (parsed.invoices && parsed.deals) {
          onImport(parsed.invoices, parsed.deals);
        }
      } catch (e) { alert("Archivo inválido"); }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
      <button onClick={handleExport} style={{ ...btnSecondary, padding: "6px 12px", fontSize: 12 }}>📥 Exportar Backup</button>
      <label style={{ ...btnSecondary, padding: "6px 12px", fontSize: 12, display: "inline-flex", alignItems: "center", cursor: "pointer" }}>
        📤 Importar
        <input type="file" accept=".json" onChange={handleImport} style={{ display: "none" }} />
      </label>
    </div>
  );
}

// ─── MAIN APP ───
export default function App() {
  const [tab, setTab] = useState("dashboard");
  const [invoices, setInvoices] = useState(() => loadData(STORAGE_KEYS.invoices));
  const [deals, setDeals] = useState(() => loadData(STORAGE_KEYS.deals));

  // Filters
  const [filterYear, setFilterYear] = useState(new Date().getFullYear());
  const [filterMonth, setFilterMonth] = useState("all");
  const [filterCat, setFilterCat] = useState("all");

  // Modals
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [showDealModal, setShowDealModal] = useState(false);
  const [editInvoice, setEditInvoice] = useState(null);
  const [editDeal, setEditDeal] = useState(null);
  const [showDealDetail, setShowDealDetail] = useState(null);

  // Alerts
  const [alerts, setAlerts] = useState([]);

  // Persist on change
  useEffect(() => { saveData(STORAGE_KEYS.invoices, invoices); }, [invoices]);
  useEffect(() => { saveData(STORAGE_KEYS.deals, deals); }, [deals]);

  // Generate alerts
  useEffect(() => {
    const now = new Date();
    const a = [];
    deals.forEach(d => {
      if (d.stage === "Aprobado / Por Cerrar") {
        a.push({ type: "warning", text: `"${d.name}" está listo para cerrar`, dealId: d.id });
      }
      if (d.stage === "Due Diligence" && d.closingDate) {
        const diff = (new Date(d.closingDate) - now) / (1000 * 60 * 60 * 24);
        if (diff <= 7 && diff > 0) a.push({ type: "urgent", text: `"${d.name}" cierra en ${Math.ceil(diff)} días`, dealId: d.id });
        if (diff <= 0 && diff > -30) a.push({ type: "overdue", text: `"${d.name}" pasó la fecha de cierre`, dealId: d.id });
      }
      if (d.stage === "En Negociación") {
        const created = new Date(d.createdAt);
        const daysSince = (now - created) / (1000 * 60 * 60 * 24);
        if (daysSince > 30) a.push({ type: "stale", text: `"${d.name}" lleva ${Math.floor(daysSince)} días en negociación`, dealId: d.id });
      }
    });
    setAlerts(a);
  }, [deals]);

  // Filtered invoices
  const filtered = useMemo(() => {
    return invoices.filter(inv => {
      const d = new Date(inv.date);
      if (d.getFullYear() !== filterYear) return false;
      if (filterMonth !== "all" && d.getMonth() !== parseInt(filterMonth)) return false;
      if (filterCat !== "all" && inv.category !== filterCat) return false;
      return true;
    });
  }, [invoices, filterYear, filterMonth, filterCat]);

  const totalRevenue = useMemo(() => filtered.reduce((s, i) => s + i.amount, 0), [filtered]);
  const annualRevenue = useMemo(() => invoices.filter(i => new Date(i.date).getFullYear() === filterYear).reduce((s, i) => s + i.amount, 0), [invoices, filterYear]);
  const partnerShare = useMemo(() => calcPartnerShare(annualRevenue), [annualRevenue]);
  const tier = useMemo(() => getCurrentTier(annualRevenue), [annualRevenue]);

  const byCat = useMemo(() => {
    const map = {};
    CATEGORIES.forEach(c => map[c] = 0);
    filtered.forEach(i => { map[i.category] = (map[i.category] || 0) + i.amount; });
    return map;
  }, [filtered]);

  const monthly = useMemo(() => {
    const m = Array(12).fill(0);
    invoices.filter(i => new Date(i.date).getFullYear() === filterYear).forEach(i => { m[new Date(i.date).getMonth()] += i.amount; });
    return m;
  }, [invoices, filterYear]);

  const years = useMemo(() => {
    const s = new Set(invoices.map(i => new Date(i.date).getFullYear()));
    s.add(new Date().getFullYear());
    return [...s].sort();
  }, [invoices]);

  const pipeline = useMemo(() => {
    const map = {};
    DEAL_STAGES.forEach(s => map[s] = []);
    deals.forEach(d => { if (map[d.stage]) map[d.stage].push(d); });
    return map;
  }, [deals]);

  // Invoice CRUD
  const handleSaveInvoice = (data) => {
    if (editInvoice) {
      setInvoices(prev => prev.map(i => i.id === editInvoice.id ? { ...i, ...data } : i));
    } else {
      setInvoices(prev => [...prev, { id: generateId(), ...data, createdAt: new Date().toISOString() }]);
    }
    setShowInvoiceModal(false);
    setEditInvoice(null);
  };

  const handleDeleteInvoice = (id) => {
    if (window.confirm("¿Eliminar esta factura?")) {
      setInvoices(prev => prev.filter(i => i.id !== id));
    }
  };

  // Deal CRUD
  const handleSaveDeal = (data) => {
    if (editDeal) {
      setDeals(prev => prev.map(d => d.id === editDeal.id ? { ...d, ...data, updatedAt: new Date().toISOString() } : d));
    } else {
      setDeals(prev => [...prev, { id: generateId(), ...data, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }]);
    }
    setShowDealModal(false);
    setEditDeal(null);
  };

  const handleDeleteDeal = (id) => {
    if (window.confirm("¿Eliminar este deal?")) {
      setDeals(prev => prev.filter(d => d.id !== id));
      setShowDealDetail(null);
    }
  };

  const handleDealStageChange = (id, newStage) => {
    setDeals(prev => prev.map(d => d.id === id ? { ...d, stage: newStage, updatedAt: new Date().toISOString() } : d));
  };

  // Import handler
  const handleImport = (newInvoices, newDeals) => {
    if (window.confirm("Esto reemplazará todos los datos actuales. ¿Continuar?")) {
      setInvoices(newInvoices);
      setDeals(newDeals);
    }
  };

  return (
    <div style={{
      "--bg": "#0b0f1a",
      "--card": "#131927",
      "--card-hover": "#1a2236",
      "--border": "#1e293b",
      "--text": "#e2e8f0",
      "--text-dim": "#64748b",
      "--accent": "#0ea5e9",
      "--accent-dim": "rgba(14,165,233,0.12)",
      "--green": "#10b981",
      "--red": "#ef4444",
      "--yellow": "#f59e0b",
      "--input-bg": "#0f172a",
      minHeight: "100vh",
      background: "var(--bg)",
      color: "var(--text)",
      fontFamily: "'DM Sans', 'Segoe UI', system-ui, sans-serif",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Space+Mono:wght@700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: var(--bg); }
        ::-webkit-scrollbar-thumb { background: var(--border); border-radius: 3px; }
        input:focus, select:focus, textarea:focus { border-color: var(--accent) !important; box-shadow: 0 0 0 2px var(--accent-dim); }
        @media (max-width: 768px) {
          .nav-tabs { flex-wrap: wrap; }
          .nav-tabs button span.nav-label { display: none; }
          .grid-6 { grid-template-columns: repeat(3, 1fr) !important; }
          .grid-2 { grid-template-columns: 1fr !important; }
          .kpi-grid { grid-template-columns: repeat(2, 1fr) !important; }
        }
      `}</style>

      {/* Header */}
      <header style={{ padding: "16px 24px", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "space-between", background: "rgba(19,25,39,0.8)", backdropFilter: "blur(12px)", position: "sticky", top: 0, zIndex: 100, flexWrap: "wrap", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 36, height: 36, borderRadius: 10, background: "linear-gradient(135deg, #0ea5e9, #8b5cf6)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Space Mono', monospace", fontWeight: 700, fontSize: 16, color: "#fff" }}>D</div>
          <div>
            <h1 style={{ fontSize: 17, fontWeight: 700, letterSpacing: -0.3 }}>Deal Command</h1>
            <span style={{ fontSize: 11, color: "var(--text-dim)" }}>Facturación & CRM</span>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <ExportImportBar invoices={invoices} deals={deals} onImport={handleImport} />
          <nav className="nav-tabs" style={{ display: "flex", gap: 4 }}>
            {[
              { key: "dashboard", label: "Dashboard", icon: "📊" },
              { key: "invoices", label: "Facturación", icon: "💰" },
              { key: "crm", label: "CRM", icon: "🤝" },
              { key: "partner", label: "Mi Parte", icon: "👤" },
            ].map(t => (
              <button key={t.key} onClick={() => setTab(t.key)} style={{
                padding: "8px 14px", borderRadius: 8, border: "none", cursor: "pointer",
                background: tab === t.key ? "var(--accent-dim)" : "transparent",
                color: tab === t.key ? "var(--accent)" : "var(--text-dim)",
                fontWeight: tab === t.key ? 700 : 500, fontSize: 13, transition: "all 0.2s",
              }}>
                <span style={{ marginRight: 4 }}>{t.icon}</span><span className="nav-label">{t.label}</span>
              </button>
            ))}
          </nav>
        </div>
      </header>

      {/* Alerts Banner */}
      {alerts.length > 0 && tab !== "crm" && (
        <div style={{ padding: "8px 24px", background: "rgba(245,158,11,0.08)", borderBottom: "1px solid rgba(245,158,11,0.15)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, overflowX: "auto" }}>
            <span style={{ fontSize: 14 }}>⚠️</span>
            <span style={{ fontSize: 12, color: "var(--yellow)", fontWeight: 600 }}>{alerts.length} alerta{alerts.length > 1 ? "s" : ""}:</span>
            {alerts.slice(0, 3).map((a, i) => (
              <span key={i} onClick={() => { setTab("crm"); setShowDealDetail(deals.find(d => d.id === a.dealId)); }} style={{ fontSize: 12, color: "var(--text-dim)", cursor: "pointer", whiteSpace: "nowrap" }}>
                {a.text}{i < Math.min(alerts.length, 3) - 1 ? " · " : ""}
              </span>
            ))}
            {alerts.length > 3 && <span style={{ fontSize: 12, color: "var(--text-dim)" }}>+{alerts.length - 3} más</span>}
          </div>
        </div>
      )}

      <main style={{ padding: "20px 24px", maxWidth: 1280, margin: "0 auto" }}>

        {/* ═══════════ DASHBOARD ═══════════ */}
        {tab === "dashboard" && (
          <div>
            <div style={{ display: "flex", gap: 10, marginBottom: 20, flexWrap: "wrap", alignItems: "center" }}>
              <select value={filterYear} onChange={e => setFilterYear(parseInt(e.target.value))} style={{ ...inputStyle, width: "auto", minWidth: 90 }}>
                {years.map(y => <option key={y} value={y}>{y}</option>)}
              </select>
              <select value={filterMonth} onChange={e => setFilterMonth(e.target.value)} style={{ ...inputStyle, width: "auto", minWidth: 100 }}>
                <option value="all">Todo el año</option>
                {MONTHS.map((m, i) => <option key={i} value={i}>{m}</option>)}
              </select>
              <select value={filterCat} onChange={e => setFilterCat(e.target.value)} style={{ ...inputStyle, width: "auto", minWidth: 140 }}>
                <option value="all">Todas las categorías</option>
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            {/* KPI Cards */}
            <div className="kpi-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12, marginBottom: 24 }}>
              {[
                { label: "Facturación Filtrada", value: formatCurrency(totalRevenue), color: "var(--accent)" },
                { label: `Facturación Anual ${filterYear}`, value: formatCurrency(annualRevenue), color: "var(--green)" },
                { label: "Mi Participación Anual", value: formatCurrency(partnerShare), color: "#8b5cf6" },
                { label: "Tier Actual", value: `${tier.pct}%`, sub: tier.label, color: "var(--yellow)" },
                { label: "Deals Activos", value: deals.filter(d => !["Cerrado / Funded","Vencido / Lost"].includes(d.stage)).length, color: "var(--accent)" },
                { label: "Por Cerrar", value: pipeline["Aprobado / Por Cerrar"]?.length || 0, color: "#8b5cf6" },
              ].map((kpi, i) => (
                <div key={i} style={{ background: "var(--card)", borderRadius: 12, padding: "18px 16px", border: "1px solid var(--border)" }}>
                  <div style={{ fontSize: 11, color: "var(--text-dim)", fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 8 }}>{kpi.label}</div>
                  <div style={{ fontSize: 26, fontWeight: 700, color: kpi.color, fontFamily: "'Space Mono', monospace" }}>{kpi.value}</div>
                  {kpi.sub && <div style={{ fontSize: 11, color: "var(--text-dim)", marginTop: 2 }}>{kpi.sub}</div>}
                </div>
              ))}
            </div>

            {/* Charts Row */}
            <div className="grid-2" style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 16, marginBottom: 24 }}>
              <div style={{ background: "var(--card)", borderRadius: 12, padding: 20, border: "1px solid var(--border)" }}>
                <h3 style={{ fontSize: 13, fontWeight: 700, marginBottom: 16, color: "var(--text-dim)", textTransform: "uppercase", letterSpacing: 0.8 }}>Facturación Mensual {filterYear}</h3>
                <BarChart height={180} data={monthly.map((v, i) => ({ label: MONTHS[i], value: v, color: "var(--accent)" }))} />
              </div>
              <div style={{ background: "var(--card)", borderRadius: 12, padding: 20, border: "1px solid var(--border)", display: "flex", flexDirection: "column", alignItems: "center" }}>
                <h3 style={{ fontSize: 13, fontWeight: 700, marginBottom: 16, color: "var(--text-dim)", textTransform: "uppercase", letterSpacing: 0.8, alignSelf: "flex-start" }}>Por Categoría</h3>
                <DonutChart segments={CATEGORIES.map(c => ({ value: byCat[c] || 0, color: CAT_COLORS[c] }))} />
                <div style={{ marginTop: 12, display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
                  {CATEGORIES.map(c => byCat[c] > 0 && (
                    <span key={c} style={{ fontSize: 10, color: "var(--text-dim)", display: "flex", alignItems: "center", gap: 4 }}>
                      <span style={{ width: 8, height: 8, borderRadius: 2, background: CAT_COLORS[c], display: "inline-block" }} />
                      {c}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Pipeline Mini */}
            <div style={{ background: "var(--card)", borderRadius: 12, padding: 20, border: "1px solid var(--border)" }}>
              <h3 style={{ fontSize: 13, fontWeight: 700, marginBottom: 16, color: "var(--text-dim)", textTransform: "uppercase", letterSpacing: 0.8 }}>Pipeline de Deals</h3>
              <div className="grid-6" style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 8 }}>
                {DEAL_STAGES.map(s => (
                  <div key={s} style={{ textAlign: "center" }}>
                    <div style={{ fontSize: 28, fontWeight: 700, color: STAGE_COLORS[s], fontFamily: "'Space Mono', monospace" }}>{pipeline[s]?.length || 0}</div>
                    <div style={{ fontSize: 10, color: "var(--text-dim)", lineHeight: 1.3 }}>{s}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ═══════════ INVOICES ═══════════ */}
        {tab === "invoices" && (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 10 }}>
              <h2 style={{ fontSize: 20, fontWeight: 700 }}>Facturación</h2>
              <button onClick={() => { setEditInvoice(null); setShowInvoiceModal(true); }} style={btnPrimary}>+ Nueva Factura</button>
            </div>

            <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap" }}>
              <select value={filterYear} onChange={e => setFilterYear(parseInt(e.target.value))} style={{ ...inputStyle, width: "auto" }}>
                {years.map(y => <option key={y} value={y}>{y}</option>)}
              </select>
              <select value={filterMonth} onChange={e => setFilterMonth(e.target.value)} style={{ ...inputStyle, width: "auto" }}>
                <option value="all">Todos los meses</option>
                {MONTHS.map((m, i) => <option key={i} value={i}>{m}</option>)}
              </select>
              <select value={filterCat} onChange={e => setFilterCat(e.target.value)} style={{ ...inputStyle, width: "auto" }}>
                <option value="all">Todas</option>
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <div style={{ marginLeft: "auto", fontSize: 14, color: "var(--accent)", fontWeight: 700, fontFamily: "'Space Mono', monospace", alignSelf: "center" }}>
                Total: {formatCurrency(totalRevenue)}
              </div>
            </div>

            <div style={{ background: "var(--card)", borderRadius: 12, border: "1px solid var(--border)", overflow: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 600 }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--border)" }}>
                    {["Fecha", "Descripción", "Categoría", "Monto", ""].map(h => (
                      <th key={h} style={{ padding: "12px 14px", fontSize: 11, fontWeight: 700, color: "var(--text-dim)", textAlign: "left", textTransform: "uppercase", letterSpacing: 0.8 }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr><td colSpan={5} style={{ padding: 40, textAlign: "center", color: "var(--text-dim)", fontSize: 14 }}>No hay facturas para este período. ¡Agregá una!</td></tr>
                  ) : (
                    filtered.sort((a, b) => new Date(b.date) - new Date(a.date)).map(inv => (
                      <tr key={inv.id} style={{ borderBottom: "1px solid var(--border)", transition: "background 0.15s" }} onMouseEnter={e => e.currentTarget.style.background = "var(--card-hover)"} onMouseLeave={e => e.currentTarget.style.background = ""}>
                        <td style={{ padding: "10px 14px", fontSize: 13 }}>{formatDate(inv.date)}</td>
                        <td style={{ padding: "10px 14px", fontSize: 13, maxWidth: 240, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{inv.description}</td>
                        <td style={{ padding: "10px 14px" }}>
                          <span style={{ fontSize: 11, padding: "3px 8px", borderRadius: 6, background: `${CAT_COLORS[inv.category]}18`, color: CAT_COLORS[inv.category], fontWeight: 600 }}>{inv.category}</span>
                        </td>
                        <td style={{ padding: "10px 14px", fontSize: 14, fontWeight: 700, fontFamily: "'Space Mono', monospace", color: "var(--green)" }}>{formatCurrency(inv.amount)}</td>
                        <td style={{ padding: "10px 14px", textAlign: "right" }}>
                          <button onClick={() => { setEditInvoice(inv); setShowInvoiceModal(true); }} style={{ background: "none", border: "none", color: "var(--text-dim)", cursor: "pointer", fontSize: 13, marginRight: 8 }}>✏️</button>
                          <button onClick={() => handleDeleteInvoice(inv.id)} style={{ background: "none", border: "none", color: "var(--red)", cursor: "pointer", fontSize: 13 }}>🗑</button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <Modal open={showInvoiceModal} onClose={() => { setShowInvoiceModal(false); setEditInvoice(null); }} title={editInvoice ? "Editar Factura" : "Nueva Factura"}>
              <InvoiceForm initial={editInvoice} onSave={handleSaveInvoice} onCancel={() => { setShowInvoiceModal(false); setEditInvoice(null); }} />
            </Modal>
          </div>
        )}

        {/* ═══════════ CRM ═══════════ */}
        {tab === "crm" && (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 10 }}>
              <h2 style={{ fontSize: 20, fontWeight: 700 }}>Pipeline de Deals</h2>
              <button onClick={() => { setEditDeal(null); setShowDealModal(true); }} style={btnPrimary}>+ Nuevo Deal</button>
            </div>

            {alerts.length > 0 && (
              <div style={{ marginBottom: 16, display: "flex", flexDirection: "column", gap: 6 }}>
                {alerts.map((a, i) => (
                  <div key={i} onClick={() => setShowDealDetail(deals.find(d => d.id === a.dealId))} style={{
                    padding: "10px 14px", borderRadius: 8, cursor: "pointer",
                    background: a.type === "urgent" || a.type === "overdue" ? "rgba(239,68,68,0.1)" : "rgba(245,158,11,0.08)",
                    border: `1px solid ${a.type === "urgent" || a.type === "overdue" ? "rgba(239,68,68,0.2)" : "rgba(245,158,11,0.15)"}`,
                    display: "flex", alignItems: "center", gap: 8,
                  }}>
                    <span>{a.type === "urgent" || a.type === "overdue" ? "🔴" : "🟡"}</span>
                    <span style={{ fontSize: 13, color: "var(--text)" }}>{a.text}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Kanban */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 10, overflowX: "auto", minWidth: 0 }}>
              {DEAL_STAGES.map(stage => (
                <div key={stage} style={{ background: "var(--card)", borderRadius: 12, border: "1px solid var(--border)", minHeight: 300, minWidth: 160 }}>
                  <div style={{ padding: "12px 12px 8px", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ width: 8, height: 8, borderRadius: "50%", background: STAGE_COLORS[stage], flexShrink: 0 }} />
                    <span style={{ fontSize: 11, fontWeight: 700, color: "var(--text-dim)", textTransform: "uppercase", letterSpacing: 0.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{stage.split(" / ")[0]}</span>
                    <span style={{ marginLeft: "auto", fontSize: 11, fontWeight: 700, color: STAGE_COLORS[stage], flexShrink: 0 }}>{pipeline[stage]?.length || 0}</span>
                  </div>
                  <div style={{ padding: 8, display: "flex", flexDirection: "column", gap: 6 }}>
                    {(pipeline[stage] || []).map(deal => (
                      <div key={deal.id} onClick={() => setShowDealDetail(deal)} style={{
                        background: "var(--card-hover)", borderRadius: 8, padding: "10px 10px", cursor: "pointer",
                        border: "1px solid var(--border)", transition: "all 0.15s",
                      }}>
                        <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4, lineHeight: 1.3 }}>{deal.name}</div>
                        {deal.amount > 0 && <div style={{ fontSize: 11, color: "var(--green)", fontFamily: "'Space Mono', monospace", fontWeight: 600 }}>{formatCurrency(deal.amount)}</div>}
                        {deal.contact && <div style={{ fontSize: 10, color: "var(--text-dim)", marginTop: 3 }}>{deal.contact}</div>}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <Modal open={showDealModal} onClose={() => { setShowDealModal(false); setEditDeal(null); }} title={editDeal ? "Editar Deal" : "Nuevo Deal"}>
              <DealForm initial={editDeal} onSave={handleSaveDeal} onCancel={() => { setShowDealModal(false); setEditDeal(null); }} />
            </Modal>

            <Modal open={!!showDealDetail} onClose={() => setShowDealDetail(null)} title="Detalle del Deal">
              {showDealDetail && (
                <div>
                  <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 12 }}>{showDealDetail.name}</h2>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 16 }}>
                    <div>
                      <span style={{ fontSize: 11, color: "var(--text-dim)" }}>Estado</span>
                      <div style={{ marginTop: 4 }}>
                        <select value={showDealDetail.stage} onChange={e => { handleDealStageChange(showDealDetail.id, e.target.value); setShowDealDetail({...showDealDetail, stage: e.target.value}); }} style={{ ...inputStyle }}>
                          {DEAL_STAGES.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </div>
                    </div>
                    <div>
                      <span style={{ fontSize: 11, color: "var(--text-dim)" }}>Monto</span>
                      <div style={{ fontSize: 22, fontWeight: 700, color: "var(--green)", fontFamily: "'Space Mono', monospace", marginTop: 4 }}>{formatCurrency(showDealDetail.amount || 0)}</div>
                    </div>
                  </div>
                  {showDealDetail.contact && <div style={{ marginBottom: 8 }}><span style={{ fontSize: 11, color: "var(--text-dim)" }}>Contacto:</span> <span style={{ fontSize: 13 }}>{showDealDetail.contact}</span></div>}
                  {showDealDetail.property && <div style={{ marginBottom: 8 }}><span style={{ fontSize: 11, color: "var(--text-dim)" }}>Propiedad:</span> <span style={{ fontSize: 13 }}>{showDealDetail.property}</span></div>}
                  {showDealDetail.closingDate && <div style={{ marginBottom: 8 }}><span style={{ fontSize: 11, color: "var(--text-dim)" }}>Fecha cierre:</span> <span style={{ fontSize: 13 }}>{formatDate(showDealDetail.closingDate)}</span></div>}
                  {showDealDetail.loanAmount > 0 && <div style={{ marginBottom: 8 }}><span style={{ fontSize: 11, color: "var(--text-dim)" }}>Loan Amount:</span> <span style={{ fontSize: 13, fontFamily: "'Space Mono', monospace" }}>{formatCurrency(showDealDetail.loanAmount)}</span></div>}
                  {showDealDetail.notes && <div style={{ marginBottom: 16 }}><span style={{ fontSize: 11, color: "var(--text-dim)" }}>Notas:</span><p style={{ fontSize: 13, marginTop: 4, lineHeight: 1.5, color: "var(--text-dim)" }}>{showDealDetail.notes}</p></div>}
                  <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
                    <button onClick={() => { setEditDeal(showDealDetail); setShowDealDetail(null); setShowDealModal(true); }} style={btnPrimary}>Editar</button>
                    <button onClick={() => handleDeleteDeal(showDealDetail.id)} style={{ ...btnSecondary, color: "var(--red)", borderColor: "var(--red)" }}>Eliminar</button>
                  </div>
                </div>
              )}
            </Modal>
          </div>
        )}

        {/* ═══════════ PARTNER ═══════════ */}
        {tab === "partner" && (
          <div>
            <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 20 }}>Mi Participación — {filterYear}</h2>
            <div style={{ display: "flex", gap: 10, marginBottom: 20 }}>
              <select value={filterYear} onChange={e => setFilterYear(parseInt(e.target.value))} style={{ ...inputStyle, width: "auto" }}>
                {years.map(y => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>

            <div style={{ background: "var(--card)", borderRadius: 12, padding: 24, border: "1px solid var(--border)", marginBottom: 20 }}>
              <h3 style={{ fontSize: 13, fontWeight: 700, color: "var(--text-dim)", textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 16 }}>Esquema Escalonado</h3>
              <div style={{ display: "flex", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
                {[
                  { range: "$0 – $100K", pct: "10%", active: annualRevenue <= 100000 },
                  { range: "$100K – $200K", pct: "15%", active: annualRevenue > 100000 && annualRevenue <= 200000 },
                  { range: "$200K+", pct: "20%", active: annualRevenue > 200000 },
                ].map((t, i) => (
                  <div key={i} style={{
                    flex: 1, minWidth: 140, padding: "16px 14px", borderRadius: 10,
                    background: t.active ? "var(--accent-dim)" : "var(--card-hover)",
                    border: `2px solid ${t.active ? "var(--accent)" : "var(--border)"}`,
                    textAlign: "center",
                  }}>
                    <div style={{ fontSize: 28, fontWeight: 700, color: t.active ? "var(--accent)" : "var(--text-dim)", fontFamily: "'Space Mono', monospace" }}>{t.pct}</div>
                    <div style={{ fontSize: 11, color: "var(--text-dim)", marginTop: 4 }}>{t.range}</div>
                  </div>
                ))}
              </div>

              <div style={{ marginBottom: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                  <span style={{ fontSize: 12, color: "var(--text-dim)" }}>Facturación anual</span>
                  <span style={{ fontSize: 14, fontWeight: 700, fontFamily: "'Space Mono', monospace", color: "var(--accent)" }}>{formatCurrency(annualRevenue)}</span>
                </div>
                <div style={{ height: 8, borderRadius: 4, background: "var(--card-hover)", overflow: "hidden" }}>
                  <div style={{
                    height: "100%", borderRadius: 4,
                    width: `${Math.min((annualRevenue / 300000) * 100, 100)}%`,
                    background: "linear-gradient(90deg, #0ea5e9, #8b5cf6)",
                    transition: "width 0.5s ease",
                  }} />
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4 }}>
                  {["$0","$100K","$200K","$300K"].map(l => <span key={l} style={{ fontSize: 10, color: "var(--text-dim)" }}>{l}</span>)}
                </div>
              </div>

              {tier.next && (
                <div style={{ fontSize: 12, color: "var(--text-dim)", marginTop: 8 }}>
                  Faltan <strong style={{ color: "var(--accent)" }}>{formatCurrency(tier.next - annualRevenue)}</strong> para pasar al siguiente tier ({tier.pct + 5}%)
                </div>
              )}
            </div>

            <div className="grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
              <div style={{ background: "var(--card)", borderRadius: 12, padding: 24, border: "1px solid var(--border)" }}>
                <h3 style={{ fontSize: 13, fontWeight: 700, color: "var(--text-dim)", textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 16 }}>Cálculo Detallado</h3>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <tbody>
                    <tr style={{ borderBottom: "1px solid var(--border)" }}>
                      <td style={{ padding: "8px 0", fontSize: 13, color: "var(--text-dim)" }}>Primeros $100K al 10%</td>
                      <td style={{ padding: "8px 0", fontSize: 14, fontWeight: 700, textAlign: "right", fontFamily: "'Space Mono', monospace" }}>{formatCurrency(Math.min(annualRevenue, 100000) * 0.10)}</td>
                    </tr>
                    <tr style={{ borderBottom: "1px solid var(--border)" }}>
                      <td style={{ padding: "8px 0", fontSize: 13, color: "var(--text-dim)" }}>$100K–$200K al 15%</td>
                      <td style={{ padding: "8px 0", fontSize: 14, fontWeight: 700, textAlign: "right", fontFamily: "'Space Mono', monospace" }}>{formatCurrency(Math.max(0, Math.min(annualRevenue - 100000, 100000)) * 0.15)}</td>
                    </tr>
                    <tr style={{ borderBottom: "1px solid var(--border)" }}>
                      <td style={{ padding: "8px 0", fontSize: 13, color: "var(--text-dim)" }}>Excedente $200K al 20%</td>
                      <td style={{ padding: "8px 0", fontSize: 14, fontWeight: 700, textAlign: "right", fontFamily: "'Space Mono', monospace" }}>{formatCurrency(Math.max(0, annualRevenue - 200000) * 0.20)}</td>
                    </tr>
                    <tr>
                      <td style={{ padding: "12px 0", fontSize: 15, fontWeight: 700 }}>Total a retirar</td>
                      <td style={{ padding: "12px 0", fontSize: 22, fontWeight: 700, textAlign: "right", fontFamily: "'Space Mono', monospace", color: "var(--green)" }}>{formatCurrency(partnerShare)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div style={{ background: "var(--card)", borderRadius: 12, padding: 24, border: "1px solid var(--border)" }}>
                <h3 style={{ fontSize: 13, fontWeight: 700, color: "var(--text-dim)", textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 16 }}>Mi Parte por Categoría</h3>
                {CATEGORIES.map(cat => {
                  const catTotal = invoices.filter(i => new Date(i.date).getFullYear() === filterYear && i.category === cat).reduce((s, i) => s + i.amount, 0);
                  if (catTotal === 0) return null;
                  const catShare = annualRevenue > 0 ? (catTotal / annualRevenue) * partnerShare : 0;
                  return (
                    <div key={cat} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 0", borderBottom: "1px solid var(--border)" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ width: 8, height: 8, borderRadius: 2, background: CAT_COLORS[cat] }} />
                        <span style={{ fontSize: 12 }}>{cat}</span>
                      </div>
                      <span style={{ fontSize: 13, fontWeight: 700, fontFamily: "'Space Mono', monospace" }}>{formatCurrency(catShare)}</span>
                    </div>
                  );
                })}
                {CATEGORIES.every(cat => invoices.filter(i => new Date(i.date).getFullYear() === filterYear && i.category === cat).reduce((s, i) => s + i.amount, 0) === 0) && (
                  <p style={{ fontSize: 13, color: "var(--text-dim)", textAlign: "center", padding: 20 }}>Cargá facturas para ver el desglose</p>
                )}
              </div>
            </div>

            <div style={{ background: "var(--card)", borderRadius: 12, padding: 24, border: "1px solid var(--border)", marginTop: 16 }}>
              <h3 style={{ fontSize: 13, fontWeight: 700, color: "var(--text-dim)", textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 16 }}>Evolución Mensual — Mi Parte</h3>
              {(() => {
                let cumulative = 0;
                const monthlyPartner = monthly.map((m) => {
                  const prevCum = cumulative;
                  cumulative += m;
                  const shareNow = calcPartnerShare(cumulative);
                  const sharePrev = calcPartnerShare(prevCum);
                  return { revenue: m, shareThisMonth: shareNow - sharePrev, cumShare: shareNow };
                });
                return (
                  <BarChart height={160} data={monthlyPartner.map((mp, i) => ({ label: MONTHS[i], value: mp.shareThisMonth, color: "#8b5cf6" }))} />
                );
              })()}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

// ─── Invoice Form ───
function InvoiceForm({ initial, onSave, onCancel }) {
  const [date, setDate] = useState(initial?.date || new Date().toISOString().split("T")[0]);
  const [description, setDescription] = useState(initial?.description || "");
  const [category, setCategory] = useState(initial?.category || CATEGORIES[0]);
  const [amount, setAmount] = useState(initial?.amount || "");

  return (
    <div>
      <Field label="Fecha"><input type="date" value={date} onChange={e => setDate(e.target.value)} style={inputStyle} /></Field>
      <Field label="Descripción"><input value={description} onChange={e => setDescription(e.target.value)} placeholder="Descripción de la factura" style={inputStyle} /></Field>
      <Field label="Categoría">
        <select value={category} onChange={e => setCategory(e.target.value)} style={inputStyle}>
          {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </Field>
      <Field label="Monto (USD)"><input type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0" style={inputStyle} /></Field>
      <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
        <button onClick={() => { if (amount > 0 && date) onSave({ date, description, category, amount: parseFloat(amount) }); }} style={btnPrimary}>Guardar</button>
        <button onClick={onCancel} style={btnSecondary}>Cancelar</button>
      </div>
    </div>
  );
}

// ─── Deal Form ───
function DealForm({ initial, onSave, onCancel }) {
  const [name, setName] = useState(initial?.name || "");
  const [stage, setStage] = useState(initial?.stage || DEAL_STAGES[0]);
  const [amount, setAmount] = useState(initial?.amount || "");
  const [loanAmount, setLoanAmount] = useState(initial?.loanAmount || "");
  const [contact, setContact] = useState(initial?.contact || "");
  const [property, setProperty] = useState(initial?.property || "");
  const [closingDate, setClosingDate] = useState(initial?.closingDate || "");
  const [notes, setNotes] = useState(initial?.notes || "");

  return (
    <div>
      <Field label="Nombre del Deal"><input value={name} onChange={e => setName(e.target.value)} placeholder="Ej: Préstamo 123 Main St" style={inputStyle} /></Field>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <Field label="Estado">
          <select value={stage} onChange={e => setStage(e.target.value)} style={inputStyle}>
            {DEAL_STAGES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="Fee / Ingreso Esperado (USD)"><input type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0" style={inputStyle} /></Field>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <Field label="Loan Amount (USD)"><input type="number" value={loanAmount} onChange={e => setLoanAmount(e.target.value)} placeholder="0" style={inputStyle} /></Field>
        <Field label="Fecha de Cierre"><input type="date" value={closingDate} onChange={e => setClosingDate(e.target.value)} style={inputStyle} /></Field>
      </div>
      <Field label="Contacto"><input value={contact} onChange={e => setContact(e.target.value)} placeholder="Nombre del borrower/broker" style={inputStyle} /></Field>
      <Field label="Propiedad"><input value={property} onChange={e => setProperty(e.target.value)} placeholder="Dirección de la propiedad" style={inputStyle} /></Field>
      <Field label="Notas"><textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3} placeholder="Notas adicionales..." style={{ ...inputStyle, resize: "vertical" }} /></Field>
      <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
        <button onClick={() => { if (name) onSave({ name, stage, amount: parseFloat(amount) || 0, loanAmount: parseFloat(loanAmount) || 0, contact, property, closingDate, notes }); }} style={btnPrimary}>Guardar</button>
        <button onClick={onCancel} style={btnSecondary}>Cancelar</button>
      </div>
    </div>
  );
}
