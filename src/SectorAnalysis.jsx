import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Info, Search, TrendingDown, TrendingUp } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { SNAPSHOT_DATE, buildSectorModel } from './sectorData';

const PERIODS = [
  { key: 'ret1M', label: '1M' },
  { key: 'ret3M', label: '3M' },
  { key: 'ret6M', label: '6M' },
  { key: 'ret1Y', label: '1Y' },
];

const fmtCr = (v) => {
  const abs = Math.abs(v);
  if (abs >= 100000) return `₹${(v / 100000).toFixed(2)} L Cr`;
  if (abs >= 1000) return `₹${(v / 1000).toFixed(1)}K Cr`;
  return `₹${v.toLocaleString('en-IN')} Cr`;
};
// TradingView uses "_" for "&" and "-" in NSE symbols (M&M -> NSE:M_M, BAJAJ-AUTO -> NSE:BAJAJ_AUTO).
const tvUrl = (sym) =>
  `https://www.tradingview.com/chart/?symbol=${encodeURIComponent(`NSE:${sym.replace(/[&-]/g, '_')}`)}&interval=1M`;
const openTv = (sym) => window.open(tvUrl(sym), '_blank', 'noopener,noreferrer');

const TickerLink = ({ symbol }) => (
  <a
    href={tvUrl(symbol)}
    target="_blank"
    rel="noopener noreferrer"
    onClick={(e) => e.stopPropagation()}
    title={`Open ${symbol} monthly chart on TradingView`}
    className="font-mono font-bold text-indigo-400 hover:underline"
  >
    {symbol}
  </a>
);

const fmtPct = (v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}%`;
const pctCls = (v) => (v >= 0 ? 'text-emerald-400' : 'text-rose-400');

export default function SectorAnalysis({ dark, card, subText, inputCls, onOpenStock }) {
  const sectors = useMemo(() => buildSectorModel(), []);
  const byScore = useMemo(() => [...sectors].sort((a, b) => b.score - a.score), [sectors]);
  const [period, setPeriod] = useState('ret1M');
  const [selectedId, setSelectedId] = useState(byScore[0].id);
  const [dirQuery, setDirQuery] = useState('');
  const [dirSector, setDirSector] = useState('ALL');
  const [dirSort, setDirSort] = useState({ key: 'mcap', dir: 'desc' });

  const selected = sectors.find((s) => s.id === selectedId) || byScore[0];
  const leader = byScore[0];
  const inflows = byScore.slice(0, 3);
  const outflows = byScore.slice(-3).reverse();

  const gridStroke = dark ? '#1e293b' : '#e2e8f0';
  const axisColor = dark ? '#94a3b8' : '#64748b';
  const tooltipStyle = {
    background: dark ? '#0f172a' : '#ffffff',
    border: `1px solid ${dark ? '#334155' : '#e2e8f0'}`,
    borderRadius: 8,
    fontSize: 12,
    color: dark ? '#e2e8f0' : '#0f172a',
  };

  const flowChartData = byScore.map((s) => ({ id: s.id, name: s.name, score: s.score, netFlow: s.netFlow }));
  const returnChartData = [...sectors]
    .sort((a, b) => b[period] - a[period])
    .map((s) => ({ id: s.id, name: s.name, value: s[period] }));
  const topStocksChart = selected.stocks.slice(0, 10).map((st) => ({ name: st.symbol, weight: +st.weight.toFixed(1), mcap: st.mcap }));

  const allStocks = useMemo(
    () =>
      sectors.flatMap((s) =>
        s.stocks.map((st) => ({ ...st, sectorId: s.id, sectorName: s.name, sectorRet1M: s.ret1M }))
      ),
    [sectors]
  );
  const totalMarketMcap = allStocks.reduce((sum, st) => sum + st.mcap, 0);

  const directory = useMemo(() => {
    const q = dirQuery.trim().toUpperCase();
    const rows = allStocks.filter(
      (st) =>
        (dirSector === 'ALL' || st.sectorId === dirSector) &&
        (!q || st.symbol.includes(q) || st.name.toUpperCase().includes(q))
    );
    const mult = dirSort.dir === 'asc' ? 1 : -1;
    rows.sort((a, b) => {
      const av = a[dirSort.key];
      const bv = b[dirSort.key];
      if (typeof av === 'string') return av.localeCompare(bv) * mult;
      return (av - bv) * mult;
    });
    return rows;
  }, [allStocks, dirQuery, dirSector, dirSort]);

  const toggleSort = (key) =>
    setDirSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'symbol' || key === 'name' || key === 'sectorName' ? 'asc' : 'desc' }));

  const SortHead = ({ k, children, align = 'left' }) => (
    <th
      onClick={() => toggleSort(k)}
      className={`px-3 py-2 font-semibold cursor-pointer select-none whitespace-nowrap text-${align}`}
    >
      <span className="inline-flex items-center gap-1">
        {children}
        {dirSort.key === k && (dirSort.dir === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />)}
      </span>
    </th>
  );

  return (
    <div className="space-y-4">
      {/* Snapshot notice */}
      <div className={`rounded-xl border px-3.5 py-2.5 flex items-start gap-2 text-xs ${card}`}>
        <Info className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
        <p className={subText}>
          <span className="font-semibold text-amber-400">Static snapshot · {SNAPSHOT_DATE}.</span> India (NSE) only. Market caps, sector
          returns and FII/DII flows are approximate, hand-maintained figures for relative comparison, not live quotes. Click a ticker to open its
          monthly TradingView chart, or the rest of a row for the research drawer. Edit <code className="font-mono">src/sectorData.js</code> to update.
        </p>
      </div>

      {/* Leader + inflow/outflow cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className={`rounded-2xl border p-4 ${card}`}>
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 mb-1">Leading Sector</div>
          <button type="button" onClick={() => setSelectedId(leader.id)} className="text-left">
            <div className="text-lg font-bold">{leader.name}</div>
          </button>
          <div className={`text-xs ${subText}`}>{leader.index}</div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
            <div>
              <div className={subText}>Flow score</div>
              <div className="font-mono font-bold text-emerald-400">{leader.score}</div>
            </div>
            <div>
              <div className={subText}>1M</div>
              <div className={`font-mono font-bold ${pctCls(leader.ret1M)}`}>{fmtPct(leader.ret1M)}</div>
            </div>
            <div>
              <div className={subText}>Net inst. flow</div>
              <div className={`font-mono font-bold ${pctCls(leader.netFlow)}`}>{fmtCr(leader.netFlow)}</div>
            </div>
          </div>
          <div className={`mt-3 text-xs ${subText}`}>
            Led by{' '}
            {leader.stocks.slice(0, 3).map((st, i) => (
              <span key={st.symbol}>
                <TickerLink symbol={st.symbol} />
                {i < 2 ? ', ' : ''}
              </span>
            ))}
          </div>
        </div>

        {[
          { title: 'Money Flowing In', list: inflows, icon: TrendingUp, color: 'text-emerald-400' },
          { title: 'Money Flowing Out', list: outflows, icon: TrendingDown, color: 'text-rose-400' },
        ].map(({ title, list, icon: Icon, color }) => (
          <div key={title} className={`rounded-2xl border p-4 ${card}`}>
            <div className={`text-[11px] font-bold uppercase tracking-wider mb-2 flex items-center gap-1.5 ${color}`}>
              <Icon className="w-3.5 h-3.5" />
              {title}
            </div>
            <ul className="space-y-1.5">
              {list.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(s.id)}
                    className={`w-full flex items-center justify-between text-xs rounded-lg px-2 py-1.5 ${dark ? 'hover:bg-slate-800' : 'hover:bg-slate-100'}`}
                  >
                    <span className="font-semibold">{s.name}</span>
                    <span className="flex items-center gap-3 font-mono">
                      <span className={pctCls(s.ret1M)}>{fmtPct(s.ret1M)}</span>
                      <span className={pctCls(s.netFlow)}>{fmtCr(s.netFlow)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      {/* Money flow chart + returns chart */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className={`rounded-2xl border p-4 ${card}`}>
          <h3 className="text-sm font-bold">Where Money Is Flowing</h3>
          <p className={`text-[11px] mb-3 ${subText}`}>
            Flow score = 1M &amp; 3M momentum + est. FII/DII net buying + volume surge. Click a bar to drill in.
          </p>
          <div style={{ height: 560 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={flowChartData} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
                <CartesianGrid horizontal={false} stroke={gridStroke} />
                <XAxis type="number" tick={{ fill: axisColor, fontSize: 11 }} />
                <YAxis type="category" dataKey="name" width={170} tick={{ fill: axisColor, fontSize: 11 }} interval={0} />
                <ReferenceLine x={0} stroke={axisColor} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  cursor={{ fill: dark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.05)' }}
                  formatter={(v, n, p) => [`${v}  (net flow ${fmtCr(p.payload.netFlow)})`, 'Flow score']}
                />
                <Bar dataKey="score" radius={[0, 4, 4, 0]} onClick={(d) => setSelectedId(d.id)} cursor="pointer">
                  {flowChartData.map((d) => (
                    <Cell
                      key={d.id}
                      fill={d.score >= 0 ? '#10b981' : '#f43f5e'}
                      fillOpacity={d.id === selected.id ? 1 : 0.7}
                      stroke={d.id === selected.id ? (dark ? '#f8fafc' : '#0f172a') : 'none'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className={`rounded-2xl border p-4 ${card}`}>
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-bold">Sector Returns</h3>
              <p className={`text-[11px] ${subText}`}>Sector index performance over the selected period.</p>
            </div>
            <div className={`flex p-0.5 rounded-lg border ${dark ? 'bg-slate-900 border-slate-800' : 'bg-slate-100 border-slate-200'}`}>
              {PERIODS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setPeriod(p.key)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold ${period === p.key ? 'bg-indigo-600 text-white' : subText}`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          <div style={{ height: 560 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={returnChartData} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
                <CartesianGrid horizontal={false} stroke={gridStroke} />
                <XAxis type="number" tick={{ fill: axisColor, fontSize: 11 }} unit="%" />
                <YAxis type="category" dataKey="name" width={170} tick={{ fill: axisColor, fontSize: 11 }} interval={0} />
                <ReferenceLine x={0} stroke={axisColor} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  cursor={{ fill: dark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.05)' }}
                  formatter={(v) => [fmtPct(v), 'Return']}
                />
                <Bar dataKey="value" radius={[0, 4, 4, 0]} onClick={(d) => setSelectedId(d.id)} cursor="pointer">
                  {returnChartData.map((d) => (
                    <Cell key={d.id} fill={d.value >= 0 ? '#6366f1' : '#f59e0b'} fillOpacity={d.id === selected.id ? 1 : 0.7} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* All sectors table */}
      <section className={`rounded-2xl border overflow-hidden ${card}`}>
        <div className="px-4 pt-4 pb-2">
          <h3 className="text-sm font-bold">All Sectors</h3>
          <p className={`text-[11px] ${subText}`}>Ranked by flow score. Click a row to see its leading stocks.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className={dark ? 'bg-slate-950/60 text-slate-400' : 'bg-slate-50 text-slate-500'}>
              <tr>
                <th className="px-3 py-2 text-left font-semibold">#</th>
                <th className="px-3 py-2 text-left font-semibold">Sector</th>
                <th className="px-3 py-2 text-right font-semibold">Flow Score</th>
                <th className="px-3 py-2 text-right font-semibold">1M</th>
                <th className="px-3 py-2 text-right font-semibold">3M</th>
                <th className="px-3 py-2 text-right font-semibold">6M</th>
                <th className="px-3 py-2 text-right font-semibold">1Y</th>
                <th className="px-3 py-2 text-right font-semibold">FII (est.)</th>
                <th className="px-3 py-2 text-right font-semibold">DII (est.)</th>
                <th className="px-3 py-2 text-right font-semibold">Vol. vs Avg</th>
                <th className="px-3 py-2 text-right font-semibold">Mkt Cap</th>
                <th className="px-3 py-2 text-right font-semibold">Stocks</th>
                <th className="px-3 py-2 text-left font-semibold">Top Stock</th>
              </tr>
            </thead>
            <tbody>
              {byScore.map((s, i) => (
                <tr
                  key={s.id}
                  onClick={() => setSelectedId(s.id)}
                  className={`border-t cursor-pointer ${dark ? 'border-slate-800 hover:bg-slate-800/60' : 'border-slate-100 hover:bg-slate-50'} ${
                    s.id === selected.id ? (dark ? 'bg-indigo-500/10' : 'bg-indigo-50') : ''
                  }`}
                >
                  <td className={`px-3 py-2 font-mono ${subText}`}>{i + 1}</td>
                  <td className="px-3 py-2 font-semibold whitespace-nowrap">{s.name}</td>
                  <td className={`px-3 py-2 text-right font-mono font-bold ${pctCls(s.score)}`}>{s.score}</td>
                  {['ret1M', 'ret3M', 'ret6M', 'ret1Y'].map((k) => (
                    <td key={k} className={`px-3 py-2 text-right font-mono ${pctCls(s[k])}`}>{fmtPct(s[k])}</td>
                  ))}
                  <td className={`px-3 py-2 text-right font-mono whitespace-nowrap ${pctCls(s.fii)}`}>{fmtCr(s.fii)}</td>
                  <td className={`px-3 py-2 text-right font-mono whitespace-nowrap ${pctCls(s.dii)}`}>{fmtCr(s.dii)}</td>
                  <td className={`px-3 py-2 text-right font-mono ${s.volRatio >= 1 ? 'text-emerald-400' : 'text-rose-400'}`}>{s.volRatio.toFixed(2)}x</td>
                  <td className="px-3 py-2 text-right font-mono whitespace-nowrap">{fmtCr(s.totalMcap)}</td>
                  <td className="px-3 py-2 text-right font-mono">{s.stocks.length}</td>
                  <td className="px-3 py-2 font-mono font-semibold text-indigo-400">{s.stocks[0]?.symbol}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Selected sector drill-down */}
      <section className={`rounded-2xl border p-4 ${card}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div>
            <h3 className="text-sm font-bold">Top Stocks Leading {selected.name}</h3>
            <p className={`text-[11px] ${subText}`}>
              Weight = share of the sector's total market cap ({fmtCr(selected.totalMcap)}) · {selected.index}
            </p>
          </div>
          <select
            value={selected.id}
            onChange={(e) => setSelectedId(e.target.value)}
            className={`px-2.5 py-1.5 rounded-lg border text-xs outline-none ${inputCls}`}
          >
            {byScore.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div style={{ height: Math.max(220, topStocksChart.length * 30) }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topStocksChart} layout="vertical" margin={{ top: 0, right: 40, left: 8, bottom: 0 }}>
                <CartesianGrid horizontal={false} stroke={gridStroke} />
                <XAxis type="number" tick={{ fill: axisColor, fontSize: 11 }} unit="%" />
                <YAxis type="category" dataKey="name" width={100} tick={{ fill: axisColor, fontSize: 11 }} interval={0} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  cursor={{ fill: dark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.05)' }}
                  formatter={(v, n, p) => [`${v}%  (${fmtCr(p.payload.mcap)})`, 'Sector weight']}
                />
                <Bar dataKey="weight" fill="#06b6d4" radius={[0, 4, 4, 0]} onClick={(d) => openTv(d.name)} cursor="pointer" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className={dark ? 'text-slate-400' : 'text-slate-500'}>
                <tr>
                  <th className="px-2 py-1.5 text-left font-semibold">#</th>
                  <th className="px-2 py-1.5 text-left font-semibold">Symbol</th>
                  <th className="px-2 py-1.5 text-left font-semibold">Company</th>
                  <th className="px-2 py-1.5 text-right font-semibold">Mkt Cap</th>
                  <th className="px-2 py-1.5 text-right font-semibold">Weight</th>
                </tr>
              </thead>
              <tbody>
                {selected.stocks.map((st, i) => (
                  <tr
                    key={st.symbol}
                    onClick={() => onOpenStock(st.symbol)}
                    className={`border-t cursor-pointer ${dark ? 'border-slate-800 hover:bg-slate-800/60' : 'border-slate-100 hover:bg-slate-50'}`}
                  >
                    <td className={`px-2 py-1.5 font-mono ${subText}`}>{i + 1}</td>
                    <td className="px-2 py-1.5 whitespace-nowrap">
                      <TickerLink symbol={st.symbol} />
                      {st.nifty50 && <span className="ml-1.5 px-1 py-0.5 rounded text-[9px] bg-amber-500/15 text-amber-400">N50</span>}
                    </td>
                    <td className="px-2 py-1.5">{st.name}</td>
                    <td className="px-2 py-1.5 text-right font-mono whitespace-nowrap">{fmtCr(st.mcap)}</td>
                    <td className="px-2 py-1.5 text-right font-mono">
                      <div className="flex items-center justify-end gap-2">
                        <div className={`w-16 h-1.5 rounded-full ${dark ? 'bg-slate-800' : 'bg-slate-200'}`}>
                          <div className="h-1.5 rounded-full bg-cyan-500" style={{ width: `${Math.min(100, st.weight)}%` }} />
                        </div>
                        {st.weight.toFixed(1)}%
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Full NSE stock directory */}
      <section className={`rounded-2xl border overflow-hidden ${card}`}>
        <div className="px-4 pt-4 pb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold">All Indian Stocks by Sector</h3>
            <p className={`text-[11px] ${subText}`}>
              {allStocks.length} NSE stocks across {sectors.length} sectors · total ≈ {fmtCr(totalMarketMcap)}. Showing {directory.length}.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <Search className={`w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 ${subText}`} />
              <input
                type="text"
                value={dirQuery}
                onChange={(e) => setDirQuery(e.target.value)}
                placeholder="Search symbol or company..."
                className={`pl-8 pr-2.5 py-1.5 rounded-lg border text-xs outline-none w-56 ${inputCls}`}
              />
            </div>
            <select
              value={dirSector}
              onChange={(e) => setDirSector(e.target.value)}
              className={`px-2.5 py-1.5 rounded-lg border text-xs outline-none ${inputCls}`}
            >
              <option value="ALL">All sectors</option>
              {sectors.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="overflow-auto max-h-[600px]">
          <table className="w-full text-xs">
            <thead className={`sticky top-0 ${dark ? 'bg-slate-950 text-slate-400' : 'bg-slate-50 text-slate-500'}`}>
              <tr>
                <SortHead k="symbol">Symbol</SortHead>
                <SortHead k="name">Company</SortHead>
                <SortHead k="sectorName">Sector</SortHead>
                <SortHead k="mcap" align="right">Mkt Cap</SortHead>
                <SortHead k="weight" align="right">Sector Weight</SortHead>
                <SortHead k="sectorRet1M" align="right">Sector 1M</SortHead>
              </tr>
            </thead>
            <tbody>
              {directory.map((st) => (
                <tr
                  key={st.symbol}
                  onClick={() => onOpenStock(st.symbol)}
                  className={`border-t cursor-pointer ${dark ? 'border-slate-800 hover:bg-slate-800/60' : 'border-slate-100 hover:bg-slate-50'}`}
                >
                  <td className="px-3 py-1.5 whitespace-nowrap">
                    <TickerLink symbol={st.symbol} />
                    {st.nifty50 && <span className="ml-1.5 px-1 py-0.5 rounded text-[9px] bg-amber-500/15 text-amber-400">N50</span>}
                  </td>
                  <td className="px-3 py-1.5">{st.name}</td>
                  <td className={`px-3 py-1.5 ${subText}`}>{st.sectorName}</td>
                  <td className="px-3 py-1.5 text-right font-mono whitespace-nowrap">{fmtCr(st.mcap)}</td>
                  <td className="px-3 py-1.5 text-right font-mono">{st.weight.toFixed(1)}%</td>
                  <td className={`px-3 py-1.5 text-right font-mono ${pctCls(st.sectorRet1M)}`}>{fmtPct(st.sectorRet1M)}</td>
                </tr>
              ))}
              {directory.length === 0 && (
                <tr>
                  <td colSpan={6} className={`px-3 py-6 text-center ${subText}`}>
                    No stocks match.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
