import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";

const INITIAL_CATEGORIES = [
  { id: "planning", label: "Planning", emoji: "\u{1F4A1}" },
  { id: "creation", label: "Creation", emoji: "\u{1F4DD}" },
  { id: "engagement", label: "Engagement", emoji: "\u{1F4AC}" },
];

const INITIAL_ACTIONS = [
  { key: "inspo", label: "Content saved as inspo", rate: 5, category: "planning", batch: true },
  { key: "brainstormed", label: "Content pieces brainstormed", rate: 20, category: "planning", batch: true },
  { key: "memos", label: "Midweek memo sent", rate: 1000, category: "creation", batch: false },
  { key: "stories", label: "IG story posted", rate: 200, category: "creation", batch: false },
  { key: "carousels", label: "IG carousel posted", rate: 600, category: "creation", batch: false },
  { key: "reels", label: "IG reel posted", rate: 1000, category: "creation", batch: false },
  { key: "salesEmails", label: "Sales email / DM sent", rate: 1400, category: "creation", batch: false },
  { key: "likes", label: "IG likes", rate: 4, category: "engagement", batch: true },
  { key: "comments", label: "IG comments", rate: 10, category: "engagement", batch: true },
  { key: "saves", label: "IG saves", rate: 20, category: "engagement", batch: true },
  { key: "shares", label: "IG shares", rate: 30, category: "engagement", batch: true },
  { key: "emailReplies", label: "Email replies", rate: 50, category: "engagement", batch: true },
  { key: "sales", label: "Sale made", rate: 4000, category: "engagement", batch: false },
];

const CAT_COLORS = ["#6BEAF5", "#89D703", "#c5a832", "#e07be0", "#ff8c5a", "#5ae0b0"];
const getCatColor = (cats, catId) => {
  const idx = cats.findIndex(c => c.id === catId);
  return CAT_COLORS[idx % CAT_COLORS.length];
};

// localStorage helpers
const load = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch { return fallback; }
};
const save = (key, val) => {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
};

const SimoleonIcon = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
    <circle cx="16" cy="16" r="14" fill="#c5a832" stroke="#a08520" strokeWidth="2" />
    <circle cx="16" cy="16" r="10.5" fill="none" stroke="#ddc44a" strokeWidth="1.5" />
    <text x="16" y="21.5" textAnchor="middle" fill="#fff" fontSize="15" fontWeight="700" fontFamily="sans-serif">{"\u00A7"}</text>
  </svg>
);

const PlumbobIcon = ({ size = 24 }) => (
  <svg width={size} height={size * 1.3} viewBox="0 0 24 32" fill="none">
    <defs>
      <linearGradient id="plumbob" x1="12" y1="0" x2="12" y2="32" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#a8f050" />
        <stop offset="50%" stopColor="#89D703" />
        <stop offset="100%" stopColor="#5a9a00" />
      </linearGradient>
    </defs>
    <polygon points="12,0 24,16 12,32 0,16" fill="url(#plumbob)" stroke="#4a8800" strokeWidth="0.8" />
    <polygon points="12,0 24,16 12,16" fill="rgba(255,255,255,0.2)" />
  </svg>
);

const AnimatedNumber = ({ value, large = false }) => {
  const [display, setDisplay] = useState(value);
  const [anim, setAnim] = useState(false);
  const prev = useRef(value);
  useEffect(() => {
    if (value !== prev.current) {
      setAnim(true);
      const s = prev.current, e = value, t0 = Date.now();
      const tick = () => {
        const p = Math.min((Date.now() - t0) / 400, 1);
        setDisplay(Math.round(s + (e - s) * (1 - Math.pow(1 - p, 3))));
        if (p < 1) requestAnimationFrame(tick);
        else { setAnim(false); prev.current = e; }
      };
      requestAnimationFrame(tick);
    }
  }, [value]);
  return (
    <span style={{
      display: "inline-block", transition: "transform 0.2s",
      transform: anim ? "scale(1.06)" : "scale(1)",
      fontSize: large ? 52 : 26, fontWeight: 800,
      color: large ? "#fff" : "#89D703", fontFamily: "sans-serif", letterSpacing: -1,
      textShadow: large ? "0 2px 10px rgba(0,0,0,0.4), 0 0 30px rgba(107,234,245,0.2)" : "0 0 6px rgba(137,215,3,0.3)"
    }}>{display.toLocaleString()}</span>
  );
};

const getWeekKey = (d) => {
  const dt = new Date(d);
  const day = dt.getDay();
  const mon = new Date(dt);
  mon.setDate(dt.getDate() - ((day + 6) % 7));
  return mon.toISOString().split("T")[0];
};
const getWeekLabel = (k) => new Date(k + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
const formatTime = (d) => {
  const diff = Date.now() - new Date(d);
  if (diff < 60000) return "just now";
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  if (diff < 172800000) return "yesterday";
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

export default function SimoleonDashboard() {
  const [categories, setCategories] = useState(() => load("sim_categories", INITIAL_CATEGORIES));
  const [actions, setActions] = useState(() => load("sim_actions", INITIAL_ACTIONS));
  const [entries, setEntries] = useState(() => load("sim_entries", []));
  const [selectedKey, setSelectedKey] = useState("inspo");
  const [qty, setQty] = useState(1);
  const [showRates, setShowRates] = useState(false);
  const [target, setTarget] = useState(() => load("sim_target", 10000));
  const [targetLabel, setTargetLabel] = useState(() => load("sim_targetLabel", ""));
  const [editingTarget, setEditingTarget] = useState(false);
  const [tempLabel, setTempLabel] = useState("");
  const [tempTarget, setTempTarget] = useState(10000);
  const [flashId, setFlashId] = useState(null);
  const [newActionLabel, setNewActionLabel] = useState("");
  const [newActionRate, setNewActionRate] = useState("");
  const [newActionCat, setNewActionCat] = useState("planning");
  const [newActionBatch, setNewActionBatch] = useState(false);
  const [newCatLabel, setNewCatLabel] = useState("");
  const [newCatEmoji, setNewCatEmoji] = useState("");
  const [creationName, setCreationName] = useState("");
  const [spent, setSpent] = useState(() => load("sim_spent", 0));
  const [spendAmount, setSpendAmount] = useState("");
  const [spendFlash, setSpendFlash] = useState(false);
  const [dragItem, setDragItem] = useState(null);
  const [dragOverItem, setDragOverItem] = useState(null);

  // Persist to localStorage on changes
  useEffect(() => save("sim_categories", categories), [categories]);
  useEffect(() => save("sim_actions", actions), [actions]);
  useEffect(() => save("sim_entries", entries), [entries]);
  useEffect(() => save("sim_target", target), [target]);
  useEffect(() => save("sim_targetLabel", targetLabel), [targetLabel]);
  useEffect(() => save("sim_spent", spent), [spent]);

  const selected = actions.find(a => a.key === selectedKey) || actions[0];
  const isBatch = selected?.batch;
  const lifetimeSimoleons = entries.reduce((s, e) => s + e.simoleons, 0);
  const spendableSimoleons = lifetimeSimoleons - spent;
  const progressPct = target > 0 ? Math.min((spendableSimoleons / target) * 100, 100) : 0;
  const thisWeekKey = getWeekKey(new Date().toISOString());
  const thisWeekTotal = entries.filter(e => getWeekKey(e.date) === thisWeekKey).reduce((s, e) => s + e.simoleons, 0);

  const weeklyCreation = useMemo(() => {
    const w = {};
    entries.filter(e => e.category === "planning" || e.category === "creation").forEach(e => {
      const k = getWeekKey(e.date);
      w[k] = (w[k] || 0) + e.simoleons;
    });
    return Object.keys(w).sort().map(k => ({ week: getWeekLabel(k), simoleons: w[k] }));
  }, [entries]);

  const weeklyEngagement = useMemo(() => {
    const w = {};
    entries.filter(e => e.category === "engagement").forEach(e => {
      const k = getWeekKey(e.date);
      w[k] = (w[k] || 0) + e.simoleons;
    });
    return Object.keys(w).sort().map(k => ({ week: getWeekLabel(k), simoleons: w[k] }));
  }, [entries]);

  const isCreation = selected?.category === "creation";

  const handleLog = () => {
    const q = isBatch ? Math.max(1, qty) : 1;
    const id = Date.now() + Math.random();
    const entry = {
      id, key: selected.key, label: selected.label, category: selected.category,
      qty: q, rate: selected.rate, simoleons: q * selected.rate, date: new Date().toISOString(),
      ...(isCreation && creationName.trim() ? { name: creationName.trim(), engagementLogged: false } : {})
    };
    setEntries(prev => [entry, ...prev]);
    setQty(1);
    setCreationName("");
    setFlashId(id);
    setTimeout(() => setFlashId(null), 600);
  };

  // Creation entries due for engagement check (stories: 24h, everything else: 7 days)
  const ONE_DAY = 24 * 60 * 60 * 1000;
  const SEVEN_DAYS = 7 * ONE_DAY;
  const engagementDue = useMemo(() => {
    const now = Date.now();
    return entries.filter(e => {
      if (e.category !== "creation" || !e.name || e.engagementLogged) return false;
      const age = now - new Date(e.date).getTime();
      const threshold = e.key === "stories" ? ONE_DAY : SEVEN_DAYS;
      return age >= threshold;
    });
  }, [entries]);

  const markEngagementLogged = (entryId) => {
    setEntries(prev => prev.map(e => e.id === entryId ? { ...e, engagementLogged: true } : e));
  };

  const handleSpend = () => {
    const amt = parseInt(spendAmount) || 0;
    if (amt <= 0) return;
    setSpent(prev => prev + amt);
    setSpendAmount("");
    setSpendFlash(true);
    setTimeout(() => setSpendFlash(false), 600);
  };

  const handleResetLifetime = () => {
    if (confirm("Reset lifetime simoleons? This will clear all entries and spending. This cannot be undone.")) {
      setEntries([]);
      setSpent(0);
    }
  };

  const addAction = () => {
    if (!newActionLabel.trim() || !newActionRate) return;
    const key = "custom_" + Date.now();
    setActions(prev => [...prev, { key, label: newActionLabel.trim(), rate: parseInt(newActionRate) || 0, category: newActionCat, batch: newActionBatch }]);
    setNewActionLabel(""); setNewActionRate(""); setNewActionBatch(false);
  };

  const removeAction = (key) => setActions(prev => prev.filter(a => a.key !== key));
  const updateRate = (key, r) => setActions(prev => prev.map(a => a.key === key ? { ...a, rate: r } : a));

  const addCategory = () => {
    if (!newCatLabel.trim()) return;
    const id = "cat_" + Date.now();
    setCategories(prev => [...prev, { id, label: newCatLabel.trim(), emoji: newCatEmoji || "\u{1F4CC}" }]);
    setNewCatLabel(""); setNewCatEmoji("");
  };

  const removeCategory = (id) => {
    setCategories(prev => prev.filter(c => c.id !== id));
    setActions(prev => prev.filter(a => a.category !== id));
  };

  const handleDragEnd = (cat) => {
    if (dragItem === null || dragOverItem === null || dragItem === dragOverItem) { setDragItem(null); setDragOverItem(null); return; }
    const catActions = actions.filter(a => a.category === cat);
    const moved = [...catActions];
    const [item] = moved.splice(dragItem, 1);
    moved.splice(dragOverItem, 0, item);
    const ordered = [];
    let ci = 0;
    actions.forEach(a => { if (a.category === cat) { ordered.push(moved[ci++]); } else { ordered.push(a); } });
    setActions(ordered);
    setDragItem(null); setDragOverItem(null);
  };

  const startEditTarget = () => { setTempLabel(targetLabel); setTempTarget(target); setEditingTarget(true); };
  const saveTarget = () => { setTargetLabel(tempLabel); setTarget(Math.max(0, tempTarget)); setEditingTarget(false); };

  const panelStyle = { background: "linear-gradient(180deg, rgba(79,102,152,0.7) 0%, rgba(16,58,122,0.6) 100%)", backdropFilter: "blur(10px)", borderRadius: 12, padding: "20px 22px", marginBottom: 16, border: "1px solid rgba(107,234,245,0.15)", boxShadow: "0 2px 12px rgba(0,0,0,0.15), inset 0 1px 0 rgba(255,255,255,0.1)" };
  const sectionTitle = { fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1.5, color: "#6BEAF5", marginBottom: 14, display: "flex", alignItems: "center", gap: 8, textShadow: "0 0 8px rgba(107,234,245,0.3)" };
  const pill = (active, color) => ({ padding: "7px 14px", borderRadius: 20, fontSize: 12, fontWeight: 600, cursor: "pointer", border: active ? `2px solid ${color}` : "1px solid rgba(255,255,255,0.15)", background: active ? "rgba(255,255,255,0.15)" : "rgba(255,255,255,0.05)", color: active ? "#fff" : "rgba(255,255,255,0.6)", transition: "all 0.15s", fontFamily: "inherit" });
  const inputDark = { border: "1px solid rgba(255,255,255,0.15)", borderRadius: 6, padding: "6px 10px", fontSize: 12, color: "#fff", background: "rgba(0,0,0,0.2)", fontFamily: "inherit" };
  const btnSmall = { background: "linear-gradient(180deg, #6BEAF5 0%, #4F6698 100%)", color: "#fff", border: "1px solid #103A7A", borderRadius: 6, padding: "6px 14px", fontSize: 11, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", textShadow: "0 1px 2px rgba(0,0,0,0.2)" };

  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(170deg, #85A8E4 0%, #4F6698 40%, #103A7A 100%)", fontFamily: "'Segoe UI', 'Inter', -apple-system, sans-serif", color: "#fff" }}>
      <div style={{ maxWidth: 620, margin: "0 auto", padding: "28px 16px 60px" }}>

        <div style={{ textAlign: "center", marginBottom: 24 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }}>
            <PlumbobIcon size={18} />
            <h1 style={{ fontSize: 20, fontWeight: 800, margin: 0, letterSpacing: 1.5, textTransform: "uppercase", textShadow: "0 2px 6px rgba(0,0,0,0.3)" }}>Simoleon Tracker</h1>
            <PlumbobIcon size={18} />
          </div>
        </div>

        {/* Total */}
        <div style={{ background: "linear-gradient(180deg, rgba(16,58,122,0.9) 0%, rgba(10,35,80,0.95) 100%)", borderRadius: 14, padding: "24px 28px", marginBottom: 16, border: "1px solid rgba(107,234,245,0.2)", boxShadow: "0 4px 24px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.08)", textAlign: "center" }}>
          <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: 2, color: "#6BEAF5", marginBottom: 8 }}>Simoleons to Spend</div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }}>
            <SimoleonIcon size={38} />
            <AnimatedNumber value={spendableSimoleons} large />
            <span style={{ fontSize: 28, color: "#c5a832", fontWeight: 800, opacity: 0.7 }}>{"\u00A7"}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "center", gap: 20, marginTop: 14, fontSize: 12, flexWrap: "wrap" }}>
            <div><span style={{ color: "rgba(255,255,255,0.4)" }}>Lifetime </span><span style={{ fontWeight: 700, color: "rgba(255,255,255,0.55)" }}>{lifetimeSimoleons.toLocaleString()} {"\u00A7"}</span></div>
            <div><span style={{ color: "rgba(255,255,255,0.4)" }}>Spent </span><span style={{ fontWeight: 700, color: "#e07be0" }}>{spent.toLocaleString()} {"\u00A7"}</span></div>
            <div><span style={{ color: "rgba(255,255,255,0.4)" }}>This week </span><span style={{ fontWeight: 700, color: "#89D703" }}>+{thisWeekTotal.toLocaleString()}</span></div>
          </div>

          {/* Build Target */}
          <div style={{ marginTop: 18 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 5 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: 10, color: "rgba(255,255,255,0.4)", textTransform: "uppercase", letterSpacing: 1 }}>Next build</span>
                {!editingTarget && targetLabel && <span style={{ fontSize: 11, color: "#6BEAF5", fontWeight: 600 }}>{targetLabel}</span>}
              </div>
              {!editingTarget ? (
                <button onClick={startEditTarget} style={{ fontSize: 10, color: "rgba(255,255,255,0.35)", background: "none", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 4, padding: "2px 8px", cursor: "pointer", fontFamily: "inherit" }}>Edit</button>
              ) : (
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <input placeholder="e.g. New fridge" value={tempLabel} onChange={e => setTempLabel(e.target.value)} style={{ ...inputDark, width: 110, fontSize: 11, padding: "3px 8px" }} />
                  <input type="number" value={tempTarget} onChange={e => setTempTarget(parseInt(e.target.value) || 0)} style={{ ...inputDark, width: 65, fontSize: 11, padding: "3px 6px", textAlign: "right" }} />
                  <span style={{ fontSize: 10, color: "rgba(255,255,255,0.4)" }}>{"\u00A7"}</span>
                  <button onClick={saveTarget} style={{ ...btnSmall, padding: "3px 10px", fontSize: 10 }}>Save</button>
                </div>
              )}
            </div>
            <div style={{ height: 12, background: "rgba(0,0,0,0.3)", borderRadius: 6, overflow: "hidden", border: "1px solid rgba(107,234,245,0.1)" }}>
              <div style={{ height: "100%", width: `${progressPct}%`, borderRadius: 6, transition: "width 0.6s", background: "linear-gradient(90deg, #89D703, #a8f050)", boxShadow: "0 0 10px rgba(137,215,3,0.4)" }} />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 3, fontSize: 10, color: "rgba(255,255,255,0.4)" }}>
              <span>{spendableSimoleons.toLocaleString()} / {target.toLocaleString()} {"\u00A7"}</span>
              <span>{Math.round(progressPct)}%</span>
            </div>
          </div>

          {/* Spend inline */}
          <div style={{ marginTop: 16, paddingTop: 14, borderTop: "1px solid rgba(255,255,255,0.08)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, color: "rgba(255,255,255,0.35)", whiteSpace: "nowrap" }}>{"\u{1F3AE}"} Spend</span>
              <input
                type="number"
                min="1"
                placeholder="Amount"
                value={spendAmount}
                onChange={e => setSpendAmount(e.target.value)}
                onKeyDown={e => e.key === "Enter" && handleSpend()}
                style={{ ...inputDark, flex: 1, padding: "5px 8px", fontSize: 12, fontWeight: 600, background: "rgba(0,0,0,0.25)" }}
              />
              <span style={{ fontSize: 11, color: "rgba(255,255,255,0.25)" }}>{"\u00A7"}</span>
              <button
                onClick={handleSpend}
                style={{
                  background: spendFlash ? "rgba(224,123,224,0.4)" : "rgba(224,123,224,0.15)",
                  color: "#e07be0", border: "1px solid rgba(224,123,224,0.3)", borderRadius: 6,
                  padding: "5px 14px", fontSize: 11, fontWeight: 700, cursor: "pointer",
                  fontFamily: "inherit", transition: "background 0.3s", whiteSpace: "nowrap"
                }}
              >
                Spend
              </button>
            </div>
            {spendableSimoleons < 0 && (
              <div style={{ marginTop: 6, fontSize: 10, color: "#ff6b6b", fontWeight: 600, textAlign: "left" }}>
                Overspent by {Math.abs(spendableSimoleons).toLocaleString()} {"\u00A7"}
              </div>
            )}
          </div>
        </div>

        {/* Log Action */}
        <div style={panelStyle}>
          <div style={sectionTitle}><span style={{ fontSize: 15 }}>{"\u26A1"}</span> Log Action</div>
          {categories.map(cat => {
            const catActions = actions.filter(a => a.category === cat.id);
            if (catActions.length === 0) return null;
            return (
              <div key={cat.id} style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1.2, color: getCatColor(categories, cat.id), marginBottom: 6, opacity: 0.8 }}>{cat.emoji} {cat.label}</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {catActions.map(a => (
                    <button key={a.key} onClick={() => { setSelectedKey(a.key); setQty(1); }} style={pill(selectedKey === a.key, getCatColor(categories, cat.id))}>
                      {a.label}<span style={{ marginLeft: 6, fontSize: 10, opacity: 0.6 }}>{a.rate}{"\u00A7"}</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
          {isCreation && (
            <div style={{ marginTop: 14, paddingTop: 12, borderTop: "1px solid rgba(255,255,255,0.08)" }}>
              <input
                placeholder={`Name this ${selected.label.toLowerCase()} (e.g. "Valentine's promo")`}
                value={creationName}
                onChange={e => setCreationName(e.target.value)}
                style={{ ...inputDark, width: "100%", padding: "8px 12px", fontSize: 13 }}
              />
            </div>
          )}
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 16, paddingTop: 16, borderTop: "1px solid rgba(255,255,255,0.1)" }}>
            {isBatch && (
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 12, color: "rgba(255,255,255,0.5)" }}>Qty</span>
                <button onClick={() => setQty(q => Math.max(1, q - 1))} style={{ width: 28, height: 28, borderRadius: "50%", border: "1px solid rgba(255,255,255,0.2)", background: "rgba(255,255,255,0.1)", color: "#fff", cursor: "pointer", fontSize: 15, display: "flex", alignItems: "center", justifyContent: "center" }}>{"\u2212"}</button>
                <input type="number" min="1" value={qty} onChange={e => setQty(Math.max(1, parseInt(e.target.value) || 1))} style={{ width: 50, textAlign: "center", border: "1px solid rgba(255,255,255,0.2)", borderRadius: 6, padding: "5px 4px", fontSize: 15, fontWeight: 700, color: "#fff", background: "rgba(0,0,0,0.2)", fontFamily: "inherit" }} />
                <button onClick={() => setQty(q => q + 1)} style={{ width: 28, height: 28, borderRadius: "50%", border: "1px solid rgba(255,255,255,0.2)", background: "rgba(255,255,255,0.1)", color: "#fff", cursor: "pointer", fontSize: 15, display: "flex", alignItems: "center", justifyContent: "center" }}>+</button>
              </div>
            )}
            <div style={{ flex: 1 }} />
            <span style={{ fontSize: 14, fontWeight: 700, color: "#89D703" }}>+{((isBatch ? Math.max(1, qty) : 1) * selected.rate).toLocaleString()} {"\u00A7"}</span>
            <button onClick={handleLog} style={{ background: "linear-gradient(180deg, #89D703 0%, #5a9a00 100%)", color: "#fff", border: "1px solid #4a8800", borderRadius: 10, padding: "10px 28px", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", boxShadow: "0 2px 8px rgba(137,215,3,0.3), inset 0 1px 0 rgba(255,255,255,0.25)", textShadow: "0 1px 2px rgba(0,0,0,0.3)" }}>Log</button>
          </div>
        </div>

        {/* Rates & Config */}
        <div style={{ textAlign: "center", marginBottom: 16 }}>
          <button onClick={() => setShowRates(!showRates)} style={{ background: "none", border: "1px solid rgba(255,255,255,0.15)", borderRadius: 8, padding: "6px 16px", fontSize: 11, color: "rgba(255,255,255,0.4)", cursor: "pointer", fontFamily: "inherit", fontWeight: 600 }}>
            {showRates ? "Hide" : "Edit"} Rates & Actions
          </button>
        </div>

        {showRates && (
          <div style={panelStyle}>
            <div style={sectionTitle}><span style={{ fontSize: 15 }}>{"\u2699\uFE0F"}</span> Rates & Actions</div>

            {categories.map(cat => {
              const catActions = actions.filter(a => a.category === cat.id);
              return (
                <div key={cat.id} style={{ marginBottom: 16 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                    <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, color: getCatColor(categories, cat.id), opacity: 0.8 }}>{cat.emoji} {cat.label}</div>
                    {!["planning", "creation", "engagement"].includes(cat.id) && (
                      <button onClick={() => removeCategory(cat.id)} style={{ fontSize: 10, color: "rgba(255,255,255,0.25)", background: "none", border: "none", cursor: "pointer" }}>Remove category</button>
                    )}
                  </div>
                  {catActions.map((a, idx) => (
                    <div key={a.key}
                      draggable
                      onDragStart={() => setDragItem(idx)}
                      onDragEnter={() => setDragOverItem(idx)}
                      onDragEnd={() => handleDragEnd(cat.id)}
                      onDragOver={e => e.preventDefault()}
                      style={{
                        display: "flex", alignItems: "center", gap: 8, padding: "7px 10px", borderRadius: 4,
                        background: dragOverItem === idx && dragItem !== null ? "rgba(107,234,245,0.1)" : "rgba(255,255,255,0.06)",
                        marginBottom: 2, cursor: "grab", transition: "background 0.15s",
                      }}>
                      <span style={{ color: "rgba(255,255,255,0.2)", fontSize: 11, cursor: "grab", userSelect: "none" }}>{"\u2807"}</span>
                      <span style={{ flex: 1, fontSize: 13, color: "#e8f0ff", fontWeight: 500 }}>{a.label}</span>
                      <input type="number" min="0" value={a.rate} onChange={e => updateRate(a.key, Math.max(0, parseInt(e.target.value) || 0))} style={{ width: 60, textAlign: "right", ...inputDark, fontSize: 12, fontWeight: 700, color: "#89D703", padding: "3px 6px" }} />
                      <span style={{ fontSize: 10, color: "rgba(255,255,255,0.3)", width: 32 }}>{"\u00A7"}{a.batch ? "/ea" : ""}</span>
                      <button onClick={() => removeAction(a.key)} style={{ background: "none", border: "none", color: "rgba(255,255,255,0.2)", cursor: "pointer", fontSize: 14 }}>{"\u00D7"}</button>
                    </div>
                  ))}
                </div>
              );
            })}

            {/* Add Action */}
            <div style={{ borderTop: "1px solid rgba(255,255,255,0.1)", paddingTop: 14, marginTop: 8 }}>
              <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, color: "rgba(255,255,255,0.5)", marginBottom: 8 }}>Add New Action</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                <input placeholder="Action name" value={newActionLabel} onChange={e => setNewActionLabel(e.target.value)} style={{ ...inputDark, flex: "1 1 140px" }} />
                <input placeholder="Rate" type="number" value={newActionRate} onChange={e => setNewActionRate(e.target.value)} style={{ ...inputDark, width: 64, textAlign: "right" }} />
                <select value={newActionCat} onChange={e => setNewActionCat(e.target.value)} style={{ ...inputDark, padding: "6px 8px" }}>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.emoji} {c.label}</option>)}
                </select>
                <label style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, color: "rgba(255,255,255,0.5)", cursor: "pointer" }}>
                  <input type="checkbox" checked={newActionBatch} onChange={e => setNewActionBatch(e.target.checked)} style={{ accentColor: "#89D703" }} /> Batch
                </label>
                <button onClick={addAction} style={btnSmall}>Add</button>
              </div>
            </div>

            {/* Add Category */}
            <div style={{ borderTop: "1px solid rgba(255,255,255,0.1)", paddingTop: 14, marginTop: 14 }}>
              <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, color: "rgba(255,255,255,0.5)", marginBottom: 8 }}>Add New Category</div>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input placeholder="Emoji" value={newCatEmoji} onChange={e => setNewCatEmoji(e.target.value)} style={{ ...inputDark, width: 48, textAlign: "center" }} maxLength={2} />
                <input placeholder="Category name" value={newCatLabel} onChange={e => setNewCatLabel(e.target.value)} style={{ ...inputDark, flex: 1 }} />
                <button onClick={addCategory} style={btnSmall}>Add</button>
              </div>
            </div>
          </div>
        )}

        {/* Recent Log */}
        <div style={panelStyle}>
          <div style={{ ...sectionTitle, justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}><span style={{ fontSize: 15 }}>{"\u{1F4CB}"}</span> Recent Activity</div>
            {entries.length > 0 && (
              <button onClick={() => { if (confirm("Clear all entries and reset to 0?")) setEntries([]); }} style={{ fontSize: 10, color: "rgba(255,255,255,0.3)", background: "none", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 6, padding: "3px 10px", cursor: "pointer", fontFamily: "inherit", fontWeight: 600, textTransform: "none", letterSpacing: 0 }}>Clear All</button>
            )}
          </div>
          {entries.length === 0 ? (
            <div style={{ textAlign: "center", padding: "24px 0", color: "rgba(255,255,255,0.3)", fontSize: 13 }}>Log your first action to get started</div>
          ) : (
            <div style={{ maxHeight: 300, overflowY: "auto" }}>
              {entries.slice(0, 50).map(e => (
                <div key={e.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", borderRadius: 5, marginBottom: 2, background: flashId === e.id ? "rgba(137,215,3,0.15)" : "rgba(255,255,255,0.06)", transition: "background 0.4s" }}>
                  <div style={{ width: 6, height: 6, borderRadius: "50%", background: getCatColor(categories, e.category), flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, color: "#e8f0ff", fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {e.label}{e.name && <span style={{ color: "#6BEAF5", opacity: 0.8 }}> — {e.name}</span>}{e.qty > 1 && <span style={{ opacity: 0.5 }}> {"\u00D7"} {e.qty}</span>}
                    </div>
                    <div style={{ fontSize: 10, color: "rgba(255,255,255,0.3)" }}>{formatTime(e.date)}</div>
                  </div>
                  <span style={{ fontSize: 13, fontWeight: 700, color: "#89D703", flexShrink: 0 }}>+{e.simoleons.toLocaleString()} {"\u00A7"}</span>
                  <button onClick={() => setEntries(prev => prev.filter(x => x.id !== e.id))} style={{ background: "none", border: "none", color: "rgba(255,255,255,0.2)", cursor: "pointer", fontSize: 14, padding: "0 4px" }}>{"\u00D7"}</button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Engagement to log today */}
        <div style={{ ...panelStyle, border: "1px solid rgba(197,168,50,0.3)", boxShadow: "0 2px 12px rgba(197,168,50,0.1), inset 0 1px 0 rgba(255,255,255,0.1)" }}>
          <div style={{ ...sectionTitle, color: "#c5a832", textShadow: "0 0 8px rgba(197,168,50,0.3)" }}>
            <span style={{ fontSize: 15 }}>{"\u{1F514}"}</span> Engagement to Log Today
          </div>
          {engagementDue.length === 0 ? (
            <div style={{ textAlign: "center", padding: "16px 0", color: "rgba(255,255,255,0.3)", fontSize: 13 }}>No engagement items to log today</div>
          ) : (
            <>
              <div style={{ fontSize: 11, color: "rgba(255,255,255,0.4)", marginBottom: 12, marginTop: -8 }}>
                Time to check engagement on these posts
              </div>
              {engagementDue.map(e => (
                <div key={e.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 6, marginBottom: 4, background: "rgba(197,168,50,0.08)", border: "1px solid rgba(197,168,50,0.12)" }}>
                  <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#c5a832", flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, color: "#e8f0ff", fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {e.label}{e.name && <span style={{ color: "#c5a832" }}> — {e.name}</span>}
                    </div>
                    <div style={{ fontSize: 10, color: "rgba(255,255,255,0.3)" }}>
                      Logged {new Date(e.date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    </div>
                  </div>
                  <button
                    onClick={() => markEngagementLogged(e.id)}
                    style={{
                      background: "linear-gradient(180deg, #c5a832 0%, #8a7520 100%)",
                      color: "#fff", border: "1px solid #8a7520", borderRadius: 8,
                      padding: "6px 14px", fontSize: 11, fontWeight: 700, cursor: "pointer",
                      fontFamily: "inherit", boxShadow: "0 2px 6px rgba(197,168,50,0.2)",
                      textShadow: "0 1px 2px rgba(0,0,0,0.3)", whiteSpace: "nowrap"
                    }}
                  >
                    Engagement Logged
                  </button>
                </div>
              ))}
            </>
          )}
        </div>

        {/* Weekly Graphs */}
        <div style={panelStyle}>
          <div style={sectionTitle}><span style={{ fontSize: 15 }}>{"\u{1F4CA}"}</span> Weekly Earnings — Planning & Creation</div>
          {weeklyCreation.length === 0 ? (
            <div style={{ textAlign: "center", padding: "24px 0", color: "rgba(255,255,255,0.3)", fontSize: 13 }}>Log planning or creation actions to see data here</div>
          ) : (
            <div style={{ width: "100%", height: 180 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyCreation} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="barGradCreation" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#89D703" stopOpacity={0.9} />
                      <stop offset="100%" stopColor="#5a9a00" stopOpacity={0.7} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" />
                  <XAxis dataKey="week" tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 11 }} axisLine={{ stroke: "rgba(255,255,255,0.1)" }} tickLine={false} />
                  <YAxis tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 11 }} axisLine={{ stroke: "rgba(255,255,255,0.1)" }} tickLine={false} tickFormatter={v => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v} />
                  <Tooltip cursor={{ fill: "rgba(255,255,255,0.05)" }} contentStyle={{ background: "rgba(16,58,122,0.95)", border: "1px solid rgba(107,234,245,0.2)", borderRadius: 8, fontSize: 12, color: "#fff", fontFamily: "inherit" }} labelStyle={{ color: "#6BEAF5", fontWeight: 700 }} formatter={v => [`${v.toLocaleString()} \u00A7`, "Simoleons"]} />
                  <Bar dataKey="simoleons" fill="url(#barGradCreation)" radius={[4, 4, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div style={panelStyle}>
          <div style={sectionTitle}><span style={{ fontSize: 15 }}>{"\u{1F4CA}"}</span> Weekly Earnings — Engagement</div>
          {weeklyEngagement.length === 0 ? (
            <div style={{ textAlign: "center", padding: "24px 0", color: "rgba(255,255,255,0.3)", fontSize: 13 }}>Log engagement actions to see data here</div>
          ) : (
            <div style={{ width: "100%", height: 180 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyEngagement} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="barGradEngage" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#c5a832" stopOpacity={0.9} />
                      <stop offset="100%" stopColor="#8a7520" stopOpacity={0.7} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" />
                  <XAxis dataKey="week" tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 11 }} axisLine={{ stroke: "rgba(255,255,255,0.1)" }} tickLine={false} />
                  <YAxis tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 11 }} axisLine={{ stroke: "rgba(255,255,255,0.1)" }} tickLine={false} tickFormatter={v => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v} />
                  <Tooltip cursor={{ fill: "rgba(255,255,255,0.05)" }} contentStyle={{ background: "rgba(16,58,122,0.95)", border: "1px solid rgba(107,234,245,0.2)", borderRadius: 8, fontSize: 12, color: "#fff", fontFamily: "inherit" }} labelStyle={{ color: "#6BEAF5", fontWeight: 700 }} formatter={v => [`${v.toLocaleString()} \u00A7`, "Simoleons"]} />
                  <Bar dataKey="simoleons" fill="url(#barGradEngage)" radius={[4, 4, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Reset Lifetime */}
        <div style={{ textAlign: "center", paddingTop: 16, paddingBottom: 24 }}>
          <button
            onClick={handleResetLifetime}
            style={{
              background: "none", border: "1px solid rgba(255,100,100,0.2)", borderRadius: 8,
              padding: "8px 20px", fontSize: 11, color: "rgba(255,255,255,0.25)", cursor: "pointer",
              fontFamily: "inherit", fontWeight: 600, transition: "all 0.2s"
            }}
            onMouseEnter={e => { e.target.style.color = "rgba(255,100,100,0.6)"; e.target.style.borderColor = "rgba(255,100,100,0.4)"; }}
            onMouseLeave={e => { e.target.style.color = "rgba(255,255,255,0.25)"; e.target.style.borderColor = "rgba(255,100,100,0.2)"; }}
          >
            Reset Lifetime Simoleons
          </button>
        </div>

      </div>
    </div>
  );
}
