import { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Sun, 
  Battery, 
  Zap, 
  TrendingUp, 
  Activity, 
  AlertCircle, 
  RefreshCw, 
  Settings, 
  LayoutDashboard, 
  Calendar, 
  ChevronRight, 
  ArrowUpCircle, 
  ArrowDownCircle, 
  Leaf, 
  PieChart as PieChartIcon, 
  BarChart3, 
  BatteryFull, 
  BatteryMedium, 
  BatteryLow,
  Link,
  Github,
  Info,
  CheckCircle
} from 'lucide-react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell, 
  BarChart, 
  Bar, 
  LineChart, 
  Line, 
  ReferenceDot 
} from 'recharts';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';
import { fetchThingSpeakData, generateMockData } from './services/thingspeak.js';

const COLORS = {
  solar: '#f59e0b', // Amber 500
  grid: '#6366f1',  // Indigo 500
  battery: '#ec4899', // Pink 500
  total: '#10b981',   // Emerald 500
};

const DEFAULT_CONFIG = {
  channelId: '',
  readApiKey: '',
  solarField: 'field1',
  gridField: 'field2', // Transformer
  batteryField: 'field3', // Consumed
  refreshInterval: 15,
  gridRate: 7.5, // ₹ per unit (kWh)
};

function App() {
  const [data, setData] = useState([]);
  const [config, setConfig] = useState(() => {
    const saved = localStorage.getItem('solarpulse_config');
    return saved ? JSON.parse(saved) : DEFAULT_CONFIG;
  });
  const [isDemo, setIsDemo] = useState(!config.channelId);
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState(new Date());
  const [activeTab, setActiveTab] = useState('dashboard');
  
  // Chart state
  const [zoomRange, setZoomRange] = useState({ left: '', right: '' });
  const [refAreaLeft, setRefAreaLeft] = useState('');
  const [refAreaRight, setRefAreaRight] = useState('');
  const [visibleLines, setVisibleLines] = useState({
    solar: true,
    transformer: true,
    consumed: true
  });

  // Save config to localStorage
  useEffect(() => {
    localStorage.setItem('solarpulse_config', JSON.stringify(config));
  }, [config]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      let energyData = [];
      if (isDemo) {
        energyData = generateMockData();
      } else if (config.channelId) {
        energyData = await fetchThingSpeakData(config);
      }
      
      if (energyData.length > 0) {
        setData(energyData);
        setLastUpdate(new Date());
      }
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setLoading(false);
    }
  }, [isDemo, config]);

  // Initial load and polling
  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, config.refreshInterval * 1000);
    return () => clearInterval(interval);
  }, [loadData, config.refreshInterval]);

  // Calculate stats
  const stats = useMemo(() => {
    if (data.length === 0) return {
      currentSolar: 0,
      currentTransformer: 0,
      currentConsumed: 0,
      currentBatterySoc: 0,
      totalSavings: 0,
      solarPercentage: 0,
      peakSolar: 0,
      activeSource: 'None'
    };

    const latest = data[data.length - 1];
    const totalSolarUsed = data.reduce((acc, curr) => acc + (curr.consumed - curr.transformer), 0);
    const totalTransformerUsed = data.reduce((acc, curr) => acc + curr.transformer, 0);
    const peakSolar = Math.max(...data.map(d => d.solar));
    
    return {
      currentSolar: latest.solar,
      currentTransformer: latest.transformer,
      currentConsumed: latest.consumed,
      currentBatterySoc: latest.batterySoc,
      totalSavings: (totalSolarUsed / 12) * config.gridRate, // Assuming 5min intervals
      solarPercentage: (totalSolarUsed / (totalSolarUsed + totalTransformerUsed)) * 100 || 0,
      peakSolar,
      activeSource: latest.solar > 0 ? 'Solar' : 'Transformer'
    };
  }, [data, config.gridRate]);

  const pieData = [
    { name: 'Solar', value: Math.max(0, stats.currentConsumed - stats.currentTransformer), color: COLORS.solar },
    { name: 'Transformer', value: stats.currentTransformer, color: COLORS.grid },
  ];

  const handleZoom = () => {
    if (refAreaLeft === refAreaRight || refAreaRight === '') {
      setRefAreaLeft('');
      setRefAreaRight('');
      return;
    }

    let left = refAreaLeft;
    let right = refAreaRight;

    if (refAreaLeft > refAreaRight) {
      [left, right] = [refAreaRight, refAreaLeft];
    }

    setZoomRange({ left, right });
    setRefAreaLeft('');
    setRefAreaRight('');
  };

  const resetZoom = () => {
    setZoomRange({ left: '', right: '' });
  };

  const filteredData = useMemo(() => {
    if (!zoomRange.left || !zoomRange.right) return data;
    return data.filter(d => d.timestamp >= zoomRange.left && d.timestamp <= zoomRange.right);
  }, [data, zoomRange]);

  const toggleLine = (line) => {
    setVisibleLines(prev => ({ ...prev, [line]: !prev[line] }));
  };

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white p-4 shadow-2xl rounded-2xl border border-zinc-100 backdrop-blur-md bg-white/90">
          <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-3 border-b border-zinc-100 pb-2">
            {format(new Date(label), 'HH:mm:ss')}
          </p>
          <div className="space-y-2">
            {payload.map((entry, index) => (
              <div key={index} className="flex items-center justify-between gap-6">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
                  <span className="text-xs font-medium text-zinc-600">{entry.name}</span>
                </div>
                <span className="text-xs font-bold text-zinc-900">{entry.value.toFixed(0)} W</span>
              </div>
            ))}
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="min-h-screen bg-[#f8f9fa] text-zinc-900 font-sans selection:bg-amber-100 selection:text-amber-900">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-xl border-b border-zinc-200/50 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-amber-500 rounded-2xl flex items-center justify-center shadow-lg shadow-amber-500/20">
              <Sun className="text-white w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">SolarPulse</h1>
              <div className="flex items-center gap-2">
                <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-500 uppercase tracking-wider">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live System
                </span>
                <span className="text-[10px] text-zinc-400 font-medium">• Updated {format(lastUpdate, 'HH:mm:ss')}</span>
              </div>
            </div>
          </div>

          <nav className="hidden md:flex items-center bg-zinc-100 p-1 rounded-xl">
            <button 
              onClick={() => setActiveTab('dashboard')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all ${activeTab === 'dashboard' ? 'bg-white shadow-sm text-zinc-900' : 'text-zinc-500 hover:text-zinc-700'}`}
            >
              <div className="flex items-center gap-2">
                <LayoutDashboard className="w-4 h-4" />
                Dashboard
              </div>
            </button>
            <button 
              onClick={() => setActiveTab('daily')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all ${activeTab === 'daily' ? 'bg-white shadow-sm text-zinc-900' : 'text-zinc-500 hover:text-zinc-700'}`}
            >
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                Daily Usage
              </div>
            </button>
            <button 
              onClick={() => setActiveTab('connect')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all ${activeTab === 'connect' ? 'bg-white shadow-sm text-zinc-900' : 'text-zinc-500 hover:text-zinc-700'}`}
            >
              <div className="flex items-center gap-2">
                <Settings className="w-4 h-4" />
                Connect
              </div>
            </button>
          </nav>

          <div className="flex items-center gap-4">
            {isDemo && (
              <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 uppercase tracking-wider">
                Demo Mode
              </span>
            )}
            <button 
              onClick={loadData}
              disabled={loading}
              className="p-2 text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 rounded-xl transition-all disabled:opacity-50"
            >
              <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence mode="wait">
        {activeTab === 'dashboard' ? (
          <motion.div
            key="dashboard"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="max-w-7xl mx-auto px-6 py-8"
          >
            {/* Real-time Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6 mb-8">
              <StatCard 
                icon={<Sun className="w-5 h-5 text-amber-600" />}
                label="Solar Power"
                value={`${stats.currentSolar.toFixed(0)} W`}
                trend={`Peak: ${stats.peakSolar.toFixed(0)}W`}
                color="bg-amber-50"
                borderColor="border-amber-500"
              />
              <StatCard 
                icon={<Zap className="w-5 h-5 text-indigo-600" />}
                label="Transformer Power"
                value={`${stats.currentTransformer.toFixed(0)} W`}
                trend={`Source: ${stats.activeSource}`}
                color="bg-indigo-50"
                borderColor="border-indigo-500"
              />
              <StatCard 
                icon={<Activity className="w-5 h-5 text-emerald-600" />}
                label="Load Consumption"
                value={`${stats.currentConsumed.toFixed(0)} W`}
                trend="Real-time"
                color="bg-emerald-50"
                borderColor="border-emerald-500"
              />
              <StatCard 
                icon={<TrendingUp className="w-5 h-5 text-emerald-600" />}
                label="Total Savings"
                value={`₹${stats.totalSavings.toFixed(2)}`}
                trend="Today"
                color="bg-emerald-50"
                borderColor="border-emerald-500"
              />
              <BatteryStatus power={stats.currentSolar - stats.currentConsumed} soc={stats.currentBatterySoc} />
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
              {/* Main Trend Chart */}
              <div className="lg:col-span-2 glass-card p-6">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="text-lg font-semibold flex items-center gap-2">
                      <TrendingUp className="w-5 h-5 text-zinc-400" />
                      Energy Usage Trends
                    </h3>
                    <p className="text-xs text-zinc-500">Drag on chart to zoom • Click legend to toggle</p>
                  </div>
                  <div className="flex items-center gap-4">
                    {zoomRange.left && (
                      <button 
                        onClick={resetZoom}
                        className="px-3 py-1 bg-zinc-100 hover:bg-zinc-200 text-zinc-600 text-[10px] font-bold uppercase rounded-full transition-colors"
                      >
                        Reset Zoom
                      </button>
                    )}
                      <div className="flex items-center gap-4 text-xs font-medium">
                        <button 
                          onClick={() => toggleLine('solar')}
                          className={`flex items-center gap-1.5 transition-opacity ${!visibleLines.solar ? 'opacity-30' : 'opacity-100'}`}
                        >
                          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS.solar }} />
                          <span>Solar</span>
                        </button>
                        <button 
                          onClick={() => toggleLine('transformer')}
                          className={`flex items-center gap-1.5 transition-opacity ${!visibleLines.transformer ? 'opacity-30' : 'opacity-100'}`}
                        >
                          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS.grid }} />
                          <span>Transformer</span>
                        </button>
                        <button 
                          onClick={() => toggleLine('consumed')}
                          className={`flex items-center gap-1.5 transition-opacity ${!visibleLines.consumed ? 'opacity-30' : 'opacity-100'}`}
                        >
                          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS.total }} />
                          <span>Load Consumption</span>
                        </button>
                      </div>
                  </div>
                </div>
                
                <div className="h-[300px] w-full select-none">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart 
                      data={filteredData}
                      onMouseDown={(e) => e && setRefAreaLeft(e.activeLabel)}
                      onMouseMove={(e) => e && refAreaLeft && setRefAreaRight(e.activeLabel)}
                      onMouseUp={handleZoom}
                    >
                      <defs>
                        <linearGradient id="colorSolar" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={COLORS.solar} stopOpacity={0.3}/>
                          <stop offset="95%" stopColor={COLORS.solar} stopOpacity={0}/>
                        </linearGradient>
                        <linearGradient id="colorGrid" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={COLORS.grid} stopOpacity={0.3}/>
                          <stop offset="95%" stopColor={COLORS.grid} stopOpacity={0}/>
                        </linearGradient>
                        <linearGradient id="colorBattery" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={COLORS.battery} stopOpacity={0.3}/>
                          <stop offset="95%" stopColor={COLORS.battery} stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f1f1" />
                      <XAxis 
                        dataKey="timestamp" 
                        tickFormatter={(time) => format(new Date(time), 'HH:mm')}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 10, fill: '#a1a1aa' }}
                        minTickGap={30}
                        allowDataOverflow
                      />
                      <YAxis 
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 10, fill: '#a1a1aa' }}
                        unit=" W"
                        allowDataOverflow
                      />
                      <Tooltip 
                        content={<CustomTooltip />}
                      />
                      {visibleLines.solar && (
                        <Area 
                          type="monotone" 
                          dataKey="solar" 
                          name="Solar"
                          stroke={COLORS.solar} 
                          fillOpacity={1} 
                          fill="url(#colorSolar)" 
                          strokeWidth={2}
                          animationDuration={300}
                        />
                      )}
                      {visibleLines.transformer && (
                        <Area 
                          type="monotone" 
                          dataKey="transformer" 
                          name="Transformer"
                          stroke={COLORS.grid} 
                          fillOpacity={1} 
                          fill="url(#colorGrid)" 
                          strokeWidth={2}
                          animationDuration={300}
                        />
                      )}
                      {visibleLines.consumed && (
                        <Area 
                          type="monotone" 
                          dataKey="consumed" 
                          name="Load Consumption"
                          stroke={COLORS.total} 
                          fillOpacity={0} 
                          strokeWidth={3}
                          strokeDasharray="5 5"
                          animationDuration={300}
                        />
                      )}
                      
                      {/* Live Pulse Markers for latest data point */}
                      {!zoomRange.left && data.length > 0 && visibleLines.solar && (
                        <ReferenceDot 
                          x={data[data.length - 1].timestamp} 
                          y={data[data.length - 1].solar} 
                          r={4} 
                          fill={COLORS.solar} 
                          stroke="white" 
                          strokeWidth={2}
                          isFront={true}
                        />
                      )}
                      {!zoomRange.left && data.length > 0 && visibleLines.transformer && (
                        <ReferenceDot 
                          x={data[data.length - 1].timestamp} 
                          y={data[data.length - 1].transformer} 
                          r={4} 
                          fill={COLORS.grid} 
                          stroke="white" 
                          strokeWidth={2}
                          isFront={true}
                        />
                      )}
                      {!zoomRange.left && data.length > 0 && visibleLines.consumed && (
                        <ReferenceDot 
                          x={data[data.length - 1].timestamp} 
                          y={data[data.length - 1].consumed} 
                          r={4} 
                          fill={COLORS.total} 
                          stroke="white" 
                          strokeWidth={2}
                          isFront={true}
                        />
                      )}
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Distribution Chart */}
              <div className="glass-card p-6 flex flex-col">
                <h3 className="text-lg font-semibold mb-1 flex items-center gap-2">
                  <PieChartIcon className="w-5 h-5 text-zinc-400" />
                  Energy Mix
                </h3>
                <p className="text-xs text-zinc-500 mb-6">Current solar vs grid dependency</p>
                
                <div className="flex-1 flex flex-col items-center justify-center">
                  <div className="h-[200px] w-full relative">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={80}
                          paddingAngle={5}
                          dataKey="value"
                        >
                          {pieData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                      <span className="text-3xl font-bold text-zinc-900">{stats.solarPercentage.toFixed(0)}%</span>
                      <span className="text-[10px] font-medium text-zinc-400 uppercase">Solar</span>
                    </div>
                  </div>

                  <div className="w-full space-y-3 mt-4">
                    <div className="flex items-center justify-between p-3 bg-zinc-50 rounded-xl">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-amber-500" />
                        <span className="text-sm font-medium">Solar Power</span>
                      </div>
                      <span className="text-sm font-semibold">{stats.currentSolar.toFixed(0)} W</span>
                    </div>
                    <div className="flex items-center justify-between p-3 bg-zinc-50 rounded-xl">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-indigo-500" />
                        <span className="text-sm font-medium">Transformer Power</span>
                      </div>
                      <span className="text-sm font-semibold">{stats.currentTransformer.toFixed(0)} W</span>
                    </div>
                    <div className="flex items-center justify-between p-3 bg-zinc-50 rounded-xl">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-emerald-500" />
                        <span className="text-sm font-medium">Consumed Power</span>
                      </div>
                      <span className="text-sm font-semibold">{stats.currentConsumed.toFixed(0)} W</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Additional Detailed Graphs */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
              {/* Power Balance History */}
              <div className="glass-card p-6">
                <h3 className="text-lg font-semibold mb-1 flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-zinc-400" />
                  Power Balance History
                </h3>
                <p className="text-xs text-zinc-500 mb-6">Last 12 readings: Solar vs Transformer comparison</p>
                <div className="h-[250px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.slice(-12)}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f1f1" />
                      <XAxis 
                        dataKey="timestamp" 
                        tickFormatter={(time) => format(new Date(time), 'HH:mm')}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 10, fill: '#a1a1aa' }}
                      />
                      <YAxis 
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 10, fill: '#a1a1aa' }}
                        unit=" W"
                      />
                      <Tooltip 
                        content={({ active, payload, label }) => {
                          if (active && payload && payload.length) {
                            return (
                              <div className="bg-white p-3 shadow-xl rounded-xl border border-zinc-100">
                                <p className="text-[10px] font-bold text-zinc-400 uppercase mb-2">
                                  {format(new Date(label), 'HH:mm:ss')}
                                </p>
                                <div className="space-y-1">
                                  {payload.map((entry, index) => (
                                    <div key={index} className="flex items-center justify-between gap-4">
                                      <span className="text-xs font-medium text-zinc-600">{entry.name}</span>
                                      <span className="text-xs font-bold text-zinc-900">{entry.value.toFixed(0)} W</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            );
                          }
                          return null;
                        }}
                      />
                      <Bar dataKey="solar" name="Solar" fill={COLORS.solar} radius={[4, 4, 0, 0]} />
                      <Bar dataKey="transformer" name="Transformer" fill={COLORS.grid} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Battery SOC Trend */}
              <div className="glass-card p-6">
                <h3 className="text-lg font-semibold mb-1 flex items-center gap-2">
                  <Activity className="w-5 h-5 text-zinc-400" />
                  Battery Charge History
                </h3>
                <p className="text-xs text-zinc-500 mb-6">State of Charge (%) trend over time</p>
                <div className="h-[250px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f1f1" />
                      <XAxis 
                        dataKey="timestamp" 
                        hide 
                      />
                      <YAxis 
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 10, fill: '#a1a1aa' }}
                        unit="%"
                        domain={[0, 100]}
                      />
                      <Tooltip 
                        content={({ active, payload, label }) => {
                          if (active && payload && payload.length) {
                            return (
                              <div className="bg-white p-3 shadow-xl rounded-xl border border-zinc-100">
                                <p className="text-[10px] font-bold text-zinc-400 uppercase mb-2">
                                  {format(new Date(label), 'HH:mm:ss')}
                                </p>
                                <div className="flex items-center justify-between gap-4">
                                  <span className="text-xs font-medium text-zinc-600">Charge Level</span>
                                  <span className="text-xs font-bold text-zinc-900">{payload[0].value.toFixed(1)}%</span>
                                </div>
                              </div>
                            );
                          }
                          return null;
                        }}
                      />
                      <Line 
                        type="monotone" 
                        dataKey="batterySoc" 
                        name="SOC" 
                        stroke={COLORS.battery} 
                        strokeWidth={3} 
                        dot={false}
                        animationDuration={1000}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Insights Section */}
            <section className="glass-card p-6">
              <h3 className="text-lg font-semibold mb-6">Optimization Insights</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <InsightItem 
                  title="Peak Solar Efficiency"
                  description="Your solar production is currently at its peak. Consider running heavy appliances now to maximize savings."
                  icon={<TrendingUp className="w-5 h-5 text-amber-500" />}
                />
                <InsightItem 
                  title="Grid Dependency"
                  description={`You are currently ${100 - stats.solarPercentage.toFixed(0)}% dependent on the grid. Reducing load by 0.5kW could save $12/month.`}
                  icon={<AlertCircle className="w-5 h-5 text-indigo-500" />}
                />
                <InsightItem 
                  title="Sustainability Impact"
                  description={`Your solar usage today has offset approximately ${(stats.totalSavings * 0.4).toFixed(2)} kg of CO2 emissions.`}
                  icon={<Leaf className="w-5 h-5 text-emerald-500" />}
                />
              </div>
            </section>
          </motion.div>
        ) : activeTab === 'daily' ? (
          <motion.div
            key="daily"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            <DailyUsagePage data={data} gridRate={config.gridRate} />
          </motion.div>
        ) : (
          <motion.div
            key="connect"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            <ConnectPage 
              config={config} 
              setConfig={setConfig} 
              isDemo={isDemo}
              setIsDemo={setIsDemo}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Footer */}
      <footer className="mt-12 pt-8 border-t border-zinc-200 text-center text-zinc-400 text-xs">
        <p>&copy; 2026 SolarPulse Energy Monitoring. Powered by ThingSpeak IoT.</p>
      </footer>
    </div>
  );
}

function BatteryStatus({ power, soc }) {
  const isCharging = power > 0;
  const isDischarging = power < 0;
  const absPower = Math.abs(power);
  
  // Estimate time remaining (assuming 10kWh battery for demo)
  const batteryCapacity = 10; // kWh
  const currentEnergy = (soc / 100) * batteryCapacity;
  let timeRemaining = '';
  
  if (isCharging && absPower > 0) {
    const hours = (batteryCapacity - currentEnergy) / absPower;
    timeRemaining = hours > 24 ? '> 24h' : `${hours.toFixed(1)}h to full`;
  } else if (isDischarging && absPower > 0) {
    const hours = currentEnergy / absPower;
    timeRemaining = hours > 24 ? '> 24h' : `${hours.toFixed(1)}h remaining`;
  } else {
    timeRemaining = 'Idle';
  }

  const getBatteryIcon = (size = "w-6 h-6") => {
    const Icon = soc > 80 ? BatteryFull : soc > 30 ? BatteryMedium : BatteryLow;
    const color = soc > 80 ? 'text-emerald-500' : soc > 30 ? 'text-amber-500' : 'text-rose-500';
    
    return (
      <motion.div
        animate={isCharging ? {
          scale: [1, 1.1, 1],
          filter: ["drop-shadow(0 0 0px rgba(16, 185, 129, 0))", "drop-shadow(0 0 8px rgba(16, 185, 129, 0.4))", "drop-shadow(0 0 0px rgba(16, 185, 129, 0))"]
        } : isDischarging ? {
          opacity: [1, 0.5, 1],
        } : {}}
        transition={{
          duration: 2,
          repeat: Infinity,
          ease: "easeInOut"
        }}
      >
        <Icon className={`${size} ${color}`} />
      </motion.div>
    );
  };

  return (
    <div className="glass-card p-6 bg-white overflow-hidden relative">
      <div className="flex items-start justify-between mb-6">
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <motion.div
              animate={isCharging ? { 
                scale: [1, 1.1, 1],
                color: ["#a1a1aa", "#10b981", "#a1a1aa"]
              } : isDischarging ? { 
                opacity: [1, 0.6, 1],
                color: ["#a1a1aa", "#f43f5e", "#a1a1aa"]
              } : {}}
              transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
            >
              <Battery className="w-5 h-5" />
            </motion.div>
            Battery Storage
          </h3>
          <p className="text-xs text-zinc-500">Real-time status & health</p>
        </div>
        <div className="flex flex-col items-end">
          <div className="text-2xl font-bold text-zinc-900">{soc.toFixed(1)}%</div>
          <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Charge Level</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="p-4 bg-zinc-50 rounded-2xl border border-zinc-100">
          <div className="flex items-center gap-2 mb-2">
            {isCharging ? (
              <ArrowDownCircle className="w-4 h-4 text-emerald-500 animate-bounce" />
            ) : isDischarging ? (
              <ArrowUpCircle className="w-4 h-4 text-rose-500 animate-bounce" />
            ) : (
              <Activity className="w-4 h-4 text-zinc-400" />
            )}
            <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
              {isCharging ? 'Charging' : isDischarging ? 'Discharging' : 'Idle'}
            </span>
          </div>
          <div className="text-xl font-bold text-zinc-900">{absPower.toFixed(2)} kW</div>
          <div className="text-[10px] text-zinc-500">Current Flow</div>
        </div>
        <div className="p-4 bg-zinc-50 rounded-2xl border border-zinc-100">
          <div className="flex items-center gap-2 mb-2">
            <RefreshCw className="w-4 h-4 text-indigo-500" />
            <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Est. Time</span>
          </div>
          <div className="text-xl font-bold text-zinc-900">{timeRemaining}</div>
          <div className="text-[10px] text-zinc-500">Based on current load</div>
        </div>
      </div>

      <div className="relative h-4 bg-zinc-100 rounded-full overflow-hidden">
        <motion.div 
          initial={{ width: 0 }}
          animate={{ width: `${soc}%` }}
          className={`absolute inset-y-0 left-0 rounded-full ${
            soc > 80 ? 'bg-emerald-500' : soc > 30 ? 'bg-amber-500' : 'bg-rose-500'
          }`}
        />
      </div>
      
      {/* Decorative background icon */}
      <div className="absolute -right-4 -bottom-4 opacity-[0.03] rotate-12">
        {getBatteryIcon("w-24 h-24")}
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, trend, color, borderColor }) {
  return (
    <div className={`glass-card p-5 border-l-4 ${borderColor}`}>
      <div className="flex items-center justify-between mb-3">
        <div className={`p-2 rounded-lg ${color}`}>
          {icon}
        </div>
        <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">{trend}</span>
      </div>
      <div className="stat-label mb-1">{label}</div>
      <div className="stat-value">{value}</div>
    </div>
  );
}

function InsightItem({ title, description, icon }) {
  return (
    <div className="flex gap-4 p-4 rounded-2xl border border-zinc-100 bg-zinc-50/50 hover:bg-zinc-50 transition-colors group cursor-default">
      <div className="shrink-0 p-2 bg-white rounded-xl shadow-sm border border-zinc-100">
        {icon}
      </div>
      <div>
        <h4 className="text-sm font-semibold text-zinc-900 mb-1 flex items-center gap-1">
          {title}
          <ChevronRight className="w-3 h-3 text-zinc-300 group-hover:translate-x-0.5 transition-transform" />
        </h4>
        <p className="text-xs text-zinc-500 leading-relaxed">{description}</p>
      </div>
    </div>
  );
}

function DailyUsagePage({ data, gridRate }) {
  const dailyStats = useMemo(() => {
    const days = {};
    
    data.forEach(d => {
      const day = format(new Date(d.timestamp), 'yyyy-MM-dd');
      if (!days[day]) {
        days[day] = { solar: 0, transformer: 0, consumed: 0, count: 0 };
      }
      days[day].solar += d.solar;
      days[day].transformer += d.transformer;
      days[day].consumed += d.consumed;
      days[day].count += 1;
    });

    return Object.entries(days).map(([date, values]) => {
      const transformerKwh = (values.transformer / 12) / 1000;
      const consumedKwh = (values.consumed / 12) / 1000;
      const solarUsedKwh = Math.max(0, consumedKwh - transformerKwh);

      return {
        date,
        solar: solarUsedKwh,
        transformer: transformerKwh,
        cost: transformerKwh * gridRate,
        savings: solarUsedKwh * gridRate
      };
    }).sort((a, b) => b.date.localeCompare(a.date));
  }, [data, gridRate]);

  return (
    <div className="max-w-7xl mx-auto px-6 py-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-2xl font-bold">Daily Energy Summary</h2>
          <p className="text-sm text-zinc-500">Historical performance and cost analysis</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6">
        <div className="glass-card p-6">
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyStats.slice().reverse()}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f1f1" />
                <XAxis 
                  dataKey="date" 
                  tickFormatter={(date) => format(new Date(date), 'MMM dd')}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: '#a1a1aa' }}
                />
                <YAxis 
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: '#a1a1aa' }}
                  unit=" kWh"
                />
                <Tooltip 
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      return (
                        <div className="bg-white p-4 shadow-2xl rounded-2xl border border-zinc-100">
                          <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-3">
                            {format(new Date(label), 'MMMM dd, yyyy')}
                          </p>
                          <div className="space-y-2">
                            {payload.map((entry, index) => (
                              <div key={index} className="flex items-center justify-between gap-6">
                                <span className="text-xs font-medium text-zinc-600">{entry.name}</span>
                                <span className="text-xs font-bold text-zinc-900">{entry.value.toFixed(2)} kWh</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Bar dataKey="solar" name="Solar Usage" stackId="a" fill={COLORS.solar} radius={[0, 0, 0, 0]} />
                <Bar dataKey="transformer" name="Transformer Usage" stackId="a" fill={COLORS.grid} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-separate border-spacing-y-3">
            <thead>
              <tr className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest px-4">
                <th className="pb-2 pl-4">Date</th>
                <th className="pb-2">Solar Used (kWh)</th>
                <th className="pb-2">Transformer (kWh)</th>
                <th className="pb-2">Savings (₹)</th>
                <th className="pb-2">Cost (₹)</th>
                <th className="pb-2 pr-4 text-right">Solar Share</th>
              </tr>
            </thead>
            <tbody>
              {dailyStats.map((day) => (
                <tr key={day.date} className="glass-card group hover:bg-zinc-50/50 transition-colors">
                  <td className="py-4 pl-4 rounded-l-2xl font-semibold text-sm">
                    {format(new Date(day.date), 'EEE, MMM dd')}
                  </td>
                  <td className="py-4 text-sm text-amber-600 font-medium">{day.solar.toFixed(2)}</td>
                  <td className="py-4 text-sm text-indigo-600 font-medium">{day.transformer.toFixed(2)}</td>
                  <td className="py-4 text-sm text-emerald-600 font-bold">₹{day.savings.toFixed(2)}</td>
                  <td className="py-4 text-sm text-rose-600 font-bold">₹{day.cost.toFixed(2)}</td>
                  <td className="py-4 pr-4 rounded-r-2xl text-right">
                    <span className="px-2 py-1 rounded-lg bg-zinc-100 text-[10px] font-bold text-zinc-600">
                      {((day.solar / (day.solar + day.transformer)) * 100).toFixed(0)}% Solar
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function ConnectPage({ config, setConfig, isDemo, setIsDemo }) {
  const [localConfig, setLocalConfig] = useState(config);
  const [showSuccess, setShowSuccess] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState(null);

  const handleSave = async () => {
    if (!localConfig.channelId || !localConfig.readApiKey) {
      setError('Please provide both Channel ID and Read API Key');
      return;
    }

    setIsConnecting(true);
    setError(null);

    try {
      // Test the connection
      const data = await fetchThingSpeakData(localConfig);
      if (data && data.length > 0) {
        setConfig(localConfig);
        setIsDemo(false);
        setShowSuccess(true);
        setTimeout(() => setShowSuccess(false), 3000);
      } else {
        setError('Connected but no data found in this channel.');
      }
    } catch (err) {
      setError('Failed to connect to ThingSpeak. Please check your credentials.');
      console.error(err);
    } finally {
      setIsConnecting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-6 py-12">
      <div className="mb-12 text-center">
        <div className="w-16 h-16 bg-indigo-100 text-indigo-600 rounded-3xl flex items-center justify-center mx-auto mb-6">
          <Link className="w-8 h-8" />
        </div>
        <h2 className="text-3xl font-bold mb-2">Connect Your System</h2>
        <p className="text-zinc-500">Link your ThingSpeak channel to visualize your real-time energy data.</p>
      </div>

      <div className="space-y-8">
        <section className="glass-card p-8">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <Settings className="w-5 h-5 text-zinc-400" />
              API Configuration
            </h3>
            <button 
              onClick={() => setIsDemo(!isDemo)}
              className={`px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all ${
                isDemo ? 'bg-amber-100 text-amber-700' : 'bg-zinc-100 text-zinc-400'
              }`}
            >
              {isDemo ? 'Demo Mode Active' : 'Switch to Demo'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest ml-1">Channel ID</label>
              <input 
                type="text" 
                value={localConfig.channelId}
                onChange={(e) => setLocalConfig({ ...localConfig, channelId: e.target.value })}
                placeholder="e.g. 1234567"
                className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest ml-1">Read API Key</label>
              <input 
                type="text" 
                value={localConfig.readApiKey}
                onChange={(e) => setLocalConfig({ ...localConfig, readApiKey: e.target.value })}
                placeholder="Your ThingSpeak Key"
                className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest ml-1">Cost per Unit (₹/kWh)</label>
              <input 
                type="number" 
                value={localConfig.gridRate}
                onChange={(e) => setLocalConfig({ ...localConfig, gridRate: parseFloat(e.target.value) || 0 })}
                placeholder="e.g. 7.5"
                className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
              />
            </div>
          </div>

          <div className="mt-8 pt-8 border-t border-zinc-100">
            <h4 className="text-sm font-semibold mb-4">Field Mapping</h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { key: 'solarField', label: 'Solar Power' },
                { key: 'gridField', label: 'Transformer' },
                { key: 'batteryField', label: 'Load Consumption' }
              ].map((field) => (
                <div key={field.key} className="space-y-2">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest ml-1">
                    {field.label}
                  </label>
                  <select 
                    value={localConfig[field.key]}
                    onChange={(e) => setLocalConfig({ ...localConfig, [field.key]: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map(n => (
                      <option key={n} value={`field${n}`}>Field {n}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-8 flex items-center gap-4">
            <button 
              onClick={handleSave}
              disabled={isConnecting}
              className="flex-1 bg-zinc-900 text-white py-3 rounded-xl font-bold hover:bg-zinc-800 transition-all shadow-lg shadow-zinc-900/10 disabled:opacity-50"
            >
              {isConnecting ? 'Connecting...' : 'Save Configuration'}
            </button>
            <button 
              onClick={() => {
                setLocalConfig(DEFAULT_CONFIG);
                setError(null);
              }}
              className="px-6 py-3 bg-zinc-100 text-zinc-600 rounded-xl font-bold hover:bg-zinc-200 transition-all"
            >
              Reset
            </button>
          </div>

          {error && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-4 p-4 bg-rose-50 border border-rose-100 rounded-xl flex items-center gap-3 text-rose-600 text-sm"
            >
              <AlertCircle className="w-5 h-5 shrink-0" />
              {error}
            </motion.div>
          )}

          <AnimatePresence>
            {showSuccess && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 20 }}
                className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[100] bg-zinc-900 text-white px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-3"
              >
                <div className="w-8 h-8 bg-emerald-500 rounded-full flex items-center justify-center">
                  <CheckCircle className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className="font-bold text-sm">ThingSpeak Connected!</p>
                  <p className="text-[10px] text-zinc-400">Your energy data is now live.</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        <section className="bg-indigo-600 rounded-[2rem] p-8 text-white relative overflow-hidden">
          <div className="relative z-10">
            <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
              <Info className="w-5 h-5" />
              How to connect?
            </h3>
            <ul className="space-y-4 text-indigo-100 text-sm">
              <li className="flex gap-3">
                <div className="w-5 h-5 rounded-full bg-indigo-500 flex items-center justify-center text-[10px] font-bold shrink-0">1</div>
                <p>Log in to your <strong>ThingSpeak</strong> account and select your energy monitoring channel.</p>
              </li>
              <li className="flex gap-3">
                <div className="w-5 h-5 rounded-full bg-indigo-500 flex items-center justify-center text-[10px] font-bold shrink-0">2</div>
                <p>Go to the <strong>API Keys</strong> tab and copy your "Read API Key".</p>
              </li>
              <li className="flex gap-3">
                <div className="w-5 h-5 rounded-full bg-indigo-500 flex items-center justify-center text-[10px] font-bold shrink-0">3</div>
                <p>Ensure your fields are mapped correctly (e.g. Field 1 for Solar, Field 2 for Grid).</p>
              </li>
            </ul>
            <div className="mt-8 flex items-center gap-4">
              <a 
                href="https://thingspeak.com" 
                target="_blank" 
                rel="noopener noreferrer"
                className="px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg text-xs font-bold transition-all flex items-center gap-2"
              >
                Go to ThingSpeak
                <ChevronRight className="w-3 h-3" />
              </a>
              <a 
                href="https://github.com" 
                target="_blank" 
                rel="noopener noreferrer"
                className="px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg text-xs font-bold transition-all flex items-center gap-2"
              >
                <Github className="w-4 h-4" />
                Documentation
              </a>
            </div>
          </div>
          <div className="absolute -right-12 -bottom-12 w-64 h-64 bg-indigo-500/20 rounded-full blur-3xl" />
        </section>
      </div>
    </div>
  );
}

export default App;
