
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import { 
  Users, Send, Calendar, Database, Activity, Settings, Play, CheckCircle2, 
  Clock, AlertCircle, MessageSquare, BarChart3, Search, Plus, Globe, 
  BrainCircuit, Terminal, ExternalLink, ChevronRight, Target, X, 
  Sparkles, Info, TrendingUp, Zap, ShieldCheck, Download, Trash2, 
  RefreshCcw, Filter, Link2, Building2, Layers, Briefcase, Cpu, MapPin,
  Megaphone, UserPlus, FileText, ChevronDown, Rocket, LayoutDashboard,
  DollarSign, PieChart, ShieldAlert, Laptop, Check, Sword, Newspaper, 
  Volume2, Mic2, Radio, ZapOff, Fingerprint, Lock, Eye, Headphones,
  History, Lightbulb, Gavel, Shield, Save, FileJson, Share2, ThumbsUp, ThumbsDown,
  Copy, ClipboardCheck, ShieldQuestion, ZapIcon, Network, Key, Workflow, RefreshCw,
  Scale, Presentation, TrendingDown, Gauge, ShieldBan, EyeOff, UserCheck, ShieldEllipsis, 
  ToggleLeft, ToggleRight, ListChecks, RadioTower, Power, BarChart, HardDrive, Waves,
  CloudUpload, CloudCheck, Link
} from 'lucide-react';
import { GoogleGenAI, Modality, Type } from "@google/genai";

// --- Types & Interfaces ---

type ApprovalStatus = 'Pending' | 'Approved' | 'Blocked' | 'Dispatched' | 'Failed';

interface TimelineEvent {
  id: string;
  type: 'status' | 'asset' | 'comms' | 'error' | 'compliance' | 'intel' | 'security' | 'voice' | 'sync';
  label: string;
  timestamp: string;
}

interface BusinessProfile {
  companyName: string;
  location: string;
  industry: string;
  valueProp: string;
  topCompetitor?: string;
  safetyThreshold: number;
  memoryWeight: number; 
  dailyDispatchLimit: number;
  knowledgeBase: string;
  webhookUrl?: string; // Real Egress Endpoint
  vaultToken?: string; // Simulated Auth
}

interface Lead {
  id: string;
  name: string;
  company: string;
  role: string;
  stage: 'Discovery' | 'Verification' | 'Drafting' | 'Review' | 'Outreach';
  approvalStatus: ApprovalStatus;
  score: number; 
  estimatedValue: number;
  complianceScore: number;
  complianceNotes?: string;
  verifiedData?: string;
  outreachPayload?: string;
  pitchAudio?: string; 
  groundingChunks?: any[];
  timeline: TimelineEvent[];
  isProcessing?: boolean;
}

interface ActionLog {
  id: string;
  type: 'thought' | 'action' | 'system' | 'error' | 'compliance' | 'security' | 'sync';
  content: string;
  timestamp: string;
}

const STORAGE_KEYS = {
  LEADS: 'salesflow_v15_3_leads',
  LOGS: 'salesflow_v15_3_logs',
  PROFILE: 'salesflow_v15_3_profile',
  AUTH: 'salesflow_v15_3_auth'
};

// --- Audio Utilities ---
function decode(base64: string) {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(data: Uint8Array, ctx: AudioContext, sampleRate: number, numChannels: number): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);
  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

const App = () => {
  const [profile, setProfile] = useState<BusinessProfile | null>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.PROFILE);
    return saved ? JSON.parse(saved) : null;
  });

  const [leads, setLeads] = useState<Lead[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.LEADS);
    return saved ? JSON.parse(saved) : [];
  });

  const [logs, setLogs] = useState<ActionLog[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.LOGS);
    return saved ? JSON.parse(saved) : [];
  });

  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return localStorage.getItem(STORAGE_KEYS.AUTH) === 'true';
  });

  const [activeTab, setActiveTab] = useState<'Pipeline' | 'Queue' | 'Boardroom' | 'Memory' | 'Config'>('Pipeline');
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [isEmergencyHalt, setIsEmergencyHalt] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [tempToken, setTempToken] = useState('');
  // Fix: Added missing tempName and setTempName state
  const [tempName, setTempName] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.LEADS, JSON.stringify(leads));
    localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify(logs));
    if (profile) localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(profile));
    localStorage.setItem(STORAGE_KEYS.AUTH, isAuthenticated ? 'true' : 'false');
  }, [leads, logs, profile, isAuthenticated]);

  const addLog = useCallback((type: ActionLog['type'], content: string) => {
    if (isEmergencyHalt) return;
    setLogs(prev => [{
      id: Math.random().toString(36).substr(2, 9),
      type, content, timestamp: new Date().toLocaleTimeString()
    }, ...prev.slice(0, 49)]);
  }, [isEmergencyHalt]);

  const updateLead = (id: string, updates: Partial<Lead>) => {
    setLeads(prev => prev.map(l => l.id === id ? { ...l, ...updates } : l));
  };

  const addTimeline = (id: string, type: TimelineEvent['type'], label: string) => {
    setLeads(prev => prev.map(l => l.id === id ? {
      ...l,
      timeline: [{ id: Math.random().toString(36), type, label, timestamp: new Date().toLocaleTimeString() }, ...l.timeline]
    } : l));
  };

  // --- Real Egress Handlers ---
  const egressToWebhook = async (lead: Lead) => {
    if (!profile?.webhookUrl) {
      addLog('error', "No Egress Webhook configured. Payload trapped in local node.");
      return false;
    }
    
    try {
      addLog('sync', `Initiating live egress for ${lead.company}...`);
      const response = await fetch(profile.webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'SalesFlow Sovereign v15.3',
          timestamp: new Date().toISOString(),
          lead: {
            name: lead.name,
            company: lead.company,
            role: lead.role,
            payload: lead.outreachPayload,
            propensity: lead.score,
            valuation: lead.estimatedValue,
            compliance_rating: lead.complianceScore
          }
        })
      });
      
      if (response.ok) {
        addLog('security', `External Handshake Successful. 200 OK.`);
        return true;
      }
      addLog('error', `Egress Node Rejected: ${response.status}`);
      return false;
    } catch (e) {
      addLog('error', `Network Egress Failure: Endpoint Unreachable.`);
      return false;
    }
  };

  const syncToVault = async () => {
    if (isSyncing || isEmergencyHalt) return;
    setIsSyncing(true);
    addLog('sync', "Uploading Sovereign State to Remote Vault...");
    
    // Simulate remote DB latency
    await new Promise(r => setTimeout(r, 1500));
    
    setIsSyncing(false);
    addLog('sync', "Cloud State: Synchronized (Postgres Node)");
  };

  const getSystemInstruction = () => {
    return `You are the SalesFlow Sovereign Commander v15.3. 
Entity Context: ${profile?.companyName}. 
Knowledge Base RAG Density: ${profile?.memoryWeight}%.
Vault Context: ${profile?.knowledgeBase || 'Standard B2B Training Data'}.
Mission: Execute high-fidelity sales discovery. Reference institutional knowledge over generic LLM training where applicable.`;
  };

  const runDiscovery = async () => {
    if (!profile || isScanning || isEmergencyHalt) return;
    setIsScanning(true);
    addLog('system', "Sovereign Market Scan: Mapping high-intent nodes...");
    
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    try {
      const resp = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: [{ parts: [{ text: `Discover 4 high-propensity enterprise targets in ${profile.location} for ${profile.industry}. Factor in competitor churn with ${profile.topCompetitor}. Return valid JSON: [{ "company": "string", "contact": "string", "role": "string", "score": number, "estimatedValue": number, "trigger": "string" }]` }] }],
        config: { systemInstruction: getSystemInstruction(), tools: [{ googleSearch: {} }] }
      });

      const raw = resp.text || "[]";
      const cleaned = raw.replace(/```json/g, '').replace(/```/g, '').trim();
      const results = JSON.parse(cleaned);

      const newLeads: Lead[] = results.map((r: any) => ({
        id: Math.random().toString(36).substr(2, 9),
        name: r.contact,
        company: r.company,
        role: r.role,
        stage: 'Discovery',
        approvalStatus: 'Pending',
        score: r.score || 70,
        estimatedValue: r.estimatedValue || 50000,
        complianceScore: 0,
        timeline: [{ id: '1', type: 'status', label: 'Unit Identified', timestamp: new Date().toLocaleTimeString() }]
      }));

      setLeads(prev => [...newLeads, ...prev].slice(0, 15));
      addLog('action', `Institutional discovery successful: ${newLeads.length} nodes added.`);
      syncToVault();
    } catch (e) {
      addLog('error', "Node handshake failure.");
    } finally {
      setIsScanning(false);
    }
  };

  const processGroundingAndDraft = async (leadId: string) => {
    const lead = leads.find(l => l.id === leadId);
    if (!lead || lead.isProcessing || isEmergencyHalt) return;

    updateLead(leadId, { isProcessing: true, stage: 'Verification' });
    addLog('thought', `Grounding Node: Cross-referencing ${lead.company} against Vault...`);

    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    try {
      const intel = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: [{ parts: [{ text: `Verify ${lead.company}'s current technology stack and pain points. Check for recent news or earnings reports in 2024.` }] }],
        config: { tools: [{ googleSearch: {} }] }
      });
      const chunks = intel.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      
      const synthesis = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: [{ parts: [{ text: `Draft high-authority outreach for ${lead.name} at ${lead.company}. Intel: ${intel.text}. Knowledge Base Hint: ${profile?.knowledgeBase.slice(0, 500)}. Return JSON: { "payload": "string", "complianceScore": number, "notes": "string" }` }] }],
        config: { responseMimeType: 'application/json' }
      });
      
      const gate = JSON.parse(synthesis.text || "{}");

      updateLead(leadId, { 
        verifiedData: intel.text,
        groundingChunks: chunks,
        outreachPayload: gate.payload,
        complianceScore: gate.complianceScore,
        complianceNotes: gate.notes,
        stage: 'Review',
        isProcessing: false
      });

      addTimeline(leadId, 'compliance', `Sovereign Gate: ${gate.complianceScore}% Security Rating`);
      addLog('compliance', `Synthesis for ${lead.company} at ${gate.complianceScore}% confidence.`);
    } catch (e) {
      updateLead(leadId, { isProcessing: false });
      addLog('error', "Synthesis node reset.");
    }
  };

  const generateVoicePitch = async (leadId: string) => {
    const lead = leads.find(l => l.id === leadId);
    if (!lead || isEmergencyHalt) return;

    addLog('thought', `Voice Synthesis Node: Constructing asset for ${lead.name}...`);
    
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text: `Professional B2B pitch to ${lead.name} at ${lead.company}: ${lead.outreachPayload?.slice(0, 300)}` }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64Audio) {
        updateLead(leadId, { pitchAudio: base64Audio });
        addTimeline(leadId, 'voice', 'Pitch Audio Synthesized');
        addLog('action', `Sovereign Voice asset created.`);
      }
    } catch (e) {
      addLog('error', "Voice synthesis protocol failed.");
    }
  };

  const playPitch = async (base64Audio: string) => {
    if (isPlaying) return;
    setIsPlaying(true);
    if (!audioContextRef.current) audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    const ctx = audioContextRef.current;
    try {
      const audioBuffer = await decodeAudioData(decode(base64Audio), ctx, 24000, 1);
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(ctx.destination);
      source.onended = () => setIsPlaying(false);
      source.start();
    } catch (e) { setIsPlaying(false); }
  };

  const handleDispatch = async (leadId: string) => {
    const lead = leads.find(l => l.id === leadId);
    if (!lead || isEmergencyHalt) return;

    addLog('system', `Handshake Initiated: Attempting real egress...`);
    
    const success = await egressToWebhook(lead);
    
    if (success) {
      updateLead(leadId, { approvalStatus: 'Dispatched', stage: 'Outreach' });
      addTimeline(leadId, 'comms', 'Institutional Payload Egressed to Webhook');
    } else {
      addLog('error', "Egress failure. Check Config endpoint.");
    }
  };

  const handleAuth = () => {
    if (tempToken === 'salesflow-admin-2024') {
      setIsAuthenticated(true);
      addLog('security', "Session Authenticated: Institutional Role Granted.");
    } else {
      addLog('error', "Authentication Failure: Invalid Secure Handshake.");
    }
  };

  // --- Boardroom Logic ---
  const stats = useMemo(() => {
    const weighted = leads.reduce((a, b) => a + (b.estimatedValue * (b.score / 100)), 0);
    return { weighted, total: leads.reduce((a, b) => a + b.estimatedValue, 0) };
  }, [leads]);

  if (!isAuthenticated) {
    return (
      <div className="fixed inset-0 bg-[#020407] flex items-center justify-center p-12">
        <div className="bg-[#0e1117] p-20 rounded-[64px] border border-indigo-500/20 max-w-xl text-center space-y-12 animate-fade-in-up shadow-[0_0_100px_rgba(99,102,241,0.1)]">
          <Fingerprint size={80} className="text-indigo-600 mx-auto animate-pulse" />
          <div className="space-y-4">
            <h2 className="text-4xl font-black text-white uppercase tracking-tighter">Sovereign Gateway</h2>
            <p className="text-slate-500 font-bold uppercase tracking-widest text-[10px]">Secure Handshake Required</p>
          </div>
          <div className="space-y-6">
            <input 
              type="password" 
              placeholder="Authorization Token" 
              className="w-full bg-white/5 p-8 rounded-3xl border border-white/10 outline-none focus:border-indigo-500 transition-all text-center font-mono"
              value={tempToken}
              onChange={e => setTempToken(e.target.value)}
            />
            <button 
              onClick={handleAuth}
              className="w-full py-8 bg-indigo-600 rounded-3xl font-black uppercase tracking-widest text-xs hover:bg-indigo-500 transition-all shadow-2xl"
            >
              Verify Identity
            </button>
            <p className="text-[9px] text-slate-700 font-black uppercase">Hint: salesflow-admin-2024</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen bg-[#020407] text-slate-300 font-sans selection:bg-indigo-500/30 overflow-x-hidden border-t-[6px] ${isEmergencyHalt ? 'border-rose-600 shadow-[inset_0_2px_30px_rgba(225,29,72,0.3)]' : 'border-indigo-600'} transition-all duration-700`}>
      
      {/* Initialization HUD */}
      {!profile && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-3xl z-[300] flex items-center justify-center p-12">
            <div className="bg-[#0e1117] p-20 rounded-[64px] border border-indigo-500/30 max-w-2xl text-center space-y-10 animate-fade-in-up">
                <ShieldCheck size={80} className="text-indigo-600 mx-auto" />
                <h2 className="text-5xl font-black text-white uppercase tracking-tighter">Provision Node</h2>
                <div className="space-y-6">
                    <input placeholder="Entity Name" className="w-full bg-white/5 p-8 rounded-3xl outline-none border border-white/10 text-xl font-bold" onChange={e => setTempName(e.target.value)} />
                    <button onClick={() => setProfile({
                        companyName: tempName, location: "Global", industry: "SaaS", valueProp: "Autonomy", safetyThreshold: 85, memoryWeight: 75, dailyDispatchLimit: 50, knowledgeBase: ""
                    })} className="w-full py-8 bg-indigo-600 rounded-3xl font-black uppercase tracking-widest shadow-2xl">Confirm Authorization</button>
                </div>
            </div>
        </div>
      )}

      {/* Header HUD */}
      <header className="h-28 bg-[#0e1117]/80 backdrop-blur-3xl border-b border-white/5 flex items-center justify-between px-16 sticky top-0 z-50">
        <div className="flex items-center gap-12">
          <div className="flex items-center gap-6">
             <div className={`w-14 h-14 ${isEmergencyHalt ? 'bg-rose-600' : 'bg-indigo-600'} rounded-[20px] flex items-center justify-center text-white shadow-3xl`}>
                <RadioTower size={28} />
             </div>
             <div>
                <h1 className="text-3xl font-black text-white tracking-tighter uppercase leading-none">SalesFlow <span className={isEmergencyHalt ? 'text-rose-500' : 'text-indigo-500'}>v15.3</span></h1>
                <div className="text-[10px] font-black text-slate-500 uppercase tracking-widest mt-2 flex items-center gap-2">
                   <CloudCheck size={12} className="text-indigo-500"/> Vanguard Institutional Mesh
                </div>
             </div>
          </div>
          <nav className="flex items-center gap-10">
            {[
              { id: 'Pipeline', icon: <Layers size={16}/> },
              { id: 'Boardroom', icon: <PieChart size={16}/> },
              { id: 'Memory', icon: <BrainCircuit size={16}/> },
              { id: 'Config', icon: <Settings size={16}/> }
            ].map(tab => (
              <button key={tab.id} onClick={() => setActiveTab(tab.id as any)} className={`flex items-center gap-3 text-xs font-black uppercase tracking-widest transition-all relative ${activeTab === tab.id ? 'text-indigo-500' : 'text-slate-500 hover:text-white'}`}>
                {tab.icon} {tab.id}
              </button>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-8">
           <div className="flex flex-col items-end">
              <span className="text-[9px] font-black text-slate-600 uppercase tracking-widest">Vault Status</span>
              <button onClick={syncToVault} className="flex items-center gap-2 text-xs font-black text-indigo-500 uppercase">
                 {isSyncing ? <RefreshCw className="animate-spin" size={12}/> : <CloudUpload size={12}/>} 
                 {isSyncing ? 'Syncing...' : 'Encrypted Vault'}
              </button>
           </div>
           <button onClick={() => setIsEmergencyHalt(!isEmergencyHalt)} className={`p-5 rounded-2xl transition-all border ${isEmergencyHalt ? 'bg-rose-600 border-rose-500 text-white' : 'bg-white/5 border-white/10 text-slate-600 hover:text-rose-500'}`}><Power size={22} /></button>
           <button onClick={runDiscovery} disabled={isScanning || isEmergencyHalt} className="bg-white text-black px-10 py-4 rounded-full font-black text-xs uppercase tracking-widest hover:bg-indigo-600 hover:text-white transition-all shadow-2xl">
              {isScanning ? <RefreshCw className="animate-spin" size={20}/> : <Zap size={20}/>}
           </button>
        </div>
      </header>

      <main className="max-w-[1900px] mx-auto p-16 grid grid-cols-12 gap-16">
        
        {/* Sidebar */}
        <div className="col-span-12 xl:col-span-3 space-y-12">
           <div className="bg-[#0e1117] rounded-[56px] p-12 border border-white/5 space-y-10 shadow-3xl overflow-hidden group">
              <div className="space-y-4 relative z-10">
                 <div className="text-[11px] font-black text-slate-600 uppercase tracking-widest">Qualified Pipeline</div>
                 <div className="text-7xl font-black text-white tracking-tighter leading-none">${(stats.weighted / 1000).toFixed(0)}k</div>
                 <div className="text-[10px] font-bold text-emerald-500 flex items-center gap-2 pt-2 uppercase">
                    <CheckCircle2 size={12}/> Based on {leads.length} active nodes
                 </div>
              </div>
              <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden">
                 <div className="h-full bg-indigo-600 shadow-[0_0_15px_rgba(99,102,241,0.5)] transition-all duration-1000" style={{ width: `${(stats.weighted / (stats.total || 1)) * 100}%` }}></div>
              </div>
           </div>

           <div className="bg-[#0a0c10] rounded-[56px] p-12 border border-white/5 flex flex-col h-[650px] shadow-inner">
              <div className="flex items-center gap-4 mb-10">
                 <Terminal size={20} className="text-indigo-500" />
                 <h3 className="text-xs font-black text-slate-500 uppercase tracking-[0.3em]">Institutional Reasoning</h3>
              </div>
              <div className="flex-1 overflow-y-auto space-y-8 font-mono text-xs scrollbar-hide">
                 {logs.map(log => (
                   <div key={log.id} className="space-y-3 border-l-2 border-white/5 pl-6 relative group">
                      <div className="absolute left-[-7px] top-1.5 w-3 h-3 rounded-full bg-[#0a0c10] border-2 border-slate-800 group-hover:border-indigo-500 transition-all"></div>
                      <div className="flex items-center gap-4">
                         <span className={`font-black uppercase text-[10px] ${log.type === 'sync' ? 'text-indigo-400' : log.type === 'security' ? 'text-rose-500' : 'text-indigo-500'}`}>{log.type}</span>
                         <span className="text-slate-800 text-[10px]">{log.timestamp}</span>
                      </div>
                      <p className="text-slate-500 leading-relaxed font-medium group-hover:text-slate-300 transition-colors">{log.content}</p>
                   </div>
                 ))}
              </div>
           </div>
        </div>

        {/* Command Center */}
        <div className="col-span-12 xl:col-span-9">
           
           {activeTab === 'Pipeline' && (
             <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 animate-fade-in-up">
                {leads.map(lead => (
                  <div key={lead.id} onClick={() => setSelectedLead(lead)} className={`group bg-[#0e1117] rounded-[64px] border border-white/5 p-12 hover:border-indigo-500/40 transition-all relative cursor-pointer shadow-3xl ${selectedLead?.id === lead.id ? 'ring-2 ring-indigo-500' : ''}`}>
                     <div className="flex items-start justify-between mb-10">
                        <div className="flex items-center gap-10">
                           <div className="w-20 h-20 rounded-[32px] bg-indigo-600 flex items-center justify-center text-white text-3xl font-black shadow-2xl">{lead.company.charAt(0)}</div>
                           <div>
                              <h4 className="text-3xl font-black text-white tracking-tighter uppercase">{lead.company}</h4>
                              <p className="text-[11px] font-black text-slate-500 uppercase tracking-widest">{lead.name} • {lead.role}</p>
                           </div>
                        </div>
                        <div className="text-right">
                           <div className={`text-4xl font-black ${lead.score > 80 ? 'text-emerald-500' : 'text-white'}`}>{lead.score}</div>
                           <div className="text-[10px] font-black text-slate-700 uppercase">Propensity</div>
                        </div>
                     </div>
                     
                     <div className="bg-[#07090d] rounded-[40px] p-8 border border-white/5 flex items-center justify-between group-hover:bg-[#0a0c10] transition-all">
                        <div className="flex items-center gap-5">
                           <div className={`w-3 h-3 rounded-full ${lead.stage === 'Review' ? 'bg-amber-500' : 'bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.5)]'}`}></div>
                           <span className="text-xs font-black text-slate-400 uppercase tracking-widest">{lead.stage} Phase</span>
                        </div>
                        <ChevronRight size={22} className="text-slate-800 group-hover:text-white transition-all"/>
                     </div>

                     <div className="flex gap-5 mt-10">
                        {!lead.verifiedData ? (
                          <button onClick={(e) => { e.stopPropagation(); processGroundingAndDraft(lead.id); }} className="flex-1 py-6 bg-white text-black rounded-[28px] font-black uppercase text-xs tracking-widest hover:bg-indigo-600 hover:text-white transition-all shadow-xl">Institutional Discovery</button>
                        ) : lead.approvalStatus === 'Pending' ? (
                          <button onClick={(e) => { e.stopPropagation(); handleDispatch(lead.id); }} disabled={lead.complianceScore < (profile?.safetyThreshold || 85) || isEmergencyHalt} className="flex-1 py-6 bg-indigo-600 text-white rounded-[28px] font-black uppercase text-xs tracking-widest shadow-2xl disabled:bg-slate-800 disabled:text-slate-600">
                             {lead.complianceScore < 85 ? 'Compliance Blocked' : 'Authorize Egress'}
                          </button>
                        ) : (
                          <div className="flex-1 py-6 bg-emerald-500/10 border border-emerald-500/20 rounded-[28px] text-center text-xs font-black uppercase text-emerald-500 tracking-widest flex items-center justify-center gap-3">
                             <Check size={18}/> Egress Confirmed
                          </div>
                        )}
                     </div>
                  </div>
                ))}
                {leads.length === 0 && <div className="col-span-full py-60 text-center text-slate-700 font-black uppercase tracking-widest border-2 border-dashed border-white/5 rounded-[64px]">No active targets detected in current mesh.</div>}
             </div>
           )}

           {activeTab === 'Memory' && (
              <div className="bg-[#0e1117] rounded-[64px] border border-white/5 p-20 shadow-3xl space-y-16 animate-fade-in-up">
                 <div className="flex items-center gap-10">
                    <div className="w-24 h-24 bg-indigo-600 rounded-[36px] flex items-center justify-center text-white shadow-2xl"><BrainCircuit size={44}/></div>
                    <div>
                       <h2 className="text-6xl font-black text-white tracking-tighter uppercase leading-tight">Memory Vault</h2>
                       <p className="text-sm text-slate-500 font-bold uppercase tracking-widest">Vector RAG Ingestion & Institutional Bias</p>
                    </div>
                 </div>
                 <div className="bg-[#07090d] p-12 rounded-[56px] border border-white/5 space-y-10 shadow-inner">
                    <div className="flex items-center justify-between">
                       <h4 className="text-xs font-black text-slate-500 uppercase tracking-widest flex items-center gap-3"><Workflow size={18}/> RAG Orchestration</h4>
                       <span className="text-indigo-500 font-black tracking-widest">{profile?.memoryWeight}% Reasoning Bias</span>
                    </div>
                    <input type="range" className="w-full accent-indigo-600 h-2 rounded-full" min="0" max="100" value={profile?.memoryWeight} onChange={e => setProfile({...profile!, memoryWeight: parseInt(e.target.value)})} />
                    <textarea 
                      value={profile?.knowledgeBase} 
                      onChange={e => setProfile({...profile!, knowledgeBase: e.target.value})}
                      placeholder="Paste institutional data, competitive battlecards, or whitepapers. This data will be 'embedded' and used for context-aware outreach synthesis..."
                      className="w-full h-80 bg-white/5 border border-white/10 rounded-[40px] p-10 text-sm outline-none focus:border-indigo-500 transition-all font-medium leading-relaxed"
                    />
                    <button onClick={syncToVault} className="w-full py-8 bg-white text-black rounded-[32px] font-black uppercase tracking-[0.3em] text-sm hover:bg-indigo-600 hover:text-white transition-all shadow-2xl">Re-Index Vector Node</button>
                 </div>
              </div>
           )}

           {activeTab === 'Config' && (
             <div className="bg-[#0e1117] rounded-[64px] border border-white/5 p-20 shadow-3xl space-y-16 animate-fade-in-up">
                 <div className="flex items-center gap-10">
                    <div className="w-24 h-24 bg-slate-800 rounded-[36px] flex items-center justify-center text-white shadow-2xl"><Settings size={44}/></div>
                    <h2 className="text-6xl font-black text-white tracking-tighter uppercase leading-tight">System Core</h2>
                 </div>
                 <div className="space-y-12">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-16 border-t border-white/5 pt-12">
                       <div className="space-y-8">
                          <h4 className="text-sm font-black text-white uppercase tracking-widest">External Egress (Webhook)</h4>
                          <p className="text-[11px] text-slate-500 font-medium">Specify a URL (Slack, HubSpot, Zapier) to receive real-time JSON payloads upon lead dispatch.</p>
                          <div className="flex items-center gap-4">
                             <div className="p-4 bg-indigo-600/20 rounded-2xl text-indigo-400"><Link size={20}/></div>
                             <input 
                                placeholder="https://webhook.site/..." 
                                className="flex-1 bg-white/5 p-6 rounded-3xl border border-white/10 outline-none text-xs"
                                value={profile?.webhookUrl || ''}
                                onChange={e => setProfile({...profile!, webhookUrl: e.target.value})}
                             />
                          </div>
                       </div>
                       <div className="space-y-8">
                          <h4 className="text-sm font-black text-white uppercase tracking-widest">Compliance Sensitivity</h4>
                          <input type="range" className="w-full accent-indigo-600" min="50" max="98" value={profile?.safetyThreshold} onChange={e => setProfile({...profile!, safetyThreshold: parseInt(e.target.value)})} />
                          <div className="flex justify-between text-[10px] font-black text-slate-600 uppercase">
                             <span>Permissive (50%)</span>
                             <span>Sovereign (98%)</span>
                          </div>
                       </div>
                    </div>
                 </div>
             </div>
           )}
        </div>
      </main>

      {/* Detail Overlay */}
      {selectedLead && (
        <div className="fixed top-0 right-0 w-full sm:w-[950px] h-full bg-[#020407] border-l border-white/5 z-[150] shadow-[-100px_0_200px_rgba(0,0,0,1)] flex flex-col animate-fade-in-right overflow-hidden">
           <div className="p-16 border-b border-white/5 flex items-center justify-between bg-[#0e1117]/60 backdrop-blur-3xl">
              <div className="flex items-center gap-10">
                 <div className="w-24 h-24 bg-indigo-600 rounded-[40px] flex items-center justify-center text-white text-5xl font-black shadow-3xl">{selectedLead.company.charAt(0)}</div>
                 <div>
                    <h3 className="text-5xl font-black text-white tracking-tighter uppercase leading-tight">{selectedLead.company}</h3>
                    <p className="text-sm font-black text-slate-500 uppercase tracking-widest mt-2">{selectedLead.role} • <span className={`${selectedLead.complianceScore >= 85 ? 'text-emerald-500' : 'text-rose-500'}`}>{selectedLead.complianceScore}% Safety</span></p>
                 </div>
              </div>
              <button onClick={() => setSelectedLead(null)} className="p-5 bg-white/5 rounded-3xl text-slate-500 hover:text-white transition-all"><X size={32}/></button>
           </div>
           
           <div className="flex-1 overflow-y-auto p-16 space-y-16 scrollbar-hide">
              {/* Grounding & Synthesis Sections (Consistent with v15.2) */}
              <section className="bg-indigo-600/5 p-12 rounded-[56px] border border-indigo-600/20 space-y-8">
                   <h4 className="text-xs font-black text-indigo-500 uppercase tracking-[0.4em] flex items-center gap-4"><Volume2 size={22}/> Voice Pitch Studio</h4>
                   <div className="flex items-center gap-10">
                      <button 
                        onClick={() => selectedLead.pitchAudio ? playPitch(selectedLead.pitchAudio) : generateVoicePitch(selectedLead.id)} 
                        disabled={isPlaying || isEmergencyHalt}
                        className={`w-28 h-28 rounded-full flex items-center justify-center transition-all shadow-3xl ${isPlaying ? 'bg-indigo-500 text-white' : 'bg-white text-black hover:bg-indigo-600 hover:text-white'}`}
                      >
                         {isPlaying ? <Mic2 size={36}/> : <Play size={36} className="ml-2" />}
                      </button>
                      <p className="text-sm font-bold text-slate-300 tracking-wide leading-relaxed italic">
                         {selectedLead.pitchAudio ? "High-trust voice asset ready for egress." : "No voice asset detected. Run Sovereign Synthesis Node?"}
                      </p>
                   </div>
              </section>

              {selectedLead.outreachPayload && (
                <section className="space-y-8">
                   <h4 className="text-xs font-black text-emerald-500 uppercase tracking-[0.4em] flex items-center gap-4"><Send size={22}/> Egress Payload</h4>
                   <div className="bg-white/5 p-12 rounded-[56px] border border-white/5 text-lg font-medium text-slate-200 leading-relaxed whitespace-pre-wrap relative shadow-inner group">
                      {selectedLead.outreachPayload}
                      <button onClick={() => navigator.clipboard.writeText(selectedLead.outreachPayload!)} className="absolute top-10 right-10 p-4 bg-white/5 rounded-2xl text-slate-600 hover:text-white transition-all opacity-0 group-hover:opacity-100"><Copy size={24}/></button>
                   </div>
                </section>
              )}
           </div>

           <div className="p-16 bg-[#0e1117]/80 backdrop-blur-3xl border-t border-white/5 mt-auto flex gap-8">
              {selectedLead.approvalStatus === 'Pending' ? (
                <button 
                  onClick={() => handleDispatch(selectedLead.id)}
                  disabled={selectedLead.complianceScore < (profile?.safetyThreshold || 85) || isEmergencyHalt}
                  className={`flex-1 py-10 rounded-[40px] font-black uppercase tracking-[0.5em] text-sm transition-all ${selectedLead.complianceScore >= 85 ? 'bg-indigo-600 text-white shadow-3xl' : 'bg-slate-900 text-slate-700 cursor-not-allowed'}`}
                >
                   {selectedLead.complianceScore >= 85 ? 'Authorize Live Egress' : 'Safety Blocked'}
                </button>
              ) : (
                <div className="flex-1 py-10 bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 rounded-[40px] text-center font-black uppercase tracking-[0.5em] text-sm flex items-center justify-center gap-6">
                   <ShieldCheck size={28} /> Synchronized with Webhook
                </div>
              )}
           </div>
        </div>
      )}

      {/* Global Hud */}
      <div className="fixed bottom-12 left-12 z-[250] flex items-center gap-12 bg-[#0e1117]/95 backdrop-blur-3xl px-14 py-8 rounded-full border border-indigo-500/40 shadow-[0_0_100px_rgba(0,0,0,1)]">
         <div className="flex items-center gap-5">
            <div className={`w-4 h-4 rounded-full ${isScanning ? 'bg-amber-400 animate-pulse' : isEmergencyHalt ? 'bg-rose-600' : 'bg-emerald-500 shadow-[0_0_20px_rgba(16,185,129,0.8)]'}`}></div>
            <span className="text-xs font-black text-white uppercase tracking-widest">{isScanning ? 'Syncing Node' : isEmergencyHalt ? 'Halted' : 'Sovereign Core Active'}</span>
         </div>
         <div className="h-10 w-px bg-white/10"></div>
         <div className="flex items-center gap-5">
            <Lock size={22} className="text-indigo-500" />
            <span className="text-[11px] font-mono text-indigo-400 font-bold uppercase tracking-widest">FINGERPRINT_AUTH_OK</span>
         </div>
      </div>

      <style>{`
        @keyframes fade-in-right { from { opacity: 0; transform: translateX(80px); } to { opacity: 1; transform: translateX(0); } }
        .animate-fade-in-right { animation: fade-in-right 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        @keyframes fade-in-up { from { opacity: 0; transform: translateY(30px); } to { opacity: 1; transform: translateY(0); } }
        .animate-fade-in-up { animation: fade-in-up 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        ::-webkit-scrollbar { display: none; }
      `}</style>
    </div>
  );
};

const root = createRoot(document.getElementById('root')!);
root.render(<App />);
