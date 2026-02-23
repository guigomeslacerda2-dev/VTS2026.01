
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { ProductionRow, FetchProgress, STATION_LIST } from './types';
import { ApiService } from './services/apiService';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer 
} from 'recharts';
import { 
  Activity, 
  Database, 
  Search, 
  RefreshCcw, 
  LayoutDashboard,
  Box,
  Trello,
  Clock,
  Wrench,
  Layers,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Warehouse,
  Paintbrush,
  X,
  ListChecks,
  ChevronRight,
  BarChart3,
  Table as TableIcon,
  AlertTriangle,
  Monitor,
  Target,
  TrendingUp,
  CheckCircle,
  Calendar,
  Save,
  Filter,
  PieChart,
  Truck,
  Timer,
  Plus,
  Trash2,
  Megaphone,
  Hammer,
  ChevronUp,
  ChevronDown,
  Edit2,
  Check,
  ArrowRight,
  Cpu,
  History
} from 'lucide-react';

type Tab = 'history' | 'kpi' | 'overview' | 'priority' | 'production_control' | 'andon_weld' | 'input_paint_shop' | 'andon_pbs' | 'repair_assembly';
type PrioritySubTab = 'summary' | 'detailed';
type ControlFilterMode = 'day' | 'month' | 'summary';
type ShiftMode = 'shift1' | 'shift2' | 'general';
type RepairAndonType = 'fast_repair' | 'repair_queue';

interface DailyTarget {
  woff: number;
  ps: number;
  aoff: number;
  inspect: number;
  otd: number;
  woffS1?: number; woffS2?: number;
  psS1?: number; psS2?: number;
  aoffS1?: number; aoffS2?: number;
  inspectS1?: number; inspectS2?: number;
  otdS1?: number; otdS2?: number;
  availS1?: number;
  availS2?: number;
}

interface TargetStorage {
  [date: string]: DailyTarget;
}

interface AndonBatch {
  id: string;
  batch: string;
  initialQty: number;
  currentQty: number;
}

interface Broadcast {
  message: string;
  expiresAt: number | null;
}

const getColorHex = (colorName: string = '') => {
  const c = colorName.toLowerCase();
  if (c.includes('white') || c.includes('branco')) return '#f8fafc';
  if (c.includes('black') || c.includes('preto')) return '#0f172a';
  if (c.includes('silver') || c.includes('prata')) return '#94a3b8';
  if (c.includes('red') || c.includes('vermelho')) return '#ef4444';
  if (c.includes('blue') || c.includes('azul')) return '#3b82f6';
  if (c.includes('grey') || c.includes('cinza')) return '#64748b';
  return '#cbd5e1';
};

const Slot: React.FC<{ row: ProductionRow; index?: number; isHighlighted?: boolean }> = ({ row, index, isHighlighted }) => (
  <div className={`flex flex-col p-1 bg-white border rounded shadow-sm hover:shadow-md transition-all group relative overflow-hidden min-w-[100px] flex-1 ${isHighlighted ? 'animate-pulse-red border-red-500 z-10' : 'border-slate-200'}`}>
    <div className="absolute top-0 left-0 w-1 h-full" style={{ backgroundColor: getColorHex(row.colorName) }} />
    <div className="pl-1.5 flex flex-col gap-0">
      <div className="flex justify-between items-center">
        <span className="text-[9px] font-black font-mono text-slate-900 leading-tight">{row.vin.slice(-6)}</span>
        {index !== undefined && <span className="text-[8px] font-black text-red-600">#{index + 1}</span>}
      </div>
      <div className="flex flex-col">
        <span className="text-[8px] font-black text-blue-700 uppercase leading-none truncate">
          {row.orderCode || 'NO BATCH'}
        </span>
        <span className="text-[7px] text-slate-400 truncate leading-tight uppercase font-medium">
          {row.colorName || 'No Color'}
        </span>
      </div>
    </div>
  </div>
);

const DetailModal: React.FC<{ 
  isOpen: boolean; 
  onClose: () => void; 
  title: string; 
  data: ProductionRow[] 
}> = ({ isOpen, onClose, title, data }) => {
  if (!isOpen) return null;

  const isFastRepair = title.toLowerCase().includes('fast repair');

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-5xl bg-white rounded-2xl shadow-2xl flex flex-col max-h-[85vh] overflow-hidden animate-fade-in">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-600 rounded-lg text-white">
              <Database size={20} />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight">{title}</h3>
              <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">{data.length} Veículos</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-200 rounded-full transition-colors text-slate-400">
            <X size={24} />
          </button>
        </div>
        <div className="flex-1 overflow-auto p-4 custom-scrollbar">
          <table className="w-full text-left border-separate border-spacing-0">
            <thead className="sticky top-0 bg-white z-10">
              <tr className="bg-slate-50 text-[10px] font-black uppercase text-slate-400 tracking-widest">
                <th className="px-4 py-3 border-b border-slate-100">VIN</th>
                <th className="px-4 py-3 border-b border-slate-100">Batch</th>
                <th className="px-4 py-3 border-b border-slate-100">Cor</th>
                <th className="px-4 py-3 border-b border-slate-100">Estação</th>
                {isFastRepair && <th className="px-4 py-3 border-b border-slate-100 text-rose-600">Delay (h)</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {data.map((row, idx) => {
                const recordTime = new Date(row.createTime.replace(' ', 'T')).getTime();
                const delay = isFastRepair 
                  ? ((Date.now() - recordTime) / 3600000).toFixed(1)
                  : null;

                return (
                  <tr key={idx} className="hover:bg-blue-50/50 transition-colors">
                    <td className="px-4 py-2 text-sm font-black font-mono">{row.vin.slice(-6)}</td>
                    <td className="px-4 py-2 text-xs font-bold text-blue-600">{row.orderCode}</td>
                    <td className="px-4 py-2 text-xs">{row.colorName}</td>
                    <td className="px-4 py-2 text-xs">{row.stationName}</td>
                    {isFastRepair && (
                      <td className="px-4 py-2 text-xs font-black text-rose-600 tabular-nums">
                        {delay}h
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

const AndonScreen: React.FC<{ 
  stationName: string; 
  data: ProductionRow[]; 
  onClose: () => void;
  selectedDate?: string;
}> = ({ stationName, data, onClose, selectedDate }) => {
  const [isFullscreen, setIsFullscreen] = useState(!!document.fullscreenElement);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  useEffect(() => {
    const handleFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const operationalWindow = useMemo(() => {
    const baseDate = selectedDate ? new Date(selectedDate + 'T00:00:00') : new Date();
    const start = new Date(baseDate);
    if (!selectedDate && baseDate.getHours() < 6) {
      start.setDate(baseDate.getDate() - 1);
    }
    start.setHours(6, 0, 0, 0);
    const end = new Date(start);
    end.setHours(start.getHours() + 24);
    return { start, end };
  }, [selectedDate]);

  const full24hData = useMemo(() => {
    const { start, end } = operationalWindow;
    const stationRecords = data.filter(r => {
      const recordTime = new Date(r.createTime.replace(' ', 'T'));
      return r.stationName.toUpperCase().includes(stationName.toUpperCase()) && 
             recordTime >= start && recordTime < end;
    });
    const hoursList = [];
    for(let i = 0; i < 24; i++) {
      const hDate = new Date(start);
      hDate.setHours(start.getHours() + i);
      const h = hDate.getHours();
      const qty = stationRecords.filter(r => {
        const rt = new Date(r.createTime.replace(' ', 'T'));
        return rt.getHours() === h && rt.getDate() === hDate.getDate();
      }).length;
      hoursList.push({ label: `${h.toString().padStart(2, '0')}:00`, hourNum: h, qty });
    }
    return hoursList;
  }, [data, stationName, operationalWindow]);

  const total24h = useMemo(() => full24hData.reduce((acc, curr) => acc + curr.qty, 0), [full24hData]);
  const firstHalf = full24hData.slice(0, 12);
  const secondHalf = full24hData.slice(12);

  return (
    <div className="fixed inset-0 z-[200] bg-black text-[#00FF00] font-mono flex flex-col p-4 lg:p-8 overflow-hidden select-none">
      <div className="flex justify-between items-start mb-6">
        <div className="flex flex-col">
          <h1 className="text-3xl lg:text-5xl font-black uppercase tracking-tighter mb-1 leading-tight text-[#00FF00]">
            ANDON - {stationName} <span className="ml-4 border-2 border-[#00FF00] px-3">[TOTAL: {total24h}]</span>
          </h1>
          <div className="flex gap-4 lg:gap-8 items-center mt-1">
            <span className="text-lg lg:text-xl font-bold border border-[#00FF00] px-2 text-[#00FF00]">JANELA OPERACIONAL: 06:00 - 06:00</span>
            <span className="text-lg lg:text-xl font-bold uppercase text-[#00FF00]">{new Date().toLocaleTimeString()}</span>
          </div>
        </div>
        <div className="flex gap-4">
          <button onClick={toggleFullscreen} className="p-3 hover:bg-[#00FF00] hover:text-black border-2 border-[#00FF00] transition-colors text-[#00FF00]">
            {isFullscreen ? <Minimize2 size={24} /> : <Maximize2 size={24} />}
          </button>
          {!isFullscreen && (
            <button onClick={onClose} className="p-3 hover:bg-[#00FF00] hover:text-black border-2 border-[#00FF00] transition-colors text-[#00FF00]">
              <X size={24} />
            </button>
          )}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 lg:gap-8 flex-1 min-h-0 border-4 border-[#00FF00]">
        <div className="flex flex-col overflow-hidden bg-black h-full border-r-2 border-[#00FF00]">
          <div className="flex-1 overflow-hidden">
            <table className="w-full text-xl lg:text-3xl border-collapse">
              <thead><tr className="border-b-2 border-[#00FF00]"><th className="py-2 text-left px-4 uppercase text-[#00FF00]">Horário</th><th className="py-2 text-right px-4 uppercase text-[#00FF00]">QTD</th></tr></thead>
              <tbody className="divide-y-2 divide-[#00FF00]/20">{firstHalf.map((item, idx) => (
                <tr key={idx} className={`hover:bg-[#00FF00]/5 transition-colors ${item.qty > 0 ? 'opacity-100' : 'opacity-30'}`}><td className="py-2 px-4 font-black tabular-nums text-[#00FF00]">{item.label} - {item.hourNum.toString().padStart(2, '0')}:59</td><td className="py-2 px-4 text-right font-black tabular-nums text-[#00FF00]">{item.qty}</td></tr>
              ))}</tbody>
            </table>
          </div>
        </div>
        <div className="flex flex-col overflow-hidden bg-black h-full">
          <div className="flex-1 overflow-hidden">
            <table className="w-full text-xl lg:text-3xl border-collapse">
              <thead><tr className="border-b-2 border-[#00FF00]"><th className="py-2 text-left px-4 uppercase text-[#00FF00]">Horário</th><th className="py-2 text-right px-4 uppercase text-[#00FF00]">QTD</th></tr></thead>
              <tbody className="divide-y-2 divide-[#00FF00]/20">{secondHalf.map((item, idx) => (
                <tr key={idx} className={`hover:bg-[#00FF00]/5 transition-colors ${item.qty > 0 ? 'opacity-100' : 'opacity-30'}`}><td className="py-2 px-4 font-black tabular-nums text-[#00FF00]">{item.label} - {item.hourNum.toString().padStart(2, '0')}:59</td><td className="py-2 px-4 text-right font-black tabular-nums text-[#00FF00]">{item.qty}</td></tr>
              ))}</tbody>
            </table>
          </div>
        </div>
      </div>
      <div className="mt-4 flex justify-between items-center text-md italic font-bold border-t border-[#00FF00]/20 pt-2 text-[#00FF00]">
        <div className="flex gap-2 items-center"><Monitor size={18} /><span>GWM MES SHOP FLOOR MONITORING</span></div>
        <span className="uppercase tracking-widest">Fechamento Operacional: 06h - 06h</span>
      </div>
    </div>
  );
};

const RepairAndonScreen: React.FC<{ 
  type: RepairAndonType; 
  actual: number; 
  target: number; 
  topList: any[]; 
  onClose: () => void 
}> = ({ type, actual, target, topList, onClose }) => {
  // STRICTLY TOP 6 ONLY
  const limitedList = useMemo(() => topList.slice(0, 6), [topList]);
  const firstHalf = useMemo(() => limitedList.slice(0, 3), [limitedList]);
  const secondHalf = useMemo(() => limitedList.slice(3, 6), [limitedList]);

  const DelayTable = ({ list, startRank }: { list: any[], startRank: number }) => (
    <div className="flex flex-col border-4 border-[#00FF00] p-4 lg:p-6 bg-[#00FF00]/5 overflow-hidden flex-1 justify-center">
      <table className="w-full text-left border-collapse table-fixed">
        <thead>
          <tr className="border-b-4 border-[#00FF00] text-2xl lg:text-3xl uppercase font-black tracking-widest opacity-80">
            <th className="py-2 px-2 w-[15%]">Pos</th>
            <th className="py-2 px-2 w-[55%]">VIN (6d)</th>
            <th className="py-2 px-2 text-right w-[30%]">Atraso</th>
          </tr>
        </thead>
        <tbody className="divide-y-2 divide-[#00FF00]/30">
          {list.map((v, i) => (
            <tr key={v.vin + i} className="hover:bg-blue-50/50 group">
              <td className="py-4 lg:py-6 px-2 text-4xl lg:text-5xl font-black opacity-40">#{startRank + i}</td>
              <td className="py-4 lg:py-6 px-2 text-5xl lg:text-6xl font-black tracking-widest tabular-nums leading-none">
                {v.vin.slice(-6)}
              </td>
              <td className="py-4 lg:py-6 px-2 text-right text-5xl lg:text-6xl font-black text-rose-500 tabular-nums leading-none">
                {(v.daysInAfin || v.leadTimeDays || 0).toFixed(1)}d
              </td>
            </tr>
          ))}
          {list.length === 0 && (
            <tr>
              <td colSpan={3} className="py-20 text-center text-3xl font-black opacity-20 uppercase">
                Sem registros
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="fixed inset-0 z-[250] bg-black text-[#00FF00] font-mono flex flex-col p-6 lg:p-10 select-none overflow-hidden">
      <div className="flex justify-between items-center mb-6 lg:mb-10 border-b-4 border-[#00FF00] pb-6 flex-shrink-0">
        <div className="flex items-center gap-10">
          <div className="flex flex-col">
            <h1 className="text-5xl lg:text-7xl font-black uppercase tracking-tighter leading-none">
              {type === 'fast_repair' ? 'ANDON FAST REPAIR' : 'ANDON REPAIR QUEUE'}
            </h1>
            <div className="text-xl lg:text-2xl mt-2 opacity-60 uppercase tracking-[0.2em]">
              GWM SHOP FLOOR CONTROL
            </div>
          </div>
          
          <div className="flex items-center bg-[#00FF00] text-black px-6 py-4 rounded shadow-[0_0_30px_rgba(0,255,0,0.5)]">
             <div className="flex flex-col mr-6">
                <span className="text-[10px] lg:text-xs font-black uppercase leading-none mb-1">Produtividade Dia</span>
                <span className="text-4xl lg:text-6xl font-black leading-none tabular-nums">
                    {actual} <span className="text-2xl opacity-40 mx-1">/</span> {target}
                </span>
             </div>
             <div className="h-10 lg:h-14 w-1 bg-black/20 mx-2" />
             <Target size={48} className="ml-2" />
          </div>
        </div>

        <div className="flex flex-col items-end">
          <button onClick={onClose} className="mb-4 p-2 lg:p-4 border-4 border-[#00FF00] hover:bg-[#00FF00] hover:text-black transition-all active:scale-95 flex-shrink-0">
            <X size={40} />
          </button>
          <div className="text-5xl lg:text-7xl font-black tabular-nums tracking-tighter text-[#00FF00]">
            {new Date().toLocaleTimeString()}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6 lg:gap-12 flex-1 min-h-0 overflow-hidden">
        <DelayTable list={firstHalf} startRank={1} />
        <DelayTable list={secondHalf} startRank={4} />
      </div>

      <div className="mt-6 lg:mt-8 text-xl lg:text-3xl font-bold uppercase tracking-[0.6em] flex justify-between items-center opacity-40 pt-4 flex-shrink-0">
        <span>MES 4.0 SMART ANALYTICS - TOP 6 DELAYED</span>
        <div className="flex items-center gap-4">
            <div className="w-4 h-4 rounded-full bg-[#00FF00] animate-pulse" />
            <span>REAL-TIME LEAD TIME CONTROL</span>
        </div>
      </div>
    </div>
  );
};

const PriorityTable: React.FC<{ title: string; data: ProductionRow[]; icon: React.ReactNode }> = ({ title, data, icon }) => (
  <div className="bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col h-full overflow-hidden">
    <div className="p-3 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
      <div className="flex items-center gap-2">
        <div className="p-1.5 bg-white rounded-md border border-slate-200 text-slate-600">{icon}</div>
        <h3 className="text-xs font-black text-slate-700 uppercase tracking-tight">{title}</h3>
      </div>
      <span className="bg-blue-600 text-white text-[10px] px-2 py-0.5 rounded-full font-bold">{data.length}</span>
    </div>
    <div className="flex-1 overflow-auto custom-scrollbar">
      {data.length > 0 ? (
        <table className="w-full text-left border-collapse">
          <thead className="sticky top-0 bg-slate-50/80 backdrop-blur-sm z-10 shadow-sm"><tr className="text-[8px] font-black uppercase text-slate-400"><th className="px-3 py-2">VIN</th><th className="px-3 py-2">Batch</th><th className="px-3 py-2">Cor</th><th className="px-3 py-2">Passagem</th></tr></thead>
          <tbody className="divide-y divide-slate-50">{data.map((r, i) => (
            <tr key={i} className="hover:bg-blue-50/30 transition-colors group">
              <td className="px-3 py-2 text-[10px] font-black font-mono text-slate-800">{r.vin.slice(-6)}</td>
              <td className="px-3 py-2 text-[10px] font-bold text-blue-600">{r.orderCode || '---'}</td>
              <td className="px-3 py-2 text-[9px] font-medium text-slate-500 uppercase truncate max-w-[60px]">{r.colorName || '---'}</td>
              <td className="px-3 py-2 text-[9px] text-slate-400 font-mono">{r.createTime.split(' ')[1].slice(0, 5)}</td>
            </tr>
          ))}</tbody>
        </table>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center p-8 opacity-30 grayscale"><Box size={24} className="mb-2" /><span className="text-[10px] font-bold uppercase">Sem registros</span></div>
      )}
    </div>
  </div>
);

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [activePrioritySubTab, setActivePrioritySubTab] = useState<PrioritySubTab>('summary');
  const [data, setData] = useState<ProductionRow[]>([]);
  const [progress, setProgress] = useState<FetchProgress | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [useMock, setUseMock] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [detailModalTitle, setDetailModalTitle] = useState('');
  const [detailModalData, setDetailModalData] = useState<ProductionRow[]>([]);
  const [controlFilterMode, setControlFilterMode] = useState<ControlFilterMode>('day');
  const [shiftMode, setShiftMode] = useState<ShiftMode>('general');
  const [controlSelectedDate, setControlSelectedDate] = useState<string>(() => {
    const d = new Date();
    if (d.getHours() < 6) d.setDate(d.getDate() - 1);
    return d.toISOString().split('T')[0];
  });
  const [psFilterMode, setPsFilterMode] = useState<ControlFilterMode>('day');
  const [psSelectedDate, setPsSelectedDate] = useState<string>(() => {
    const d = new Date();
    if (d.getHours() < 6) d.setDate(d.getDate() - 1);
    return d.toISOString().split('T')[0];
  });
  const [targets, setTargets] = useState<TargetStorage>(() => {
    const saved = localStorage.getItem('gwm_production_targets_v3');
    return saved ? JSON.parse(saved) : {};
  });
  const [repairAndon, setRepairAndon] = useState<RepairAndonType | null>(null);

  const saveTarget = (date: string, field: keyof DailyTarget, value: number) => {
    const newTargets = {
      ...targets,
      [date]: {
        ...(targets[date] || { woff: 0, ps: 0, aoff: 0, inspect: 0, otd: 0, availS1: 502, availS2: 473 }),
        [field]: value
      }
    };
    setTargets(newTargets);
    localStorage.setItem('gwm_production_targets_v3', JSON.stringify(newTargets));
  };
  const setStandardAvail = (date: string) => {
    const newTargets = {
      ...targets,
      [date]: {
        ...(targets[date] || { woff: 0, ps: 0, aoff: 0, inspect: 0, otd: 0 }),
        availS1: 502,
        availS2: 473
      }
    };
    setTargets(newTargets);
    localStorage.setItem('gwm_production_targets_v3', JSON.stringify(newTargets));
  };
  const [activeAndonStation, setActiveAndonStation] = useState<string | null>(null);
  const [andonBatches, setAndonBatches] = useState<AndonBatch[]>(() => {
    const saved = localStorage.getItem('gwm_andon_batches_weld');
    return saved ? JSON.parse(saved) : [];
  });
  const [broadcast, setBroadcast] = useState<Broadcast>(() => {
    const saved = localStorage.getItem('gwm_andon_broadcast_weld');
    if (!saved) return { message: '', expiresAt: null };
    const parsed = JSON.parse(saved);
    if (parsed.expiresAt && Date.now() > parsed.expiresAt) return { message: '', expiresAt: null };
    return parsed;
  });
  const [newBatchInput, setNewBatchInput] = useState('');
  const [newQtyInput, setNewQtyInput] = useState('');
  const [broadcastInput, setBroadcastInput] = useState('');
  const [broadcastTimeInput, setBroadcastTimeInput] = useState('5');
  const processedVinsRef = useRef<Set<string>>(new Set());
  const [editingBatchId, setEditingBatchId] = useState<string | null>(null);
  const [editBatchInput, setEditBatchInput] = useState('');
  const [editQtyInput, setEditQtyInput] = useState('');
  useEffect(() => {
    localStorage.setItem('gwm_andon_batches_weld', JSON.stringify(andonBatches));
  }, [andonBatches]);
  useEffect(() => {
    localStorage.setItem('gwm_andon_broadcast_weld', JSON.stringify(broadcast));
  }, [broadcast]);
  useEffect(() => {
    if (andonBatches.length === 0) return;
    const currentBatch = andonBatches[0];
    const winPassages = data.filter(r => 
      r.stationName.toUpperCase().includes('W_IN') && 
      r.orderCode === currentBatch.batch &&
      !processedVinsRef.current.has(`${r.vin}_${r.createTime}`)
    );
    if (winPassages.length > 0) {
      setAndonBatches(prev => {
        if (prev.length === 0) return prev;
        const updated = [...prev];
        const count = winPassages.length;
        updated[0] = { ...updated[0], currentQty: Math.max(0, updated[0].currentQty - count) };
        winPassages.forEach(r => processedVinsRef.current.add(`${r.vin}_${r.createTime}`));
        if (updated[0].currentQty <= 0) {
          updated.shift();
        }
        return updated;
      });
    }
  }, [data, andonBatches]);
  useEffect(() => {
    const timer = setInterval(() => {
      if (broadcast.expiresAt && Date.now() > broadcast.expiresAt) {
        setBroadcast({ message: '', expiresAt: null });
      }
    }, 10000);
    return () => clearInterval(timer);
  }, [broadcast]);
  const addAndonBatch = () => {
    if (!newBatchInput || !newQtyInput) return;
    const qty = parseInt(newQtyInput);
    if (isNaN(qty)) return;
    setAndonBatches(prev => [...prev, {
      id: crypto.randomUUID(),
      batch: newBatchInput.toUpperCase(),
      initialQty: qty,
      currentQty: qty
    }]);
    setNewBatchInput('');
    setNewQtyInput('');
  };
  const removeAndonBatch = (id: string) => {
    setAndonBatches(prev => prev.filter(b => b.id !== id));
  };
  const moveBatch = (index: number, direction: 'up' | 'down') => {
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= andonBatches.length) return;
    const updated = [...andonBatches];
    const [moved] = updated.splice(index, 1);
    updated.splice(newIndex, 0, moved);
    setAndonBatches(updated);
  };
  const startEditing = (b: AndonBatch) => {
    setEditingBatchId(b.id);
    setEditBatchInput(b.batch);
    setEditQtyInput(b.currentQty.toString());
  };
  const saveEdit = () => {
    if (!editingBatchId) return;
    const newQty = parseInt(editQtyInput) || 0;
    setAndonBatches(prev => prev.map(b => 
      b.id === editingBatchId 
        ? { ...b, batch: editBatchInput.toUpperCase(), currentQty: newQty, initialQty: Math.max(b.initialQty, newQty) } 
        : b
    ));
    setEditingBatchId(null);
  };
  const sendBroadcast = () => {
    if (!broadcastInput) return;
    const mins = parseInt(broadcastTimeInput) || 5;
    setBroadcast({
      message: broadcastInput,
      expiresAt: Date.now() + (mins * 60 * 1000)
    });
    setBroadcastInput('');
  };
  const clearBroadcast = () => {
    setBroadcast({ message: '', expiresAt: null });
  };
  const [pbsQueueB, setPbsQueueB] = useState<string[]>(() => {
    const saved = localStorage.getItem('gwm_andon_pbs_queue_b');
    return saved ? JSON.parse(saved) : [];
  });
  const [pbsQueueP, setPbsQueueP] = useState<string[]>(() => {
    const saved = localStorage.getItem('gwm_andon_pbs_queue_p');
    const list = saved ? JSON.parse(saved) : [];
    // Strict filter for P-Line prefixes: BPU, BPT, BFB
    return list.filter((b: string) => ['BPU', 'BPT', 'BFB'].some(pref => b.toUpperCase().startsWith(pref)));
  });
  useEffect(() => {
    localStorage.setItem('gwm_andon_pbs_queue_b', JSON.stringify(pbsQueueB));
  }, [pbsQueueB]);
  useEffect(() => {
    localStorage.setItem('gwm_andon_pbs_queue_p', JSON.stringify(pbsQueueP));
  }, [pbsQueueP]);
  const pbsComputedBatches = useMemo(() => {
    const getBatchLine = (orderCode: string | null) => {
      if (!orderCode) return 'Other';
      const prefix = orderCode.slice(0, 3).toUpperCase();
      if (['BHD', 'BHE', 'BHF'].includes(prefix)) return 'B';
      if (['BPU', 'BPT', 'BFB'].includes(prefix)) return 'P';
      return 'Other';
    };
    const batchMap = new Map<string, { total: number; remaining: number; line: string }>();
    const vinDataMap = new Map<string, { passages: string[]; batch: string | null }>();
    data.forEach(r => {
      if (!vinDataMap.has(r.vin)) {
        vinDataMap.set(r.vin, { passages: [], batch: r.orderCode });
      }
      vinDataMap.get(r.vin)!.passages.push(r.stationName.toUpperCase());
    });
    vinDataMap.forEach((val, vin) => {
      const { passages, batch } = val;
      if (!batch) return;
      const hasWIn = passages.some(p => p.includes('W_IN'));
      if (!hasWIn) return;
      const line = getBatchLine(batch);
      if (line === 'Other') return;
      const hasExitPassage = line === 'B' 
        ? passages.some(p => p.includes('BAIN')) 
        : passages.some(p => p.includes('PAIN'));
      if (!batchMap.has(batch)) {
        batchMap.set(batch, { total: 0, remaining: 0, line });
      }
      const stats = batchMap.get(batch)!;
      stats.total += 1;
      if (!hasExitPassage) {
        stats.remaining += 1;
      }
    });
    const list = Array.from(batchMap.entries()).map(([batch, stats]) => ({
      batch,
      ...stats
    })).filter(b => b.remaining > 0); 
    return {
      b: list.filter(b => b.line === 'B'),
      p: list.filter(b => b.line === 'P')
    };
  }, [data]);
  const currentShiftAoffStats = useMemo(() => {
    const now = new Date();
    const hh = now.getHours();
    const mm = now.getMinutes();
    const totalMin = hh * 60 + mm;
    const s1Start = 6 * 60; 
    const s1End = 15 * 60 + 48;
    const isS1 = totalMin >= s1Start && totalMin <= s1End;
    const shiftLabel = isS1 ? '1º Turno' : '2º Turno';
    const shiftStartTime = new Date(now);
    if (isS1) {
      shiftStartTime.setHours(6, 0, 0, 0);
    } else {
      if (totalMin > s1End) {
        shiftStartTime.setHours(15, 49, 0, 0);
      } else {
        shiftStartTime.setDate(shiftStartTime.getDate() - 1);
        shiftStartTime.setHours(15, 49, 0, 0);
      }
    }
    const aoffPassages = data.filter(r => {
      const name = r.stationName.toUpperCase();
      const rTime = new Date(r.createTime.replace(' ', 'T'));
      return name.includes('AOFF') && !name.includes('BAOFF') && !name.includes('PAOFF') && rTime >= shiftStartTime;
    });
    const bLineAoff = aoffPassages.filter(r => ['1','2','3','4'].includes(r.vin.slice(-6).charAt(0))).length;
    const pLineAoff = aoffPassages.filter(r => ['5','6','7','8'].includes(r.vin.slice(-6).charAt(0))).length;
    return { shiftLabel, bLineAoff, pLineAoff };
  }, [data]);
  useEffect(() => {
    const newB = pbsComputedBatches.b.map(b => b.batch);
    // Extra safety: only allow specified prefixes for P-Line even if computed returns more
    const newP = pbsComputedBatches.p
      .map(b => b.batch)
      .filter(batch => ['BPU', 'BPT', 'BFB'].some(pref => batch.toUpperCase().startsWith(pref)));

    setPbsQueueB(prev => {
      const existing = prev.filter(b => newB.includes(b));
      const added = newB.filter(b => !prev.includes(b));
      return [...existing, ...added];
    });
    setPbsQueueP(prev => {
      const existing = prev.filter(b => newP.includes(b));
      const added = newP.filter(b => !prev.includes(b));
      return [...existing, ...added];
    });
  }, [pbsComputedBatches]);
  const movePbsBatch = (line: 'B' | 'P', index: number, direction: 'up' | 'down') => {
    const setter = line === 'B' ? setPbsQueueB : setPbsQueueP;
    const queue = line === 'B' ? pbsQueueB : pbsQueueP;
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= queue.length) return;
    const updated = [...queue];
    const [moved] = updated.splice(index, 1);
    updated.splice(newIndex, 0, moved);
    setter(updated);
  };
  const getPbsBatchData = (batchName: string) => {
    const all = [...pbsComputedBatches.b, ...pbsComputedBatches.p];
    return all.find(b => b.batch === batchName) || { batch: batchName, total: 0, remaining: 0 };
  };
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) { document.exitFullscreen(); setIsFullscreen(false); }
    }
  };
  useEffect(() => {
    const handleFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);
  const fetchData = useCallback(async () => {
    try {
      if (data.length === 0) setProgress(null);
      await ApiService.fetchProductionHistory((p) => setProgress(p), useMock)
        .then(result => {
          setData(result);
          setLastUpdated(new Date());
          setProgress(prev => prev ? { ...prev, status: 'completed' } : null);
        });
    } catch (err) { setProgress(prev => prev ? { ...prev, status: 'error' } : null); }
  }, [useMock, data.length]);
  useEffect(() => {
    fetchData();
    const intervalId = setInterval(fetchData, 3 * 60 * 1000);
    return () => clearInterval(intervalId);
  }, [fetchData]);
  const isP = useCallback((vin: string) => ['5','6','7','8'].includes(vin.slice(-6).charAt(0)), []);
  const isB = useCallback((vin: string) => ['1','2','3','4'].includes(vin.slice(-6).charAt(0)), []);
  const kpiData = useMemo(() => {
    const sorted = [...data].sort((a, b) => new Date(b.createTime).getTime() - new Date(a.createTime).getTime());
    const absoluteLastPassagesMap = new Map<string, ProductionRow>();
    sorted.forEach(row => { if (!absoluteLastPassagesMap.has(row.vin)) absoluteLastPassagesMap.set(row.vin, row); });
    const lastPassages = Array.from(absoluteLastPassagesMap.values());
    const bLineTrim = sorted.filter(r => r.stationName.includes('BAIN')).slice(0, 16);
    const bLineChassis = sorted.filter(r => r.stationName.includes('BAIN')).slice(16, 25);
    const bufferRecords = lastPassages.filter(r => r.stationName.includes('BCHOFF') || r.stationName.includes('PCHOFF'));
    const pLineRecords = sorted.filter(r => r.stationName.includes('PAIN')).slice(0, 14);
    const finalLineFull = lastPassages.filter(r => r.stationName.includes('AF-IN'));
    const finalLineMain = finalLineFull.slice(0, 9);
    
    const fastRepairBase = lastPassages.filter(r => r.stationName.toUpperCase().includes('AF-IN'));
    const fastRepair = fastRepairBase.map(v => {
        const passageTime = new Date(v.createTime.replace(' ', 'T')).getTime();
        const daysInAfin = ((Date.now() - passageTime) / (1000 * 3600 * 24)).toFixed(1);
        return { ...v, daysInAfin: parseFloat(daysInAfin) };
    }).sort((a, b) => b.daysInAfin - a.daysInAfin);

    const todayStr = new Date().toISOString().split('T')[0];
    
    const operationalDate = () => {
        const d = new Date();
        if (d.getHours() < 6) d.setDate(d.getDate() - 1);
        return d.toISOString().split('T')[0];
    };
    const currentOpDate = operationalDate();
    const opStart = new Date(currentOpDate + 'T06:00:00');
    const opEnd = new Date(opStart);
    opEnd.setDate(opStart.getDate() + 1);

    const isAoffStrict = (sn: string) => sn.includes('AOFF') && !['PAOFF', 'BCHOFF', 'BAOFF'].some(ex => sn.includes(ex));

    const dailyAoff = data.filter(r => {
      const sn = r.stationName.toUpperCase();
      const rTime = new Date(r.createTime.replace(' ', 'T'));
      return isAoffStrict(sn) && rTime >= opStart && rTime < opEnd;
    });

    const dailyInspect = data.filter(r => {
        const sn = r.stationName.toUpperCase();
        const rTime = new Date(r.createTime.replace(' ', 'T'));
        return sn.includes('INSPECTION_OFF') && rTime >= opStart && rTime < opEnd;
    });

    const currentTargetData = targets[currentOpDate] || { inspectS1: 0, inspectS2: 0 };
    const dailyTargetInspect = (currentTargetData.inspectS1 || 0) + (currentTargetData.inspectS2 || 0);

    const pbsVehicles = lastPassages.filter(r => r.stationName.toUpperCase().includes('PBS_IN') || r.stationName.toUpperCase().includes('PBS_OFF'));
    const pbsStats = { total: pbsVehicles.length, p: pbsVehicles.filter(r => isP(r.vin)).length, b: pbsVehicles.filter(r => isB(r.vin)).length, vehicles: pbsVehicles };
    const wbsPbsVehicles = lastPassages.filter(r => {
      const isCorrectStation = r.stationName.toUpperCase().includes('PAINTING_OUT');
      const isExcludedBatch = r.orderCode === 'BXTB5002' || r.orderCode === 'BXTC5002';
      return isCorrectStation && !isExcludedBatch;
    });
    const wbsPbsStats = { total: wbsPbsVehicles.length, p: wbsPbsVehicles.filter(r => isP(r.vin)).length, b: wbsPbsVehicles.filter(r => isB(r.vin)).length, vehicles: wbsPbsVehicles };

    const getPSStationData = (keywords: string[], exclude: string[] = []) => {
      const psPeriodRows = data.filter(r => {
        if (psFilterMode === 'day') return r.createTime.startsWith(psSelectedDate);
        return r.createTime.startsWith(psSelectedDate.slice(0, 7));
      });
      
      const matches = (stationName: string) => {
        const sn = stationName.toUpperCase();
        return keywords.some(k => sn.includes(k.toUpperCase())) && 
               !exclude.some(e => sn.includes(e.toUpperCase()));
      };

      const targetRows = psPeriodRows.filter(r => matches(r.stationName));
      const inventoryCount = lastPassages.filter(r => matches(r.stationName)).length;

      const now = new Date();
      const currentHour = now.getHours();
      const prevHour = (currentHour - 1 + 24) % 24;
      const isToday = psSelectedDate === todayStr;

      const lastHourCount = isToday ? targetRows.filter(r => new Date(r.createTime.replace(' ', 'T')).getHours() === currentHour).length : null;
      const prevHourCount = isToday ? targetRows.filter(r => new Date(r.createTime.replace(' ', 'T')).getHours() === prevHour).length : null;

      return {
        inventory: inventoryCount,
        passages: targetRows.length,
        bPass: targetRows.filter(r => isB(r.vin)).length,
        pPass: targetRows.filter(r => isP(r.vin)).length,
        lastHour: lastHourCount,
        prevHour: prevHourCount,
        allRows: targetRows
      };
    };

    const repairQueueStations = ['AOFF', 'Function_In', 'Function_Off', 'Appearance_Off', 'Road_Off'];

    const repairQueue = lastPassages.filter(r => {
      const sn = r.stationName.toUpperCase();
      return repairQueueStations.some(s => sn.includes(s.toUpperCase())) && 
             !['PAOFF', 'BCHOFF', 'BAOFF'].some(ex => sn.includes(ex));
    }).map(r => {
      const vinAll = data.filter(d => d.vin === r.vin);
      const latestAoff = vinAll
        .filter(d => isAoffStrict(d.stationName.toUpperCase()))
        .sort((a, b) => new Date(b.createTime.replace(' ', 'T')).getTime() - new Date(a.createTime.replace(' ', 'T')).getTime())[0];
      
      let leadTimeDays = null;
      if (latestAoff) {
        leadTimeDays = ((Date.now() - new Date(latestAoff.createTime.replace(' ', 'T')).getTime()) / (1000 * 3600 * 24)).toFixed(1);
      }
      return { ...r, leadTimeDays: leadTimeDays ? parseFloat(leadTimeDays) : 0 };
    }).sort((a, b) => b.leadTimeDays - a.leadTimeDays);

    const vinPassageHistoryMap = new Map<string, string[]>();
    data.forEach(r => {
        if (!vinPassageHistoryMap.has(r.vin)) vinPassageHistoryMap.set(r.vin, []);
        vinPassageHistoryMap.get(r.vin)!.push(r.stationName.toUpperCase());
    });

    let pendInspB = 0;
    let pendInspP = 0;

    vinPassageHistoryMap.forEach((stations, vin) => {
        const hasAoff = stations.some(s => isAoffStrict(s));
        const hasInspection = stations.some(s => s.includes('INSPECTION_OFF'));
        if (hasAoff && !hasInspection) {
            if (isB(vin)) pendInspB++;
            else if (isP(vin)) pendInspP++;
        }
    });

    const pendingStats = {
        afin: {
            b: lastPassages.filter(r => r.stationName.toUpperCase().includes('AF-IN') && isB(r.vin)).length,
            p: lastPassages.filter(r => r.stationName.toUpperCase().includes('AF-IN') && isP(r.vin)).length,
        },
        inspectPending: {
            b: pendInspB,
            p: pendInspP
        }
    };

    return { 
      bLineTrim, bLineChassis, bufferRecords, pLineRecords, finalLineMain, fastRepair, dailyAoff, pbsStats, wbsPbsStats,
      repairQueue, pendingStats, dailyInspect, dailyTargetInspect,
      priorityOutput: { 
        paintingIn: getPSStationData(['Painting_In']), 
        ubs: getPSStationData(['UBS']), 
        sealingBody: getPSStationData(['Sealing_Body']), 
        tcPrep: getPSStationData(['TC_preparation']), 
        tc: getPSStationData(['TC'], ['TC_preparation']), 
        finalCheck: getPSStationData(['Final_Check']), 
        buyOff: getPSStationData(['Buy_Off']), 
        paintingOut: getPSStationData(['Painting_Out']) 
      }
    };
  }, [data, isP, isB, psFilterMode, psSelectedDate, targets]);

  const inputPaintShopPriorities = useMemo(() => {
    const lastPassagesByVin = new Map<string, ProductionRow>();
    const sortedData = [...data].sort((a, b) => new Date(a.createTime).getTime() - new Date(b.createTime).getTime());
    sortedData.forEach(r => lastPassagesByVin.set(r.vin, r));
    const woffVehicles = Array.from(lastPassagesByVin.values()).filter(r => r.stationName.toUpperCase().includes('W_OFF'));
    const enriched = woffVehicles.map(v => {
      const prefix = v.orderCode?.slice(0, 3).toUpperCase() || '';
      let model = 'Other';
      let line = 'Other';
      if (['BHD', 'BHE'].includes(prefix)) { model = 'B01'; line = 'B'; }
      else if (prefix === 'BHF') { model = 'B03'; line = 'B'; }
      else if (['BPU', 'BPT'].includes(prefix)) { model = 'P3012'; line = 'P'; }
      else if (prefix === 'BFB') { model = 'P11'; line = 'P'; }
      return { ...v, model, line };
    });
    const poolB = enriched.filter(v => v.line === 'B');
    const poolP = enriched.filter(v => v.line === 'P');
    const result: any[] = [];
    const findBestNext = (pool: any[], prevCar: any | null) => {
      if (pool.length === 0) return null;
      const sortedPool = [...pool].sort((a, b) => {
        if (prevCar) {
          if (a.orderCode === prevCar.orderCode && b.orderCode !== prevCar.orderCode) return -1;
          if (b.orderCode === prevCar.orderCode && a.orderCode !== prevCar.orderCode) return 1;
          if (a.orderCode === prevCar.orderCode && b.orderCode === prevCar.orderCode) {
            if (a.colorName === prevCar.colorName && b.colorName !== prevCar.colorName) return -1;
            if (b.colorName === prevCar.colorName && a.colorName !== prevCar.colorName) return 1;
          }
        }
        if (a.orderCode !== b.orderCode) return (a.orderCode || '').localeCompare(b.orderCode || '');
        return (a.colorName || '').localeCompare(b.colorName || '');
      });
      const picked = sortedPool[0];
      const idx = pool.findIndex(v => v.vin === picked.vin);
      return pool.splice(idx, 1)[0];
    };
    let iterations = 0;
    while ((poolB.length > 0 || poolP.length > 0) && iterations < 5000) {
      iterations++;
      for (let i = 0; i < 8; i++) { if (poolB.length > 0) { const next = findBestNext(poolB, result[result.length - 1]); if (next) result.push(next); } }
      for (let i = 0; i < 4; i++) { if (poolP.length > 0) { const next = findBestNext(poolP, result[result.length - 1]); if (next) result.push(next); } }
    }
    return result;
  }, [data]);

  const prodControlKpis = useMemo(() => {
    let start: Date, end: Date;
    const currentMonthKey = controlSelectedDate.slice(0, 7);
    if (controlFilterMode === 'day') {
      start = new Date(controlSelectedDate + 'T06:00:00');
      end = new Date(start);
      end.setDate(start.getDate() + 1);
    } else {
      const parts = controlSelectedDate.split('-');
      start = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, 1, 6, 0, 0);
      end = new Date(parseInt(parts[0]), parseInt(parts[1]), 1, 6, 0, 0);
    }
    const isInShift = (dateStr: string, mode: ShiftMode) => {
      const d = new Date(dateStr.replace(' ', 'T'));
      const hh = d.getHours();
      const mm = d.getMinutes();
      const totalMin = hh * 60 + mm;
      const s1Start = 6 * 60; const s1End = 15 * 60 + 48; const s2Start = 15 * 60 + 49;
      if (mode === 'shift1') return totalMin >= s1Start && totalMin <= s1End;
      if (mode === 'shift2') return totalMin >= s2Start || totalMin < s1Start;
      return true;
    };

    const aoffBaseRecords = data.filter(r => {
      const name = r.stationName.toUpperCase();
      return name.includes('AOFF') && !['PAOFF', 'BCHOFF', 'BAOFF'].some(ex => name.includes(ex));
    });

    const aoffByVin = new Map<string, ProductionRow[]>();
    aoffBaseRecords.forEach(r => {
      if (!aoffByVin.has(r.vin)) aoffByVin.set(r.vin, []);
      aoffByVin.get(r.vin)!.push(r);
    });

    let filtered = data.filter(r => {
      const d = new Date(r.createTime.replace(' ', 'T'));
      return d >= start && d < end;
    });
    filtered = filtered.filter(r => isInShift(r.createTime, shiftMode));
    
    const woffRows = filtered.filter(r => r.stationName.toUpperCase().includes('W_OFF'));
    const tcRows = filtered.filter(r => r.stationName.toUpperCase().includes('TC') && !r.stationName.toUpperCase().includes('TC_PREP'));
    const pOutRows = filtered.filter(r => r.stationName.toUpperCase().includes('PAINTING_OUT'));
    const aoffRows = filtered.filter(r => {
      const name = r.stationName.toUpperCase();
      return name.includes('AOFF') && !['PAOFF', 'BCHOFF', 'BAOFF'].some(ex => name.includes(ex));
    });
    
    const inspPassagesInPeriod = filtered.filter(r => r.stationName.toUpperCase().includes('INSPECTION_OFF'));
    
    let otdCount = 0;
    let otdB = 0;
    let otdP = 0;
    inspPassagesInPeriod.forEach(inspRow => {
      const inspTime = new Date(inspRow.createTime.replace(' ', 'T')).getTime();
      const vinAoffRecords = aoffByVin.get(inspRow.vin) || [];
      const relevantAoff = vinAoffRecords
        .filter(r => new Date(r.createTime.replace(' ', 'T')).getTime() <= inspTime)
        .sort((a, b) => new Date(b.createTime.replace(' ', 'T')).getTime() - new Date(a.createTime.replace(' ', 'T')).getTime())[0];

      if (relevantAoff) {
        const aoffTime = new Date(relevantAoff.createTime.replace(' ', 'T')).getTime();
        const diffHours = (inspTime - aoffTime) / (1000 * 60 * 60);
        if (diffHours >= 0 && diffHours <= 24) {
          otdCount++;
          if (isB(inspRow.vin)) otdB++;
          else if (isP(inspRow.vin)) otdP++;
        }
      }
    });

    const currentTargets = { woff: 0, ps: 0, aoff: 0, inspect: 0, otd: 0 };

    Object.entries(targets).forEach(([date, t]) => {
      const target = t as DailyTarget;
      const tWoff = shiftMode === 'shift1' ? (target.woffS1 ?? 0) : shiftMode === 'shift2' ? (target.woffS2 ?? 0) : ((target.woffS1 ?? 0) + (target.woffS2 ?? 0) || target.woff);
      const tPs = shiftMode === 'shift1' ? (target.psS1 ?? 0) : shiftMode === 'shift2' ? (target.psS2 ?? 0) : ((target.psS1 ?? 0) + (target.psS2 ?? 0) || target.ps);
      const tAoff = shiftMode === 'shift1' ? (target.aoffS1 ?? 0) : shiftMode === 'shift2' ? (target.aoffS2 ?? 0) : ((target.aoffS1 ?? 0) + (target.aoffS2 ?? 0) || target.aoff);
      const tInsp = shiftMode === 'shift1' ? (target.inspectS1 ?? 0) : shiftMode === 'shift2' ? (target.inspectS2 ?? 0) : ((target.inspectS1 ?? 0) + (target.inspectS2 ?? 0) || target.inspect);
      const tOtd = shiftMode === 'shift1' ? (target.otdS1 ?? 0) : shiftMode === 'shift2' ? (target.otdS2 ?? 0) : ((target.otdS1 ?? 0) + (target.otdS2 ?? 0) || target.otd);

      if (controlFilterMode === 'day') { 
        if (date === controlSelectedDate) { 
          currentTargets.woff = tWoff; currentTargets.ps = tPs; currentTargets.aoff = tAoff; currentTargets.inspect = tInsp; currentTargets.otd = tOtd; 
        } 
      }
      else if (date.startsWith(currentMonthKey)) { 
        currentTargets.woff += tWoff; currentTargets.ps += tPs; currentTargets.aoff += tAoff; currentTargets.inspect += tInsp; currentTargets.otd += tOtd; 
      }
    });
    
    const calcOpr = (actual: number, target: number) => target > 0 ? ((actual / target) * 100).toFixed(1) + '%' : '0.0%';
    const calcOpa = (actual: number, target: number, multiplier: number = 6) => {
      const opaInverso = ((target - actual) * multiplier) / 502 * 100;
      const opa = 100 - opaInverso;
      return opa.toFixed(1) + '%';
    };

    const historyUpToPeriod = data.filter(r => new Date(r.createTime.replace(' ', 'T')) < end);
    const latestVinPassages = new Map<string, ProductionRow>();
    historyUpToPeriod.forEach(r => {
      const prev = latestVinPassages.get(r.vin);
      if (!prev || new Date(r.createTime.replace(' ', 'T')) > new Date(prev.createTime.replace(' ', 'T'))) { latestVinPassages.set(r.vin, r); }
    });
    const latestPassages = Array.from(latestVinPassages.values());
    const pbsSnapshot = latestPassages.filter(r => r.stationName.toUpperCase().includes('PBS_IN') || r.stationName.toUpperCase().includes('PBS_OFF'));
    const pbsBWbsSnapshot = latestPassages.filter(r => {
      const isCorrectStation = r.stationName.toUpperCase().includes('PAINTING_OUT');
      const isExcludedBatch = ['BXTC5001', 'BXTD5001', 'BXTD5002', 'BXTB5002', 'BXTC5002'].includes(r.orderCode);
      return isCorrectStation && !isExcludedBatch;
    });
    const wbsSnapshot = latestPassages.filter(r => r.stationName.toUpperCase().includes('W_OFF'));
    const parts = controlSelectedDate.split('-');
    const year = parseInt(parts[0]);
    const month = parseInt(parts[1]);
    const monthDays = new Date(year, month, 0).getDate();
    const chartData = [];
    for (let d = 1; d <= monthDays; d++) {
      const currentDStr = `${year}-${month.toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}`;
      const dayStart = new Date(currentDStr + 'T06:00:00');
      const dayEnd = new Date(dayStart); dayEnd.setDate(dayStart.getDate() + 1);
      const dayRows = data.filter(r => { const dPass = new Date(r.createTime.replace(' ', 'T')); return dPass >= dayStart && dPass < dayEnd && isInShift(r.createTime, shiftMode); });
      chartData.push({ name: d.toString(), W_OFF: dayRows.filter(r => r.stationName.toUpperCase().includes('W_OFF')).length, Painting_out: dayRows.filter(r => r.stationName.toUpperCase().includes('PAINTING_OUT')).length, AOFF: dayRows.filter(r => { const name = r.stationName.toUpperCase(); return name.includes('AOFF') && !['PAOFF', 'BCHOFF', 'BAOFF'].some(ex => name.includes(ex)); }).length, });
    }
    return {
      woff: { total: woffRows.length, b: woffRows.filter(r => isB(r.vin)).length, p: woffRows.filter(r => isP(r.vin)).length },
      tc: tcRows.length,
      pOut: { total: pOutRows.length, b: pOutRows.filter(r => isB(r.vin)).length, p: pOutRows.filter(r => isP(r.vin)).length },
      aoff: { total: aoffRows.length, b: aoffRows.filter(r => isB(r.vin)).length, p: aoffRows.filter(r => isP(r.vin)).length },
      inspect: { total: inspPassagesInPeriod.length, b: inspPassagesInPeriod.filter(r => isB(r.vin)).length, p: inspPassagesInPeriod.filter(r => isP(r.vin)).length },
      otd: { total: otdCount, b: otdB, p: otdP },
      opr: { woff: calcOpr(woffRows.length, currentTargets.woff), pOut: calcOpr(pOutRows.length, currentTargets.ps), aoff: calcOpr(aoffRows.length, currentTargets.aoff), inspect: calcOpr(inspPassagesInPeriod.length, currentTargets.inspect), otd: calcOpr(otdCount, currentTargets.otd) },
      opa: { woff: calcOpa(woffRows.length, currentTargets.woff), pOut: calcOpa(pOutRows.length, currentTargets.ps, 8), aoff: calcOpa(aoffRows.length, currentTargets.aoff), inspect: calcOpa(inspPassagesInPeriod.length, currentTargets.inspect), otd: calcOpa(otdCount, currentTargets.otd) },
      targets: currentTargets, inventory: { pbs: { total: pbsSnapshot.length, b: pbsSnapshot.filter(r => isB(r.vin)).length, p: pbsSnapshot.filter(r => isP(r.vin)).length }, pbsWbs: pbsBWbsSnapshot.length, wbs: wbsSnapshot.length },
      chartData
    };
  }, [data, targets, controlFilterMode, controlSelectedDate, shiftMode, isB, isP]);

  const openDetail = (title: string, list: ProductionRow[]) => {
    setDetailModalTitle(title); setDetailModalData(list); setIsDetailModalOpen(true);
  };
  const searchStats = useMemo(() => {
    if (!searchTerm) return null;
    const lowerSearch = searchTerm.toLowerCase();
    const uniqueVinRows = new Map<string, ProductionRow>();
    [...data].forEach(row => { if (!uniqueVinRows.has(row.vin)) uniqueVinRows.set(row.vin, row); });
    const batchMatches = Array.from(uniqueVinRows.values()).filter(r => r.orderCode?.toLowerCase().includes(lowerSearch));
    return batchMatches.length > 0 ? { count: batchMatches.length, batch: searchTerm.toUpperCase() } : null;
  }, [data, searchTerm]);
  const checkHighlighted = useCallback((row: ProductionRow) => {
    if (!searchTerm) return false;
    const lowerSearch = searchTerm.toLowerCase();
    return row.vin.toLowerCase().includes(lowerSearch) || (row.orderCode && row.orderCode.toLowerCase().includes(lowerSearch));
  }, [searchTerm]);
  const filteredData = useMemo(() => {
    if (!searchTerm) return data;
    const lowerSearch = searchTerm.toLowerCase();
    return data.filter(row => row.vin.toLowerCase().includes(lowerSearch) || row.stationName.toLowerCase().includes(lowerSearch) || row.orderCode?.toLowerCase().includes(lowerSearch));
  }, [data, searchTerm]);

  return (
    <div className="h-screen flex flex-col lg:flex-row bg-slate-50 overflow-hidden" ref={containerRef}>
      {!isFullscreen && (
        <aside className="w-full lg:w-64 bg-slate-900 text-white flex-shrink-0 shadow-xl z-20 flex flex-col">
          <div className="p-4">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-blue-600 rounded-lg"><Box className="w-5 h-5" /></div>
              <h1 className="text-lg font-bold tracking-tight">GWM MES</h1>
            </div>
            <nav className="space-y-1">
              <button onClick={() => setActiveTab('overview')} className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'overview' ? 'bg-slate-800 text-blue-400' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}><MapIcon size={18} />Overview GA</button>
              <button onClick={() => setActiveTab('priority')} className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'priority' ? 'bg-slate-800 text-blue-400' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}><ListChecks size={18} />Overview PS</button>
              <button onClick={() => setActiveTab('andon_weld')} className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'andon_weld' ? 'bg-slate-800 text-blue-400' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}><Hammer size={18} />Andon Input Weld</button>
              <button onClick={() => setActiveTab('input_paint_shop')} className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'input_paint_shop' ? 'bg-slate-800 text-blue-400' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}><ArrowRight size={18} />Input paint shop</button>
              <button onClick={() => setActiveTab('andon_pbs')} className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'andon_pbs' ? 'bg-slate-800 text-blue-400' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}><Cpu size={18} />Andon PBS</button>
              <button onClick={() => setActiveTab('production_control')} className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'production_control' ? 'bg-slate-800 text-blue-400' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}><PieChart size={18} />KPI Production Control</button>
              <button onClick={() => setActiveTab('repair_assembly')} className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'repair_assembly' ? 'bg-slate-800 text-blue-400' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}><Wrench size={18} />Repair Assembly</button>
              <button onClick={() => setActiveTab('kpi')} className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'kpi' ? 'bg-slate-800 text-blue-400' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}><Trello size={18} />KPI Assembly</button>
              <button onClick={() => setActiveTab('history')} className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'history' ? 'bg-slate-800 text-blue-400' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}><LayoutDashboard size={18} />Histórico Bx</button>
            </nav>
          </div>
          <div className="mt-auto p-4 border-t border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-slate-400 uppercase font-semibold">Simulado</span>
              <button onClick={() => setUseMock(!useMock)} className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${useMock ? 'bg-blue-600' : 'bg-slate-700'}`}>
                <span className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${useMock ? 'translate-x-5' : 'translate-x-1'}`} />
              </button>
            </div>
          </div>
        </aside>
      )}
      <main className="flex-1 flex flex-col min-h-0">
        <header className={`h-12 bg-white border-b border-slate-200 flex items-center justify-between px-6 flex-shrink-0 ${isFullscreen ? 'bg-slate-50' : ''}`}>
          <div className="flex items-center gap-4 flex-1">
            <div className="relative w-full max-w-xs">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
              <input type="text" placeholder="VIN ou Batch..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-8 pr-3 py-1 bg-slate-100 border-none rounded-md text-xs focus:ring-1 focus:ring-blue-500" />
            </div>
            {searchStats && (
                <div className="flex items-center gap-2 bg-blue-600 text-white px-2 py-1 rounded text-[10px] font-black uppercase shadow-sm">
                    <Activity size={12} className="animate-pulse" />
                    Batch {searchStats.batch}: {searchStats.count} carros
                </div>
            )}
          </div>
          <div className="flex items-center gap-4">
            {lastUpdated && <div className="hidden md:flex items-center gap-1.5 text-[10px] text-slate-400 font-medium"><Clock size={12} /><span>{lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span></div>}
            <button onClick={toggleFullscreen} className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-md transition-all">{isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</button>
            {!isFullscreen && <button onClick={fetchData} disabled={progress?.status === 'fetching'} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-md transition-all"><RefreshCcw size={16} className={progress?.status === 'fetching' ? 'animate-spin' : ''} /></button>}
          </div>
        </header>
        <div className={`flex-1 overflow-hidden flex flex-col bg-slate-50 ${isFullscreen ? 'p-0' : 'p-4'}`}>
          {activeTab === 'repair_assembly' ? (
            <div className="h-full flex flex-col gap-6 overflow-hidden animate-fade-in">
              <div className="flex flex-col gap-4 flex-shrink-0">
                <div className="flex items-center justify-between bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                    <div className="flex flex-col">
                    <h2 className="text-xl font-black text-slate-800 flex items-center gap-2">
                        <Wrench className="text-blue-600" /> Repair Assembly Control
                    </h2>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">
                        Gestão de Retrabalho e Testes Finais
                    </p>
                    </div>
                    <div className="flex gap-4">
                        <button 
                            onClick={() => setRepairAndon('fast_repair')}
                            className="bg-amber-600 text-white px-6 py-2.5 rounded-xl font-black text-xs uppercase hover:bg-amber-700 transition-colors shadow-lg active:scale-95 flex items-center gap-2"
                        >
                            <AlertTriangle size={16} /> Andon Fast Repair
                        </button>
                        <button 
                            onClick={() => setRepairAndon('repair_queue')}
                            className="bg-blue-600 text-white px-6 py-2.5 rounded-xl font-black text-xs uppercase hover:bg-blue-700 transition-colors shadow-lg active:scale-95 flex items-center gap-2"
                        >
                            <Activity size={16} /> Andon Repair Queue
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white p-4 rounded-xl border-l-4 border-amber-500 shadow-sm">
                        <p className="text-[10px] font-black text-slate-400 uppercase mb-1">Pendentes AF-IN (B)</p>
                        <p className="text-2xl font-black text-slate-800">{kpiData.pendingStats.afin.b}</p>
                    </div>
                    <div className="bg-white p-4 rounded-xl border-l-4 border-amber-400 shadow-sm">
                        <p className="text-[10px] font-black text-slate-400 uppercase mb-1">Pendentes AF-IN (P)</p>
                        <p className="text-2xl font-black text-slate-800">{kpiData.pendingStats.afin.p}</p>
                    </div>
                    <div className="bg-white p-4 rounded-xl border-l-4 border-emerald-500 shadow-sm">
                        <p className="text-[10px] font-black text-slate-400 uppercase mb-1">Pendentes Inspection_off (B)</p>
                        <p className="text-2xl font-black text-slate-800">{kpiData.pendingStats.inspectPending.b}</p>
                    </div>
                    <div className="bg-white p-4 rounded-xl border-l-4 border-emerald-400 shadow-sm">
                        <p className="text-[10px] font-black text-slate-400 uppercase mb-1">Pendentes Inspection_off (P)</p>
                        <p className="text-2xl font-black text-slate-800">{kpiData.pendingStats.inspectPending.p}</p>
                    </div>
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 flex-1 min-h-0">
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                  <div className="p-4 bg-amber-600 text-white flex items-center justify-between">
                    <h3 className="text-sm font-black uppercase tracking-tight flex items-center gap-2">
                      <Wrench size={18} /> Fast Repair List (Last: AF-IN)
                    </h3>
                  </div>
                  <div className="flex-1 overflow-auto custom-scrollbar">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-slate-50 sticky top-0 z-10 shadow-sm">
                        <tr className="text-[10px] font-black uppercase text-slate-400 border-b border-slate-200">
                          <th className="px-6 py-4">VIN (6d)</th>
                          <th className="px-6 py-4">Batch</th>
                          <th className="px-6 py-4 text-right">Dias no AF-IN</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {kpiData.fastRepair.map((v, i) => (
                          <tr key={v.vin + i} className="hover:bg-slate-50/80 transition-colors">
                            <td className="px-6 py-4 text-sm font-black font-mono text-slate-900">{v.vin.slice(-6)}</td>
                            <td className="px-6 py-4 text-xs font-bold text-blue-600">{v.orderCode}</td>
                            <td className="px-6 py-4 text-right text-xs font-black text-rose-600">{v.daysInAfin}d</td>
                          </tr>
                        ))}
                        {kpiData.fastRepair.length === 0 && (
                          <tr><td colSpan={3} className="py-20 text-center opacity-30 text-[10px] font-black uppercase">Nenhum veículo em Fast Repair (Last Passage AF-IN)</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                  <div className="p-4 bg-blue-600 text-white flex items-center justify-between">
                    <h3 className="text-sm font-black uppercase tracking-tight flex items-center gap-2">
                      <History size={18} /> Repair Queue (AOFF to Road_Off)
                    </h3>
                  </div>
                  <div className="flex-1 overflow-auto custom-scrollbar">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-slate-50 sticky top-0 z-10 shadow-sm">
                        <tr className="text-[10px] font-black uppercase text-slate-400 border-b border-slate-200">
                          <th className="px-6 py-4">VIN (6d)</th>
                          <th className="px-6 py-4">Batch</th>
                          <th className="px-6 py-4">Status Atual</th>
                          <th className="px-6 py-4 text-right">Lead Time (Dias)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {kpiData.repairQueue.map((v, i) => (
                          <tr key={v.vin + i} className="hover:bg-slate-50/80 transition-colors">
                            <td className="px-6 py-4 text-sm font-black font-mono text-slate-900">{v.vin.slice(-6)}</td>
                            <td className="px-6 py-4 text-xs font-bold text-blue-600">{v.orderCode}</td>
                            <td className="px-6 py-4">
                              <span className="bg-blue-50 text-blue-700 px-2 py-0.5 rounded-md text-[10px] font-black uppercase border border-blue-100">
                                {v.stationName}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-right text-xs font-black text-rose-600">{v.leadTimeDays}d</td>
                          </tr>
                        ))}
                        {kpiData.repairQueue.length === 0 && (
                          <tr><td colSpan={4} className="py-20 text-center opacity-30 text-[10px] font-black uppercase">Fila de reparo vazia</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {repairAndon === 'fast_repair' && (
                <RepairAndonScreen 
                    type="fast_repair"
                    actual={kpiData.dailyAoff.length}
                    target={kpiData.dailyTargetInspect}
                    topList={kpiData.fastRepair}
                    onClose={() => setRepairAndon(null)}
                />
              )}
              {repairAndon === 'repair_queue' && (
                <RepairAndonScreen 
                    type="repair_queue"
                    actual={kpiData.dailyInspect.length}
                    target={kpiData.dailyTargetInspect}
                    topList={kpiData.repairQueue}
                    onClose={() => setRepairAndon(null)}
                />
              )}
            </div>
          ) : activeTab === 'andon_pbs' ? (
            <div className={`h-full flex flex-col ${isFullscreen ? 'bg-black text-[#00FF00]' : ''}`}>
              {isFullscreen ? (
                <div className="flex-1 flex flex-col p-8 font-mono select-none">
                  <div className="flex justify-between items-center mb-6 border-b-4 border-[#00FF00] pb-4">
                    <div>
                      <h1 className="text-6xl font-black uppercase tracking-tighter">ANDON PBS MONITORING</h1>
                      <div className="text-2xl mt-1 opacity-80 uppercase tracking-widest text-[#00FF00]">GWM MES SHOP FLOOR CONTROL</div>
                    </div>
                    <div className="flex flex-col items-end text-[#00FF00]">
                      <div className="text-2xl font-bold uppercase mb-1">
                        {currentShiftAoffStats.shiftLabel} | AOFF B-LINE: {currentShiftAoffStats.bLineAoff} | AOFF P-LINE: {currentShiftAoffStats.pLineAoff}
                      </div>
                      <div className="text-6xl font-black tabular-nums">{new Date().toLocaleTimeString()}</div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-8 flex-1 min-h-0">
                    <div className="flex flex-col border-4 border-[#00FF00] p-4 bg-[#00FF00]/5 overflow-hidden">
                      <h2 className="text-4xl font-black mb-6 border-b-4 border-[#00FF00] pb-2 flex items-center gap-4">
                         <span className="bg-[#00FF00] text-black px-4 py-1">B-LINE</span> (HAVAL)
                      </h2>
                      <div className="flex flex-col h-full gap-8">
                        {pbsQueueB.length > 0 && (
                          <div className="flex flex-col">
                            <div className="flex justify-between items-end mb-1">
                              <span className="text-3xl font-bold uppercase tracking-widest">BATCH ATUAL</span>
                              <span className="text-5xl font-black tabular-nums">{getPbsBatchData(pbsQueueB[0]).remaining} / {getPbsBatchData(pbsQueueB[0]).total}</span>
                            </div>
                            <div className="text-[10rem] font-black tracking-tighter border-2 border-[#00FF00] py-4 text-center bg-black leading-none">
                              {pbsQueueB[0]}
                            </div>
                          </div>
                        )}
                        <div className="flex flex-col flex-1">
                          <h3 className="text-3xl font-black uppercase tracking-[0.2em] mb-4 opacity-70 border-b-2 border-[#00FF00]/20 pb-1">Próximos batch</h3>
                          <div className="flex flex-col gap-4">
                            {pbsQueueB.slice(1, 3).map((batchName) => {
                              const stats = getPbsBatchData(batchName);
                              return (
                                <div key={batchName} className="flex justify-between items-center border-b border-[#00FF00]/10 pb-1">
                                  <span className="text-7xl font-black tracking-tighter">{batchName}</span>
                                  <span className="text-5xl font-black tabular-nums opacity-60">{stats.remaining} / {stats.total}</span>
                                </div>
                              );
                            })}
                            {pbsQueueB.length <= 1 && <div className="text-3xl font-bold opacity-20 uppercase mt-4">Sem próximos batch</div>}
                          </div>
                        </div>
                        {pbsQueueB.length === 0 && <div className="text-5xl font-black opacity-20 py-20 text-center uppercase">Sem Fila Ativa</div>}
                      </div>
                    </div>
                    <div className="flex flex-col border-4 border-[#00FF00] p-4 bg-[#00FF00]/5 overflow-hidden">
                      <h2 className="text-4xl font-black mb-6 border-b-4 border-[#00FF00] pb-2 flex items-center gap-4">
                         <span className="bg-[#00FF00] text-black px-4 py-1">P-LINE</span> (PICKUP)
                      </h2>
                      <div className="flex flex-col h-full gap-8">
                        {pbsQueueP.length > 0 && (
                          <div className="flex flex-col">
                            <div className="flex justify-between items-end mb-1">
                              <span className="text-3xl font-bold uppercase tracking-widest">BATCH ATUAL</span>
                              <span className="text-5xl font-black tabular-nums">{getPbsBatchData(pbsQueueP[0]).remaining} / {getPbsBatchData(pbsQueueP[0]).total}</span>
                            </div>
                            <div className="text-[10rem] font-black tracking-tighter border-2 border-[#00FF00] py-4 text-center bg-black leading-none">
                              {pbsQueueP[0]}
                            </div>
                          </div>
                        )}
                        <div className="flex flex-col flex-1">
                          <h3 className="text-3xl font-black uppercase tracking-[0.2em] mb-4 opacity-70 border-b-2 border-[#00FF00]/20 pb-1">Próximos batch</h3>
                          <div className="flex flex-col gap-4">
                            {pbsQueueP.slice(1, 3).map((batchName) => {
                              const stats = getPbsBatchData(batchName);
                              return (
                                <div key={batchName} className="flex justify-between items-center border-b border-[#00FF00]/10 pb-1">
                                  <span className="text-7xl font-black tracking-tighter">{batchName}</span>
                                  <span className="text-5xl font-black tabular-nums opacity-60">{stats.remaining} / {stats.total}</span>
                                </div>
                              );
                            })}
                            {pbsQueueP.length <= 1 && <div className="text-3xl font-bold opacity-20 uppercase mt-4">Sem próximos batch</div>}
                          </div>
                        </div>
                        {pbsQueueP.length === 0 && <div className="text-5xl font-black opacity-20 py-20 text-center uppercase">Sem Fila Ativa</div>}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="h-full flex flex-col gap-6 overflow-auto custom-scrollbar p-1 animate-fade-in">
                  <div className="flex items-center justify-between flex-shrink-0 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                    <div className="flex flex-col">
                      <h2 className="text-xl font-black text-slate-800 flex items-center gap-2">
                        <Cpu className="text-blue-600" /> Andon PBS Queue Management
                      </h2>
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">
                        Trigger: W_IN | Saída: BAIN (B-Line) / PAIN (P-Line)
                      </p>
                    </div>
                    <button onClick={toggleFullscreen} className="px-6 py-2 bg-slate-900 text-[#00FF00] rounded-xl font-black text-xs uppercase hover:bg-black transition-colors shadow-lg active:scale-95 flex items-center gap-2">
                      <Maximize2 size={16} /> Ver no Andon
                    </button>
                  </div>
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 flex-1">
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                      <div className="p-4 bg-blue-600 text-white flex items-center justify-between">
                        <h3 className="text-sm font-black uppercase tracking-tight flex items-center gap-2">
                          <Activity size={18} /> B-Line (HAVAL)
                        </h3>
                        <span className="text-[10px] font-black bg-white/20 px-2 py-1 rounded">{pbsQueueB.length} Batches</span>
                      </div>
                      <div className="flex-1 overflow-auto custom-scrollbar">
                        <table className="w-full text-left border-collapse">
                          <thead className="bg-slate-50 sticky top-0 z-10">
                            <tr className="text-[10px] font-black uppercase text-slate-400 border-b border-slate-200">
                              <th className="px-6 py-3 w-20">Seq</th>
                              <th className="px-6 py-3">Batch ID</th>
                              <th className="px-6 py-3 text-center">No PBS / Total In</th>
                              <th className="px-6 py-3 text-right">Ordem</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {pbsQueueB.map((batchName, i) => {
                              const stats = getPbsBatchData(batchName);
                              return (
                                <tr key={batchName} className={`hover:bg-slate-50/50 transition-colors ${i === 0 ? 'bg-blue-50/20' : ''}`}>
                                  <td className="px-6 py-4">
                                    <span className={`text-xs font-black ${i === 0 ? 'text-blue-600' : 'text-slate-400'}`}>#{i + 1}</span>
                                  </td>
                                  <td className="px-6 py-4 text-sm font-black text-slate-800 font-mono">{batchName}</td>
                                  <td className="px-6 py-4 text-center">
                                    <span className="bg-slate-100 px-2 py-1 rounded text-xs font-black text-slate-600">
                                      {stats.remaining} <span className="mx-1 opacity-30">/</span> {stats.total}
                                    </span>
                                  </td>
                                  <td className="px-6 py-4 text-right">
                                    <div className="flex justify-end gap-1">
                                      <button onClick={() => movePbsBatch('B', i, 'up')} disabled={i === 0} className="p-1.5 hover:bg-slate-200 rounded text-slate-400 hover:text-blue-600 disabled:opacity-10"><ChevronUp size={16} /></button>
                                      <button onClick={() => movePbsBatch('B', i, 'down')} disabled={i === pbsQueueB.length - 1} className="p-1.5 hover:bg-slate-200 rounded text-slate-400 hover:text-blue-600 disabled:opacity-10"><ChevronDown size={16} /></button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                      <div className="p-4 bg-emerald-600 text-white flex items-center justify-between">
                        <h3 className="text-sm font-black uppercase tracking-tight flex items-center gap-2">
                          <Activity size={18} /> P-Line (PICKUP)
                        </h3>
                        <span className="text-[10px] font-black bg-white/20 px-2 py-1 rounded">{pbsQueueP.length} Batches</span>
                      </div>
                      <div className="flex-1 overflow-auto custom-scrollbar">
                        <table className="w-full text-left border-collapse">
                          <thead className="bg-slate-50 sticky top-0 z-10">
                            <tr className="text-[10px] font-black uppercase text-slate-400 border-b border-slate-200">
                              <th className="px-6 py-3 w-20">Seq</th>
                              <th className="px-6 py-3">Batch ID</th>
                              <th className="px-6 py-3 text-center">No PBS / Total In</th>
                              <th className="px-6 py-3 text-right">Ordem</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {pbsQueueP.map((batchName, i) => {
                              const stats = getPbsBatchData(batchName);
                              return (
                                <tr key={batchName} className={`hover:bg-slate-50/50 transition-colors ${i === 0 ? 'bg-emerald-50/20' : ''}`}>
                                  <td className="px-6 py-4">
                                    <span className={`text-xs font-black ${i === 0 ? 'text-emerald-600' : 'text-slate-400'}`}>#{i + 1}</span>
                                  </td>
                                  <td className="px-6 py-4 text-sm font-black text-slate-800 font-mono">{batchName}</td>
                                  <td className="px-6 py-4 text-center">
                                    <span className="bg-slate-100 px-2 py-1 rounded text-xs font-black text-slate-600">
                                      {stats.remaining} <span className="mx-1 opacity-30">/</span> {stats.total}
                                    </span>
                                  </td>
                                  <td className="px-6 py-4 text-right">
                                    <div className="flex justify-end gap-1">
                                      <button onClick={() => movePbsBatch('P', i, 'up')} disabled={i === 0} className="p-1.5 hover:bg-slate-200 rounded text-slate-400 hover:text-emerald-600 disabled:opacity-10"><ChevronUp size={16} /></button>
                                      <button onClick={() => movePbsBatch('P', i, 'down')} disabled={i === pbsQueueP.length - 1} className="p-1.5 hover:bg-slate-200 rounded text-slate-400 hover:text-emerald-600 disabled:opacity-10"><ChevronDown size={16} /></button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : activeTab === 'input_paint_shop' ? (
            <div className="h-full flex flex-col gap-4 overflow-hidden animate-fade-in">
              <div className="flex items-center justify-between flex-shrink-0 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                <div className="flex flex-col">
                  <h2 className="text-xl font-black text-slate-800 flex items-center gap-2">
                    <ArrowRight className="text-blue-600" /> Input Paint Shop Priorities
                  </h2>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">
                    Sequenciamento: Ultima Passagem W_OFF | Mix 8B : 4P
                  </p>
                </div>
                <div className="flex gap-4">
                  <div className="flex items-center gap-2 bg-blue-50 px-3 py-1.5 rounded-lg border border-blue-100">
                    <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                    <span className="text-[10px] font-black text-blue-700 uppercase">Aguardando W_OFF: {inputPaintShopPriorities.length}</span>
                  </div>
                </div>
              </div>
              <div className="flex-1 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                <div className="overflow-auto custom-scrollbar flex-1">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-50 sticky top-0 z-10">
                      <tr className="text-[10px] font-black uppercase text-slate-400 border-b border-slate-200">
                        <th className="px-6 py-4">#</th>
                        <th className="px-6 py-4">Status / Mix</th>
                        <th className="px-6 py-4">VIN (6 dígitos)</th>
                        <th className="px-6 py-4">Modelo</th>
                        <th className="px-6 py-4">Batch ID</th>
                        <th className="px-6 py-4">Cor</th>
                        <th className="px-6 py-4">Ultima Estação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {inputPaintShopPriorities.map((v, i) => {
                        const isBLine = v.line === 'B';
                        return (
                          <tr key={v.vin} className={`hover:bg-slate-50/80 transition-colors group ${checkHighlighted(v) ? 'bg-yellow-50' : ''}`}>
                            <td className="px-6 py-4 text-xs font-bold text-slate-400">{i + 1}</td>
                            <td className="px-6 py-4">
                              <span className={`px-2 py-1 rounded text-[10px] font-black uppercase ${isBLine ? 'bg-blue-100 text-blue-700' : 'bg-emerald-100 text-emerald-700'}`}>
                                {isBLine ? 'Line B' : 'Line P'}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-sm font-black font-mono text-slate-900">{v.vin.slice(-6)}</td>
                            <td className="px-6 py-4">
                              <div className="flex flex-col">
                                <span className="text-xs font-bold text-slate-700">{v.model}</span>
                                <span className="text-[8px] text-slate-400 uppercase font-black">{v.carModelName}</span>
                              </div>
                            </td>
                            <td className="px-6 py-4 text-xs font-bold text-blue-600 font-mono tracking-wider">{v.orderCode}</td>
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-2">
                                <div className="w-2.5 h-2.5 rounded-full border border-slate-200 shadow-sm" style={{ backgroundColor: getColorHex(v.colorName) }} />
                                <span className="text-xs font-medium text-slate-600 uppercase">{v.colorName}</span>
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex flex-col">
                                <span className="text-[10px] font-black text-slate-400 uppercase leading-none">{v.stationName}</span>
                                <span className="text-[9px] text-slate-400 font-mono mt-0.5">{v.createTime.split(' ')[1]}</span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {inputPaintShopPriorities.length === 0 && (
                        <tr>
                          <td colSpan={7} className="py-20 text-center flex flex-col items-center justify-center gap-4 opacity-20 grayscale">
                            <Layers size={48} />
                            <span className="text-sm font-black uppercase tracking-widest">Nenhum veículo aguardando no W_OFF</span>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : activeTab === 'andon_weld' ? (
            <div className={`h-full flex flex-col ${isFullscreen ? 'bg-black text-[#00FF00]' : ''}`}>
              {isFullscreen ? (
                <div className="flex-1 flex flex-col p-8 font-mono select-none">
                  <div className="flex justify-between items-center mb-12 border-b-4 border-[#00FF00] pb-6">
                    <div>
                      <h1 className="text-6xl font-black uppercase tracking-tighter">ANDON INPUT WELD</h1>
                      <div className="text-2xl mt-2 opacity-80 uppercase tracking-widest">GWM MES PRIORITY MONITOR</div>
                    </div>
                    <div className="text-6xl font-black tabular-nums">{new Date().toLocaleTimeString()}</div>
                  </div>
                  {broadcast.message && (
                    <div className="bg-red-600 text-white p-6 rounded-xl mb-12 animate-pulse text-center">
                      <div className="text-5xl font-black uppercase tracking-widest">{broadcast.message}</div>
                    </div>
                  )}
                  <div className="flex-1">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b-4 border-[#00FF00] text-3xl uppercase font-black tracking-widest">
                          <th className="py-6 px-4">Status</th>
                          <th className="py-6 px-4">Batch ID</th>
                          <th className="py-6 px-4 text-center">Initial</th>
                          <th className="py-6 px-4 text-right">Remaining</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y-2 divide-[#00FF00]/30">
                        {andonBatches.slice(0, 3).map((b, idx) => (
                          <tr key={b.id} className={`${idx === 0 ? 'bg-[#00FF00]/10 text-[#00FF00]' : 'text-[#00FF00]/50'}`}>
                            <td className="py-8 px-4 text-4xl font-black uppercase">
                              {idx === 0 ? (
                                <span className="flex items-center gap-4"><Activity className="animate-pulse" size={40} /> PRODUZINDO</span>
                              ) : (
                                <span className="flex items-center gap-4 text-slate-500">PROXIMO</span>
                              )}
                            </td>
                            <td className="py-8 px-4 text-6xl font-black tracking-tighter">{b.batch}</td>
                            <td className="py-8 px-4 text-4xl text-center font-bold tabular-nums">{b.initialQty}</td>
                            <td className="py-8 px-4 text-8xl text-right font-black tabular-nums">{b.currentQty}</td>
                          </tr>
                        ))}
                        {andonBatches.length === 0 && (
                          <tr>
                            <td colSpan={4} className="py-20 text-center text-5xl font-black opacity-30 uppercase tracking-widest">
                              Sem fila de produção
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <div className="mt-12 text-2xl font-bold uppercase tracking-[0.2em] flex justify-between items-center opacity-60">
                    <span>Closed Loop Control: W_IN Trigger</span>
                    <span>MES 4.0 Smart Factory</span>
                  </div>
                </div>
              ) : (
                <div className="h-full flex flex-col gap-6 overflow-auto custom-scrollbar p-1 animate-fade-in">
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col gap-4">
                      <div className="flex items-center gap-2 mb-2">
                        <Plus className="text-blue-600" />
                        <h3 className="text-sm font-black text-slate-800 uppercase tracking-tight">Adicionar Novo Batch</h3>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="flex flex-col gap-1.5">
                          <label className="text-[10px] font-black text-slate-400 uppercase">Batch ID (Order Code)</label>
                          <input 
                            type="text" 
                            placeholder="Ex: BXTC5001" 
                            value={newBatchInput}
                            onChange={e => setNewBatchInput(e.target.value)}
                            className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5 text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none uppercase"
                          />
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <label className="text-[10px] font-black text-slate-400 uppercase">Quantidade de Carros</label>
                          <input 
                            type="number" 
                            placeholder="Ex: 50" 
                            value={newQtyInput}
                            onChange={e => setNewQtyInput(e.target.value)}
                            className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5 text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none"
                          />
                        </div>
                      </div>
                      <button 
                        onClick={addAndonBatch}
                        className="bg-blue-600 text-white rounded-lg py-3 font-black text-xs uppercase tracking-widest hover:bg-blue-700 transition-colors shadow-lg active:scale-95 flex items-center justify-center gap-2"
                      >
                        <Save size={16} /> Salvar na Fila
                      </button>
                    </div>
                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col gap-4">
                      <div className="flex items-center gap-2 mb-2">
                        <Megaphone className="text-rose-600" />
                        <h3 className="text-sm font-black text-slate-800 uppercase tracking-tight">MENSAGEM DE BROADCAST</h3>
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[10px] font-black text-slate-400 uppercase">Texto da Mensagem</label>
                        <input 
                          type="text" 
                          placeholder="Digite o alerta aqui..." 
                          value={broadcastInput}
                          onChange={e => setBroadcastInput(e.target.value)}
                          className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5 text-sm font-bold focus:ring-2 focus:ring-rose-500 outline-none"
                        />
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="flex flex-col gap-1.5 flex-1">
                          <label className="text-[10px] font-black text-slate-400 uppercase">Tempo (Minutos)</label>
                          <input 
                            type="number" 
                            value={broadcastTimeInput}
                            onChange={e => setBroadcastTimeInput(e.target.value)}
                            className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5 text-sm font-bold focus:ring-2 focus:ring-rose-500 outline-none"
                          />
                        </div>
                        <div className="flex gap-2 items-end pb-0.5">
                          <button 
                            onClick={sendBroadcast}
                            className="bg-rose-600 text-white rounded-lg px-6 py-2.5 font-black text-xs uppercase tracking-widest hover:bg-rose-700 transition-colors shadow-lg active:scale-95 flex items-center justify-center gap-2"
                          >
                             Emitir Alerta
                          </button>
                          <button 
                            onClick={clearBroadcast}
                            className="bg-slate-100 text-slate-500 rounded-lg p-2.5 hover:bg-slate-200 transition-colors active:scale-95"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col flex-1">
                    <div className="p-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Monitor className="text-slate-400" size={16} />
                        <h3 className="text-sm font-black text-slate-800 uppercase tracking-tight">Fila de Produção Ativa</h3>
                      </div>
                      <div className="bg-blue-100 text-blue-600 text-[10px] font-black px-3 py-1 rounded-full">
                        {andonBatches.length} BATCHS NA FILA
                      </div>
                    </div>
                    <div className="flex-1 overflow-auto custom-scrollbar">
                      <table className="w-full text-left border-collapse">
                        <thead className="bg-slate-50 sticky top-0 z-10">
                          <tr className="text-[10px] font-black uppercase text-slate-400 border-b border-slate-200">
                            <th className="px-6 py-3">Ordem</th>
                            <th className="px-6 py-3">Batch ID</th>
                            <th className="px-6 py-3">Qtd Inicial</th>
                            <th className="px-6 py-3">Restante</th>
                            <th className="px-6 py-3 text-right">Ações</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {andonBatches.map((b, i) => (
                            <tr key={b.id} className={`hover:bg-slate-50/50 transition-colors ${i === 0 ? 'bg-blue-50/20' : ''}`}>
                              <td className="px-6 py-4">
                                <div className="flex flex-col gap-1">
                                  {i === 0 ? (
                                    <span className="flex items-center gap-2 text-blue-600 font-black text-xs">
                                      <Activity className="animate-pulse" size={14} /> ATUAL
                                    </span>
                                  ) : (
                                    <span className="text-slate-400 font-bold text-xs">#{i + 1}</span>
                                  )}
                                  <div className="flex gap-1 mt-1">
                                    <button 
                                      onClick={() => moveBatch(i, 'up')} 
                                      disabled={i === 0}
                                      className="p-1 hover:bg-slate-200 rounded disabled:opacity-20 transition-colors"
                                    >
                                      <ChevronUp size={14} />
                                    </button>
                                    <button 
                                      onClick={() => moveBatch(i, 'down')} 
                                      disabled={i === andonBatches.length - 1}
                                      className="p-1 hover:bg-slate-200 rounded disabled:opacity-20 transition-colors"
                                    >
                                      <ChevronDown size={14} />
                                    </button>
                                  </div>
                                </div>
                              </td>
                              <td className="px-6 py-4">
                                {editingBatchId === b.id ? (
                                  <input 
                                    type="text" 
                                    value={editBatchInput} 
                                    onChange={e => setEditBatchInput(e.target.value)}
                                    className="bg-slate-100 border border-slate-300 rounded px-2 py-1 text-sm font-black w-32 outline-none focus:ring-2 focus:ring-blue-500 uppercase"
                                  />
                                ) : (
                                  <span className="text-sm font-black text-slate-800 font-mono tracking-wider">{b.batch}</span>
                                )}
                              </td>
                              <td className="px-6 py-4 text-xs font-bold text-slate-500">{b.initialQty}</td>
                              <td className="px-6 py-4">
                                {editingBatchId === b.id ? (
                                  <input 
                                    type="number" 
                                    value={editQtyInput} 
                                    onChange={e => setEditQtyInput(e.target.value)}
                                    className="bg-slate-100 border border-slate-300 rounded px-2 py-1 text-sm font-black w-20 outline-none focus:ring-2 focus:ring-blue-500"
                                  />
                                ) : (
                                  <span className={`text-sm font-black ${i === 0 ? 'text-blue-600' : 'text-slate-700'}`}>
                                    {b.currentQty}
                                  </span>
                                )}
                              </td>
                              <td className="px-6 py-4 text-right">
                                <div className="flex justify-end gap-2">
                                  {editingBatchId === b.id ? (
                                    <button onClick={saveEdit} className="p-2 text-emerald-600 hover:bg-emerald-50 rounded transition-colors">
                                      <Check size={18} />
                                    </button>
                                  ) : (
                                    <button onClick={() => startEditing(b)} className="p-2 text-slate-400 hover:text-blue-600 transition-colors">
                                      <Edit2 size={16} />
                                    </button>
                                  )}
                                  <button onClick={() => removeAndonBatch(b.id)} className="p-2 text-slate-300 hover:text-rose-600 transition-colors">
                                    <Trash2 size={16} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                          {andonBatches.length === 0 && (
                            <tr>
                              <td colSpan={5} className="py-20 text-center flex flex-col items-center justify-center gap-4 opacity-20 grayscale">
                                <Hammer size={48} />
                                <span className="text-sm font-black uppercase tracking-widest">Sem fila definida</span>
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : activeTab === 'overview' ? (
            <div className="h-full flex flex-col gap-2 min-w-0">
              <div className="flex items-center justify-between flex-shrink-0">
                <div className="flex gap-2">
                  {[
                    { label: 'AOFF Today', val: kpiData.dailyAoff.length, list: kpiData.dailyAoff, color: 'emerald', icon: Activity },
                    { label: 'Fast Repair', val: kpiData.fastRepair.length, list: kpiData.fastRepair, color: 'amber', icon: Wrench },
                    { label: 'PBS', val: kpiData.pbsStats.total, list: kpiData.pbsStats.vehicles, color: 'blue', icon: Warehouse, sub: `B:${kpiData.pbsStats.b} P:${kpiData.pbsStats.p}` },
                    { label: 'WBS-PBS', val: kpiData.wbsPbsStats.total, list: kpiData.wbsPbsStats.vehicles, color: 'violet', icon: Paintbrush, sub: `B:${kpiData.pbsStats.b} P:${kpiData.pbsStats.p}` }
                  ].map((k, i) => (
                    <div key={i} onClick={() => openDetail(k.label, k.list)} className="flex items-center gap-2 px-3 py-1 bg-white rounded-lg border border-slate-200 shadow-sm cursor-pointer hover:shadow-md active:scale-95 transition-all">
                      <div className={`w-6 h-6 rounded bg-${k.color}-50 flex items-center justify-center text-${k.color}-600`}><k.icon size={14} /></div>
                      <div className="leading-tight"><p className="text-[8px] font-bold text-slate-400 uppercase">{k.label}</p><p className="text-xs font-black text-slate-800">{k.val} <span className="text-[8px] font-normal text-slate-400">{k.sub}</span></p></div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex-1 bg-white rounded-2xl border border-slate-200 shadow-lg p-3 relative flex flex-col gap-3 min-h-0">
                <div className="absolute inset-0 opacity-[0.02] pointer-events-none" style={{ backgroundImage: 'radial-gradient(#000 1px, transparent 1px)', backgroundSize: '20px 20px' }} />
                <div className="relative z-10 flex flex-col gap-2.5 h-full min-h-0 overflow-hidden">
                  <div className="flex flex-col gap-1 bg-slate-50/50 p-2 rounded-xl border border-slate-100 flex-shrink-0">
                    <div className="flex items-center gap-2"><div className="w-4 h-4 flex items-center justify-center bg-blue-600 text-white rounded font-black text-[9px]">B</div><h3 className="text-[10px] font-black uppercase text-slate-700">B-Line Assembly (Trim 1-16)</h3></div>
                    <div className="flex flex-col gap-1.5"><div className="grid grid-cols-10 gap-1.5">{kpiData.bLineTrim.slice(0, 10).map((r, i) => <Slot key={i} row={r} index={i} isHighlighted={checkHighlighted(r)} />)}</div><div className="grid grid-cols-10 gap-1.5">{kpiData.bLineTrim.slice(10, 16).map((r, i) => <Slot key={i} row={r} index={i + 10} isHighlighted={checkHighlighted(r)} />)}<div className="col-span-4" /></div></div>
                  </div>
                  <div className="flex flex-col gap-1 bg-slate-50/50 p-2 rounded-xl border border-slate-100 flex-shrink-0">
                    <div className="flex items-center gap-2"><div className="w-4 h-4 flex items-center justify-center bg-blue-800 text-white rounded font-black text-[9px]">B</div><h3 className="text-[10px] font-black uppercase text-slate-700">B-Line Assembly (Chassis 17-25)</h3></div>
                    <div className="grid grid-cols-9 gap-1.5">{kpiData.bLineChassis.slice(0, 9).map((r, i) => <Slot key={i} row={r} index={i + 16} isHighlighted={checkHighlighted(r)} />)}</div>
                  </div>
                  <div className="flex flex-col gap-1 bg-slate-50/50 p-2 rounded-xl border border-slate-100 flex-shrink-0">
                    <div className="flex items-center gap-2"><div className="w-4 h-4 flex items-center justify-center bg-amber-500 text-white rounded font-black text-[9px]">P</div><h3 className="text-[10px] font-black uppercase text-slate-700">P-Line Assembly</h3></div>
                    <div className="flex flex-col gap-1.5"><div className="grid grid-cols-10 gap-1.5">{kpiData.pLineRecords.slice(0, 10).map((r, i) => <Slot key={i} row={r} index={i} isHighlighted={checkHighlighted(r)} />)}</div><div className="grid grid-cols-10 gap-1.5">{kpiData.pLineRecords.slice(10, 14).map((r, i) => <Slot key={i} row={r} index={i + 10} isHighlighted={checkHighlighted(r)} />)}<div className="col-span-6" /></div></div>
                  </div>
                  <div className="flex gap-2 flex-1 min-h-0">
                    <div className="w-1/4 bg-blue-50/40 rounded-xl border border-blue-100 p-2 flex flex-col gap-1"><div className="flex items-center gap-1.5"><Layers size={14} className="text-blue-500" /><h4 className="text-[10px] font-black uppercase text-blue-600">Buffer</h4></div><div className="flex flex-wrap gap-1 content-start overflow-hidden">{kpiData.bufferRecords.slice(0, 8).map((r, i) => <Slot key={i} row={r} index={i} isHighlighted={checkHighlighted(r)} />)}</div></div>
                    <div className="flex-1 bg-emerald-50/40 rounded-xl border border-emerald-100 p-2 flex flex-col gap-1"><div className="flex items-center gap-1.5"><Activity size={14} className="text-emerald-500" /><h4 className="text-[10px] font-black uppercase text-emerald-600">Final Line (AF-IN)</h4></div><div className="flex flex-col gap-1.5"><div className="grid grid-cols-6 gap-1.5">{kpiData.finalLineMain.slice(0, 6).map((r, i) => <Slot key={i} row={r} index={i} isHighlighted={checkHighlighted(r)} />)}</div><div className="grid grid-cols-6 gap-1.5">{kpiData.finalLineMain.slice(6, 9).map((r, i) => <Slot key={i} row={r} index={i + 6} isHighlighted={checkHighlighted(r)} />)}<div className="col-span-3" /></div></div></div>
                  </div>
                </div>
              </div>
            </div>
          ) : activeTab === 'priority' ? (
            <div className="h-full flex flex-col gap-4 overflow-hidden">
              <div className="flex items-center justify-between flex-shrink-0 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                <div className="flex items-center gap-4">
                    <h2 className="text-xl font-black text-slate-800 flex items-center gap-2"><ListChecks className="text-blue-600" />Overview PS</h2>
                    <div className="flex bg-slate-200 p-1 rounded-lg">
                        <button onClick={() => setActivePrioritySubTab('summary')} className={`flex items-center gap-2 px-3 py-1 text-[10px] font-black uppercase rounded-md transition-all ${activePrioritySubTab === 'summary' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
                            <BarChart3 size={14} /> Resumo
                        </button>
                        <button onClick={() => setActivePrioritySubTab('detailed')} className={`flex items-center gap-2 px-3 py-1 text-[10px] font-black uppercase rounded-md transition-all ${activePrioritySubTab === 'detailed' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
                            <TableIcon size={14} /> Tabelas Detalhadas
                        </button>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex bg-slate-100 p-1 rounded-lg">
                    {[{ id: 'day', label: 'Dia', icon: Calendar }, { id: 'month', label: 'Mês', icon: Calendar }].map(mode => (
                      <button key={mode.id} onClick={() => setPsFilterMode(mode.id as ControlFilterMode)} className={`flex items-center gap-2 px-4 py-1.5 text-[10px] font-black uppercase rounded-md transition-all ${psFilterMode === mode.id ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
                        <mode.icon size={14} /> {mode.label}
                      </button>
                    ))}
                  </div>
                  <div className="relative">
                    <Calendar className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                    <input 
                        type={psFilterMode === 'day' ? 'date' : 'month'} 
                        value={psFilterMode === 'day' ? psSelectedDate : psSelectedDate.slice(0, 7)} 
                        onChange={(e) => setPsSelectedDate(e.target.value + (psFilterMode === 'day' ? '' : '-01'))} 
                        className="pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold focus:ring-1 focus:ring-blue-500 outline-none" 
                    />
                  </div>
                  <span className="text-[10px] bg-white border px-2 py-1 rounded-lg font-bold text-slate-500 uppercase italic">Ref: MES Absolute Status</span>
                </div>
              </div>
              <div className="flex-1 overflow-auto custom-scrollbar pb-6 pr-2">
                {activePrioritySubTab === 'summary' ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 animate-fade-in">{[
                    { label: 'Painting_In', key: 'paintingIn', stats: kpiData.priorityOutput.paintingIn, color: 'blue', icon: Warehouse },
                    { label: 'UBS', key: 'ubs', stats: kpiData.priorityOutput.ubs, color: 'indigo', icon: Layers },
                    { label: 'Sealing_Body', key: 'sealingBody', stats: kpiData.priorityOutput.sealingBody, color: 'emerald', icon: Activity },
                    { label: 'TC_preparation', key: 'tcPrep', stats: kpiData.priorityOutput.tcPrep, color: 'amber', icon: Wrench },
                    { label: 'TC', key: 'tc', stats: kpiData.priorityOutput.tc, color: 'orange', icon: ChevronRight },
                    { label: 'Final_Check', key: 'finalCheck', stats: kpiData.priorityOutput.finalCheck, color: 'violet', icon: ListChecks },
                    { label: 'Buy_Off', key: 'buyOff', stats: kpiData.priorityOutput.buyOff, color: 'rose', icon: Activity },
                    { label: 'Painting_Out', key: 'paintingOut', stats: kpiData.priorityOutput.paintingOut, color: 'slate', icon: Box }
                  ].map((k, i) => (
                    <div key={i} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md hover:border-blue-300 transition-all group flex flex-col h-auto relative">
                      <div className="flex items-center justify-between mb-4">
                        <div className={`p-2 bg-${k.color}-50 text-${k.color}-600 rounded-xl`}><k.icon size={20} /></div>
                        <div className="text-right flex flex-col">
                          <span className="text-xs font-black text-slate-400 uppercase leading-none mb-1">WIP</span>
                          <span className="text-2xl font-black text-slate-900 leading-none">{k.stats.inventory}</span>
                        </div>
                      </div>
                      
                      <div className="flex flex-col gap-3 mb-4">
                        <div className="flex justify-between items-end border-b border-slate-100 pb-2">
                           <div className="flex flex-col">
                             <span className="text-[9px] font-black text-slate-400 uppercase leading-none">Passagens ({psFilterMode === 'day' ? 'Hoje' : 'Mês'})</span>
                             <span className="text-lg font-black text-slate-800 mt-1">{k.stats.passages}</span>
                           </div>
                           <div className="flex gap-2">
                             <div className="flex flex-col items-end">
                               <span className="text-[8px] font-black text-blue-500 uppercase leading-none">Line B</span>
                               <span className="text-xs font-black text-blue-700">{k.stats.bPass}</span>
                             </div>
                             <div className="flex flex-col items-end">
                               <span className="text-[8px] font-black text-emerald-500 uppercase leading-none">Line P</span>
                               <span className="text-xs font-black text-emerald-700">{k.stats.pPass}</span>
                             </div>
                           </div>
                        </div>

                        {k.stats.lastHour !== null && (
                          <div className="grid grid-cols-2 gap-2">
                            <div className="bg-slate-50 p-2 rounded-lg border border-slate-100 flex flex-col items-center">
                              <span className="text-[8px] font-black text-slate-400 uppercase leading-none mb-1">Última Hora</span>
                              <span className="text-sm font-black text-blue-600">{k.stats.lastHour}</span>
                            </div>
                            <div className="bg-slate-50 p-2 rounded-lg border border-slate-100 flex flex-col items-center">
                              <span className="text-[8px] font-black text-slate-400 uppercase leading-none mb-1">Hora Anterior</span>
                              <span className="text-sm font-black text-slate-400">{k.stats.prevHour}</span>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="mt-auto">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-tight mb-2">{k.label}</p>
                        <div className="flex gap-2">
                          <button onClick={() => setActiveAndonStation(k.label)} className="flex-1 py-2 bg-slate-900 text-[#00FF00] rounded-lg font-black text-[10px] uppercase flex items-center justify-center gap-1.5 hover:bg-black transition-colors border border-transparent active:scale-95 shadow-sm">
                            <AlertTriangle size={12} /> ANDON
                          </button>
                          <button onClick={() => openDetail(k.label, k.stats.allRows)} className="px-3 py-2 bg-slate-100 text-slate-500 rounded-lg font-black text-[10px] uppercase hover:bg-slate-200 transition-colors active:scale-95">
                            LIST
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}</div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 animate-fade-in"><PriorityTable title="Painting_In" data={kpiData.priorityOutput.paintingIn.allRows} icon={<Box size={14} />} /><PriorityTable title="Painting_Out" data={kpiData.priorityOutput.paintingOut.allRows} icon={<Box size={14} />} /><PriorityTable title="UBS" data={kpiData.priorityOutput.ubs.allRows} icon={<Layers size={14} />} /><PriorityTable title="Sealing_Body" data={kpiData.priorityOutput.sealingBody.allRows} icon={<Activity size={14} />} /><PriorityTable title="TC_preparation" data={kpiData.priorityOutput.tcPrep.allRows} icon={<Wrench size={14} />} /><PriorityTable title="TC" data={kpiData.priorityOutput.tc.allRows} icon={<ChevronRight size={14} />} /><PriorityTable title="Final_Check" data={kpiData.priorityOutput.finalCheck.allRows} icon={<ListChecks size={14} />} /><PriorityTable title="Buy_Off" data={kpiData.priorityOutput.buyOff.allRows} icon={<Activity size={14} />} /></div>
                )}
              </div>
            </div>
          ) : activeTab === 'production_control' ? (
            <div className="h-full flex flex-col gap-6 overflow-auto custom-scrollbar p-1 animate-fade-in">
              <div className="flex items-center justify-between flex-shrink-0 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                <div className="flex items-center gap-4">
                  <h2 className="text-xl font-black text-slate-800 flex items-center gap-2"><PieChart className="text-blue-600" />KPI Production Control</h2>
                  <div className="flex bg-slate-100 p-1 rounded-lg">
                    {[{ id: 'day', label: 'Dia', icon: Calendar }, { id: 'month', label: 'Mês', icon: Calendar }, { id: 'summary', label: 'Fechamento', icon: CheckCircle }].map(mode => (
                      <button key={mode.id} onClick={() => setControlFilterMode(mode.id as ControlFilterMode)} className={`flex items-center gap-2 px-4 py-1.5 text-[10px] font-black uppercase rounded-md transition-all ${controlFilterMode === mode.id ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
                        <mode.icon size={14} /> {mode.label}
                      </button>
                    ))}
                  </div>
                  <div className="h-8 w-px bg-slate-200 mx-1" />
                  <div className="flex bg-slate-100 p-1 rounded-lg">
                    {[{ id: 'shift1', label: '1º Turno' }, { id: 'shift2', label: '2º Turno' }, { id: 'general', label: 'Geral' }].map(s => (
                      <button key={s.id} onClick={() => setShiftMode(s.id as ShiftMode)} className={`px-4 py-1.5 text-[10px] font-black uppercase rounded-md transition-all ${shiftMode === s.id ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="relative"><Calendar className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={14} /><input type={controlFilterMode === 'day' ? 'date' : 'month'} value={controlFilterMode === 'day' ? controlSelectedDate : controlSelectedDate.slice(0, 7)} onChange={(e) => setControlSelectedDate(e.target.value + (controlFilterMode === 'day' ? '' : '-01'))} className="pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold focus:ring-1 focus:ring-blue-500 outline-none" /></div>
                  <span className="text-[9px] font-black text-slate-400 uppercase italic">Ref: 06h - 06h Window</span>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                {[
                  { label: 'W_OFF', actual: prodControlKpis.woff.total, b: prodControlKpis.woff.b, p: prodControlKpis.woff.p, val: prodControlKpis.woff.total, target: prodControlKpis.targets.woff, opr: prodControlKpis.opr.woff, opa: prodControlKpis.opa.woff, color: 'blue', icon: Warehouse, sub: 'Daily completions' },
                  { label: 'TC & PO', actual: prodControlKpis.pOut.total, b: prodControlKpis.pOut.b, p: prodControlKpis.pOut.p, val: `TC: ${prodControlKpis.tc} | PO: ${prodControlKpis.pOut.total}`, target: prodControlKpis.targets.ps, opr: prodControlKpis.opr.pOut, opa: prodControlKpis.opa.pOut, color: 'emerald', icon: Paintbrush, sub: 'TC & Painting_Out' },
                  { label: 'AOFF', actual: prodControlKpis.aoff.total, b: prodControlKpis.aoff.b, p: prodControlKpis.aoff.p, val: prodControlKpis.aoff.total, target: prodControlKpis.targets.aoff, opr: prodControlKpis.opr.aoff, opa: prodControlKpis.opa.aoff, color: 'indigo', icon: Activity, sub: 'Assembly Off' },
                  { label: 'INSP_OFF', actual: prodControlKpis.inspect.total, b: prodControlKpis.inspect.b, p: prodControlKpis.inspect.p, val: prodControlKpis.inspect.total, target: prodControlKpis.targets.inspect, opr: prodControlKpis.opr.inspect, opa: prodControlKpis.opa.inspect, color: 'violet', icon: CheckCircle, sub: 'Inspection Off' },
                  { label: 'ON TIME', actual: prodControlKpis.otd.total, b: prodControlKpis.otd.b, p: prodControlKpis.otd.p, val: prodControlKpis.otd.total, target: prodControlKpis.targets.otd, opr: prodControlKpis.opr.otd, opa: prodControlKpis.opa.otd, color: 'amber', icon: TrendingUp, sub: 'Insp - AOFF <= 24h' }
                ].map((k, i) => (
                  <div key={i} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col items-center text-center relative overflow-hidden">
                    <div className={`absolute top-0 right-0 p-2 bg-${k.color}-50 text-${k.color}-600 font-black text-[10px] border-l border-b border-slate-100 rounded-bl-xl`}>
                      {k.actual} / {k.target}
                    </div>
                    <div className={`w-10 h-10 rounded-xl bg-${k.color}-50 text-${k.color}-600 flex items-center justify-center mb-3`}><k.icon size={20} /></div>
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{k.label}</span>
                    <span className={`font-black text-slate-900 leading-none ${typeof k.val === 'string' && k.val.includes('TC:') ? 'text-lg' : 'text-3xl'}`}>{k.val}</span>
                    <div className="flex gap-3 mt-1.5 text-[9px] font-black uppercase">
                       <span className="text-blue-600">B: {k.b}</span>
                       <span className="text-emerald-600">P: {k.p}</span>
                    </div>
                    <div className="flex flex-col gap-1 mt-3">
                      <div className="bg-blue-50 text-blue-700 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-tight">OPR: {k.opr}</div>
                      <div className="bg-rose-50 text-rose-700 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-tight">OPA: {k.opa}</div>
                    </div>
                    <span className="text-[8px] font-bold text-slate-300 mt-2 uppercase">{k.sub}</span>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  { label: 'PBS', val: prodControlKpis.inventory.pbs.total, color: 'blue', icon: Warehouse, desc: `Inventory (B: ${prodControlKpis.inventory.pbs.b} | P: ${prodControlKpis.inventory.pbs.p})` },
                  { label: 'PBS-WBS', val: prodControlKpis.inventory.pbsWbs, color: 'emerald', icon: Paintbrush, desc: 'Last: Painting_Out' },
                  { label: 'WBS', val: prodControlKpis.inventory.wbs, color: 'indigo', icon: Truck, desc: 'Last: W_OFF' }
                ].map((k, i) => (
                  <div key={i} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-xl bg-${k.color}-50 text-${k.color}-600 flex items-center justify-center flex-shrink-0`}><k.icon size={20} /></div>
                    <div className="flex flex-col">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">{k.label}</span>
                      <span className="text-xl font-black text-slate-900 leading-none">{k.val}</span>
                      <span className="text-[8px] font-bold text-slate-400 mt-1 uppercase leading-none">{k.desc}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col min-h-[300px]">
                <div className="flex items-center gap-2 mb-4"><BarChart3 className="text-blue-600" size={18} /><h3 className="text-sm font-black text-slate-800 uppercase tracking-tight">Daily Production Results</h3></div>
                <div className="flex-1 min-h-[200px]"><ResponsiveContainer width="100%" height="100%"><BarChart data={prodControlKpis.chartData}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" /><YAxis /><Tooltip /><Legend /><Bar dataKey="W_OFF" stackId="a" fill="#3b82f6" /><Bar dataKey="Painting_out" stackId="a" fill="#10b981" /><Bar dataKey="AOFF" stackId="a" fill="#6366f1" /></BarChart></ResponsiveContainer></div>
              </div>
              {!isFullscreen && (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col flex-1 min-h-[400px]">
                  <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-2"><Calendar className="text-slate-400" size={16} /><h3 className="text-sm font-black text-slate-800 uppercase tracking-tight">Target Management</h3></div>
                    <div className="flex items-center gap-2">
                       <button onClick={() => {
                         const parts = controlSelectedDate.split('-');
                         const daysInMonth = new Date(parseInt(parts[0]), parseInt(parts[1]), 0).getDate();
                         for(let d=1; d<=daysInMonth; d++) { const key = `${parts[0]}-${parts[1]}-${d.toString().padStart(2, '0')}`; setStandardAvail(key); }
                       }} className="px-3 py-1.5 bg-blue-50 text-blue-600 text-[10px] font-black uppercase rounded-lg hover:bg-blue-100 flex items-center gap-1.5 transition-colors">
                         <Timer size={12} /> Definir Padrão (Tempo)
                       </button>
                    </div>
                  </div>
                  <div className="flex-1 overflow-auto custom-scrollbar">
                    <table className="w-full text-left border-collapse">
                      <thead className="sticky top-0 bg-slate-50 z-10 border-b border-slate-200">
                        <tr className="text-[10px] font-black uppercase text-slate-400">
                          <th className="px-4 py-3 w-32 border-r">Date</th>
                          <th className="px-4 py-3 text-center border-r" colSpan={2}>W_OFF</th>
                          <th className="px-4 py-3 text-center border-r" colSpan={2}>PS Out</th>
                          <th className="px-4 py-3 text-center border-r" colSpan={2}>AOFF</th>
                          <th className="px-4 py-3 text-center border-r" colSpan={2}>Insp Off</th>
                          <th className="px-4 py-3 text-center border-r" colSpan={2}>OTD</th>
                          <th className="px-4 py-3 text-center" colSpan={2}>Time (min)</th>
                        </tr>
                        <tr className="text-[9px] font-black uppercase text-slate-400 bg-slate-50/50">
                          <th className="px-4 py-1 border-r">Shift</th>
                          <th className="px-4 py-1 text-center">T1</th><th className="px-4 py-1 text-center border-r">T2</th>
                          <th className="px-4 py-1 text-center">T1</th><th className="px-4 py-1 text-center border-r">T2</th>
                          <th className="px-4 py-1 text-center">T1</th><th className="px-4 py-1 text-center border-r">T2</th>
                          <th className="px-4 py-1 text-center">T1</th><th className="px-4 py-1 text-center border-r">T2</th>
                          <th className="px-4 py-1 text-center">T1</th><th className="px-4 py-1 text-center border-r">T2</th>
                          <th className="px-4 py-1 text-center">T1</th><th className="px-4 py-1 text-center">T2</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {Array.from({ length: 31 }, (_, i) => {
                          const parts = controlSelectedDate.split('-');
                          const dateKey = `${parts[0]}-${parts[1]}-${(i + 1).toString().padStart(2, '0')}`;
                          const t = targets[dateKey] || { woffS1: 0, woffS2: 0, psS1: 0, psS2: 0, aoffS1: 0, aoffS2: 0, inspectS1: 0, inspectS2: 0, otdS1: 0, otdS2: 0, availS1: 0, availS2: 0 };
                          const monthDays = new Date(parseInt(parts[0]), parseInt(parts[1]), 0).getDate();
                          if (i + 1 > monthDays) return null;
                          return (
                            <tr key={dateKey} className="hover:bg-slate-50/50 transition-colors h-10">
                              <td className="px-4 py-1 text-[10px] font-bold text-slate-600 font-mono border-r">{new Date(dateKey + 'T00:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</td>
                              <td className="px-2 py-1"><input type="number" value={t.woffS1 || 0} onChange={e => saveTarget(dateKey, 'woffS1', parseInt(e.target.value) || 0)} className="w-full bg-transparent text-center text-[10px] font-black outline-none" /></td>
                              <td className="px-2 py-1 border-r"><input type="number" value={t.woffS2 || 0} onChange={e => saveTarget(dateKey, 'woffS2', parseInt(e.target.value) || 0)} className="w-full bg-transparent text-center text-[10px] font-black outline-none" /></td>
                              <td className="px-2 py-1"><input type="number" value={t.psS1 || 0} onChange={e => saveTarget(dateKey, 'psS1', parseInt(e.target.value) || 0)} className="w-full bg-transparent text-center text-[10px] font-black outline-none" /></td>
                              <td className="px-2 py-1 border-r"><input type="number" value={t.psS2 || 0} onChange={e => saveTarget(dateKey, 'psS2', parseInt(e.target.value) || 0)} className="w-full bg-transparent text-center text-[10px] font-black outline-none" /></td>
                              <td className="px-2 py-1"><input type="number" value={t.aoffS1 || 0} onChange={e => saveTarget(dateKey, 'aoffS1', parseInt(e.target.value) || 0)} className="w-full bg-transparent text-center text-[10px] font-black outline-none" /></td>
                              <td className="px-2 py-1 border-r"><input type="number" value={t.aoffS2 || 0} onChange={e => saveTarget(dateKey, 'aoffS2', parseInt(e.target.value) || 0)} className="w-full bg-transparent text-center text-[10px] font-black outline-none" /></td>
                              <td className="px-2 py-1"><input type="number" value={t.inspectS1 || 0} onChange={e => saveTarget(dateKey, 'inspectS1', parseInt(e.target.value) || 0)} className="w-full bg-transparent text-center text-[10px] font-black outline-none" /></td>
                              <td className="px-2 py-1 border-r"><input type="number" value={t.inspectS2 || 0} onChange={e => saveTarget(dateKey, 'inspectS2', parseInt(e.target.value) || 0)} className="w-full bg-transparent text-center text-[10px] font-black outline-none" /></td>
                              <td className="px-2 py-1"><input type="number" value={t.otdS1 || 0} onChange={e => saveTarget(dateKey, 'otdS1', parseInt(e.target.value) || 0)} className="w-full bg-transparent text-center text-[10px] font-black outline-none" /></td>
                              <td className="px-2 py-1 border-r"><input type="number" value={t.otdS2 || 0} onChange={e => saveTarget(dateKey, 'otdS2', parseInt(e.target.value) || 0)} className="w-full bg-transparent text-center text-[10px] font-black outline-none" /></td>
                              <td className="px-2 py-1"><input type="number" value={t.availS1 || 0} onChange={e => saveTarget(dateKey, 'availS1', parseInt(e.target.value) || 0)} className="w-full bg-transparent text-center text-[10px] font-black outline-none text-blue-600" /></td>
                              <td className="px-2 py-1"><input type="number" value={t.availS2 || 0} onChange={e => saveTarget(dateKey, 'availS2', parseInt(e.target.value) || 0)} className="w-full bg-transparent text-center text-[10px] font-black outline-none text-emerald-600" /></td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ) : activeTab === 'history' ? (
            <div className="h-full flex flex-col gap-4 overflow-auto custom-scrollbar p-1">
              <div className="grid grid-cols-4 gap-4"><div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200"><h4 className="text-slate-500 text-[10px] font-bold uppercase">Total MES</h4><p className="text-xl font-bold text-slate-900">{data.length.toLocaleString()}</p></div></div>
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col flex-1 min-h-0">
                <div className="p-4 border-b border-slate-100 flex items-center justify-between"><h3 className="font-bold text-sm">Histórico</h3><span className="text-[9px] text-slate-400 bg-slate-50 px-2 py-1 rounded border border-slate-100 uppercase font-bold tracking-tight">Sync Auto 3m</span></div>
                <div className="overflow-auto custom-scrollbar flex-1"><table className="w-full text-left"><thead className="bg-slate-50 text-slate-500 text-[10px] font-bold uppercase sticky top-0"><tr><th className="px-4 py-2">Estação</th><th className="px-4 py-2">VIN</th><th className="px-4 py-2">Modelo</th><th className="px-4 py-2">Hora</th></tr></thead><tbody className="divide-y divide-slate-100">{filteredData.slice(0, 100).map((r, i) => (<tr key={i} className="hover:bg-slate-50"><td className="px-4 py-1.5 text-xs">{r.stationName}</td><td className="px-4 py-1.5 text-xs font-mono font-bold text-blue-600">{r.vin.slice(-10)}</td><td className="px-4 py-1.5 text-xs">{r.carModelName}</td><td className="px-4 py-1.5 text-xs text-slate-500">{r.createTime.split(' ')[1]}</td></tr>))}</tbody></table></div>
              </div>
            </div>
          ) : (
            <div className="h-full overflow-auto p-2 custom-scrollbar"><div className="text-center py-20 text-slate-400 font-bold uppercase tracking-widest animate-pulse">Dashboard View - Processing Data</div></div>
          )}
        </div>
      </main>

      <DetailModal isOpen={isDetailModalOpen} onClose={() => setIsDetailModalOpen(false)} title={detailModalTitle} data={detailModalData} />
      {activeAndonStation && (
        <AndonScreen 
            stationName={activeAndonStation} 
            data={data} 
            onClose={() => setActiveAndonStation(null)} 
            selectedDate={psFilterMode === 'day' ? psSelectedDate : undefined}
        />
      )}
      
      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 3px; height: 3px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #e2e8f0; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #cbd5e1; }
        @keyframes pulse-red-border { 0% { border-color: #ef4444; box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.4); } 50% { border-color: #fca5a5; box-shadow: 0 0 0 4px rgba(239, 68, 68, 0); } 100% { border-color: #ef4444; box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); } }
        .animate-pulse-red { animation: pulse-red-border 1s infinite; border-width: 2px !important; }
        @keyframes fade-in { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: translateY(0); } }
        .animate-fade-in { animation: fade-in 0.3s ease-out forwards; }
        .bg-blue-50 { background-color: #eff6ff; } .text-blue-600 { color: #2563eb; } .bg-blue-500 { background-color: #3b82f6; }
        .bg-indigo-50 { background-color: #eef2ff; } .text-indigo-600 { color: #4f46e5; } .bg-indigo-500 { background-color: #6366f1; }
        .bg-emerald-50 { background-color: #ecfdf5; } .text-emerald-600 { color: #059669; } .bg-emerald-500 { background-color: #10b981; }
        .bg-amber-50 { background-color: #fffbeb; } .text-amber-600 { color: #d97706; } .bg-amber-500 { background-color: #f59e0b; }
        .bg-violet-50 { background-color: #f5f3ff; } .text-violet-600 { color: #7c3aed; } .bg-violet-500 { background-color: #8b5cf6; }
        .bg-rose-50 { background-color: #fff1f2; } .text-rose-600 { color: #e11d48; } .bg-rose-500 { background-color: #f43f5e; }
        .bg-slate-50 { background-color: #f8fafc; } .text-slate-600 { color: #475569; } .bg-slate-500 { background-color: #64748b; }
      `}</style>
    </div>
  );
}
