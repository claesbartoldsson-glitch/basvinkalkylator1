import React, { useMemo, useState } from "react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, LabelList, Legend } from "recharts";

const tokens = {
  inputBg: "#E3F2FD",
  constantBg: "#F5F5F5",
  outputBg: "#E8F5E9",
  border: "#E5E7EB",
  text: "#111827",
  subtext: "#6B7280",
  danger: "#EF4444",
  pageBg: "#F6F7FB",
} as const;

const Card = ({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) => (
  <div className="rounded-xl shadow-md p-4 border" style={{ backgroundColor: "#FFFFFF", borderColor: tokens.border }}>
    <div>
      <h2 className="text-sm font-semibold" style={{ color: tokens.text }}>{title}</h2>
      {subtitle && <p className="text-xs mt-0.5" style={{ color: tokens.subtext }}>{subtitle}</p>}
    </div>
    <div className="mt-3 text-sm">{children}</div>
  </div>
);

function Field({ label, type = "number", bg, suffix, value, onChange, step, decimals }: {
  label: string; type?: string; bg?: string; suffix?: string; value: number | string; onChange: (v: number) => void; step?: number; decimals?: number;
}) {
  const display = typeof value === "number" && typeof decimals === "number" ? value.toFixed(decimals) : value;
  return (
    <label className="block text-sm">
      <div className="text-xs mb-0.5" style={{ color: tokens.subtext }}>{label}</div>
      <div className="flex items-center gap-1">
        <input
          type={type}
          step={step}
          className="w-full rounded-md border px-2 py-1 text-sm outline-none focus:ring-2 focus:ring-opacity-30"
          style={{ backgroundColor: bg || "#fff", borderColor: tokens.border }}
          value={display}
          onChange={(e) => onChange(Number(e.target.value))}
        />
        {suffix && <span className="text-xs" style={{ color: tokens.subtext }}>{suffix}</span>}
      </div>
    </label>
  );
}

interface Inputs { V: number; A0: number; Rv: number; Sm: number; St: number; Af: number; gPerPct: number; rho: number; }
interface Outputs {
  B10: number; T: number; M: number; S: number;
  checks: { totalVol: number; blendSugar_gL: number; finalAlcohol_pct: number; };
  feasible: boolean;
}

function compute(inp: Inputs): Outputs {
  const { V, A0, Rv, Sm, St, Af, gPerPct, rho } = inp;
  const B10 = (Af - St / gPerPct) / 100;
  const A0frac = A0 / 100;
  const T = (V * A0frac) / B10;
  const numeratorM = St * T - V * Rv - rho * (T - V);
  const denomM = Sm - rho;
  const M = numeratorM / denomM;
  const S = rho * (T - V - M);
  const totalVol = V + M + S / rho;
  const blendSugar_gL = (M * Sm + S + V * Rv) / totalVol;
  const finalAlcohol_pct = (V * A0frac) / totalVol * 100 + (St / gPerPct);
  const feasible = M >= 0 && S >= 0 && Number.isFinite(M) && Number.isFinite(S) && B10 > 0 && denomM !== 0;
  return { B10, T, M, S, checks: { totalVol, blendSugar_gL, finalAlcohol_pct }, feasible };
}

function nearly(a: number, b: number, tol = 1e-6) { return Math.abs(a - b) <= tol; }
function runTests() {
  const tests: { name: string; inp: Inputs }[] = [
    { name: "Default", inp: { V: 1000, A0: 11.5, Rv: 3, Sm: 200, St: 24, Af: 12.5, gPerPct: 16.5, rho: 1590 } },
    { name: "Låg RS vin", inp: { V: 500, A0: 12.0, Rv: 1, Sm: 190, St: 24, Af: 12.5, gPerPct: 16.5, rho: 1590 } },
    { name: "Hög mustsocker", inp: { V: 1000, A0: 11.5, Rv: 3, Sm: 240, St: 24, Af: 12.5, gPerPct: 16.5, rho: 1590 } },
  ];
  return tests.map((t) => {
    const o = compute(t.inp);
    const ok1 = nearly(o.checks.blendSugar_gL, t.inp.St, 1e-3);
    const ok2 = nearly(o.checks.finalAlcohol_pct, t.inp.Af, 1e-3);
    const ok3 = nearly(o.checks.totalVol, o.T, 1e-3);
    return { name: t.name, pass: o.feasible && ok1 && ok2 && ok3 };
  });
}

export default function App() {
  const [V, setV] = useState(1000);
  const [A0, setA0] = useState(11.5);
  const [Rv, setRv] = useState(3);
  const [Sm, setSm] = useState(200);
  const [St, setSt] = useState(24);
  const [Af, setAf] = useState(12.5);
  const [gPerPct, setGPerPct] = useState(16.5);
  const [rho, setRho] = useState(1590);
  const [pressureFactor, setPressureFactor] = useState(0.25);

  const out = useMemo(() => compute({ V, A0, Rv, Sm, St, Af, gPerPct, rho }), [V, A0, Rv, Sm, St, Af, gPerPct, rho]);

  const sugarFromMustPerL = (out.M * Sm) / out.T;
  const sugarFromSugarPerL = out.S / out.T;
  const rsFromWinePerL = (V * Rv) / out.T;
  const fermentableSugarPerL = sugarFromMustPerL + sugarFromSugarPerL + rsFromWinePerL;
  const pressureBar = pressureFactor * fermentableSugarPerL;
  const maxY = Math.max(St, fermentableSugarPerL);

  const GreenDot = () => <span className="inline-block w-2 h-2 rounded-full" style={{ backgroundColor: "#2E7D32" }} />;

  const handleExport = async () => {
    try {
      const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([import("jspdf"), import("html2canvas")]);
      const element = document.getElementById("calc-root");
      if (!element) return;
      const canvas = await html2canvas(element as HTMLElement, { scale: 2, backgroundColor: "#FFFFFF" });
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF("p", "mm", "a4");
      const pdfW = pdf.internal.pageSize.getWidth();
      const pdfH = (canvas.height * pdfW) / canvas.width;
      pdf.addImage(imgData, "PNG", 0, 0, pdfW, pdfH);
      pdf.save("basvinkalkylator.pdf");
    } catch (err) { window.print(); }
  };

  return (
    <div id="calc-root" className="min-h-screen p-4 md:p-6" style={{ backgroundColor: tokens.pageBg }}>
      <div className="max-w-5xl mx-auto space-y-5">
        <header className="mb-1">
          <h1 className="text-lg md:text-xl font-bold" style={{ color: tokens.text }}>Ästad Vingård – Basvin‑kalkylator</h1>
        </header>

        <div className="grid grid-cols-2 gap-4">
          <Card title="Input" subtitle="Det du fyller i">
            <div className="grid grid-cols-1 gap-2">
              <Field label="Vinvolym" bg={tokens.inputBg} suffix="L" value={V} onChange={setV} />
              <Field label="Vinets alkohol" bg={tokens.inputBg} suffix="%" value={A0} onChange={setA0} step={0.05} decimals={2} />
              <Field label="RS i basvin" bg={tokens.inputBg} suffix="g/L" value={Rv} onChange={setRv} step={0.1} decimals={1} />
              <Field label="Mustens socker" bg={tokens.inputBg} suffix="g/L" value={Sm} onChange={setSm} />
              <Field label="Målsocker i blandningen" bg={tokens.inputBg} suffix="g/L" value={St} onChange={setSt} />
              <Field label="Slutlig alkohol mål" bg={tokens.inputBg} suffix="%" value={Af} onChange={setAf} step={0.05} decimals={2} />
            </div>
          </Card>

          <Card title="Antaganden" subtitle="Justera enligt labb/linje">
            <div className="grid grid-cols-1 gap-2">
              <Field label="g/L per 1 %-vol" bg={tokens.constantBg} value={gPerPct} onChange={setGPerPct} step={0.05} decimals={2} />
              <Field label="Densitet sackaros" bg={tokens.constantBg} suffix="g/L" value={rho} onChange={setRho} />
              <Field label="Tryckfaktor (bar per g/L jäsbart socker)" bg={tokens.constantBg} value={pressureFactor} onChange={setPressureFactor} step={0.01} decimals={2} />
            </div>
          </Card>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Card title="Resultat" subtitle="Uträknade värden">
            <div className="grid grid-cols-1 gap-2 text-sm">
              <div className="rounded-md p-2 border flex justify-between items-center" style={{ backgroundColor: tokens.outputBg, borderColor: tokens.border }}>
                <span className="text-xs" style={{ color: tokens.subtext }}>Total målvolym</span>
                <span className="flex items-center gap-1 font-semibold" style={{ color: tokens.text }}><GreenDot />{out.T.toFixed(2)} L</span>
              </div>
              <div className="rounded-md p-2 border flex justify-between items-center" style={{ backgroundColor: tokens.outputBg, borderColor: tokens.border }}>
                <span className="text-xs" style={{ color: tokens.subtext }}>Mustvolym</span>
                <span className="flex items-center gap-1 font-semibold" style={{ color: tokens.text }}><GreenDot />{out.M.toFixed(2)} L</span>
              </div>
              <div className="rounded-md p-2 border flex justify-between items-center" style={{ backgroundColor: tokens.outputBg, borderColor: tokens.border }}>
                <span className="text-xs" style={{ color: tokens.subtext }}>Tillsatt socker</span>
                <span className="flex items-center gap-1 font-semibold" style={{ color: tokens.text }}><GreenDot />{out.S.toFixed(0)} g</span>
              </div>
              <div className="rounded-md p-2 border flex justify-between items-center" style={{ backgroundColor: tokens.outputBg, borderColor: tokens.border }}>
                <span className="text-xs" style={{ color: tokens.subtext }}>Teoretiskt tryck från jäsning</span>
                <span className="flex items-center gap-1 font-semibold" style={{ color: tokens.text }}><GreenDot />{pressureBar.toFixed(2)} bar</span>
              </div>
            </div>
            {!out.feasible && (
              <div className="rounded-md p-2 border mt-2 text-xs" style={{ borderColor: tokens.danger, color: tokens.danger }}>
                Kombinationsvärdena är omöjliga. Justera mustsocker, vinets alkohol, målsocker eller slutlig alkohol.
              </div>
            )}
          </Card>

          <Card title="Socker per liter — källfördelning">
            <div className="w-full" style={{ height: 200 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={[{ name: "Batch", must: sugarFromMustPerL, sugar: sugarFromSugarPerL, wineRS: rsFromWinePerL }]}
                  margin={{ top: 5, right: 10, left: -35, bottom: 0 }}
                  barCategoryGap="20%"
                  barSize={80}
                >
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: tokens.subtext }} />
                  <YAxis domain={[0, maxY]} tick={{ fontSize: 11, fill: tokens.subtext }} />
                  <Tooltip
                    formatter={(v: any, n: any) => {
                      const label = n === "must" ? "Socker från must" : n === "sugar" ? "Socker från strösocker" : "RS från basvin";
                      return [String(Number(v).toFixed(2)) + " g/L", label];
                    }}
                    wrapperStyle={{ fontSize: "11px" }}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px", color: tokens.text }} formatter={(value) => <span style={{ color: tokens.text }}>{value}</span>} />
                  <Bar dataKey="must" fill="#81C784" name="Socker från must">
                    <LabelList dataKey="must" position="top" formatter={(v: any) => String(Number(v).toFixed(2)) + " g/L"} style={{ fontSize: "11px" }} fill={tokens.text} />
                  </Bar>
                  <Bar dataKey="sugar" fill="#FFE082" name="Socker från strösocker">
                    <LabelList dataKey="sugar" position="top" formatter={(v: any) => String(Number(v).toFixed(2)) + " g/L"} style={{ fontSize: "11px" }} fill={tokens.text} />
                  </Bar>
                  <Bar dataKey="wineRS" fill="#64B5F6" name="RS från basvin">
                    <LabelList dataKey="wineRS" position="top" formatter={(v: any) => String(Number(v).toFixed(2)) + " g/L"} style={{ fontSize: "11px" }} fill={tokens.text} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        <div className="flex justify-end">
          <button onClick={handleExport} className="mt-2 px-3 py-2 rounded-md bg-blue-600 text-white hover:bg-blue-700 text-sm shadow">
            Exportera till PDF
          </button>
        </div>

        {runTests().some(t => !t.pass) && (
          <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md p-2">
            Ett eller flera inbyggda test fallerar. Kontrollera parametrar och formler.
          </div>
        )}
      </div>
    </div>
  );
}
