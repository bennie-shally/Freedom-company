import React, { useState, useEffect, useMemo } from 'react';
import { ComposedChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Activity, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { getCountryInfo } from '../lib/countries';
import { formatCurrency } from '../lib/utils';

interface CandleData {
  time: string;
  open: number;
  close: number;
  high: number;
  low: number;
}

export const TradingChart: React.FC<{ overrideCountry?: string }> = ({ overrideCountry }) => {
  const { countryInfo: authCountryInfo } = useAuth();
  const countryInfo = overrideCountry ? getCountryInfo(overrideCountry) : authCountryInfo;

  const [data, setData] = useState<CandleData[]>([]);
  const [currentPrice, setCurrentPrice] = useState(countryInfo.baseChartPrice);
  const [change, setChange] = useState(1.56);
  const [changeVal, setChangeVal] = useState(countryInfo.chartStep * 3);
  const [isPositive, setIsPositive] = useState(true);

  const stats = useMemo(() => {
    if (data.length === 0) {
      return {
        high: countryInfo.baseChartPrice + countryInfo.chartStep * 4,
        low: countryInfo.baseChartPrice - countryInfo.chartStep * 2,
        open: countryInfo.baseChartPrice,
        vol: '1,292,440',
      };
    }
    const prices = data.flatMap((d) => [d.high, d.low]);
    return {
      high: Math.max(...prices),
      low: Math.min(...prices),
      open: data[0].open,
      vol: '1,292,440',
    };
  }, [data, countryInfo]);

  useEffect(() => {
    const initialData: CandleData[] = [];
    let price = countryInfo.baseChartPrice;
    const step = countryInfo.chartStep;
    const now = new Date();

    for (let i = 24; i >= 0; i--) {
      const time = new Date(now.getTime() - i * 60000);
      const open = price;
      const close = price + (Math.random() - 0.48) * step;
      const high = Math.max(open, close) + Math.random() * (step * 0.3);
      const low = Math.min(open, close) - Math.random() * (step * 0.3);

      initialData.push({
        time: time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        open,
        close,
        high,
        low,
      });
      price = close;
    }
    setData(initialData);
    setCurrentPrice(initialData[initialData.length - 1].close);
  }, [countryInfo.code, countryInfo.baseChartPrice, countryInfo.chartStep]);

  useEffect(() => {
    const step = countryInfo.chartStep * 0.6;
    const interval = setInterval(() => {
      setData((prev) => {
        if (!prev.length) return prev;
        const lastCandle = prev[prev.length - 1];
        const newOpen = lastCandle.close;
        const newClose = newOpen + (Math.random() - 0.47) * step;
        const newHigh = Math.max(newOpen, newClose) + Math.random() * (step * 0.25);
        const newLow = Math.min(newOpen, newClose) - Math.random() * (step * 0.25);
        const nextTime = new Date();

        const newData = [
          ...prev.slice(1),
          {
            time: nextTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            open: newOpen,
            close: newClose,
            high: newHigh,
            low: newLow,
          },
        ];

        const latest = newData[newData.length - 1].close;
        const start = newData[0].open;
        const diff = latest - start;
        const perc = (diff / start) * 100;

        setCurrentPrice(parseFloat(latest.toFixed(2)));
        setChangeVal(parseFloat(diff.toFixed(2)));
        setChange(parseFloat(perc.toFixed(2)));
        setIsPositive(perc >= 0);

        return newData;
      });
    }, 2000);

    return () => clearInterval(interval);
  }, [countryInfo.chartStep]);

  const minPrice = useMemo(() => (data.length ? Math.min(...data.map((d) => d.low)) * 0.999 : 0), [data]);
  const maxPrice = useMemo(() => (data.length ? Math.max(...data.map((d) => d.high)) * 1.001 : 100), [data]);

  return (
    <div className="bg-[#0B1120] p-4 sm:p-6 md:p-7 rounded-2xl border border-slate-800/80 relative overflow-hidden flex flex-col gap-5 sm:gap-6 shadow-xl">
      <div className="flex justify-between items-start gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 sm:w-11 sm:h-11 bg-blue-500/15 rounded-xl flex items-center justify-center border border-blue-500/25 shrink-0">
            <Activity className="w-5 h-5 text-blue-400" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-white tracking-tight truncate">Live Market Index</h3>
            <p className="text-xs text-slate-400 truncate">
              {countryInfo.flag} {countryInfo.marketPair}
            </p>
          </div>
        </div>
        <div className="px-2.5 py-1 bg-emerald-500/10 border border-emerald-500/25 rounded-lg flex items-center gap-1.5 shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-[11px] sm:text-xs font-semibold text-emerald-400">Streaming</span>
        </div>
      </div>

      <div className="flex flex-wrap justify-between items-end gap-4">
        <div className="flex flex-col gap-1 min-w-0 max-w-full">
          <p className="text-2xl sm:text-4xl font-mono font-bold text-white tracking-tight tabular-nums break-words">
            {formatCurrency(currentPrice, countryInfo.code)}
          </p>
          <div className={`flex flex-wrap items-center gap-2 font-semibold text-xs sm:text-sm tabular-nums ${isPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
            <span className="flex items-center">
              {isPositive ? <ArrowUpRight className="w-4 h-4 mr-0.5 shrink-0" /> : <ArrowDownRight className="w-4 h-4 mr-0.5 shrink-0" />}
              {changeVal >= 0 ? '+' : ''}
              {formatCurrency(changeVal, countryInfo.code)}
            </span>
            <span className="text-xs font-mono text-slate-300">
              ({isPositive ? '+' : ''}
              {change}%)
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-4 sm:gap-6 text-xs">
          <div>
            <span className="text-slate-400 block">24h High</span>
            <span className="text-white font-mono font-semibold tabular-nums">{formatCurrency(stats.high, countryInfo.code)}</span>
          </div>
          <div>
            <span className="text-slate-400 block">24h Low</span>
            <span className="text-white font-mono font-semibold tabular-nums">{formatCurrency(stats.low, countryInfo.code)}</span>
          </div>
        </div>
      </div>

      <div className="h-[220px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" />
            <XAxis dataKey="time" hide />
            <YAxis domain={[minPrice, maxPrice]} hide />
            <Tooltip
              cursor={{ stroke: 'rgba(148,163,184,0.2)', strokeWidth: 1 }}
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const d = payload[0].payload as CandleData;
                  const isUp = d.close >= d.open;
                  return (
                    <div className="bg-[#0E1525] border border-slate-700 p-4 rounded-xl shadow-2xl flex flex-col gap-2 text-xs">
                      <div className="flex justify-between items-center gap-6 font-medium text-slate-400">
                        <span>{d.time}</span>
                        <span className={isUp ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                          {isUp ? 'Gain' : 'Pullback'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-x-6 gap-y-1 font-mono tabular-nums">
                        <span className="text-slate-400">Open:</span>
                        <span className="text-white text-right">{formatCurrency(d.open, countryInfo.code)}</span>
                        <span className="text-slate-400">Close:</span>
                        <span className="text-white text-right">{formatCurrency(d.close, countryInfo.code)}</span>
                      </div>
                    </div>
                  );
                }
                return null;
              }}
            />

            <Bar
              dataKey="close"
              animationDuration={400}
              shape={(props: any) => {
                const { x, y, width, height, open, close } = props;
                const isGreen = close >= open;
                const fill = isGreen ? '#10b981' : '#f43f5e';
                return (
                  <rect
                    x={x + 2}
                    y={y}
                    width={Math.max(width - 4, 2)}
                    height={Math.max(Math.abs(height), 3)}
                    fill={fill}
                    rx={2}
                  />
                );
              }}
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.close >= entry.open ? '#10b981' : '#f43f5e'} />
              ))}
            </Bar>
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="pt-4 border-t border-slate-800/80 flex flex-wrap justify-between items-center gap-3 sm:gap-4 text-xs text-slate-400">
        <div className="flex flex-wrap gap-5 sm:gap-8">
          <div>
            <span className="block text-slate-500">Session Open</span>
            <span className="text-slate-200 font-mono font-medium tabular-nums">{formatCurrency(stats.open, countryInfo.code)}</span>
          </div>
          <div>
            <span className="block text-slate-500">24h Volume</span>
            <span className="text-slate-200 font-mono font-medium tabular-nums">{stats.vol}</span>
          </div>
        </div>
        <div className="text-left sm:text-right">
          <span className="block text-slate-500">Refresh Rate</span>
          <span className="text-emerald-400 font-medium">Real-time · 2.0s</span>
        </div>
      </div>
    </div>
  );
};
