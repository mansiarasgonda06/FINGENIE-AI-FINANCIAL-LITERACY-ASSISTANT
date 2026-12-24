import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge, Card, SectionHeader } from '@/components/ui';
import { useAuth } from '@/contexts/AuthContext';
import { formatCurrency } from '@/utils/format';

const CONCEPTS = [
  {
    title: 'What is Investing?',
    body: 'Putting money into assets aiming to grow purchasing power over time while accepting market fluctuations.',
  },
  {
    title: 'Stocks (Equity)',
    body: 'Fractional ownership in public companies traded on exchanges like NSE and BSE. Long-term potential comes with short-term volatility.',
  },
  {
    title: 'Mutual Funds',
    body: 'Pooled funds managed by SEBI-registered AMCs holding diversified baskets of equities, bonds, or both.',
  },
  {
    title: 'SIP',
    body: 'Systematic Investment Plan—investing a fixed amount regularly (e.g., monthly) to encourage discipline and rupee-cost averaging.',
  },
  {
    title: 'Fixed Deposit (FD)',
    body: 'Predetermined interest rate bank deposit with high stability for short-term certainty; post-tax returns may trail inflation.',
  },
  {
    title: 'Diversification',
    body: 'Spreading exposure across asset classes and sectors so one setback cannot derail your entire plan.',
  },
  {
    title: 'Risk Tolerance',
    body: 'Your personal emotional and financial ability to handle temporary declines without panic-selling.',
  },
  {
    title: 'Compound Interest',
    body: 'Earning returns on both your original principal and previously accumulated earnings over long horizons.',
  },
];

type CalcTab = 'compound' | 'sip' | 'savings' | 'inflation';

export function InvestmentBasicsPage() {
  const { currency } = useAuth();
  const [tab, setTab] = useState<CalcTab>('compound');

  // Compound Interest inputs
  const [ciPrincipal, setCiPrincipal] = useState(10000);
  const [ciRate, setCiRate] = useState(8);
  const [ciYears, setCiYears] = useState(10);
  const [ciFreq, setCiFreq] = useState(1);

  // SIP inputs
  const [sipMonthly, setSipMonthly] = useState(2000);
  const [sipRate, setSipRate] = useState(12);
  const [sipYears, setSipYears] = useState(10);

  // Savings inputs
  const [savInitial, setSavInitial] = useState(5000);
  const [savMonthly, setSavMonthly] = useState(3000);
  const [savRate, setSavRate] = useState(4);
  const [savYears, setSavYears] = useState(5);

  // Inflation inputs
  const [infAmount, setInfAmount] = useState(10000);
  const [infRate, setInfRate] = useState(6);
  const [infYears, setInfYears] = useState(10);

  const safeNum = (v: number, min = 0, max = 1e9) => Math.max(min, Math.min(max, Number.isFinite(v) ? v : 0));

  const compoundSeries = useMemo(() => {
    const P = safeNum(ciPrincipal);
    const r = safeNum(ciRate, 0, 100) / 100;
    const tMax = Math.round(safeNum(ciYears, 1, 50));
    const n = safeNum(ciFreq, 1, 12);
    return Array.from({ length: tMax + 1 }, (_, year) => {
      const value = P * Math.pow(1 + r / n, n * year);
      return { year: `Y${year}`, value: Math.round(value), principal: Math.round(P) };
    });
  }, [ciPrincipal, ciRate, ciYears, ciFreq]);

  const sipSeries = useMemo(() => {
    const m = safeNum(sipMonthly);
    const annual = safeNum(sipRate, 0, 100) / 100;
    const r = annual / 12;
    const years = Math.round(safeNum(sipYears, 1, 50));
    return Array.from({ length: years + 1 }, (_, y) => {
      const months = y * 12;
      const invested = m * months;
      const value = r === 0 ? invested : m * ((Math.pow(1 + r, months) - 1) / r) * (1 + r);
      return { year: `Y${y}`, invested: Math.round(invested), value: Math.round(value) };
    });
  }, [sipMonthly, sipRate, sipYears]);

  const savingsSeries = useMemo(() => {
    const init = safeNum(savInitial);
    const m = safeNum(savMonthly);
    const r = safeNum(savRate, 0, 50) / 100 / 12;
    const years = Math.round(safeNum(savYears, 1, 50));
    return Array.from({ length: years + 1 }, (_, y) => {
      const n = y * 12;
      const fvInit = init * Math.pow(1 + r, n);
      const fvM = r === 0 ? m * n : m * ((Math.pow(1 + r, n) - 1) / r);
      return { year: `Y${y}`, value: Math.round(fvInit + fvM), contributed: Math.round(init + m * n) };
    });
  }, [savInitial, savMonthly, savRate, savYears]);

  const inflationSeries = useMemo(() => {
    const amt = safeNum(infAmount);
    const r = safeNum(infRate, 0, 50) / 100;
    const years = Math.round(safeNum(infYears, 1, 50));
    return Array.from({ length: years + 1 }, (_, y) => {
      const futureCost = amt * Math.pow(1 + r, y);
      const purchasingPower = amt / Math.pow(1 + r, y);
      return { year: `Y${y}`, futureCost: Math.round(futureCost), power: Math.round(purchasingPower) };
    });
  }, [infAmount, infRate, infYears]);

  const ciFinal = compoundSeries[compoundSeries.length - 1];
  const sipFinal = sipSeries[sipSeries.length - 1];
  const savFinal = savingsSeries[savingsSeries.length - 1];
  const infFinal = inflationSeries[inflationSeries.length - 1];

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Investment Basics & Calculators"
        subtitle="Explore foundational concepts and run clearly labeled hypothetical math scenarios."
        action={<Badge variant="gold">Hypothetical Educational Projections</Badge>}
      />

      {/* Concept Cards */}
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {CONCEPTS.map((c) => (
          <Card key={c.title} className="p-4 sm:p-5">
            <h2 className="font-heading font-semibold text-sm text-forest">{c.title}</h2>
            <p className="text-xs text-muted mt-1.5 leading-relaxed">{c.body}</p>
          </Card>
        ))}
      </div>

      {/* Interactive Calculators */}
      <Card className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-line pb-4">
          <div>
            <h2 className="font-heading font-bold text-lg text-charcoal">Interactive Financial Calculators</h2>
            <p className="text-xs text-muted mt-0.5">
              All projected figures below are hypothetical mathematical illustrations, not guaranteed returns.
            </p>
          </div>
          <div className="inline-flex flex-wrap bg-ivory border border-line rounded-control p-1 gap-0.5">
            {[
              ['compound', 'Compound Interest'],
              ['sip', 'SIP Educational'],
              ['savings', 'Savings'],
              ['inflation', 'Inflation'],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id as CalcTab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                  tab === id ? 'bg-forest text-white' : 'text-muted hover:text-charcoal'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {tab === 'compound' && (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-4 space-y-4">
              <div>
                <label className="text-xs font-medium text-charcoal block mb-1">Initial Principal ({currency})</label>
                <input type="number" min="0" className="input-field tabular-nums" value={ciPrincipal} onChange={(e) => setCiPrincipal(Number(e.target.value))} />
              </div>
              <div>
                <label className="text-xs font-medium text-charcoal block mb-1">Hypothetical Annual Rate (%)</label>
                <input type="number" min="0" max="50" step="0.5" className="input-field tabular-nums" value={ciRate} onChange={(e) => setCiRate(Number(e.target.value))} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-charcoal block mb-1">Years</label>
                  <input type="number" min="1" max="50" className="input-field tabular-nums" value={ciYears} onChange={(e) => setCiYears(Number(e.target.value))} />
                </div>
                <div>
                  <label className="text-xs font-medium text-charcoal block mb-1">Compounding</label>
                  <select className="input-field" value={ciFreq} onChange={(e) => setCiFreq(Number(e.target.value))}>
                    <option value={1}>Yearly</option>
                    <option value={4}>Quarterly</option>
                    <option value={12}>Monthly</option>
                  </select>
                </div>
              </div>
              <div className="rounded-control bg-obsidian text-white p-4 space-y-1">
                <p className="text-[11px] uppercase tracking-wider text-gold">Hypothetical Future Value</p>
                <p className="font-heading text-2xl font-bold tabular-nums">{formatCurrency(ciFinal.value, currency)}</p>
                <p className="text-xs text-white/70 tabular-nums">
                  Illustrative interest earned: {formatCurrency(ciFinal.value - ciFinal.principal, currency)}
                </p>
              </div>
            </div>
            <div className="lg:col-span-8 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={compoundSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7E4DC" vertical={false} />
                  <XAxis dataKey="year" tick={{ fill: '#777D82', fontSize: 12 }} />
                  <YAxis tick={{ fill: '#777D82', fontSize: 12 }} />
                  <Tooltip formatter={(val: number) => formatCurrency(val, currency)} />
                  <Area type="monotone" dataKey="value" name="Projected Value" stroke="#123C32" fill="#123C32" fillOpacity={0.14} strokeWidth={2} />
                  <Area type="monotone" dataKey="principal" name="Principal" stroke="#C6A66A" fill="#C6A66A" fillOpacity={0.1} strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {tab === 'sip' && (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-4 space-y-4">
              <div>
                <label className="text-xs font-medium text-charcoal block mb-1">Monthly SIP ({currency})</label>
                <input type="number" min="100" className="input-field tabular-nums" value={sipMonthly} onChange={(e) => setSipMonthly(Number(e.target.value))} />
              </div>
              <div>
                <label className="text-xs font-medium text-charcoal block mb-1">Hypothetical Return (% p.a.)</label>
                <input type="number" min="0" max="40" step="0.5" className="input-field tabular-nums" value={sipRate} onChange={(e) => setSipRate(Number(e.target.value))} />
              </div>
              <div>
                <label className="text-xs font-medium text-charcoal block mb-1">Time Horizon (Years)</label>
                <input type="number" min="1" max="50" className="input-field tabular-nums" value={sipYears} onChange={(e) => setSipYears(Number(e.target.value))} />
              </div>
              <div className="rounded-control bg-obsidian text-white p-4 space-y-1">
                <p className="text-[11px] uppercase tracking-wider text-gold">Hypothetical Projected Value</p>
                <p className="font-heading text-2xl font-bold tabular-nums">{formatCurrency(sipFinal.value, currency)}</p>
                <p className="text-xs text-white/70 tabular-nums">
                  Total invested: {formatCurrency(sipFinal.invested, currency)} · Est. gain: {formatCurrency(sipFinal.value - sipFinal.invested, currency)}
                </p>
              </div>
            </div>
            <div className="lg:col-span-8 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={sipSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7E4DC" vertical={false} />
                  <XAxis dataKey="year" tick={{ fill: '#777D82', fontSize: 12 }} />
                  <YAxis tick={{ fill: '#777D82', fontSize: 12 }} />
                  <Tooltip formatter={(val: number) => formatCurrency(val, currency)} />
                  <Area type="monotone" dataKey="value" name="Projected Value" stroke="#123C32" fill="#123C32" fillOpacity={0.14} strokeWidth={2} />
                  <Area type="monotone" dataKey="invested" name="Amount Invested" stroke="#C6A66A" fill="#C6A66A" fillOpacity={0.15} strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {tab === 'savings' && (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-4 space-y-4">
              <div>
                <label className="text-xs font-medium text-charcoal block mb-1">Starting Savings ({currency})</label>
                <input type="number" min="0" className="input-field tabular-nums" value={savInitial} onChange={(e) => setSavInitial(Number(e.target.value))} />
              </div>
              <div>
                <label className="text-xs font-medium text-charcoal block mb-1">Monthly Deposit ({currency})</label>
                <input type="number" min="0" className="input-field tabular-nums" value={savMonthly} onChange={(e) => setSavMonthly(Number(e.target.value))} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-charcoal block mb-1">Interest (% p.a.)</label>
                  <input type="number" min="0" max="30" step="0.25" className="input-field tabular-nums" value={savRate} onChange={(e) => setSavRate(Number(e.target.value))} />
                </div>
                <div>
                  <label className="text-xs font-medium text-charcoal block mb-1">Years</label>
                  <input type="number" min="1" max="50" className="input-field tabular-nums" value={savYears} onChange={(e) => setSavYears(Number(e.target.value))} />
                </div>
              </div>
              <div className="rounded-control bg-obsidian text-white p-4 space-y-1">
                <p className="text-[11px] uppercase tracking-wider text-gold">Illustrative Savings Total</p>
                <p className="font-heading text-2xl font-bold tabular-nums">{formatCurrency(savFinal.value, currency)}</p>
                <p className="text-xs text-white/70 tabular-nums">
                  Total contributed: {formatCurrency(savFinal.contributed, currency)}
                </p>
              </div>
            </div>
            <div className="lg:col-span-8 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={savingsSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7E4DC" vertical={false} />
                  <XAxis dataKey="year" tick={{ fill: '#777D82', fontSize: 12 }} />
                  <YAxis tick={{ fill: '#777D82', fontSize: 12 }} />
                  <Tooltip formatter={(val: number) => formatCurrency(val, currency)} />
                  <Area type="monotone" dataKey="value" name="Projected Balance" stroke="#123C32" fill="#123C32" fillOpacity={0.14} strokeWidth={2} />
                  <Area type="monotone" dataKey="contributed" name="Contributed" stroke="#C6A66A" fill="#C6A66A" fillOpacity={0.12} strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {tab === 'inflation' && (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-4 space-y-4">
              <div>
                <label className="text-xs font-medium text-charcoal block mb-1">Today’s Amount ({currency})</label>
                <input type="number" min="0" className="input-field tabular-nums" value={infAmount} onChange={(e) => setInfAmount(Number(e.target.value))} />
              </div>
              <div>
                <label className="text-xs font-medium text-charcoal block mb-1">Assumed Inflation (% p.a.)</label>
                <input type="number" min="0" max="30" step="0.5" className="input-field tabular-nums" value={infRate} onChange={(e) => setInfRate(Number(e.target.value))} />
              </div>
              <div>
                <label className="text-xs font-medium text-charcoal block mb-1">Years Ahead</label>
                <input type="number" min="1" max="50" className="input-field tabular-nums" value={infYears} onChange={(e) => setInfYears(Number(e.target.value))} />
              </div>
              <div className="rounded-control bg-obsidian text-white p-4 space-y-1">
                <p className="text-[11px] uppercase tracking-wider text-gold">Future Equivalent Cost</p>
                <p className="font-heading text-2xl font-bold tabular-nums">{formatCurrency(infFinal.futureCost, currency)}</p>
                <p className="text-xs text-white/70 tabular-nums">
                  Purchasing power of {formatCurrency(infAmount, currency)} drops to {formatCurrency(infFinal.power, currency)}
                </p>
              </div>
            </div>
            <div className="lg:col-span-8 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={inflationSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7E4DC" vertical={false} />
                  <XAxis dataKey="year" tick={{ fill: '#777D82', fontSize: 12 }} />
                  <YAxis tick={{ fill: '#777D82', fontSize: 12 }} />
                  <Tooltip formatter={(val: number) => formatCurrency(val, currency)} />
                  <Area type="monotone" dataKey="futureCost" name="Future Cost" stroke="#9E3A36" fill="#9E3A36" fillOpacity={0.12} strokeWidth={2} />
                  <Area type="monotone" dataKey="power" name="Purchasing Power" stroke="#123C32" fill="#123C32" fillOpacity={0.12} strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        <p className="text-[11px] text-muted border-t border-line pt-3">
          Disclaimer: Calculations ignore taxes, fund expenses, and real-world market volatility. Mutual fund and equity returns are never guaranteed.
        </p>
      </Card>
    </div>
  );
}
