import { useState } from "react";
import { UploadCloud, Database, Sparkles, ShieldCheck, AlertTriangle, FileSpreadsheet, Download, RefreshCw, CheckCircle2, Activity, Rows3, Columns3, BrainCircuit, ChevronRight } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";

const API = "http://localhost:8000/api";
function Stat({icon:Icon,label,value,sub}) { return <div className="stat"><div className="stat-icon"><Icon size={18}/></div><div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-sub">{sub}</div></div></div>; }

export default function App(){
  const [report,setReport]=useState(null), [busy,setBusy]=useState(false), [error,setError]=useState(""), [fileName,setFileName]=useState(""), [drag,setDrag]=useState(false);
  async function analyze(file){
    if(!file) return;
    setError(""); setBusy(true); setFileName(file.name);
    const form=new FormData(); form.append("file",file);
    try { const res=await fetch(`${API}/analyze`,{method:"POST",body:form}); const data=await res.json(); if(!res.ok) throw new Error(data.detail||"Analysis failed"); setReport(data); }
    catch(e){setError(e.message+" — make sure the backend is running.");}
    finally{setBusy(false);}
  }
  async function loadSample(){
    setBusy(true);setError("");
    try{const r=await fetch(`${API}/sample`);const d=await r.json();const blob=new Blob([[
      d.columns.join(","),...d.rows.map(row=>d.columns.map(c=>{const v=row[c];return v===null?"":String(v).includes(",")?`"${v}"`:v}).join(","))
    ].join("\\n")],{type:"text/csv"});await analyze(new File([blob],"customer_sample.csv",{type:"text/csv"}));}
    catch(e){setError("Could not load sample dataset. Is the backend running?");setBusy(false);}
  }
  function download(){window.location.href=`${API}/download-cleaned`;}
  const chartData=report?report.columns.filter(c=>c.missing>0).map(c=>({name:c.name.length>13?c.name.slice(0,12)+"…":c.name,missing:c.missing})):[];

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Sparkles size={20}/></div><div><b>DataLens</b><span>AI DATA STUDIO</span></div></div>
      <div className="nav-caption">WORKSPACE</div><div className="nav-item active"><Activity size={17}/> Data overview</div>
      <div className="nav-item"><Database size={17}/> Data quality</div><div className="nav-item"><BrainCircuit size={17}/> ML insights</div>
      <div className="side-bottom"><div className="secure"><ShieldCheck size={18}/><div><b>Private by design</b><small>Files stay on your machine</small></div></div><div className="version">DATALENS AI <span>v1.0.0</span></div></div>
    </aside>
    <main className="main">
      <header className="topbar"><div><div className="eyebrow">ANALYTICS WORKSPACE / OVERVIEW</div><h1>Data quality, <span>decoded.</span></h1><p>Profile datasets, detect anomalies, and prepare cleaner data with AI.</p></div><div className="top-status"><i/> LOCAL ENGINE ONLINE</div></header>
      <section className="upload-panel" onDragOver={e=>{e.preventDefault();setDrag(true)}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);analyze(e.dataTransfer.files[0])}}>
        <div className="upload-left"><div className="upload-icon"><UploadCloud size={25}/></div><div><h2>Bring your data into focus</h2><p>Upload a CSV dataset to run a full quality scan and ML anomaly detection.</p><div className="file-hints"><span><CheckCircle2 size={13}/> CSV format</span><span><CheckCircle2 size={13}/> Up to 10 MB</span><span><CheckCircle2 size={13}/> Processed locally</span></div></div></div>
        <div className="upload-actions"><label className={`upload-btn ${drag?"drag":""}`}><UploadCloud size={16}/> {busy?"Analyzing…":"Choose CSV"}<input type="file" accept=".csv,text/csv" disabled={busy} onChange={e=>analyze(e.target.files[0])}/></label><button className="sample-btn" onClick={loadSample} disabled={busy}><Sparkles size={15}/> Try sample data</button></div>
        {error&&<div className="error"><AlertTriangle size={15}/>{error}</div>}
        {busy&&<div className="progress"><span/></div>}
      </section>
      {report ? <>
        <div className="section-head"><div><div className="eyebrow">SCAN RESULTS</div><h2>{report.filename}</h2></div><div className="result-actions"><span className="scan-tag"><i/> ANALYSIS COMPLETE</span><button className="outline-btn" onClick={()=>setReport(null)}><RefreshCw size={14}/> New scan</button></div></div>
        <section className="metrics">
          <Stat icon={ShieldCheck} label="Data quality score" value={`${report.quality_score}/100`} sub={report.quality_score>=85?"Healthy dataset":report.quality_score>=65?"Needs attention":"Requires cleanup"}/>
          <Stat icon={Rows3} label="Total records" value={report.shape.rows.toLocaleString()} sub={`${report.cleaned_rows.toLocaleString()} after cleanup`}/>
          <Stat icon={Columns3} label="Data fields" value={report.shape.columns} sub={`${report.metrics.numeric_columns} numeric columns`}/>
          <Stat icon={AlertTriangle} label="Issues detected" value={report.metrics.missing_values+report.metrics.duplicate_rows+report.metrics.anomalies} sub={`${report.metrics.anomalies} ML anomalies`}/>
        </section>
        <section className="content-grid">
          <div className="panel quality-panel"><div className="panel-title"><div><h3>Quality breakdown</h3><p>Signals found during the dataset scan</p></div><ShieldCheck size={18}/></div>
            <div className="quality-list">
              {[["Missing values",report.metrics.missing_values,"#f5b84b"],["Duplicate rows",report.metrics.duplicate_rows,"#e58a65"],["ML anomalies",report.metrics.anomalies,"#ad91f5"]].map(([n,v,c])=><div className="quality-row" key={n}><div className="q-label"><span style={{background:c}}/>{n}</div><b>{v.toLocaleString()}</b><div className="bar"><i style={{width:`${Math.min(100,v/Math.max(report.shape.rows,1)*100)}%`,background:c}}/></div></div>)}
            </div>
            <div className="recommendations"><div className="rec-title"><Sparkles size={15}/> AI RECOMMENDATIONS</div>{report.recommendations.map((r,i)=><div className="rec-item" key={i}><ChevronRight size={15}/>{r}</div>)}</div>
          </div>
          <div className="panel"><div className="panel-title"><div><h3>Missing values by field</h3><p>Columns that may need attention</p></div><Activity size={18}/></div>
            {chartData.length?<div className="chart"><ResponsiveContainer width="100%" height="190"><BarChart data={chartData} margin={{top:10,right:8,left:-20,bottom:4}}><CartesianGrid strokeDasharray="3 3" stroke="#263047"/><XAxis dataKey="name" tick={{fill:"#8994aa",fontSize:11}} axisLine={false} tickLine={false}/><YAxis allowDecimals={false} tick={{fill:"#8994aa",fontSize:11}} axisLine={false} tickLine={false}/><Tooltip contentStyle={{background:"#151d2d",border:"1px solid #2b3850",borderRadius:10,color:"#fff"}}/><Bar dataKey="missing" fill="#8b7cf6" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer></div>:<div className="empty-chart"><CheckCircle2 size={25}/><b>No missing values</b><span>All fields are populated.</span></div>}
          </div>
        </section>
        <section className="panel table-panel"><div className="panel-title"><div><h3>Field explorer</h3><p>Column-level profiling and data types</p></div><span className="count-pill">{report.columns.length} FIELDS</span></div>
          <div className="table-wrap"><table><thead><tr><th>FIELD NAME</th><th>DATA TYPE</th><th>UNIQUE</th><th>MISSING</th><th>COMPLETENESS</th></tr></thead><tbody>{report.columns.map(c=><tr key={c.name}><td className="field-name"><FileSpreadsheet size={15}/>{c.name}</td><td><span className="type-pill">{c.dtype}</span></td><td>{c.unique.toLocaleString()}</td><td className={c.missing?"warn":""}>{c.missing}</td><td><div className="complete"><span><i style={{width:`${100-c.missing_pct}%`}}/></span>{100-c.missing_pct}%</div></td></tr>)}</tbody></table></div>
        </section>
        <section className="panel preview-panel"><div className="panel-title"><div><h3>Data preview</h3><p>First {report.preview.length} rows from your uploaded dataset</p></div><button className="download-btn" onClick={download}><Download size={15}/> Download cleaned CSV</button></div>
          <div className="table-wrap"><table><thead><tr>{report.columns.map(c=><th key={c.name}>{c.name}</th>)}</tr></thead><tbody>{report.preview.map((row,i)=><tr key={i}>{report.columns.map(c=><td key={c.name}>{row[c.name]===null?<span className="null">NULL</span>:String(row[c.name])}</td>)}</tr>)}</tbody></table></div>
        </section>
      </>:<section className="empty-state"><div className="empty-art"><div className="art-ring ring1"/><div className="art-ring ring2"/><div className="art-core"><Database size={30}/></div><div className="float-chip chip-a"><Activity size={15}/></div><div className="float-chip chip-b"><BrainCircuit size={15}/></div></div><h2>Your next dataset, understood.</h2><p>Upload a CSV or explore the sample dataset to see DataLens AI in action.</p><div className="feature-row"><span><ShieldCheck size={15}/> Quality scoring</span><span><BrainCircuit size={15}/> Anomaly detection</span><span><Download size={15}/> Cleaned export</span></div></section>}
      <footer>DataLens AI <span>•</span> Built for clearer, more reliable data <span className="footer-right">LOCAL-FIRST ANALYTICS</span></footer>
    </main>
  </div>
}
