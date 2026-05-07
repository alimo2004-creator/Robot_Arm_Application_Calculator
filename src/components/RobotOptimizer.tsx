import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Settings2, 
  Cpu, 
  Box, 
  ArrowRight, 
  ChevronRight, 
  CheckCircle2, 
  AlertTriangle,
  Code,
  Info,
  Maximize2,
  Minimize2,
  RefreshCcw,
  Zap
} from 'lucide-react';
import { GoogleGenAI } from "@google/genai";
import Markdown from 'react-markdown';
import { MATERIALS, MOTORS, GEARBOXES, Material, Motor, Gearbox } from '../constants';
import { 
  optimizeLink, 
  DesignInputs, 
  OptimizationResult, 
  calculateLinkMass,
  calculateStress,
  calculateMomentOfInertia,
  G_MM_S2
} from '../lib/robotLogic';

// Components
const CodeBlock = ({ code, language = 'cpp' }: { code: string, language?: string }) => {
  return (
    <pre className="bg-slate-900 text-slate-100 p-4 rounded-lg overflow-x-auto font-mono text-xs leading-relaxed border border-slate-800">
      <code>{code}</code>
    </pre>
  );
};

export default function RobotOptimizer() {
  // State for Part 1 Inputs
  const [shape, setShape] = useState<'rectangle' | 'circle'>('rectangle');
  const [selectedMaterial, setSelectedMaterial] = useState<Material>(MATERIALS[4]); // Steel
  const [length, setLength] = useState(500); // mm (Changed from m to mm)
  const [payloadMass, setPayloadMass] = useState(1.0); // kg
  const [alphaMax, setAlphaMax] = useState(5.0); // rad/s^2
  const [initialDim1, setInitialDim1] = useState(50); // mm (Changed from m to mm)
  const [initialDim2, setInitialDim2] = useState(50); // mm (Changed from m to mm)

  // State for Optimization Result
  const [optResult, setOptResult] = useState<OptimizationResult | null>(null);

  // State for Part 2 Selection
  const [speedReq, setSpeedReq] = useState(1.0); // rad/s
  const [optPriority, setOptPriority] = useState<1 | 2>(2); // 1: Weight, 2: Cost
  const [bestCombination, setBestCombination] = useState<{
    motor: Motor;
    gearbox: Gearbox;
    cost: number;
    torqueOut: number;
    speedOut: number;
  } | null>(null);

  // AI Explanation State
  const [aiExplanation, setAiExplanation] = useState<string>("");
  const [isAiLoading, setIsAiLoading] = useState(false);

  // Calculate Part 1
  useEffect(() => {
    const inputs: DesignInputs = {
      shape,
      material: selectedMaterial,
      length,
      payloadMass,
      alphaMax,
      initialDim1,
      initialDim2
    };
    const res = optimizeLink(inputs);
    setOptResult(res);
  }, [shape, selectedMaterial, length, payloadMass, alphaMax, initialDim1, initialDim2]);

  // Calculate Part 2
  useEffect(() => {
    if (!optResult) return;

    // torque_req = torque_req_Nm * 1000.0;
    const torqueReqNm = optResult.bendingMomentNm;
    const torqueReqMNm = torqueReqNm * 1000.0;
    const omegaReq = speedReq;

    let minCost = 999999.0;
    let found = null;

    for (const motor of MOTORS) {
      for (const gearbox of GEARBOXES) {
        // C++ logic
        // torque_motor = mot[i].torque_motor * 1000.0;
        // omega_motor = mot[i].omega_motor *(2.0 * M_PI / 60.0);
        // torque_out = torque_motor * gear_ratio * eff;
        // omega_out  = omega_motor / gear_ratio;

        const torqueMotorMNm = motor.torque * 1000.0;
        const omegaMotorRadS = motor.speed * (2.0 * Math.PI / 60.0);
        
        const torqueOut = torqueMotorMNm * gearbox.ratio * gearbox.efficiency;
        const omegaOut = omegaMotorRadS / gearbox.ratio;

        if (torqueOut >= torqueReqMNm && omegaOut >= omegaReq) {
          let cost;
          if (optPriority === 1) {
            cost = motor.mass + gearbox.mass; // Minimize Weight
          } else {
            // cost = (mass_motor + mass_gear) + ((Dim_motor + Dim_gear) / 100.0) + ((width_motor + width_gear) / 100.0);
            cost = (motor.mass + gearbox.mass) + 
                   ((motor.diameter + gearbox.diameter) / 100.0) + 
                   ((motor.width + gearbox.width) / 100.0);
          }
          
          if (cost < minCost) {
            minCost = cost;
            found = { 
              motor, 
              gearbox, 
              cost, 
              torqueOut: torqueOut / 1000.0, // Store in Nm for consistent display
              speedOut: omegaOut 
            };
          }
        }
      }
    }
    setBestCombination(found);
  }, [optResult, speedReq, optPriority]);

  const generateAIExplanation = async () => {
    if (!optResult || !bestCombination) return;
    setIsAiLoading(true);
    try {
      const prompt = `
        You are a teaching assistant for a C++ programming course. 
        A student is working on a "Single-Link Robot Design and Optimization" project.
        They need help understanding "Part 2: Motor and Gearbox Selection Optimization".
        
        The student is a beginner and only knows: functions, arrays, vectors (minimal), and classes.
        
        Current project context:
        - Required Torque: ${optResult.bendingMomentNm.toFixed(4)} Nm
        - Required Speed: ${speedReq} rad/s
        - Selected Priority: ${optPriority === 1 ? "Minimize Weight" : "Minimize Cost Score"}
        - Best Motor: ${bestCombination.motor.name}
        - Best Gearbox: ${bestCombination.gearbox.name}
        - Calculated Cost: ${bestCombination.cost.toFixed(4)}
        
        Please provide a short, beginner-friendly explanation of why the C++ code uses nested loops to find the best combination. 
        Then, provide the C++ code snippet for the Part 2 selection logic, using simple C++ (cin, cout, basic for-loops, classes or structs).
        Use the data structures and constants from their provided code snippet (struct motor, struct gear, mot[] and gear_box[] arrays).
        
        Explain the "Cost Function" used: ${optPriority === 1 ? "Weight = mass_motor + mass_gear" : "Cost Score = (mass_motor + mass_gear) + (dim_motor + dim_gear)/100 + (w_motor + w_gear)/100"}.
      `;
      
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt
      });
      
      setAiExplanation(response.text || "No explanation generated.");
    } catch (error) {
      console.error(error);
      setAiExplanation("Error generating explanation. Please check your API key.");
    } finally {
      setIsAiLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F0F2F5] text-slate-900 font-sans selection:bg-indigo-100 selection:text-indigo-900">
      {/* Header - Minimal & Precise */}
      <header className="bg-white/80 backdrop-blur-md border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600 p-1.5 rounded-lg shadow-sm shadow-indigo-200">
              <Zap className="w-4 h-4 text-white" />
            </div>
            <div>
              <h1 className="text-sm font-black tracking-widest uppercase text-slate-800">RobotOptimizer<span className="text-indigo-600">.v1</span></h1>
            </div>
          </div>
          <nav className="hidden md:flex items-center gap-8 text-[11px] font-bold uppercase tracking-widest text-slate-500">
            <a href="#part1" className="hover:text-indigo-600 transition-colors flex items-center gap-2">
              <span className="w-1.5 h-1.5 bg-indigo-600 rounded-full" />
              Stress Analysis
            </a>
            <a href="#part2" className="hover:text-indigo-600 transition-colors">Selection</a>
            <a href="#code" className="hover:text-indigo-600 transition-colors">Developer Guide</a>
          </nav>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          
          {/* Controls Column - Blueprint Style */}
          <aside className="lg:col-span-4 space-y-6">
            <section className="bg-white p-8 rounded-[2rem] border border-slate-200 shadow-xl shadow-slate-200/50 space-y-8 relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
                <Settings2 className="w-24 h-24" />
              </div>

              <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                <div className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center">
                  <Settings2 className="w-4 h-4 text-indigo-600" />
                </div>
                <h2 className="font-bold text-sm uppercase tracking-widest text-slate-700">Design Parameters</h2>
              </div>

              {/* Shape Selection - Segmented Control */}
              <div className="space-y-3">
                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Cross-section Geometry</label>
                <div className="bg-slate-100 p-1 rounded-xl grid grid-cols-2 gap-1">
                  <button 
                    onClick={() => setShape('rectangle')}
                    className={`py-2 rounded-lg flex items-center justify-center gap-2 text-xs font-bold transition-all ${shape === 'rectangle' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                  >
                    <Box className="w-3.5 h-3.5" /> Rectangle
                  </button>
                  <button 
                    onClick={() => setShape('circle')}
                    className={`py-2 rounded-lg flex items-center justify-center gap-2 text-xs font-bold transition-all ${shape === 'circle' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                  >
                    <div className="w-3 h-3 rounded-full border-2 border-current" /> Circular
                  </button>
                </div>
              </div>

              {/* Material and Priority - Grouped */}
              <div className="grid grid-cols-1 gap-6">
                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Yield Strength (σy)</label>
                  <select 
                    value={selectedMaterial.name}
                    onChange={(e) => setSelectedMaterial(MATERIALS.find(m => m.name === e.target.value) || MATERIALS[0])}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-bold focus:ring-2 focus:ring-indigo-500 outline-none hover:bg-slate-100 transition-all appearance-none"
                    style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' fill=\'none\' viewBox=\'0 0 24 24\' stroke=\'%236366f1\'%3E%3Cpath stroke-linecap=\'round\' stroke-linejoin=\'round\' stroke-width=\'2\' d=\'M19 9l-7 7-7-7\'%3E%3C/path%3E%3C/svg%3E")', backgroundRepeat: 'no-repeat', backgroundPosition: 'right 12px center', backgroundSize: '16px' }}
                  >
                    {MATERIALS.map(m => (
                      <option key={m.name} value={m.name}>{m.name} — {m.yieldStrength} MPa</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Optimization Goal</label>
                  <div className="flex gap-2">
                    {[
                      { id: 1, label: 'Weight', icon: Box },
                      { id: 2, label: 'Cost/Efficiency', icon: Cpu }
                    ].map(btn => (
                      <button 
                        key={btn.id}
                        onClick={() => setOptPriority(btn.id as 1 | 2)}
                        className={`flex-1 py-3 rounded-xl flex flex-col items-center gap-1.5 transition-all border ${optPriority === btn.id ? 'bg-indigo-50 border-indigo-200 text-indigo-700' : 'bg-white border-slate-100 text-slate-400 hover:border-slate-200'}`}
                      >
                        <btn.icon className="w-4 h-4" />
                        <span className="text-[10px] font-black uppercase tracking-tighter">{btn.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Sliders - Fine-tuned */}
              <div className="space-y-8 pt-4">
                {[
                  { label: "Link Length", unit: "mm", value: length, setter: setLength, min: 100, max: 2000, step: 50, color: 'accent-indigo-600' },
                  { label: "Payload Mass", unit: "kg", value: payloadMass, setter: setPayloadMass, min: 0, max: 10, step: 0.5, color: 'accent-slate-800' },
                  { label: "Kinematic Acceleration", unit: "rad/s²", value: alphaMax, setter: setAlphaMax, min: 0, max: 20, step: 1, color: 'accent-emerald-500' },
                  { label: "Target Speed", unit: "rad/s", value: speedReq, setter: setSpeedReq, min: 0.1, max: 50, step: 0.5, color: 'accent-amber-500' },
                ].map(item => (
                  <div key={item.label} className="space-y-3">
                    <div className="flex justify-between items-end">
                      <div className="flex flex-col">
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 leading-none mb-1">{item.label}</span>
                        <span className="text-[9px] font-bold text-slate-400 uppercase leading-none">{item.unit}</span>
                      </div>
                      <span className="font-mono text-lg font-black text-slate-900 tracking-tighter">{item.value.toFixed(1)}</span>
                    </div>
                    <input 
                      type="range" 
                      min={item.min} 
                      max={item.max} 
                      step={item.step} 
                      value={item.value} 
                      onChange={(e) => item.setter(parseFloat(e.target.value))}
                      className={`w-full h-1 bg-slate-100 rounded-full appearance-none cursor-pointer ${item.color}`}
                    />
                  </div>
                ))}
              </div>

              {/* Initial Dimensions - Blueprint Grid */}
              <div className="grid grid-cols-2 gap-6 pt-4 border-t border-slate-100">
                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                    {shape === 'rectangle' ? 'Initial Base' : 'Initial Radius'}
                  </label>
                  <div className="relative">
                    <input 
                      type="number"
                      value={initialDim1}
                      onChange={(e) => setInitialDim1(parseFloat(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-mono font-bold focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[9px] font-black text-slate-300 uppercase">mm</span>
                  </div>
                </div>
                {shape === 'rectangle' && (
                  <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Initial Height</label>
                    <div className="relative">
                      <input 
                        type="number"
                        value={initialDim2}
                        onChange={(e) => setInitialDim2(parseFloat(e.target.value))}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-mono font-bold focus:ring-2 focus:ring-indigo-500 outline-none"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[9px] font-black text-slate-300 uppercase">mm</span>
                    </div>
                  </div>
                )}
              </div>
            </section>
          </aside>

          {/* Results Column */}
          <div className="lg:col-span-8 space-y-10">
            
              {/* Engineering Viewport */}
              <div className="bg-white rounded-[2.5rem] p-10 border border-slate-200 shadow-2xl relative overflow-hidden group">
                {/* Scale Grid Background */}
                <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{ backgroundImage: 'radial-gradient(#000 1px, transparent 0)', backgroundSize: '24px 24px' }} />
                
                <div className="flex items-center justify-between mb-8 relative z-10">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-slate-900 flex items-center justify-center shadow-lg">
                      <Maximize2 className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-1 leading-none">Simulation Viewport</h3>
                      <p className="text-sm font-bold text-slate-800">Dynamic Kinematic Analysis</p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end">
                    <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border transition-all ${optResult?.isSafe ? 'text-emerald-600 bg-emerald-50 border-emerald-100' : 'text-rose-600 bg-rose-50 border-rose-100 shadow-sm animate-pulse'}`}>
                      {optResult?.isSafe ? <><CheckCircle2 className="w-3 h-3" /> System Stable</> : <><AlertTriangle className="w-3 h-3" /> Stress Critical</>}
                    </div>
                    <span className="text-[9px] font-bold text-slate-300 mt-2 uppercase tracking-tighter font-mono">Scale: 1px = ~4mm</span>
                  </div>
                </div>

                <div className="relative flex items-center justify-start h-[320px] w-full border border-slate-100 rounded-3xl bg-slate-50/50 backdrop-blur-sm px-20">
                  {/* Axis System markers */}
                  <div className="absolute left-10 top-0 bottom-0 w-px bg-slate-200" />
                  <div className="absolute left-0 right-0 bottom-10 h-px bg-slate-200" />
                  
                  {/* Torque Overlay */}
                  <div className="absolute top-6 right-8 flex gap-4">
                    <div className="bg-white/80 backdrop-blur-md px-4 py-2 rounded-2xl border border-slate-200 shadow-sm">
                      <div className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Live Torque</div>
                      <div className="flex items-baseline gap-1">
                        <span className="text-sm font-black text-slate-800 font-mono">{(optResult?.bendingMomentNm || 0).toFixed(2)}</span>
                        <span className="text-[9px] font-bold text-slate-400">Nm</span>
                      </div>
                    </div>
                  </div>

                  {/* Robot Frame */}
                  <div className="relative flex items-center justify-start translate-y-[100px] -translate-x-[40px]">
                    {/* Industrial Base */}
                    <div className="w-20 h-24 bg-gradient-to-br from-slate-700 to-slate-900 rounded-xl shadow-2xl relative z-20 border-t border-slate-600 flex flex-col items-center justify-center gap-2 group-hover:shadow-slate-400/20 transition-all duration-700">
                      <div className="w-8 h-1 bg-indigo-500 rounded-full opacity-50" />
                      <div className="w-12 h-1 bg-indigo-500 rounded-full opacity-30" />
                      {/* Motor Shaft Indicator */}
                      <motion.div 
                        animate={{ rotate: 360 }}
                        transition={{ duration: 0.5, repeat: Infinity, ease: "linear" }}
                        className="absolute -right-1 top-1/2 -translate-y-1/2 w-4 h-4 bg-slate-600 rounded-full border-2 border-slate-500 z-30"
                      />
                    </div>
                    
                    {/* Link Arm Overhaul */}
                    <motion.div 
                      animate={{ 
                        height: shape === 'rectangle' ? (optResult?.dim2 || 0.05) * 4 : (optResult?.dim1 || 0.05) * 8, // Thicker for visibility
                        width: Math.min(400, length * 0.25), // Scale down mm to px
                        rotate: [0, -30, 0],
                        scale: optResult?.isSafe ? 1 : [1, 1.02, 1]
                      }}
                      transition={{ 
                        rotate: { repeat: Infinity, duration: 4, ease: "easeInOut" },
                        scale: { repeat: Infinity, duration: 0.2 },
                        layout: { duration: 0.5, type: 'spring' }
                      }}
                      className={`relative rounded-r-2xl origin-left shadow-[0_10px_30px_rgba(0,0,0,0.1)] border-y border-r border-white/40`}
                      style={{ 
                        marginLeft: '0px',
                        backgroundColor: optResult?.isSafe ? '#6366f1' : '#f43f5e',
                        backgroundImage: `linear-gradient(to right, rgba(255,255,255,0.2) 0%, transparent 100%), linear-gradient(to bottom, transparent 30%, rgba(0,0,0,0.1) 100%)`
                      }}
                    >
                      {/* Internal Structure Detail */}
                      <div className="absolute inset-x-4 inset-y-[20%] border border-white/20 rounded-sm opacity-40" />
                      
                      {/* Payload Connector */}
                      <div className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-full pr-1">
                         <div className="w-4 h-1 bg-slate-400 opacity-50" />
                      </div>

                      {/* Payload End-Effector */}
                      <div className="absolute right-[-8px] top-1/2 -translate-y-1/2 translate-x-full">
                         <motion.div 
                           animate={{ scale: 0.8 + (payloadMass / 10) }}
                           className="w-14 h-14 bg-slate-800 rounded-2xl border-2 border-slate-600 flex flex-col items-center justify-center shadow-xl shadow-black/30 relative"
                         >
                           <Box className="w-5 h-5 text-slate-500 mb-1" />
                           <span className="text-[8px] font-black text-slate-500 uppercase">{payloadMass}kg</span>
                           {/* Weight Glow */}
                           <div className="absolute inset-0 rounded-2xl bg-indigo-500/10 blur-xl scale-150 -z-10" />
                         </motion.div>
                      </div>

                      {/* Dimension Labels */}
                      <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-white/90 backdrop-blur-sm border border-slate-200 px-2 py-0.5 rounded-md text-[9px] font-black text-slate-600 whitespace-nowrap shadow-sm">
                        L: {length}mm
                      </div>
                      <div className="absolute top-1/2 -translate-y-1/2 -left-12 rotate-[-90deg] bg-white/90 backdrop-blur-sm border border-slate-200 px-2 py-0.5 rounded-md text-[8px] font-black text-slate-600 whitespace-nowrap shadow-sm">
                        D: {optResult?.dim1.toFixed(1)}mm
                      </div>
                    </motion.div>
                  </div>
                </div>
              </div>

              {/* Part 1 Result - Engineering Dashboard */}
              <section id="part1" className="space-y-4">
                <div className="flex items-center gap-3 mb-2 px-2">
                  <div className="w-6 h-6 rounded-lg bg-indigo-100 flex items-center justify-center text-indigo-600">
                    <span className="text-xs font-black">01</span>
                  </div>
                  <h3 className="text-xs font-black uppercase tracking-widest text-slate-500">Structural Optimization Result</h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {[
                    { label: "Optimal Diameter", value: `${(optResult?.dim1 || 0).toFixed(2)}`, unit: "mm", sub: shape === 'rectangle' ? 'Base Extension' : 'Full Radius', icon: Maximize2, trend: 'neutral' },
                    { label: "System Link Mass", value: `${(optResult?.linkMass || 0).toFixed(4)}`, unit: "kg", sub: "Material net weight", icon: Box, trend: 'down' },
                    { label: "Material Stress", value: `${(optResult?.maxStress || 0).toFixed(2)}`, unit: "MPa", sub: `Yield: ${selectedMaterial.yieldStrength} MPa`, icon: Zap, trend: optResult?.isSafe ? 'up' : 'down' },
                  ].map((card, i) => (
                    <motion.div 
                      key={i}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: i * 0.1 }}
                      className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm relative overflow-hidden group hover:border-indigo-200 transition-all"
                    >
                      <div className="flex justify-between items-start mb-6">
                        <div className="p-2.5 bg-slate-50 rounded-xl group-hover:bg-indigo-50 transition-colors">
                          <card.icon className="w-4 h-4 text-slate-400 group-hover:text-indigo-600" />
                        </div>
                        {card.trend === 'up' && <div className="text-[10px] font-black text-emerald-500 bg-emerald-50 px-2 py-0.5 rounded-md tracking-tighter">SUCCESS</div>}
                        {card.trend === 'down' && <div className="text-[10px] font-black text-rose-500 bg-rose-50 px-2 py-0.5 rounded-md tracking-tighter">LIMIT</div>}
                      </div>
                      <div className="flex items-baseline gap-1 mb-1">
                        <span className="text-3xl font-black text-slate-900 tracking-tighter font-mono leading-none">{card.value}</span>
                        <span className="text-sm font-bold text-slate-400 uppercase leading-none">{card.unit}</span>
                      </div>
                      <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{card.label}</div>
                      <div className="text-[9px] text-slate-400 mt-2 font-bold">{card.sub}</div>
                      {/* Subtle Grid overlay per card */}
                      <div className="absolute bottom-0 right-0 p-2 opacity-[0.05] pointer-events-none">
                        <div className="w-12 h-12 border-b border-r border-slate-900" />
                      </div>
                    </motion.div>
                  ))}
                </div>
              </section>

            {/* Part 2 Result - Selection System */}
            <section id="part2" className="space-y-4">
              <div className="flex items-center gap-3 px-2">
                <div className="w-6 h-6 rounded-lg bg-indigo-100 flex items-center justify-center text-indigo-600">
                  <span className="text-xs font-black">02</span>
                </div>
                <h3 className="text-xs font-black uppercase tracking-widest text-slate-500">Actuator & Transmission Selection</h3>
              </div>

              {bestCombination ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  {/* Optimized Actuator Card - Industrial Aesthetic */}
                  <div className="bg-slate-900 p-8 rounded-[2.5rem] text-white shadow-2xl relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-10 opacity-10 pointer-events-none">
                      <Cpu className="w-40 h-40" />
                    </div>
                    
                    <div className="flex items-center justify-between mb-10 relative z-10">
                      <div className="flex items-center gap-4">
                        <div className="bg-white/10 p-3 rounded-2xl backdrop-blur-xl border border-white/10 group-hover:bg-indigo-500/20 transition-all">
                          <Cpu className="w-6 h-6 text-indigo-400" />
                        </div>
                        <div>
                          <p className="text-[10px] font-black opacity-40 uppercase tracking-[0.2em] mb-1">Optimized Solution</p>
                          <h4 className="text-lg font-black text-white tracking-tight">Actuator Profile</h4>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] font-black opacity-40 uppercase mb-1">Efficiency Score</p>
                        <p className="text-3xl font-black text-indigo-400 font-mono tracking-tighter leading-none">{bestCombination.cost.toFixed(3)}</p>
                      </div>
                    </div>

                    <div className="space-y-6 relative z-10">
                      <div className="flex flex-col p-4 bg-white/5 rounded-2xl border border-white/10 hover:bg-white/10 transition-colors">
                        <div className="flex justify-between items-center mb-2">
                          <span className="text-[10px] font-black opacity-30 uppercase">Primary Motor</span>
                          <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                        </div>
                        <span className="font-black text-xl tracking-tight leading-none mb-2">{bestCombination.motor.name}</span>
                        <div className="flex gap-4">
                          <span className="text-[10px] font-bold opacity-60 flex items-center gap-1"><Zap className="w-3 h-3" /> {bestCombination.motor.torque} Nm Peak</span>
                          <span className="text-[10px] font-bold opacity-60 flex items-center gap-1"><RefreshCcw className="w-3 h-3" /> {bestCombination.motor.speed} RPM</span>
                        </div>
                      </div>

                      <div className="flex flex-col p-4 bg-white/5 rounded-2xl border border-white/10 hover:bg-white/10 transition-colors">
                        <div className="flex justify-between items-center mb-2">
                          <span className="text-[10px] font-black opacity-30 uppercase">Precision Gearbox</span>
                          <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                        </div>
                        <span className="font-black text-xl tracking-tight leading-none mb-2">{bestCombination.gearbox.name}</span>
                        <div className="flex gap-4">
                          <span className="text-[10px] font-bold opacity-60 flex items-center gap-1">Ratio {bestCombination.gearbox.ratio}:1</span>
                          <span className="text-[10px] font-bold opacity-60 flex items-center gap-1">η {bestCombination.gearbox.efficiency * 100}%</span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 mt-10 relative z-10">
                      <div className="bg-indigo-600/20 p-4 rounded-2xl border border-indigo-500/30">
                        <p className="text-[9px] font-black opacity-40 uppercase mb-2">Interface Torque</p>
                        <p className="font-black text-xl tracking-tighter font-mono">{bestCombination.torqueOut.toFixed(3)}<span className="text-xs ml-1 opacity-40">Nm</span></p>
                        <div className="mt-2 w-full h-1 bg-white/10 rounded-full overflow-hidden">
                          <motion.div animate={{ width: '100%' }} className="h-full bg-indigo-400" />
                        </div>
                      </div>
                      <div className="bg-emerald-500/10 p-4 rounded-2xl border border-emerald-500/20">
                        <p className="text-[9px] font-black opacity-40 uppercase mb-2">Dynamic Speed</p>
                        <p className="font-black text-xl tracking-tighter font-mono">{bestCombination.speedOut.toFixed(2)}<span className="text-xs ml-1 opacity-40">rad/s</span></p>
                        <div className="mt-2 w-full h-1 bg-white/10 rounded-full overflow-hidden">
                          <motion.div animate={{ width: '100%' }} className="h-full bg-emerald-400" />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Component Physicality Tracker */}
                  <div className="bg-white p-10 rounded-[2.5rem] border border-slate-100 flex flex-col justify-between shadow-sm relative overflow-hidden">
                     <div className="absolute -top-10 -right-10 w-40 h-40 bg-slate-50 rounded-full blur-3xl opacity-50" />
                     
                     <div className="relative z-10">
                        <div className="flex items-center gap-2 mb-8">
                           <div className="w-1.5 h-6 bg-slate-900 rounded-full" />
                           <h5 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Physical Integrity Matrix</h5>
                        </div>
                        
                        <div className="space-y-10">
                          {[
                            { label: 'Total Actuator Mass', value: `${(bestCombination.motor.mass + bestCombination.gearbox.mass).toFixed(3)}`, unit: 'kg', ratio: (bestCombination.motor.mass + bestCombination.gearbox.mass) / 2, color: 'bg-slate-900' },
                            { label: 'Actuator Form Factor', value: `${Math.max(bestCombination.motor.diameter, bestCombination.gearbox.diameter)}`, unit: 'mm Ø', ratio: Math.max(bestCombination.motor.diameter, bestCombination.gearbox.diameter) / 60, color: 'bg-indigo-600' },
                            { label: 'Axial Profile Depth', value: `${(bestCombination.motor.width + bestCombination.gearbox.width).toFixed(1)}`, unit: 'mm', ratio: (bestCombination.motor.width + bestCombination.gearbox.width) / 150, color: 'bg-emerald-500' },
                          ].map((item, i) => (
                            <div key={i} className="space-y-3">
                              <div className="flex justify-between items-end">
                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 leading-none">{item.label}</span>
                                <div className="flex items-baseline gap-1 leading-none">
                                  <span className="font-mono text-xl font-black text-slate-900 tracking-tighter">{item.value}</span>
                                  <span className="text-[9px] font-bold text-slate-400 uppercase">{item.unit}</span>
                                </div>
                              </div>
                              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                <motion.div 
                                  initial={{ width: 0 }}
                                  animate={{ width: `${Math.min(100, item.ratio * 100)}%` }}
                                  className={`h-full ${item.color} rounded-full`}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                     </div>

                     <div className="flex items-start gap-4 p-6 bg-slate-50 rounded-[2rem] border border-slate-100 text-slate-500 text-[11px] leading-relaxed mt-10 relative z-10 transition-all hover:bg-slate-100">
                        <div className="p-2 bg-white rounded-xl shadow-sm">
                          <Info className="w-3.5 h-3.5 text-indigo-600" />
                        </div>
                        <p className="font-bold">
                          {optPriority === 1 
                            ? "CRITICAL: Pure weight prioritization maximizes available joint acceleration by reducing base inertial load." 
                            : "OPTIMIZED: Industrial balance scoring weighs mass against component bulk to find the most commercially viable transmission link."}
                        </p>
                     </div>
                  </div>
                </div>
              ) : (
                <div className="p-20 text-center bg-rose-50/50 border border-rose-100 rounded-[3rem] text-rose-600">
                  <div className="w-16 h-16 bg-white rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-sm border border-rose-100">
                    <AlertTriangle className="w-8 h-8 text-rose-500" />
                  </div>
                  <p className="text-xl font-black tracking-tight mb-2">Actuator Boundary Exceeded</p>
                  <p className="text-sm font-medium opacity-70">No combination meets the {speedReq} rad/s threshold at {optResult?.bendingMomentNm.toFixed(2)} Nm load.</p>
                  <button className="mt-8 text-xs font-black uppercase tracking-widest bg-rose-100 hover:bg-rose-200 transition-all px-6 py-2 rounded-xl text-rose-700">Recalibrate Parameters</button>
                </div>
              )}
            </section>

            {/* AI C++ Explainer - Dark Code Aesthetic */}
            <section id="code" className="space-y-4">
              <div className="flex items-center gap-3 px-2">
                <div className="w-6 h-6 rounded-lg bg-amber-100 flex items-center justify-center text-amber-600">
                  <span className="text-xs font-black">03</span>
                </div>
                <h3 className="text-xs font-black uppercase tracking-widest text-slate-500">Embedded Logic / C++ Core</h3>
              </div>

              <div className="bg-[#0D1117] rounded-[3rem] p-12 text-slate-300 border border-slate-800 shadow-2xl relative overflow-hidden group">
                {/* Subtle code pattern */}
                <div className="absolute inset-0 opacity-[0.03] font-mono text-[8px] pointer-events-none select-none overflow-hidden line-clamp-[20]">
                  {`#include <iostream>\nusing namespace std;\n\nstruct motor {\n  string name;\n  double torque;\n  double speed;\n};`}
                </div>
                
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12 relative z-10">
                   <div className="flex items-center gap-5">
                      <div className="w-14 h-14 rounded-2xl bg-indigo-600/10 flex items-center justify-center border border-indigo-500/20 shadow-inner">
                        <Code className="w-6 h-6 text-indigo-400" />
                      </div>
                      <div>
                         <h4 className="text-white font-black text-2xl tracking-tighter">C++ Optimization Engine</h4>
                         <p className="text-xs text-slate-500 font-bold uppercase tracking-widest mt-1">Foundations of Computational Design</p>
                      </div>
                   </div>
                   <div className="flex items-center gap-2 text-[10px] font-black text-slate-500 uppercase tracking-widest bg-slate-900 px-4 py-2 rounded-xl border border-slate-800">
                      <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                      Runtime: ~0.02ms
                   </div>
                </div>

                <div className="markdown-body prose prose-invert max-w-none mb-12 relative z-10">
                  {aiExplanation ? (
                    <div className="space-y-8">
                       <Markdown>{aiExplanation}</Markdown>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-20 gap-6 border-2 border-dashed border-slate-800 rounded-[2rem] bg-slate-950/50">
                      <div className="w-16 h-16 bg-slate-900 rounded-3xl flex items-center justify-center border border-slate-800">
                         <Info className="w-6 h-6 text-slate-700" />
                      </div>
                      <p className="text-slate-500 text-sm font-medium italic text-center max-w-sm px-10">Unlock the computational logic behind these results. Our AI will synthesize a custom C++ breakdown for your current design.</p>
                    </div>
                  )}
                </div>

                <div className="flex justify-center relative z-10">
                  <button 
                    onClick={generateAIExplanation}
                    disabled={isAiLoading || !bestCombination}
                    className="group relative flex items-center gap-4 bg-white hover:bg-indigo-50 disabled:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed text-slate-900 px-10 py-5 rounded-2xl font-black transition-all shadow-2xl active:scale-[0.98] overflow-hidden"
                  >
                    {/* Hover Glow */}
                    <div className="absolute inset-0 bg-indigo-600 opacity-0 group-hover:opacity-10 transition-opacity" />
                    
                    {isAiLoading ? (
                      <>
                        <RefreshCcw className="w-5 h-5 animate-spin text-indigo-600" />
                        <span className="uppercase tracking-[0.1em] text-xs">Synthesizing Implementation...</span>
                      </>
                    ) : (
                      <>
                        <Zap className="w-5 h-5 text-indigo-600 group-hover:scale-110 transition-transform" />
                        <span className="uppercase tracking-[0.1em] text-xs">Generate Custom C++ Explainer</span>
                        <ArrowRight className="w-4 h-4 group-hover:translate-x-2 transition-transform opacity-30" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            </section>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 mt-32 py-20 bg-white">
        <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 md:grid-cols-2 gap-10">
           <div>
              <div className="flex items-center gap-2 mb-4 opacity-30">
                 <Zap className="w-4 h-4 text-slate-900" />
                 <h2 className="text-[10px] font-black uppercase tracking-widest text-slate-900">RobotOptimizer Core</h2>
              </div>
              <p className="text-slate-400 text-xs font-medium max-w-sm leading-relaxed mb-6">
                An industrial-grade computational tool designed to assist engineering students in mastering the nexus of structural mechanics and transmission design.
              </p>
           </div>
           <div className="flex flex-col md:items-end justify-end gap-2">
              <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest leading-loose">Internal Module: v1.02.4-Simulation</p>
              <p className="text-[10px] font-black text-slate-900 uppercase tracking-tighter">© 2026 Academic Engineering Sandbox. Precision Logic Enabled.</p>
           </div>
        </div>
      </footer>
    </div>
  );
}
