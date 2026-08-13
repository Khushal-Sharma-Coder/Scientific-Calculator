import React, { useState, useEffect } from "react";
import { fetchHistory, saveHistoryEntry, clearHistoryApi } from "../api/historyApi";

/* ============================================================
   THEME
   ============================================================ */
const THEME = {
  dark: {
    pageBg: "#01120e",
    boxBg: "#013d30",
    displayBg: "#012e24",
    text: "#ffffff",
    textMuted: "#6ee7d8",
    numberBtn: "#036953",
    numberBtnShadow: "#013d30",
    utilBtn: "#024d3d",
    utilBtnShadow: "#012e24",
    accent: "#00FFEF",
    accentShadow: "#00b3a8",
    accentText: "#01604B",
    rowBg: "#024d3d",
    border: "rgba(0,255,239,0.15)",
  },
  light: {
    pageBg: "#eafaf6",
    boxBg: "#ffffff",
    displayBg: "#f0fdfa",
    text: "#013d30",
    textMuted: "#01604B",
    numberBtn: "#e6fbf8",
    numberBtnShadow: "#bdf3ec",
    utilBtn: "#d7f7f2",
    utilBtnShadow: "#a9ede3",
    accent: "#01604B",
    accentShadow: "#013d30",
    accentText: "#00FFEF",
    rowBg: "#f0fdfa",
    border: "rgba(1,96,75,0.15)",
  },
};

const SIDEBAR_BG = "#012e24";
const SIDEBAR_TEXT = "#ffffff";

const NAV_ITEMS = [
  { id: "basic", label: "Basic", icon: "🧮" },
  { id: "scientific", label: "Scientific", icon: "√ˣ" },
  { id: "history", label: "History", icon: "⏱" },
  { id: "settings", label: "Settings", icon: "⚙" },
];

const SCIENTIFIC_BUTTONS = [
  ["√", "^", "(", ")"],
  ["sin", "cos", "tan", "cot"],
  ["sec", "csc", "asin", "acos"],
  ["atan", "sinh", "cosh", "tanh"],
  ["log", "ln", "π", "e"],
];

const FUNC_NAMES = ["asin", "acos", "atan", "sinh", "cosh", "tanh", "sin", "cos", "tan", "cot", "sec", "csc", "log", "ln", "sqrt"];

export default function Calculator() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("basic");
  const [darkMode, setDarkMode] = useState(true);
  const [expression, setExpression] = useState("");
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [lastCalc, setLastCalc] = useState(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [qrText, setQrText] = useState("");
  const [qrBlob, setQrBlob] = useState(null);
  const [qrLoading, setQrLoading] = useState(false);
  const [shareStatus, setShareStatus] = useState("");

  const [fontSize, setFontSize] = useState("Medium");
  const [angleMode, setAngleMode] = useState("Degree");
  const [keyboardShortcuts, setKeyboardShortcuts] = useState(true);

  const t = darkMode ? THEME.dark : THEME.light;
  const fontScale = fontSize === "Small" ? 0.85 : fontSize === "Large" ? 1.15 : 1;

  /* ---------- safe evaluation (only ever called on "=") ---------- */
  const wrapFunc = (name, arg) => {
    const rad = (v) => (angleMode === "Degree" ? `(${v} * Math.PI / 180)` : `(${v})`);
    const invDeg = (v) => (angleMode === "Degree" ? `(180 / Math.PI * (${v}))` : `(${v})`);
    switch (name) {
      case "sin": return `Math.sin(${rad(arg)})`;
      case "cos": return `Math.cos(${rad(arg)})`;
      case "tan": return `Math.tan(${rad(arg)})`;
      case "cot": return `(1 / Math.tan(${rad(arg)}))`;
      case "sec": return `(1 / Math.cos(${rad(arg)}))`;
      case "csc": return `(1 / Math.sin(${rad(arg)}))`;
      case "asin": return invDeg(`Math.asin(${arg})`);
      case "acos": return invDeg(`Math.acos(${arg})`);
      case "atan": return invDeg(`Math.atan(${arg})`);
      case "sinh": return `Math.sinh(${arg})`;
      case "cosh": return `Math.cosh(${arg})`;
      case "tanh": return `Math.tanh(${arg})`;
      case "log": return `Math.log10(${arg})`;
      case "ln": return `Math.log(${arg})`;
      case "sqrt": return `Math.sqrt(${arg})`;
      default: return arg;
    }
  };

  const convertRec = (s) => {
    let result = "";
    let i = 0;
    while (i < s.length) {
      let matched = false;
      for (const name of FUNC_NAMES) {
        if (s.startsWith(name + "(", i)) {
          let depth = 1;
          let j = i + name.length + 1;
          const start = j;
          while (j < s.length && depth > 0) {
            if (s[j] === "(") depth++;
            else if (s[j] === ")") { depth--; if (depth === 0) break; }
            j++;
          }
          if (depth !== 0) {
            result += s[i];
            i++;
            matched = true;
            break;
          }
          const argRaw = s.slice(start, j);
          const argConverted = convertRec(argRaw);
          result += wrapFunc(name, argConverted);
          i = j + 1;
          matched = true;
          break;
        }
      }
      if (!matched) {
        result += s[i];
        i++;
      }
    }
    return result;
  };

  const toEvaluable = (expr) => {
    let e = expr
      .replace(/×/g, "*")
      .replace(/÷/g, "/")
      .replace(/−/g, "-")
      .replace(/√/g, "sqrt")
      .replace(/π/g, "Math.PI")
      .replace(/\be\b/g, "Math.E")
      .replace(/\^/g, "**");

    const funcAlt = FUNC_NAMES.join("|");
    e = e
      .replace(/(\d)\(/g, "$1*(")
      .replace(/\)(\d)/g, ")*$1")
      .replace(/\)\(/g, ")*(")
      .replace(/(\d)(Math\.)/g, "$1*$2")
      .replace(/\)(Math\.)/g, ")*$1")
      .replace(new RegExp(`(\\d)(${funcAlt})\\(`, "g"), "$1*$2(")
      .replace(new RegExp(`(\\))(${funcAlt})\\(`, "g"), "$1*$2(");

    e = convertRec(e);
    return e;
  };

  const safeEval = (expr) => {
    if (!expr) return "Error";
    const cleaned = toEvaluable(expr);
    if (!/^[0-9+\-*/().%\s\w]*$/.test(cleaned)) return "Error";
    try {
      // eslint-disable-next-line no-new-func
      const result = Function(`"use strict"; return (${cleaned})`)();
      if (result === undefined || Number.isNaN(result) || !Number.isFinite(result)) return "Error";
      return String(Math.round(result * 1e10) / 1e10);
    } catch (e) {
      return "Error";
    }
  };

  /* ---------- load history from backend when that tab opens ---------- */
  useEffect(() => {
    if (activeTab !== "history") return;
    setHistoryLoading(true);
    setHistoryError("");
    fetchHistory()
      .then((data) => setHistory(data))
      .catch(() => setHistoryError("Could not load history from the server."))
      .finally(() => setHistoryLoading(false));
  }, [activeTab]);

  /* ---------- button handlers ---------- */
  const press = (val) => setExpression((prev) => prev + val);

  const pressFunction = (fn) => {
    if (fn === "π" || fn === "e") {
      setExpression((prev) => prev + fn);
    } else if (fn === "√") {
      setExpression((prev) => prev + "√(");
    } else if (fn === "(" || fn === ")") {
      setExpression((prev) => prev + fn);
    } else {
      setExpression((prev) => prev + fn + "(");
    }
  };

  const clearAll = () => setExpression("");
  const deleteLast = () => setExpression((prev) => prev.slice(0, -1));
  const toggleSign = () => setExpression((prev) => (prev.startsWith("-") ? prev.slice(1) : "-" + prev));

  const equals = async () => {
    if (!expression) return;
    const result = safeEval(expression);
    if (result !== "Error") {
      const exprUsed = expression;
      setExpression(result);
      setLastCalc({ expr: exprUsed, result });
      try {
        await saveHistoryEntry(exprUsed, result);
        if (activeTab !== "history") {
          setHistory((prev) => [{ _id: `local-${Date.now()}`, expression: exprUsed, result }, ...prev]);
        }
      } catch (e) {
        // saving to the server failed silently; calculation still shows on screen
      }
    } else {
      setExpression("Error");
    }
  };

  const clearHistory = async () => {
    try {
      await clearHistoryApi();
      setHistory([]);
    } catch (e) {
      setHistoryError("Could not clear history on the server.");
    }
  };

  /* ---------- load a past calculation back into the display ---------- */
  const loadFromHistory = (h) => {
    setExpression(h.result);
    setLastCalc({ expr: h.expression, result: h.result });
    setActiveTab("basic");
  };

  /* ---------- QR share — shares the actual QR IMAGE, not just text ---------- */
  const openQr = async (text) => {
    setQrText(text);
    setQrOpen(true);
    setQrBlob(null);
    setShareStatus("");
    setQrLoading(true);
    try {
      const url = `https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(text)}`;
      const res = await fetch(url);
      const blob = await res.blob();
      setQrBlob(blob);
    } catch (e) {
      setShareStatus("Could not load the QR image for sharing — you can still scan it on screen.");
    } finally {
      setQrLoading(false);
    }
  };

  const getQrFile = () => (qrBlob ? new File([qrBlob], "calculation-qr.png", { type: "image/png" }) : null);

  const shareQrImage = async () => {
    const file = getQrFile();
    if (!file) return;
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "My calculation", text: qrText });
      } catch (e) {
        // user cancelled the native share sheet, ignore
      }
    } else {
      setShareStatus("Direct image sharing isn't supported in this browser — use Download instead, then attach it manually on WhatsApp/Gmail.");
    }
  };

  const downloadQrImage = () => {
    const file = getQrFile();
    if (!file) return;
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = "calculation-qr.png";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  /* ---------- keyboard support ---------- */
  useEffect(() => {
    if (!keyboardShortcuts) return;
    const handler = (ev) => {
      if (activeTab !== "basic" && activeTab !== "scientific") return;
      const key = ev.key;
      if (/^[0-9.]$/.test(key)) press(key);
      else if (key === "+") press("+");
      else if (key === "-") press("−");
      else if (key === "*") press("×");
      else if (key === "/") press("÷");
      else if (key === "Enter") equals();
      else if (key === "Backspace") deleteLast();
      else if (key === "Escape") clearAll();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyboardShortcuts, activeTab, expression]);

  const displayValue = expression || "0";

  const digitGrid = (
    <div className="calc-grid" style={{ marginTop: 10 }}>
      <CalcButton label="C" onClick={clearAll} bg={t.utilBtn} shadow={t.utilBtnShadow} color={t.textMuted} />
      <CalcButton label="DEL" onClick={deleteLast} bg={t.utilBtn} shadow={t.utilBtnShadow} color={t.textMuted} />
      <CalcButton label="%" onClick={() => press("%")} bg={t.accent} shadow={t.accentShadow} color={t.accentText} />
      <CalcButton label="÷" onClick={() => press("÷")} bg={t.accent} shadow={t.accentShadow} color={t.accentText} />

      <CalcButton label="7" onClick={() => press("7")} bg={t.numberBtn} shadow={t.numberBtnShadow} color={t.text} />
      <CalcButton label="8" onClick={() => press("8")} bg={t.numberBtn} shadow={t.numberBtnShadow} color={t.text} />
      <CalcButton label="9" onClick={() => press("9")} bg={t.numberBtn} shadow={t.numberBtnShadow} color={t.text} />
      <CalcButton label="×" onClick={() => press("×")} bg={t.accent} shadow={t.accentShadow} color={t.accentText} />

      <CalcButton label="4" onClick={() => press("4")} bg={t.numberBtn} shadow={t.numberBtnShadow} color={t.text} />
      <CalcButton label="5" onClick={() => press("5")} bg={t.numberBtn} shadow={t.numberBtnShadow} color={t.text} />
      <CalcButton label="6" onClick={() => press("6")} bg={t.numberBtn} shadow={t.numberBtnShadow} color={t.text} />
      <CalcButton label="−" onClick={() => press("−")} bg={t.accent} shadow={t.accentShadow} color={t.accentText} />

      <CalcButton label="1" onClick={() => press("1")} bg={t.numberBtn} shadow={t.numberBtnShadow} color={t.text} />
      <CalcButton label="2" onClick={() => press("2")} bg={t.numberBtn} shadow={t.numberBtnShadow} color={t.text} />
      <CalcButton label="3" onClick={() => press("3")} bg={t.numberBtn} shadow={t.numberBtnShadow} color={t.text} />
      <CalcButton label="+" onClick={() => press("+")} bg={t.accent} shadow={t.accentShadow} color={t.accentText} />

      <CalcButton label="±" onClick={toggleSign} bg={t.numberBtn} shadow={t.numberBtnShadow} color={t.text} />
      <CalcButton label="0" onClick={() => press("0")} bg={t.numberBtn} shadow={t.numberBtnShadow} color={t.text} />
      <CalcButton label="." onClick={() => press(".")} bg={t.numberBtn} shadow={t.numberBtnShadow} color={t.text} />
      <CalcButton label="=" onClick={equals} bg={t.accent} shadow={t.accentShadow} color={t.accentText} />
    </div>
  );

  return (
    <div style={{ minHeight: "100vh", width: "100%", background: t.pageBg }}>
      <style>{`
        * { box-sizing: border-box; font-family: 'Segoe UI', system-ui, sans-serif; }
        button { cursor: pointer; transition: transform 0.08s ease; }
        button:active { transform: translateY(2px); }
        .nav-btn:hover { opacity: 0.85; }

        .hamburger-btn {
          position: fixed;
          top: 16px;
          left: 16px;
          z-index: 60;
          width: 44px;
          height: 44px;
          border-radius: 12px;
          border: none;
          font-size: 20px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: ${SIDEBAR_BG};
          color: ${SIDEBAR_TEXT};
        }

        .sidebar-drawer {
          position: fixed;
          top: 0;
          left: 0;
          height: 100vh;
          width: min(240px, 80vw);
          padding: 76px 12px 16px;
          display: flex;
          flex-direction: column;
          gap: 8px;
          z-index: 55;
          transform: translateX(-100%);
          transition: transform 0.25s ease;
          overflow-y: auto;
          background: ${SIDEBAR_BG};
        }
        .sidebar-drawer.open { transform: translateX(0); box-shadow: 6px 0 24px rgba(0,0,0,0.35); }

        .sidebar-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(0,0,0,0.35);
          z-index: 50;
          opacity: 0;
          pointer-events: none;
          transition: opacity 0.25s ease;
        }
        .sidebar-backdrop.open { opacity: 1; pointer-events: auto; }

        .calc-page {
          width: 100%;
          max-width: 480px;
          margin: 0 auto;
          padding: clamp(64px, 10vw, 80px) clamp(14px, 4vw, 28px) clamp(20px, 5vw, 40px);
        }

        .calc-title {
          text-align: center;
          font-size: clamp(20px, 5vw, 28px);
          font-weight: 700;
          margin-bottom: clamp(16px, 4vw, 22px);
        }

        .glow-wrap {
          position: relative;
          border-radius: 26px;
        }

        .light-dot {
          position: absolute;
          width: clamp(48px, 14vw, 70px);
          height: 9px;
          margin-left: calc(-1 * clamp(24px, 7vw, 35px));
          margin-top: -4.5px;
          border-radius: 5px;
          background: var(--glow-color);
          box-shadow: 0 0 10px 3px var(--glow-color), 0 0 22px 8px var(--glow-color), 0 0 36px 12px var(--glow-color);
          z-index: 5;
          pointer-events: none;
          animation: light-travel 5s linear infinite;
        }

        @keyframes light-travel {
          0%    { left: 0%;   top: 0%;   transform: rotate(0deg);   opacity: 1; }
          12%   { left: 100%; top: 0%;   transform: rotate(0deg);   opacity: 1; }
          12.1% { transform: rotate(90deg); }
          25%   { left: 100%; top: 100%; transform: rotate(90deg);  opacity: 1; }
          25.1% { transform: rotate(0deg); }
          37%   { left: 0%;   top: 100%; transform: rotate(0deg);   opacity: 1; }
          37.1% { transform: rotate(90deg); }
          50%   { left: 0%;   top: 0%;   transform: rotate(90deg);  opacity: 1; }
          51%   { opacity: 0; }
          100%  { opacity: 0; left: 0%; top: 0%; }
        }

        .calc-box {
          position: relative;
          z-index: 1;
          border-radius: 23px;
          padding: clamp(16px, 4vw, 26px);
          border: 1px solid var(--glow-color);
        }

        .calc-display {
          position: relative;
          border-radius: 14px;
          padding: clamp(16px, 4vw, 22px) clamp(12px, 3vw, 18px);
          text-align: right;
          margin-bottom: clamp(14px, 3vw, 22px);
          min-height: 64px;
          word-break: break-all;
          display: flex;
          align-items: center;
          justify-content: flex-end;
        }

        .qr-trigger-btn {
          position: absolute;
          top: 8px;
          left: 8px;
          width: 30px;
          height: 30px;
          border-radius: 8px;
          border: none;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .calc-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: clamp(6px, 2vw, 10px);
        }

        .calc-btn {
          border: none;
          border-radius: 12px;
          height: clamp(46px, 13vw, 62px);
          font-size: clamp(14px, 4vw, 20px);
          font-weight: 600;
        }
        .calc-btn.small {
          height: clamp(36px, 9vw, 48px);
          font-size: clamp(11px, 3vw, 15px);
        }

        .history-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 10px;
          border-bottom: 1px solid var(--row-border);
          padding-bottom: 8px;
        }
        .history-row:hover { opacity: 0.85; }
        .history-row-text { flex: 1; min-width: 0; }

        .qr-icon-btn {
          width: 30px;
          height: 30px;
          flex-shrink: 0;
          border-radius: 8px;
          border: none;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .qr-modal-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(0,0,0,0.55);
          z-index: 70;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
        }

        .qr-modal {
          width: min(320px, 100%);
          border-radius: 20px;
          padding: clamp(18px, 5vw, 26px);
          text-align: center;
        }

        .qr-modal img {
          width: 180px;
          height: 180px;
          border-radius: 12px;
          margin: 12px auto;
          display: block;
        }

        .qr-btn-row {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          justify-content: center;
          margin-top: 14px;
        }

        .qr-action-btn {
          border: none;
          border-radius: 10px;
          padding: 10px 14px;
          font-size: 13px;
          font-weight: 600;
          flex: 1;
          min-width: 90px;
        }
      `}</style>

      {/* ---------- Hamburger ---------- */}
      <button className="hamburger-btn" onClick={() => setSidebarOpen((s) => !s)} aria-label="Toggle menu">
        ☰
      </button>

      {/* ---------- Backdrop ---------- */}
      <div className={`sidebar-backdrop ${sidebarOpen ? "open" : ""}`} onClick={() => setSidebarOpen(false)} />

      {/* ---------- Sidebar drawer ---------- */}
      <div className={`sidebar-drawer ${sidebarOpen ? "open" : ""}`}>
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              className="nav-btn"
              onClick={() => setActiveTab(item.id)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                border: "none",
                borderRadius: 10,
                padding: "12px",
                fontSize: 14,
                whiteSpace: "nowrap",
                background: isActive ? t.accent : "transparent",
                color: isActive ? t.accentText : SIDEBAR_TEXT,
                fontWeight: isActive ? 600 : 400,
              }}
            >
              <span style={{ fontSize: 18 }}>{item.icon}</span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* ---------- Main panel ---------- */}
      <div className="calc-page" style={{ fontSize: `${fontScale}em` }}>
        <h1 className="calc-title" style={{ color: darkMode ? "#00FFEF" : "#01604B" }}>
          Scientific Calculator
        </h1>

        <div className="glow-wrap" style={{ "--glow-color": t.accent }}>
          <div className="light-dot" style={{ background: t.accent }} />
          <div className="calc-box" style={{ background: t.boxBg }}>
            {(activeTab === "basic" || activeTab === "scientific") && (
              <>
                <div className="calc-display" style={{ background: t.displayBg, border: `1px solid ${t.border}` }}>
                  <button
                    className="qr-trigger-btn"
                    title={lastCalc ? "Generate QR of this calculation" : "Calculate something first"}
                    disabled={!lastCalc}
                    style={{
                      background: t.utilBtn,
                      color: t.textMuted,
                      opacity: lastCalc ? 1 : 0.35,
                      cursor: lastCalc ? "pointer" : "not-allowed",
                    }}
                    onClick={() => lastCalc && openQr(`${lastCalc.expr} = ${lastCalc.result}`)}
                  >
                    <QrIcon size={16} />
                  </button>
                  <div style={{ color: t.text, fontSize: "1.7em", fontWeight: 600 }}>{displayValue}</div>
                </div>

                {activeTab === "basic" && digitGrid}

                {activeTab === "scientific" && (
                  <>
                    <div className="calc-grid">
                      {SCIENTIFIC_BUTTONS.flat().map((fn, i) => (
                        <CalcButton
                          key={fn + i}
                          label={fn}
                          onClick={() => pressFunction(fn)}
                          bg={i % 5 === 0 ? t.numberBtn : t.accent}
                          shadow={i % 5 === 0 ? t.numberBtnShadow : t.accentShadow}
                          color={i % 5 === 0 ? t.text : t.accentText}
                          small
                        />
                      ))}
                    </div>
                    {digitGrid}
                  </>
                )}
              </>
            )}

            {activeTab === "history" && (
              <div style={{ textAlign: "left" }}>
                {historyLoading && <p style={{ color: t.textMuted }}>Loading...</p>}
                {historyError && <p style={{ color: t.textMuted }}>{historyError}</p>}
                {!historyLoading && history.length === 0 && !historyError && (
                  <p style={{ color: t.textMuted }}>No calculations yet.</p>
                )}
                {history.map((h) => (
                  <div key={h._id} className="history-row" style={{ "--row-border": t.border }}>
                    <div className="history-row-text" onClick={() => loadFromHistory(h)} style={{ cursor: "pointer" }}>
                      <div style={{ color: t.textMuted, fontSize: 13 }}>{h.expression}</div>
                      <div style={{ color: t.text, fontSize: 18, fontWeight: 600 }}>= {h.result}</div>
                    </div>
                    <button
                      className="qr-icon-btn"
                      title="Generate QR of this calculation"
                      style={{ background: t.utilBtn, color: t.textMuted }}
                      onClick={(e) => {
                        e.stopPropagation();
                        openQr(`${h.expression} = ${h.result}`);
                      }}
                    >
                      <QrIcon size={15} />
                    </button>
                  </div>
                ))}
                {history.length > 0 && (
                  <button
                    onClick={clearHistory}
                    style={{ marginTop: 8, background: t.accent, color: t.accentText, border: "none", borderRadius: 8, padding: "8px 14px", fontWeight: 600 }}
                  >
                    Clear history
                  </button>
                )}
              </div>
            )}

            {activeTab === "settings" && (
              <div>
                <SettingRow label="Dark Mode" t={t}>
                  <ToggleSwitch checked={darkMode} onChange={() => setDarkMode((d) => !d)} t={t} />
                </SettingRow>

                <SettingRow label="Font Size" t={t}>
                  <SelectBox value={fontSize} onChange={setFontSize} options={["Small", "Medium", "Large"]} t={t} />
                </SettingRow>

                <SettingRow label="Angle Mode" t={t}>
                  <SelectBox value={angleMode} onChange={setAngleMode} options={["Degree", "Radian"]} t={t} />
                </SettingRow>

                <SettingRow label="Keyboard Shortcuts" t={t}>
                  <ToggleSwitch checked={keyboardShortcuts} onChange={() => setKeyboardShortcuts((s) => !s)} t={t} />
                </SettingRow>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ---------- QR share modal ---------- */}
      {qrOpen && (
        <div className="qr-modal-backdrop" onClick={() => setQrOpen(false)}>
          <div className="qr-modal" style={{ background: t.boxBg, border: `1px solid ${t.border}` }} onClick={(e) => e.stopPropagation()}>
            <p style={{ color: t.textMuted, fontSize: 13, margin: 0 }}>Scan this to see the calculation</p>
            <p style={{ color: t.text, fontSize: 16, fontWeight: 600, margin: "6px 0 0", wordBreak: "break-all" }}>{qrText}</p>
            {qrLoading ? (
              <p style={{ color: t.textMuted, fontSize: 13, margin: "20px 0" }}>Generating QR...</p>
            ) : (
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(qrText)}`}
                alt="QR code of this calculation"
              />
            )}
            <div className="qr-btn-row">
              <button
                className="qr-action-btn"
                disabled={!qrBlob}
                style={{ background: "#25D366", color: "#ffffff", opacity: qrBlob ? 1 : 0.5 }}
                onClick={shareQrImage}
              >
                Share QR Image
              </button>
              <button
                className="qr-action-btn"
                disabled={!qrBlob}
                style={{ background: t.accent, color: t.accentText, opacity: qrBlob ? 1 : 0.5 }}
                onClick={downloadQrImage}
              >
                Download QR
              </button>
            </div>
            {shareStatus && (
              <p style={{ color: t.textMuted, fontSize: 12, marginTop: 10 }}>{shareStatus}</p>
            )}
            <p style={{ color: t.textMuted, fontSize: 11, marginTop: 10 }}>
              "Share QR Image" opens your phone's share sheet — pick WhatsApp, Gmail, or any app, and the actual QR image gets sent as a picture that reveals this calculation when scanned.
            </p>
            <button
              onClick={() => setQrOpen(false)}
              style={{ marginTop: 14, background: "transparent", border: "none", color: t.textMuted, fontSize: 13, textDecoration: "underline" }}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================
   Sub-components
   ============================================================ */
function CalcButton({ label, onClick, bg, shadow, color, small }) {
  return (
    <button
      onClick={onClick}
      className={`calc-btn ${small ? "small" : ""}`}
      style={{ background: bg, color, boxShadow: `0 3px 0 ${shadow}` }}
    >
      {label}
    </button>
  );
}

function QrIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <rect x="3" y="3" width="7" height="7" rx="1" fill="currentColor" />
      <rect x="14" y="3" width="7" height="7" rx="1" fill="currentColor" />
      <rect x="3" y="14" width="7" height="7" rx="1" fill="currentColor" />
      <rect x="14" y="14" width="3" height="3" fill="currentColor" />
      <rect x="18" y="14" width="3" height="3" fill="currentColor" />
      <rect x="14" y="18" width="3" height="3" fill="currentColor" />
      <rect x="18" y="18" width="3" height="3" fill="currentColor" />
    </svg>
  );
}

function SettingRow({ label, children, t }) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        background: t.rowBg,
        border: `1px solid ${t.border}`,
        borderRadius: 12,
        padding: "14px 16px",
        marginBottom: 12,
        flexWrap: "wrap",
        gap: 8,
      }}
    >
      <span style={{ color: t.text, fontSize: 15 }}>{label}</span>
      {children}
    </div>
  );
}

function ToggleSwitch({ checked, onChange, t }) {
  return (
    <button
      onClick={onChange}
      style={{
        width: 46,
        height: 26,
        borderRadius: 13,
        border: "none",
        background: checked ? t.accent : "#94a3b8",
        position: "relative",
        flexShrink: 0,
      }}
    >
      <span
        style={{
          position: "absolute",
          top: 3,
          left: checked ? 23 : 3,
          width: 20,
          height: 20,
          borderRadius: "50%",
          background: "#fff",
          transition: "left 0.15s ease",
        }}
      />
    </button>
  );
}

function SelectBox({ value, onChange, options, t }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      style={{
        background: t.displayBg,
        color: t.text,
        border: `1px solid ${t.border}`,
        borderRadius: 8,
        padding: "6px 10px",
        fontSize: 14,
      }}
    >
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}
