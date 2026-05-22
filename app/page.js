"use client";
import { useState, useRef, useCallback } from "react";
import * as XLSX from "xlsx";

const FIELD_MAP = {
  Parado: [
    { f: "OT N°",              c: "D1",  l: "OT N°" },
    { f: "Tomada por",         c: "F4",  l: "Tomada por" },
    { f: "Fecha ingreso",      c: "S3",  l: "Fecha ingreso" },
    { f: "Nombre",             c: "E6",  l: "Nombre" },
    { f: "Edad",               c: "O6",  l: "Edad" },
    { f: "Altura",             c: "S6",  l: "Altura / Talla" },
    { f: "Peso",               c: "Y6",  l: "Peso" },
    { f: "Obra Social",        c: "E9",  l: "Obra Social" },
    { f: "Institución",        c: "Q9",  l: "Institución" },
    { f: "Prueba ortopedia",   c: "E10", l: "Prueba ortp." },
    { f: "Patología",          c: "Q10", l: "Patología" },
    { f: "Hombros",            c: "K12", l: "Hombros (cm)" },
    { f: "Axilas",             c: "K14", l: "Axilas (cm)" },
    { f: "Contorno de pecho",  c: "D18", l: "Contorno pecho (cm)" },
    { f: "Contorno de cadera", c: "D22", l: "Contorno cadera (cm)" },
    { f: "Modelo",             c: "D40", l: "Modelo" },
    { f: "Color",              c: "V40", l: "Color" },
    { f: "Material",           c: "E41", l: "Material" },
    { f: "Refuerzo",           c: "M41", l: "Refuerzo" },
    { f: "Observaciones",      c: "H43", l: "Observaciones" },
  ],
  Sentado: [
    { f: "OT N°",              c: "D1",  l: "OT N°" },
    { f: "Tomada por",         c: "E5",  l: "Tomada por" },
    { f: "Fecha ingreso",      c: "M2",  l: "Fecha ingreso" },
    { f: "Nombre",             c: "E6",  l: "Nombre" },
    { f: "Edad",               c: "P6",  l: "Edad" },
    { f: "Altura",             c: "S6",  l: "Altura" },
    { f: "Peso",               c: "V6",  l: "Peso" },
    { f: "Obra Social",        c: "E9",  l: "Obra Social" },
    { f: "Institución",        c: "P9",  l: "Institución" },
    { f: "Patología",          c: "P10", l: "Patología" },
    { f: "Contorno de cadera", c: "E15", l: "Contorno cadera (cm)" },
    { f: "Modelo",             c: "E22", l: "Modelo" },
    { f: "Color",              c: "R22", l: "Color" },
    { f: "Material",           c: "T22", l: "Material" },
    { f: "Observaciones",      c: "E30", l: "Observaciones" },
  ],
};

function fileToBase64(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result.split(",")[1]);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}

export default function Home() {
  const [images, setImages] = useState([]);
  const [sheet, setSheet] = useState("Parado");
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMsg, setProgressMsg] = useState("");
  const [extracted, setExtracted] = useState(null);
  const [editValues, setEditValues] = useState({});
  const [alert, setAlert] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const templateRef = useRef(null);

  const handleFiles = useCallback((files) => {
    const imgs = Array.from(files).filter((f) => f.type.startsWith("image/"));
    setImages((prev) => {
      const ex = new Set(prev.map((f) => f.name + f.size));
      return [...prev, ...imgs.filter((f) => !ex.has(f.name + f.size))];
    });
    setAlert(null);
  }, []);

  const removeImage = (i) => setImages((p) => p.filter((_, idx) => idx !== i));

  const getValue = (field) => (field in editValues ? editValues[field] : extracted?.[field] ?? "");
  const setValue = (field, val) => setEditValues((p) => ({ ...p, [field]: val }));

  const processImages = async () => {
    if (!images.length) return;
    setProcessing(true);
    setProgress(0);
    setAlert(null);
    setExtracted(null);
    setEditValues({});

    try {
      const merged = {};
      for (let i = 0; i < images.length; i++) {
        setProgressMsg(`Analizando imagen ${i + 1} de ${images.length}: ${images[i].name}…`);
        setProgress(Math.round((i / images.length) * 85));

        const imageBase64 = await fileToBase64(images[i]);
        const mediaType = images[i].type || "image/jpeg";

        const resp = await fetch("/api/extract", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageBase64, mediaType, sheet }),
        });

        const json = await resp.json();
        if (!resp.ok) throw new Error(json.error || `HTTP ${resp.status}`);

        for (const [k, v] of Object.entries(json.data)) {
          if (v !== null && v !== "" && v !== undefined && !merged[k]) merged[k] = String(v);
        }
      }

      setProgress(100);
      setProgressMsg("✓ Extracción completada");
      setExtracted(merged);
      setAlert({ type: "s", msg: "Datos extraídos correctamente. Revisá y editá si es necesario." });
    } catch (err) {
      setAlert({ type: "e", msg: `Error: ${err.message}` });
      setProgressMsg("");
    } finally {
      setProcessing(false);
    }
  };

  const downloadExcel = async () => {
    const fields = FIELD_MAP[sheet];
    const cur = {};
    fields.forEach((f) => { cur[f.f] = getValue(f.f); });

    let wb;
    const tFile = templateRef.current?.files?.[0];
    if (tFile) {
      const buf = await tFile.arrayBuffer();
      wb = XLSX.read(buf, { type: "array" });
    } else {
      wb = XLSX.utils.book_new();
      const rows = [["Campo", "Valor"], ...fields.map((f) => [f.l, cur[f.f] || ""])];
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), sheet);
    }

    const ws = wb.Sheets[sheet];
    if (ws) fields.forEach((f) => { const v = cur[f.f]; if (v) ws[f.c] = { v, t: "s", w: v }; });

    const ot = cur["OT N°"] || "OT";
    const nom = (cur["Nombre"] || "paciente").replace(/\s+/g, "_");
    XLSX.writeFile(wb, `OT_${ot}_${nom}.xlsx`);
  };

  const hasImages = images.length > 0;

  return (
    <main style={{ background: "#0e0f11", minHeight: "100vh", padding: "1.5rem 1rem", fontFamily: "'Segoe UI', system-ui, sans-serif", color: "#e8eaed" }}>
      <div style={{ maxWidth: 780, margin: "0 auto" }}>

        {/* Header */}
        <div style={{ marginBottom: "1.5rem", paddingBottom: "1.25rem", borderBottom: "1px solid #2a2d35" }}>
          <div style={{ fontFamily: "monospace", fontSize: "1.4rem", fontWeight: 700, color: "#4fd1c5" }}>
            Auto<span style={{ color: "#f6ad55" }}>OT</span>
          </div>
          <div style={{ fontFamily: "monospace", fontSize: "0.72rem", color: "#6b7280", marginTop: 4 }}>
            // OCR inteligente de órdenes de trabajo · Tecniprax
          </div>
        </div>

        {/* Step 1: Images */}
        <Card active={hasImages}>
          <StepHeader num="1" done={hasImages} active={!hasImages} title="Fotos del formulario" desc="// JPG / PNG · una o varias imágenes por OT" />
          <div
            onClick={() => document.getElementById("fi").click()}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFiles(e.dataTransfer.files); }}
            style={{ border: `1.5px dashed ${dragOver ? "#4fd1c5" : "#2a2d35"}`, borderRadius: 8, padding: "1.75rem 1rem", textAlign: "center", background: dragOver ? "#0d2a27" : "#1e2026", cursor: "pointer", transition: "all .2s" }}
          >
            <input id="fi" type="file" accept="image/*" multiple style={{ display: "none" }} onChange={(e) => handleFiles(e.target.files)} />
            <div style={{ fontSize: "1.8rem", marginBottom: "0.4rem" }}>📋</div>
            <div style={{ fontSize: "0.82rem", color: "#6b7280", fontFamily: "monospace", lineHeight: 1.7 }}>
              <span style={{ color: "#4fd1c5", fontWeight: 600 }}>Hacé click para seleccionar fotos</span><br />
              o arrastrá acá las imágenes
            </div>
          </div>

          {images.length > 0 && (
            <>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(95px, 1fr))", gap: "0.5rem", marginTop: "0.7rem" }}>
                {images.map((f, i) => (
                  <div key={i} style={{ position: "relative", borderRadius: 6, overflow: "hidden", border: "1px solid #2a2d35", aspectRatio: "3/4", background: "#1e2026" }}>
                    <img src={URL.createObjectURL(f)} style={{ width: "100%", height: "100%", objectFit: "cover" }} alt="" />
                    <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: "0.15rem 0.35rem", background: "rgba(0,0,0,.75)", fontFamily: "monospace", fontSize: "0.56rem", color: "#4fd1c5", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.name}</div>
                    <button onClick={(e) => { e.stopPropagation(); removeImage(i); }} style={{ position: "absolute", top: 3, right: 3, width: 18, height: 18, borderRadius: "50%", background: "rgba(0,0,0,.8)", border: "none", color: "#fff", cursor: "pointer", fontSize: "0.65rem" }}>✕</button>
                  </div>
                ))}
              </div>
              <div style={{ fontFamily: "monospace", fontSize: "0.7rem", color: "#6b7280", marginTop: "0.4rem" }}>
                <strong style={{ color: "#4fd1c5" }}>{images.length}</strong> imagen{images.length > 1 ? "s" : ""} cargada{images.length > 1 ? "s" : ""}
              </div>
            </>
          )}
        </Card>

        {/* Template */}
        <Card>
          <StepHeader emoji="📎" title={<>Template Excel <span style={{ fontSize: "0.7rem", color: "#6b7280", fontWeight: 400 }}>(opcional)</span></>} desc="// Subí OTNº_VACIA_PARA_COMPLETAR_.xlsx para mantener el formato" />
          <input ref={templateRef} type="file" accept=".xlsx" style={{ fontFamily: "monospace", fontSize: "0.75rem", color: "#6b7280", background: "#1e2026", border: "1px solid #2a2d35", borderRadius: 6, padding: "0.35rem 0.65rem", width: "100%", cursor: "pointer" }} />
          <div style={{ fontFamily: "monospace", fontSize: "0.67rem", color: "#3a4455", marginTop: "0.3rem" }}>Sin el template se descarga igual, pero sin el formato visual del formulario.</div>
        </Card>

        {/* Step 2: Sheet */}
        <Card active={hasImages}>
          <StepHeader num="2" active={hasImages} title="Tipo de formulario" desc="// Hoja del Excel a completar" />
          <div style={{ display: "flex", gap: "0.7rem" }}>
            {["Parado", "Sentado"].map((s) => (
              <button key={s} onClick={() => setSheet(s)} style={{ flex: 1, padding: "0.65rem", border: `1px solid ${sheet === s ? "#4fd1c5" : "#2a2d35"}`, borderRadius: 8, background: sheet === s ? "#0d2a27" : "#1e2026", color: sheet === s ? "#4fd1c5" : "#6b7280", cursor: "pointer", fontSize: "0.82rem", fontWeight: 600, textAlign: "center", fontFamily: "inherit" }}>
                {s === "Parado" ? "🦾" : "🦽"} {s}
                <div style={{ fontSize: "0.6rem", fontFamily: "monospace", color: sheet === s ? "#2d8f87" : "#4a5568", marginTop: 2, fontWeight: 400 }}>
                  {s === "Parado" ? "Bipedestador / Prono-Supino" : "Silla de ruedas"}
                </div>
              </button>
            ))}
          </div>
        </Card>

        {/* Step 3: Process */}
        <Card active={hasImages}>
          <StepHeader num="3" active={hasImages} title="Extraer datos con IA" desc="// Claude lee la imagen y completa los campos" />
          <button disabled={!hasImages || processing} onClick={processImages}
            style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", padding: "0.6rem 1.3rem", border: "none", borderRadius: 8, cursor: hasImages && !processing ? "pointer" : "not-allowed", fontWeight: 600, fontSize: "0.85rem", background: "#4fd1c5", color: "#000", opacity: hasImages && !processing ? 1 : 0.35, fontFamily: "inherit" }}>
            {processing ? "⏳ Procesando…" : "✨ Procesar imágenes"}
          </button>

          {(processing || progress > 0) && (
            <div style={{ marginTop: "0.7rem" }}>
              <div style={{ height: 3, background: "#2a2d35", borderRadius: 2, marginBottom: "0.35rem", overflow: "hidden" }}>
                <div style={{ height: "100%", background: "#4fd1c5", borderRadius: 2, width: `${progress}%`, transition: "width .4s ease" }} />
              </div>
              <div style={{ fontFamily: "monospace", fontSize: "0.72rem", color: "#6b7280" }}>{progressMsg}</div>
            </div>
          )}

          {alert && (
            <div style={{ padding: "0.65rem 0.9rem", borderRadius: 8, fontSize: "0.78rem", fontFamily: "monospace", marginTop: "0.7rem", lineHeight: 1.6, background: alert.type === "e" ? "#2d1515" : "#0d2a1e", border: `1px solid ${alert.type === "e" ? "#553030" : "#1d5738"}`, color: alert.type === "e" ? "#fc8181" : "#48bb78" }}>
              {alert.type === "e" ? "✗" : "✓"} {alert.msg}
            </div>
          )}
        </Card>

        {/* Step 4: Results */}
        {extracted && (
          <Card active>
            <StepHeader done title="Revisión y descarga" desc="// Editá los valores si es necesario" />
            <div style={{ border: "1px solid #2a2d35", borderRadius: 8, overflow: "hidden", marginTop: "0.7rem" }}>
              {/* Header */}
              <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1.4fr 0.55fr", background: "#1e2026", fontFamily: "monospace", fontSize: "0.65rem", color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.05em", borderBottom: "1px solid #2a2d35" }}>
                <div style={{ padding: "0.35rem 0.6rem", borderRight: "1px solid #2a2d35" }}>Campo</div>
                <div style={{ padding: "0.35rem 0.6rem", borderRight: "1px solid #2a2d35" }}>Valor extraído</div>
                <div style={{ padding: "0.35rem 0.6rem" }}>Celda</div>
              </div>
              {FIELD_MAP[sheet].map((f, i) => (
                <div key={f.f} style={{ display: "grid", gridTemplateColumns: "1.2fr 1.4fr 0.55fr", borderBottom: i < FIELD_MAP[sheet].length - 1 ? "1px solid #2a2d35" : "none" }}>
                  <div style={{ padding: "0.35rem 0.6rem", fontSize: "0.7rem", color: "#6b7280", fontFamily: "monospace", borderRight: "1px solid #2a2d35" }}>{f.l}</div>
                  <div style={{ padding: "0.35rem 0.6rem", borderRight: "1px solid #2a2d35" }}>
                    <input value={getValue(f.f)} onChange={(e) => setValue(f.f, e.target.value)} placeholder="—"
                      style={{ background: "transparent", border: "none", color: "#f6ad55", fontWeight: 500, fontSize: "0.78rem", width: "100%", outline: "none", fontFamily: "inherit" }} />
                  </div>
                  <div style={{ padding: "0.35rem 0.6rem", fontSize: "0.65rem", color: "#3a4455", fontFamily: "monospace" }}>{f.c}</div>
                </div>
              ))}
            </div>
            <button onClick={downloadExcel} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem", width: "100%", padding: "0.8rem", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 600, fontSize: "0.95rem", background: "#48bb78", color: "#000", marginTop: "1.1rem", fontFamily: "inherit" }}>
              ⬇ Descargar Excel completado
            </button>
          </Card>
        )}
      </div>
    </main>
  );
}

function Card({ children, active }) {
  return (
    <div style={{ background: "#16181c", border: `1px solid ${active ? "#4fd1c5" : "#2a2d35"}`, borderRadius: 10, padding: "1.25rem", marginBottom: "0.875rem" }}>
      {children}
    </div>
  );
}

function StepHeader({ num, done, active, emoji, title, desc }) {
  const bg = done ? "#48bb78" : active ? "#4fd1c5" : "#1e2026";
  const color = done || active ? "#000" : "#6b7280";
  const border = done ? "#48bb78" : active ? "#4fd1c5" : "#2a2d35";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "0.7rem", marginBottom: "0.9rem" }}>
      <div style={{ width: 26, height: 26, borderRadius: "50%", background: emoji ? "#2a1f00" : bg, border: `1px solid ${emoji ? "#f6ad55" : border}`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "monospace", fontSize: emoji ? "0.85rem" : "0.72rem", color: emoji ? "#f6ad55" : color, fontWeight: 700, flexShrink: 0 }}>
        {emoji || (done ? "✓" : num)}
      </div>
      <div>
        <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>{title}</div>
        {desc && <div style={{ fontSize: "0.72rem", color: "#6b7280", fontFamily: "monospace", marginTop: 2 }}>{desc}</div>}
      </div>
    </div>
  );
}
