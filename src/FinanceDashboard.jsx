import { useState, useMemo, useEffect, useRef, useCallback, useReducer } from "react";

// ─── PALETTE ──────────────────────────────────────────────────────────────────
const C = { cyan:"#00f5ff", green:"#00ff88", pink:"#ff2d78", gold:"#ffd700", purple:"#b44bff", blue:"#3d8bff", orange:"#ff7a2f" };

// ─── CATEGORIES ───────────────────────────────────────────────────────────────
const INCOME_CATS  = ["Salary","Freelance","Investments","Other Income"];
const EXPENSE_CATS = ["Food","Transport","Shopping","Entertainment","Health","Housing","Education"];
const ALL_CATS     = [...INCOME_CATS,...EXPENSE_CATS];
const CAT_META     = {
  Salary:{icon:"💼",color:C.cyan}, Freelance:{icon:"💻",color:C.green},
  Investments:{icon:"📈",color:C.gold}, "Other Income":{icon:"💵",color:"#a3e635"},
  Food:{icon:"🍔",color:C.orange}, Transport:{icon:"🚗",color:C.blue},
  Shopping:{icon:"🛍️",color:C.purple}, Entertainment:{icon:"🎮",color:C.pink},
  Health:{icon:"💊",color:"#00e5a0"}, Housing:{icon:"🏠",color:"#f472b6"},
  Education:{icon:"📚",color:"#fb923c"},
};
const DEFAULT_BUDGETS = { Food:600,Transport:300,Shopping:500,Entertainment:200,Health:250,Housing:1200,Education:150 };

// ─── SEED DATA ────────────────────────────────────────────────────────────────
function rnd(a,b){ return Math.random()*(b-a)+a; }
function generateSeed(){
  const txns=[]; let id=Date.now();
  const now=new Date();
  for(let d=89;d>=0;d--){
    const date=new Date(now); date.setDate(date.getDate()-d);
    const ds=date.toISOString().split("T")[0];
    const n=Math.floor(rnd(1,5));
    for(let i=0;i<n;i++){
      const inc=Math.random()<0.22;
      const cat=inc?INCOME_CATS[Math.floor(rnd(0,INCOME_CATS.length))]:EXPENSE_CATS[Math.floor(rnd(0,EXPENSE_CATS.length))];
      txns.push({ id:id++, date:ds, category:cat,
        desc:inc?`${cat} payment`:`${CAT_META[cat].icon} ${cat}`,
        amount:parseFloat((inc?rnd(500,4200):rnd(8,420)).toFixed(2)),
        type:inc?"income":"expense", note:"" });
    }
  }
  return txns.sort((a,b)=>b.date.localeCompare(a.date));
}



// ─── TOAST SYSTEM ─────────────────────────────────────────────────────────────
function useToast(){
  const [toasts,setToasts]=useState([]);
  const push=useCallback((msg,type="success")=>{
    const id=Date.now();
    setToasts(t=>[...t,{id,msg,type}]);
    setTimeout(()=>setToasts(t=>t.filter(x=>x.id!==id)),3200);
  },[]);
  return {toasts,push};
}
function Toasts({toasts}){
  const colors={success:C.green,error:C.pink,info:C.cyan,warning:C.gold};
  return(
    <div style={{position:"fixed",top:20,right:20,zIndex:9999,display:"flex",flexDirection:"column",gap:8}}>
      {toasts.map(t=>(
        <div key={t.id} style={{padding:"10px 16px",borderRadius:12,fontSize:13,fontWeight:500,
          background:"rgba(10,13,24,0.95)",border:`1px solid ${colors[t.type]||C.cyan}55`,
          color:"rgba(255,255,255,0.9)",backdropFilter:"blur(20px)",
          boxShadow:`0 0 20px ${colors[t.type]||C.cyan}22`,
          animation:"toastIn .3s cubic-bezier(0.22,1,0.36,1) both",
          display:"flex",alignItems:"center",gap:8,minWidth:220}}>
          <span style={{fontSize:16}}>{t.type==="success"?"✓":t.type==="error"?"✕":t.type==="warning"?"⚠":"ℹ"}</span>
          {t.msg}
        </div>
      ))}
    </div>
  );
}

// ─── MODAL WRAPPER ────────────────────────────────────────────────────────────
function Modal({title,onClose,children,width=480}){
  useEffect(()=>{ const h=(e)=>{ if(e.key==="Escape") onClose(); }; window.addEventListener("keydown",h); return ()=>window.removeEventListener("keydown",h); },[]);
  return(
    <div style={{position:"fixed",inset:0,zIndex:1000,display:"flex",alignItems:"center",justifyContent:"center",padding:16,background:"rgba(0,0,0,0.7)",backdropFilter:"blur(6px)"}}
      onClick={e=>{ if(e.target===e.currentTarget) onClose(); }}>
      <div style={{width:"100%",maxWidth:width,background:"rgba(10,13,26,0.97)",border:"1px solid rgba(0,245,255,0.15)",
        borderRadius:20,padding:24,animation:"modalIn .3s cubic-bezier(0.34,1.56,0.64,1) both",
        boxShadow:`0 0 60px rgba(0,245,255,0.08)`}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:20}}>
          <h2 style={{fontSize:16,fontWeight:700,color:"rgba(255,255,255,0.9)"}}>{title}</h2>
          <button onClick={onClose} style={{width:28,height:28,borderRadius:8,background:"rgba(255,255,255,0.06)",
            border:"1px solid rgba(255,255,255,0.1)",color:"rgba(255,255,255,0.5)",cursor:"pointer",fontSize:14}}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ─── FORM FIELD ───────────────────────────────────────────────────────────────
function Field({label,children}){
  return(
    <div style={{marginBottom:14}}>
      <label style={{display:"block",fontSize:10,textTransform:"uppercase",letterSpacing:"0.12em",color:"rgba(255,255,255,0.3)",marginBottom:6}}>{label}</label>
      {children}
    </div>
  );
}
const inputStyle={width:"100%",padding:"9px 12px",borderRadius:10,fontSize:13,background:"rgba(255,255,255,0.05)",
  border:"1px solid rgba(255,255,255,0.1)",color:"rgba(255,255,255,0.85)",outline:"none",boxSizing:"border-box"};

// ─── TRANSACTION FORM ─────────────────────────────────────────────────────────
function TxnForm({initial,onSave,onClose}){
  const isEdit=!!initial;
  const [form,setForm]=useState(initial||{
    date:new Date().toISOString().split("T")[0], category:"Food",
    desc:"", amount:"", type:"expense", note:""
  });
  const set=(k,v)=>setForm(f=>({...f,[k]:v}));

  const cats=form.type==="income"?INCOME_CATS:EXPENSE_CATS;
  useEffect(()=>{ if(!cats.includes(form.category)) set("category",cats[0]); },[form.type]);

  const valid=form.desc.trim()&&parseFloat(form.amount)>0&&form.date;

  return(
    <>
      <Field label="Type">
        <div style={{display:"flex",gap:6}}>
          {["expense","income"].map(t=>(
            <button key={t} onClick={()=>set("type",t)}
              style={{flex:1,padding:"8px 0",borderRadius:10,fontSize:12,fontWeight:600,cursor:"pointer",
                textTransform:"capitalize",transition:"all .18s",
                background:form.type===t?(t==="income"?`${C.green}22`:`${C.pink}22`):"rgba(255,255,255,0.04)",
                border:`1px solid ${form.type===t?(t==="income"?C.green:C.pink):"rgba(255,255,255,0.08)"}`,
                color:form.type===t?(t==="income"?C.green:C.pink):"rgba(255,255,255,0.4)"}}>
              {t==="income"?"↑ Income":"↓ Expense"}
            </button>
          ))}
        </div>
      </Field>

      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
        <Field label="Date">
          <input type="date" value={form.date} onChange={e=>set("date",e.target.value)} style={{...inputStyle,colorScheme:"dark"}}/>
        </Field>
        <Field label="Amount ($)">
          <input type="number" min="0.01" step="0.01" value={form.amount} onChange={e=>set("amount",e.target.value)}
            placeholder="0.00" style={inputStyle}/>
        </Field>
      </div>

      <Field label="Category">
        <select value={form.category} onChange={e=>set("category",e.target.value)} style={{...inputStyle,cursor:"pointer"}}>
          {cats.map(c=><option key={c} style={{background:"#0c0f1a"}}>{c}</option>)}
        </select>
      </Field>

      <Field label="Description">
        <input value={form.desc} onChange={e=>set("desc",e.target.value)} placeholder="What was this for?"
          style={inputStyle} maxLength={80}/>
      </Field>

      <Field label="Note (optional)">
        <input value={form.note} onChange={e=>set("note",e.target.value)} placeholder="Any extra details…"
          style={inputStyle} maxLength={120}/>
      </Field>

      <div style={{display:"flex",gap:10,marginTop:6}}>
        <button onClick={onClose} style={{flex:1,padding:"10px 0",borderRadius:12,fontSize:13,fontWeight:600,cursor:"pointer",
          background:"rgba(255,255,255,0.05)",border:"1px solid rgba(255,255,255,0.1)",color:"rgba(255,255,255,0.5)"}}>
          Cancel
        </button>
        <button onClick={()=>valid&&onSave({...form,amount:parseFloat(parseFloat(form.amount).toFixed(2))})} disabled={!valid}
          style={{flex:2,padding:"10px 0",borderRadius:12,fontSize:13,fontWeight:700,cursor:valid?"pointer":"not-allowed",
            background:valid?`linear-gradient(135deg,${C.cyan}cc,${C.blue}cc)`:"rgba(255,255,255,0.06)",
            border:"none",color:valid?"#fff":"rgba(255,255,255,0.25)",
            boxShadow:valid?`0 0 20px ${C.cyan}33`:"none",transition:"all .2s"}}>
          {isEdit?"Save Changes":"Add Transaction"}
        </button>
      </div>
    </>
  );
}

// ─── CONFIRM DIALOG ───────────────────────────────────────────────────────────
function Confirm({msg,onYes,onNo}){
  return(
    <Modal title="Confirm" onClose={onNo} width={360}>
      <p style={{fontSize:14,color:"rgba(255,255,255,0.6)",marginBottom:20,lineHeight:1.6}}>{msg}</p>
      <div style={{display:"flex",gap:10}}>
        <button onClick={onNo} style={{flex:1,padding:"9px 0",borderRadius:10,fontSize:13,cursor:"pointer",
          background:"rgba(255,255,255,0.05)",border:"1px solid rgba(255,255,255,0.1)",color:"rgba(255,255,255,0.5)"}}>Cancel</button>
        <button onClick={onYes} style={{flex:1,padding:"9px 0",borderRadius:10,fontSize:13,fontWeight:700,cursor:"pointer",
          background:`${C.pink}22`,border:`1px solid ${C.pink}55`,color:C.pink}}>Delete</button>
      </div>
    </Modal>
  );
}

// ─── PARTICLES ────────────────────────────────────────────────────────────────
function Particles(){
  const ref=useRef(null);
  useEffect(()=>{
    const c=ref.current; if(!c) return;
    const ctx=c.getContext("2d");
    let W=c.width=window.innerWidth, H=c.height=window.innerHeight;
    const cols=[C.cyan,C.green,C.purple,C.pink];
    const dots=Array.from({length:50},()=>({x:rnd(0,W),y:rnd(0,H),vx:rnd(-0.1,0.1),vy:rnd(-0.1,0.1),r:rnd(0.8,2),color:cols[Math.floor(rnd(0,4))],alpha:rnd(0.2,0.6)}));
    let raf;
    function draw(){
      ctx.clearRect(0,0,W,H);
      for(let i=0;i<dots.length;i++) for(let j=i+1;j<dots.length;j++){
        const dx=dots[i].x-dots[j].x,dy=dots[i].y-dots[j].y,d=Math.sqrt(dx*dx+dy*dy);
        if(d<100){ ctx.beginPath(); ctx.strokeStyle=`rgba(0,245,255,${0.04*(1-d/100)})`; ctx.lineWidth=0.4; ctx.moveTo(dots[i].x,dots[i].y); ctx.lineTo(dots[j].x,dots[j].y); ctx.stroke(); }
      }
      dots.forEach(d=>{ d.x+=d.vx; d.y+=d.vy; if(d.x<0||d.x>W) d.vx*=-1; if(d.y<0||d.y>H) d.vy*=-1;
        ctx.beginPath(); ctx.arc(d.x,d.y,d.r,0,Math.PI*2); ctx.fillStyle=d.color+Math.round(d.alpha*255).toString(16).padStart(2,"0"); ctx.fill(); });
      raf=requestAnimationFrame(draw);
    }
    draw();
    const resize=()=>{W=c.width=window.innerWidth;H=c.height=window.innerHeight;};
    window.addEventListener("resize",resize);
    return ()=>{cancelAnimationFrame(raf);window.removeEventListener("resize",resize);};
  },[]);
  return <canvas ref={ref} style={{position:"fixed",inset:0,pointerEvents:"none",zIndex:0}}/>;
}

// ─── MINI CHARTS ──────────────────────────────────────────────────────────────
function LineChart({points,color=C.cyan,height=130}){
  const [prog,setProg]=useState(0);
  const rafRef=useRef(null),startRef=useRef(null);
  useEffect(()=>{
    setProg(0);startRef.current=null;
    const dur=900;
    function go(ts){ if(!startRef.current) startRef.current=ts; const p=Math.min((ts-startRef.current)/dur,1); setProg(1-Math.pow(1-p,3)); if(p<1) rafRef.current=requestAnimationFrame(go); }
    rafRef.current=requestAnimationFrame(go);
    return ()=>cancelAnimationFrame(rafRef.current);
  },[points.slice(0,3).join(",")]);
  const vis=points.slice(0,Math.max(2,Math.floor(prog*(points.length-1)+1.5)));
  if(vis.length<2) return <div style={{height}}/>;
  const max=Math.max(...vis,1),min=Math.min(...vis),range=max-min||1;
  const W=100,H=height,pad=8,toY=v=>H-pad-((v-min)/range)*(H-pad*2);
  const pts=vis.map((v,i)=>({x:(i/(points.length-1))*W,y:toY(v)}));
  const path=pts.map((p,i)=>`${i===0?"M":"L"}${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");
  const area=`${path} L${pts[pts.length-1].x},${H} L0,${H} Z`;
  const gid=`lg${color.replace(/\W/g,"")}`;
  return(
    <div style={{height,position:"relative"}}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{position:"absolute",inset:0,width:"100%",height:"100%"}}>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity="0.3"/><stop offset="100%" stopColor={color} stopOpacity="0"/></linearGradient>
          <filter id={`gf${gid}`}><feGaussianBlur stdDeviation="1.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
        </defs>
        {[0.25,0.5,0.75].map(t=><line key={t} x1="0" y1={pad+(1-t)*(H-pad*2)} x2={W} y2={pad+(1-t)*(H-pad*2)} stroke="rgba(255,255,255,0.04)" strokeWidth="0.5"/>)}
        <path d={area} fill={`url(#${gid})`}/>
        <path d={path} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" filter={`url(#gf${gid})`}/>
        <circle cx={pts[pts.length-1].x} cy={pts[pts.length-1].y} r="3" fill={color} filter={`url(#gf${gid})`}/>
        <circle cx={pts[pts.length-1].x} cy={pts[pts.length-1].y} r="1.5" fill="#fff"/>
      </svg>
    </div>
  );
}
function SparkBars({data,color=C.cyan}){
  const [prog,setProg]=useState(0);
  useEffect(()=>{setProg(0);let s=null,r;function go(ts){if(!s)s=ts;const p=Math.min((ts-s)/700,1);setProg(1-Math.pow(1-p,2.5));if(p<1)r=requestAnimationFrame(go);}r=requestAnimationFrame(go);return()=>cancelAnimationFrame(r);},[]);
  const max=Math.max(...data,1);
  return(<div style={{display:"flex",alignItems:"flex-end",gap:2,height:56}}>{data.map((v,i)=><div key={i} style={{flex:1,borderRadius:3,minHeight:2,height:`${(v/max)*100*prog}%`,background:`linear-gradient(to top,${color},${color}55)`,boxShadow:`0 0 5px ${color}44`}}/>)}</div>);
}
function AnimDonut({data}){
  const [prog,setProg]=useState(0);
  useEffect(()=>{setProg(0);let s=null,r;function go(ts){if(!s)s=ts;const p=Math.min((ts-s)/800,1);setProg(1-Math.pow(1-p,3));if(p<1)r=requestAnimationFrame(go);}r=requestAnimationFrame(go);return()=>cancelAnimationFrame(r);},[data.map(d=>d.value).join(",")]);
  const total=data.reduce((s,d)=>s+d.value,0)||1;
  const r=36,cx=50,cy=50,circ=2*Math.PI*r;
  let off=0;
  const slices=data.map(d=>{const pct=(d.value/total)*prog;const s={...d,dashArr:`${pct*circ} ${circ}`,dashOff:-off*circ};off+=d.value/total;return s;});
  return(
    <svg viewBox="0 0 100 100" style={{width:"100%",maxWidth:160}}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth="10"/>
      {slices.map((s,i)=><circle key={i} cx={cx} cy={cy} r={r} fill="none" stroke={s.color} strokeWidth="10" strokeDasharray={s.dashArr} strokeDashoffset={s.dashOff} style={{transformOrigin:"50% 50%",transform:"rotate(-90deg)",filter:`drop-shadow(0 0 4px ${s.color}88)`}}/>)}
      <circle cx={cx} cy={cy} r={24} fill="rgba(5,7,15,0.9)"/>
      <text x={cx} y={cy-4} textAnchor="middle" fill="white" fontSize="8.5" fontWeight="700" fontFamily="'DM Mono',monospace">${(total/1000).toFixed(1)}k</text>
      <text x={cx} y={cy+7} textAnchor="middle" fill="rgba(255,255,255,0.3)" fontSize="5">SPENT</text>
    </svg>
  );
}

// ─── CARD ─────────────────────────────────────────────────────────────────────
function Card({children,glow,delay=0,style={},onClick}){
  return(
    <div onClick={onClick} style={{position:"relative",overflow:"hidden",borderRadius:16,
      background:"rgba(10,13,24,0.75)",border:"1px solid rgba(255,255,255,0.07)",
      backdropFilter:"blur(20px)",WebkitBackdropFilter:"blur(20px)",
      boxShadow:glow?`0 0 35px ${glow}1a,inset 0 1px 0 rgba(255,255,255,0.05)`:"inset 0 1px 0 rgba(255,255,255,0.04)",
      animation:`cardIn 0.5s cubic-bezier(0.22,1,0.36,1) ${delay}ms both`,
      cursor:onClick?"pointer":"default",...style}}>
      {glow&&<div style={{position:"absolute",inset:0,background:`radial-gradient(ellipse at 20% 0%,${glow}10 0%,transparent 55%)`,pointerEvents:"none"}}/>}
      {children}
    </div>
  );
}

// ─── GOALS TRACKER ────────────────────────────────────────────────────────────
function GoalsPage({goals,setGoals,transactions,toast}){
  const [modal,setModal]=useState(null); // null | "add" | {goal}
  const [confirm,setConfirm]=useState(null);
  const [form,setForm]=useState({name:"",target:"",deadline:"",color:C.cyan,icon:"🎯"});
  const icons=["🎯","🏠","✈️","🚗","💎","📱","🎓","🏖️","💪","📦"];
  const colors=[C.cyan,C.green,C.gold,C.purple,C.pink,C.blue,C.orange];

  const totalSaved=useMemo(()=>{
    const cutoff=new Date(); cutoff.setDate(cutoff.getDate()-90);
    const inc=transactions.filter(t=>t.type==="income"&&new Date(t.date)>=cutoff).reduce((s,t)=>s+t.amount,0);
    const exp=transactions.filter(t=>t.type==="expense"&&new Date(t.date)>=cutoff).reduce((s,t)=>s+t.amount,0);
    return Math.max(0,inc-exp);
  },[transactions]);

  function openAdd(){ setForm({name:"",target:"",deadline:"",color:C.cyan,icon:"🎯"}); setModal("add"); }
  function saveGoal(){
    if(!form.name.trim()||!parseFloat(form.target)) return;
    if(modal==="add"){
      const g={id:Date.now(),name:form.name.trim(),target:parseFloat(form.target),saved:0,deadline:form.deadline,color:form.color,icon:form.icon,created:new Date().toISOString().split("T")[0]};
      setGoals(gs=>[...gs,g]); toast("Goal created!","success");
    } else {
      setGoals(gs=>gs.map(g=>g.id===modal.id?{...g,...form,target:parseFloat(form.target)}:g));
      toast("Goal updated!","success");
    }
    setModal(null);
  }
  function addFunds(goal){
    const amt=parseFloat(prompt(`Add funds to "${goal.name}" (current: $${goal.saved.toFixed(2)}):`));
    if(isNaN(amt)||amt<=0) return;
    setGoals(gs=>gs.map(g=>g.id===goal.id?{...g,saved:Math.min(g.saved+amt,g.target)}:g));
    toast(`+$${amt.toFixed(2)} added to ${goal.name}`,"success");
  }
  function deleteGoal(id){ setGoals(gs=>gs.filter(g=>g.id!==id)); toast("Goal deleted","info"); setConfirm(null); }

  return(
    <div style={{padding:32,display:"flex",flexDirection:"column",gap:20}}>
      {/* Header */}
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
        <div>
          <p style={{fontSize:12,color:"rgba(255,255,255,0.3)",marginBottom:4}}>Available to allocate</p>
          <p style={{fontFamily:"'DM Mono',monospace",fontSize:28,fontWeight:900,color:C.cyan,textShadow:`0 0 20px ${C.cyan}66`}}>${totalSaved.toFixed(0)}</p>
        </div>
        <button onClick={openAdd}
          style={{display:"flex",alignItems:"center",gap:8,padding:"10px 18px",borderRadius:12,fontSize:13,fontWeight:700,
            background:`linear-gradient(135deg,${C.cyan}cc,${C.blue}cc)`,border:"none",color:"#fff",cursor:"pointer",
            boxShadow:`0 0 20px ${C.cyan}33`}}>
          + New Goal
        </button>
      </div>

      {goals.length===0&&(
        <Card style={{padding:60,textAlign:"center"}}>
          <p style={{fontSize:40,marginBottom:12}}>🎯</p>
          <p style={{color:"rgba(255,255,255,0.3)",fontSize:14}}>No goals yet. Create your first financial goal!</p>
        </Card>
      )}

      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(280px,1fr))",gap:16}}>
        {goals.map((g,i)=>{
          const pct=Math.min((g.saved/g.target)*100,100);
          const done=pct>=100;
          const daysLeft=g.deadline?Math.ceil((new Date(g.deadline)-new Date())/(86400000)):null;
          return(
            <Card key={g.id} glow={g.color} delay={i*60} style={{padding:20}}>
              <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",marginBottom:14}}>
                <div style={{display:"flex",alignItems:"center",gap:10}}>
                  <div style={{width:40,height:40,borderRadius:12,display:"flex",alignItems:"center",justifyContent:"center",
                    fontSize:20,background:`${g.color}18`,border:`1px solid ${g.color}30`}}>{g.icon}</div>
                  <div>
                    <p style={{fontSize:14,fontWeight:700,color:"rgba(255,255,255,0.9)"}}>{g.name}</p>
                    {daysLeft!==null&&<p style={{fontSize:11,marginTop:2,color:daysLeft<7?C.pink:"rgba(255,255,255,0.3)"}}>
                      {daysLeft>0?`${daysLeft}d left`:daysLeft===0?"Due today!":"Overdue"}
                    </p>}
                  </div>
                </div>
                <div style={{display:"flex",gap:4}}>
                  <button onClick={()=>{setForm({name:g.name,target:g.target,deadline:g.deadline||"",color:g.color,icon:g.icon});setModal(g);}}
                    style={{width:26,height:26,borderRadius:7,background:"rgba(255,255,255,0.05)",border:"1px solid rgba(255,255,255,0.1)",
                      color:"rgba(255,255,255,0.4)",cursor:"pointer",fontSize:12}}>✎</button>
                  <button onClick={()=>setConfirm(g.id)}
                    style={{width:26,height:26,borderRadius:7,background:`${C.pink}11`,border:`1px solid ${C.pink}33`,
                      color:C.pink,cursor:"pointer",fontSize:12}}>✕</button>
                </div>
              </div>

              <div style={{marginBottom:10}}>
                <div style={{display:"flex",justifyContent:"space-between",marginBottom:6}}>
                  <span style={{fontFamily:"'DM Mono',monospace",fontSize:20,fontWeight:900,color:g.color}}>${g.saved.toFixed(0)}</span>
                  <span style={{fontFamily:"'DM Mono',monospace",fontSize:13,color:"rgba(255,255,255,0.3)",alignSelf:"flex-end"}}>/ ${g.target.toLocaleString()}</span>
                </div>
                <div style={{height:8,borderRadius:99,background:"rgba(255,255,255,0.06)"}}>
                  <div style={{height:"100%",borderRadius:99,width:`${pct}%`,transition:"width .8s cubic-bezier(.22,1,.36,1)",
                    background:done?`linear-gradient(90deg,${C.gold},${C.green})`:`linear-gradient(90deg,${g.color},${g.color}88)`,
                    boxShadow:`0 0 8px ${done?C.gold:g.color}66`}}/>
                </div>
                <p style={{fontSize:11,marginTop:5,color:"rgba(255,255,255,0.3)",fontFamily:"'DM Mono',monospace"}}>{pct.toFixed(1)}% complete</p>
              </div>

              {done
                ?<div style={{textAlign:"center",padding:"8px 0",borderRadius:10,background:`${C.gold}18`,border:`1px solid ${C.gold}33`,
                  color:C.gold,fontSize:12,fontWeight:700}}>🏆 Goal Achieved!</div>
                :<button onClick={()=>addFunds(g)}
                  style={{width:"100%",padding:"8px 0",borderRadius:10,fontSize:12,fontWeight:700,cursor:"pointer",
                    background:`${g.color}18`,border:`1px solid ${g.color}33`,color:g.color,transition:"all .18s"}}>
                  + Add Funds
                </button>
              }
            </Card>
          );
        })}
      </div>

      {/* Add/Edit Modal */}
      {modal!==null&&(
        <Modal title={modal==="add"?"New Goal":"Edit Goal"} onClose={()=>setModal(null)}>
          <Field label="Goal Name">
            <input value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} placeholder="e.g. Emergency Fund"
              style={inputStyle} maxLength={40}/>
          </Field>
          <Field label="Icon">
            <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
              {icons.map(ic=>(
                <button key={ic} onClick={()=>setForm(f=>({...f,icon:ic}))}
                  style={{width:36,height:36,borderRadius:9,fontSize:18,cursor:"pointer",
                    background:form.icon===ic?"rgba(255,255,255,0.12)":"rgba(255,255,255,0.04)",
                    border:`1px solid ${form.icon===ic?"rgba(255,255,255,0.3)":"rgba(255,255,255,0.08)"}`}}>{ic}</button>
              ))}
            </div>
          </Field>
          <Field label="Color">
            <div style={{display:"flex",gap:6}}>
              {colors.map(co=>(
                <button key={co} onClick={()=>setForm(f=>({...f,color:co}))}
                  style={{width:28,height:28,borderRadius:"50%",cursor:"pointer",background:co,
                    border:`2px solid ${form.color===co?"white":"transparent"}`,
                    boxShadow:form.color===co?`0 0 8px ${co}`:"none"}}/>
              ))}
            </div>
          </Field>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
            <Field label="Target Amount ($)">
              <input type="number" min="1" value={form.target} onChange={e=>setForm(f=>({...f,target:e.target.value}))}
                placeholder="5000" style={inputStyle}/>
            </Field>
            <Field label="Deadline (optional)">
              <input type="date" value={form.deadline} onChange={e=>setForm(f=>({...f,deadline:e.target.value}))}
                style={{...inputStyle,colorScheme:"dark"}}/>
            </Field>
          </div>
          <div style={{display:"flex",gap:10,marginTop:6}}>
            <button onClick={()=>setModal(null)} style={{flex:1,padding:"10px 0",borderRadius:12,fontSize:13,cursor:"pointer",
              background:"rgba(255,255,255,0.05)",border:"1px solid rgba(255,255,255,0.1)",color:"rgba(255,255,255,0.4)"}}>Cancel</button>
            <button onClick={saveGoal} style={{flex:2,padding:"10px 0",borderRadius:12,fontSize:13,fontWeight:700,cursor:"pointer",
              background:`linear-gradient(135deg,${form.color}cc,${C.blue}cc)`,border:"none",color:"#fff",
              boxShadow:`0 0 20px ${form.color}33`}}>
              {modal==="add"?"Create Goal":"Save Changes"}
            </button>
          </div>
        </Modal>
      )}
      {confirm&&<Confirm msg="Delete this goal? This cannot be undone." onYes={()=>deleteGoal(confirm)} onNo={()=>setConfirm(null)}/>}
    </div>
  );
}

// ─── BUDGET PAGE ──────────────────────────────────────────────────────────────
function BudgetPage({budgets,setBudgets,transactions,dateRange,toast}){
  const days=dateRange==="7d"?7:dateRange==="30d"?30:90;
  const [editing,setEditing]=useState(null);
  const [editVal,setEditVal]=useState("");

  const cutoff=useMemo(()=>{ const d=new Date(); d.setDate(d.getDate()-days); return d; },[days]);
  const bSpent=useMemo(()=>{
    const s={};
    transactions.filter(t=>t.type==="expense"&&new Date(t.date)>=cutoff).forEach(t=>{ s[t.category]=(s[t.category]||0)+t.amount; });
    return s;
  },[transactions,days]);

  function startEdit(cat){ setEditing(cat); setEditVal(budgets[cat]||""); }
  function saveEdit(cat){
    const v=parseFloat(editVal);
    if(!isNaN(v)&&v>0){ setBudgets(b=>({...b,[cat]:v})); toast(`Budget updated for ${cat}`,"success"); }
    setEditing(null);
  }

  const [animW,setAnimW]=useState({});
  useEffect(()=>{
    const t=setTimeout(()=>{
      const w={};
      EXPENSE_CATS.forEach(cat=>{ w[cat]=Math.min(((bSpent[cat]||0)/(budgets[cat]||1))*100,100); });
      setAnimW(w);
    },100);
    return ()=>clearTimeout(t);
  },[bSpent,budgets]);

  const totalSpent=EXPENSE_CATS.reduce((s,c)=>s+(bSpent[c]||0),0);
  const totalBudget=EXPENSE_CATS.reduce((s,c)=>s+(budgets[c]||0),0);

  return(
    <div style={{padding:32,display:"flex",flexDirection:"column",gap:16}}>
      {/* Total */}
      <Card glow={C.cyan} style={{padding:20}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:12}}>
          <p style={{fontWeight:700,fontSize:15}}>Total Budget</p>
          <p style={{fontFamily:"'DM Mono',monospace",fontSize:13}}>
            <span style={{color:C.cyan}}>${totalSpent.toFixed(0)}</span>
            <span style={{color:"rgba(255,255,255,0.25)"}}> / ${totalBudget}</span>
          </p>
        </div>
        <div style={{height:10,borderRadius:99,background:"rgba(255,255,255,0.06)"}}>
          <div style={{height:"100%",borderRadius:99,transition:"width .8s ease",
            width:`${Math.min((totalSpent/totalBudget)*100,100)}%`,
            background:`linear-gradient(90deg,${C.cyan},${C.purple} 55%,${totalSpent/totalBudget>.9?C.pink:C.blue})`,
            boxShadow:`0 0 12px ${C.cyan}55`}}/>
        </div>
      </Card>

      <div style={{display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:14}}>
        {EXPENSE_CATS.map((cat,i)=>{
          const spent=bSpent[cat]||0, budget=budgets[cat]||DEFAULT_BUDGETS[cat]||300;
          const over=spent>budget, meta=CAT_META[cat];
          return(
            <Card key={cat} glow={over?C.pink:meta.color} delay={i*70} style={{padding:16}}>
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:10}}>
                <div style={{display:"flex",alignItems:"center",gap:8}}>
                  <span style={{fontSize:20}}>{meta.icon}</span>
                  <span style={{fontSize:14,fontWeight:600,color:"rgba(255,255,255,0.85)"}}>{cat}</span>
                </div>
                <div style={{display:"flex",alignItems:"center",gap:6}}>
                  <span style={{fontSize:11,fontWeight:700,padding:"2px 8px",borderRadius:99,
                    background:over?`${C.pink}18`:`${C.green}18`,color:over?C.pink:C.green,
                    border:`1px solid ${over?C.pink:C.green}33`}}>
                    {over?"Over!":"OK"}
                  </span>
                  <button onClick={()=>startEdit(cat)}
                    style={{width:24,height:24,borderRadius:7,background:"rgba(255,255,255,0.05)",
                      border:"1px solid rgba(255,255,255,0.1)",color:"rgba(255,255,255,0.4)",cursor:"pointer",fontSize:11}}>✎</button>
                </div>
              </div>

              {editing===cat?(
                <div style={{display:"flex",gap:6,marginBottom:8}}>
                  <input type="number" value={editVal} onChange={e=>setEditVal(e.target.value)}
                    onKeyDown={e=>{ if(e.key==="Enter") saveEdit(cat); if(e.key==="Escape") setEditing(null); }}
                    autoFocus style={{...inputStyle,flex:1,padding:"6px 10px"}}/>
                  <button onClick={()=>saveEdit(cat)}
                    style={{padding:"6px 12px",borderRadius:9,background:`${C.cyan}22`,border:`1px solid ${C.cyan}44`,
                      color:C.cyan,fontSize:12,fontWeight:700,cursor:"pointer"}}>✓</button>
                </div>
              ):(
                <div style={{height:8,borderRadius:99,background:"rgba(255,255,255,0.06)",marginBottom:6}}>
                  <div style={{height:"100%",borderRadius:99,transition:"width .8s cubic-bezier(.22,1,.36,1)",
                    width:`${animW[cat]||0}%`,
                    background:over?`linear-gradient(90deg,${C.pink},#ff6b9d)`:`linear-gradient(90deg,${meta.color},${meta.color}88)`,
                    boxShadow:`0 0 8px ${over?C.pink:meta.color}66`}}/>
                </div>
              )}

              <div style={{display:"flex",justifyContent:"space-between",fontSize:11,color:"rgba(255,255,255,0.28)",fontFamily:"'DM Mono',monospace"}}>
                <span>${spent.toFixed(0)} spent</span>
                <span style={{cursor:"pointer",color:"rgba(255,255,255,0.4)"}} onClick={()=>startEdit(cat)}>${budget} limit</span>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
const VIEWS=[{id:"Overview",sym:"⬡"},{id:"Transactions",sym:"⇌"},{id:"Budget",sym:"◎"},{id:"Goals",sym:"◈"},{id:"Analytics",sym:"∿"}];

export default function FinanceDashboard(){
  // ── State ──────────────────────────────────────────────────────────────────
  const [transactions, setTransactions] = useState(()=>generateSeed());
  const [budgets,      setBudgets      ] = useState(DEFAULT_BUDGETS);
  const [goals,        setGoals        ] = useState([]);
  const [view,         setView         ] = useState("Overview");
  const [search,       setSearch       ] = useState("");
  const [catF,         setCatF         ] = useState("All");
  const [typeF,        setTypeF        ] = useState("all");
  const [range,        setRange        ] = useState("90d");
  const [sort,         setSort         ] = useState("date");
  const [page,         setPage         ] = useState(1);
  const [modal,        setModal        ] = useState(null);  // null | "add" | txn(edit)
  const [confirm,      setConfirm      ] = useState(null);  // txn id to delete
  const {toasts,push:toast} = useToast();
  const PER=12;



  // ── Derived ────────────────────────────────────────────────────────────────
  const days=range==="7d"?7:range==="30d"?30:90;
  const cutoff=useMemo(()=>{ const d=new Date(); d.setDate(d.getDate()-days); return d; },[days]);

  const filtered=useMemo(()=>transactions
    .filter(t=>new Date(t.date)>=cutoff)
    .filter(t=>catF==="All"||t.category===catF)
    .filter(t=>typeF==="all"||t.type===typeF)
    .filter(t=>!search||t.desc.toLowerCase().includes(search.toLowerCase())||t.category.toLowerCase().includes(search.toLowerCase())||t.note?.toLowerCase().includes(search.toLowerCase()))
    .sort((a,b)=>sort==="date"?b.date.localeCompare(a.date):sort==="amount"?b.amount-a.amount:a.category.localeCompare(b.category))
  ,[transactions,search,catF,typeF,range,sort]);

  const inc  = useMemo(()=>filtered.filter(t=>t.type==="income").reduce((s,t)=>s+t.amount,0),[filtered]);
  const exp  = useMemo(()=>filtered.filter(t=>t.type==="expense").reduce((s,t)=>s+t.amount,0),[filtered]);
  const bal  = inc-exp;
  const sav  = inc>0?(bal/inc*100):0;

  const wkExp = useMemo(()=>{ const w=Array(10).fill(0); transactions.filter(t=>t.type==="expense").forEach(t=>{ const d=Math.floor((Date.now()-new Date(t.date))/86400000),wi=Math.floor(d/7); if(wi<10) w[9-wi]+=t.amount; }); return w; },[transactions]);
  const moInc = useMemo(()=>{ const m=Array(12).fill(0); transactions.filter(t=>t.type==="income").forEach(t=>{ m[new Date(t.date).getMonth()]+=t.amount; }); return m; },[transactions]);
  const dailyBal = useMemo(()=>{ const map={}; transactions.filter(t=>new Date(t.date)>=cutoff).forEach(t=>{ map[t.date]=(map[t.date]||0)+(t.type==="income"?t.amount:-t.amount); }); let run=0; return Object.keys(map).sort().map(d=>{ run+=map[d]; return run; }); },[transactions,range]);
  const donut = useMemo(()=>{ const bc={}; filtered.filter(t=>t.type==="expense").forEach(t=>{ bc[t.category]=(bc[t.category]||0)+t.amount; }); return Object.entries(bc).map(([k,v])=>({label:k,value:v,color:CAT_META[k].color})).sort((a,b)=>b.value-a.value).slice(0,7); },[filtered]);

  const paged   = filtered.slice((page-1)*PER,page*PER);
  const totPg   = Math.ceil(filtered.length/PER);
  useEffect(()=>setPage(1),[search,catF,typeF,range,sort]);

  // ── CRUD ───────────────────────────────────────────────────────────────────
  function addTxn(form){
    const t={...form,id:Date.now()};
    setTransactions(ts=>[t,...ts].sort((a,b)=>b.date.localeCompare(a.date)));
    toast("Transaction added ✓","success");
    setModal(null);
  }
  function editTxn(form){
    setTransactions(ts=>ts.map(t=>t.id===modal.id?{...t,...form}:t));
    toast("Transaction updated","success");
    setModal(null);
  }
  function deleteTxn(id){
    setTransactions(ts=>ts.filter(t=>t.id!==id));
    toast("Transaction deleted","info");
    setConfirm(null);
  }

  // ── CSV Export ─────────────────────────────────────────────────────────────
  function exportCSV(){
    const rows=[["ID","Date","Type","Category","Description","Amount","Note"],...filtered.map(t=>[t.id,t.date,t.type,t.category,`"${t.desc}"`,t.amount,`"${t.note||""}"`])];
    const csv=rows.map(r=>r.join(",")).join("\n");
    const a=document.createElement("a");
    a.href="data:text/csv;charset=utf-8,"+encodeURIComponent(csv);
    a.download=`finova_export_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    toast(`Exported ${filtered.length} transactions`,"success");
  }

  const fmt=n=>n>=1000?`$${(n/1000).toFixed(1)}k`:`$${n.toFixed(0)}`;
  const selStyle=(active,color=C.cyan)=>active
    ?{background:`${color}20`,color,border:`1px solid ${color}44`}
    :{background:"rgba(255,255,255,0.04)",color:"rgba(255,255,255,0.3)",border:"1px solid transparent"};

  return(
    <div style={{minHeight:"100vh",background:"#03050e",fontFamily:"'DM Sans',sans-serif",color:"rgba(255,255,255,0.85)",position:"relative"}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600;700&family=DM+Mono:wght@400;500;700&family=Orbitron:wght@700;900&display=swap');
        @keyframes cardIn  { from{opacity:0;transform:translateY(16px) scale(.97)} to{opacity:1;transform:none} }
        @keyframes rowIn   { from{opacity:0;transform:translateX(-8px)} to{opacity:1;transform:none} }
        @keyframes toastIn { from{opacity:0;transform:translateX(20px)} to{opacity:1;transform:none} }
        @keyframes modalIn { from{opacity:0;transform:scale(.93) translateY(8px)} to{opacity:1;transform:none} }
        @keyframes floatY  { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-5px)} }
        @keyframes pulseG  { 0%,100%{opacity:.5} 50%{opacity:1} }
        ::-webkit-scrollbar{width:4px} ::-webkit-scrollbar-thumb{background:rgba(0,245,255,0.18);border-radius:99px}
        input::placeholder,textarea::placeholder{color:rgba(255,255,255,0.2)}
        input:focus,select:focus{outline:none;border-color:rgba(0,245,255,0.4) !important}
        select option{background:#0c0f1a}
        button:active{transform:scale(.97)}
      `}</style>

      <Particles/>
      <Toasts toasts={toasts}/>

      {/* BG glows */}
      <div style={{position:"fixed",inset:0,pointerEvents:"none",zIndex:0}}>
        <div style={{position:"absolute",top:"-15%",left:"-5%",width:"45%",height:"45%",background:`radial-gradient(ellipse,${C.cyan}07 0%,transparent 65%)`}}/>
        <div style={{position:"absolute",bottom:"-15%",right:"-5%",width:"55%",height:"55%",background:`radial-gradient(ellipse,${C.purple}07 0%,transparent 65%)`}}/>
      </div>

      <div style={{position:"relative",zIndex:1,display:"flex",height:"100vh",overflow:"hidden"}}>

        {/* ── SIDEBAR ───────────────────────────────────── */}
        <aside style={{width:232,flexShrink:0,display:"flex",flexDirection:"column",padding:"22px 12px",gap:2,
          background:"rgba(5,8,18,0.88)",borderRight:"1px solid rgba(0,245,255,0.07)",backdropFilter:"blur(24px)"}}>
          <div style={{padding:"0 10px",marginBottom:24}}>
            <div style={{display:"flex",alignItems:"center",gap:10}}>
              <div style={{width:36,height:36,borderRadius:10,display:"flex",alignItems:"center",justifyContent:"center",
                background:`linear-gradient(135deg,${C.cyan}28,${C.purple}28)`,border:`1px solid ${C.cyan}40`,
                boxShadow:`0 0 18px ${C.cyan}28`,animation:"floatY 3s ease-in-out infinite",fontSize:18}}>₿</div>
              <div>
                <p style={{fontFamily:"'Orbitron',monospace",fontWeight:900,fontSize:14,
                  background:`linear-gradient(90deg,${C.cyan},${C.purple})`,WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent"}}>FINOVA</p>
                <p style={{fontSize:10,color:"rgba(255,255,255,0.22)",marginTop:1}}>Finance OS</p>
              </div>
            </div>
          </div>

          <div style={{flex:1,display:"flex",flexDirection:"column",gap:2}}>
            {VIEWS.map(v=>(
              <button key={v.id} onClick={()=>setView(v.id)}
                style={{display:"flex",alignItems:"center",gap:10,padding:"9px 10px",borderRadius:11,
                  border:`1px solid ${view===v.id?"rgba(0,245,255,0.22)":"transparent"}`,
                  background:view===v.id?"rgba(0,245,255,0.07)":"transparent",
                  color:view===v.id?C.cyan:"rgba(255,255,255,0.38)",fontSize:13,fontWeight:500,
                  cursor:"pointer",transition:"all .2s",textAlign:"left",width:"100%"}}>
                <span style={{fontSize:17,width:20,textAlign:"center",filter:view===v.id?`drop-shadow(0 0 5px ${C.cyan})`:"none"}}>{v.sym}</span>
                {v.id}
                {view===v.id&&<div style={{marginLeft:"auto",width:5,height:5,borderRadius:99,background:C.cyan,boxShadow:`0 0 6px ${C.cyan}`}}/>}
              </button>
            ))}
          </div>

          {/* Balance chip */}
          <div style={{margin:"8px 2px",padding:14,borderRadius:14,position:"relative",overflow:"hidden",
            background:`linear-gradient(135deg,rgba(0,245,255,0.07),rgba(180,75,255,0.07))`,border:`1px solid rgba(0,245,255,0.12)`}}>
            <p style={{fontSize:10,textTransform:"uppercase",letterSpacing:"0.13em",color:"rgba(255,255,255,0.28)",marginBottom:3}}>Net Balance</p>
            <p style={{fontFamily:"'DM Mono',monospace",fontWeight:900,fontSize:18,color:bal>=0?C.cyan:C.pink,textShadow:`0 0 14px ${bal>=0?C.cyan:C.pink}88`}}>
              {bal>=0?"+":""}{fmt(bal)}
            </p>
            <p style={{fontSize:10,marginTop:3,color:"rgba(255,255,255,0.2)"}}>last {days}d</p>
          </div>

          <div style={{display:"flex",alignItems:"center",gap:10,padding:"10px 10px",borderTop:"1px solid rgba(255,255,255,0.05)"}}>
            <div style={{width:30,height:30,borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",
              fontSize:11,fontWeight:700,background:`linear-gradient(135deg,${C.cyan},${C.blue})`,boxShadow:`0 0 10px ${C.cyan}44`}}>AK</div>
            <div style={{flex:1,minWidth:0}}>
              <p style={{fontSize:12,fontWeight:500}}>Alex Kim</p>
              <p style={{fontSize:10,color:"rgba(255,255,255,0.28)"}}>Pro Plan</p>
            </div>
          </div>
        </aside>

        {/* ── MAIN ──────────────────────────────────────── */}
        <main style={{flex:1,overflowY:"auto"}}>
          {/* Header */}
          <header style={{position:"sticky",top:0,zIndex:20,display:"flex",alignItems:"center",justifyContent:"space-between",
            padding:"12px 28px",background:"rgba(3,5,14,0.82)",borderBottom:"1px solid rgba(255,255,255,0.05)",backdropFilter:"blur(20px)"}}>
            <div>
              <h1 style={{fontFamily:"'Orbitron',monospace",fontSize:16,fontWeight:900,
                background:`linear-gradient(90deg,white 30%,${C.cyan})`,WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent"}}>{view.toUpperCase()}</h1>
              <p style={{fontSize:10,marginTop:2,color:"rgba(255,255,255,0.22)"}}>{new Date().toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric"})}</p>
            </div>
            <div style={{display:"flex",alignItems:"center",gap:8}}>
              <div style={{display:"flex",gap:2,padding:3,borderRadius:10,background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.06)"}}>
                {["7d","30d","90d"].map(r=>(
                  <button key={r} onClick={()=>setRange(r)}
                    style={{padding:"5px 11px",borderRadius:8,fontSize:11,fontWeight:700,fontFamily:"'DM Mono',monospace",cursor:"pointer",transition:"all .18s",...selStyle(range===r)}}>
                    {r}
                  </button>
                ))}
              </div>
              <button onClick={()=>setModal("add")}
                style={{display:"flex",alignItems:"center",gap:6,padding:"8px 14px",borderRadius:10,fontSize:12,fontWeight:700,cursor:"pointer",
                  background:`linear-gradient(135deg,${C.cyan}bb,${C.blue}bb)`,border:"none",color:"#fff",boxShadow:`0 0 16px ${C.cyan}33`}}>
                + Add Transaction
              </button>
            </div>
          </header>

          {/* ════ OVERVIEW ══════════════════════════════════ */}
          {view==="Overview"&&(
            <div key="ov" style={{padding:28,display:"flex",flexDirection:"column",gap:18}}>
              <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:14}}>
                {[
                  {label:"Income",    value:fmt(inc),  delta:12.4, chart:moInc.slice(-8), color:C.cyan,  icon:"💰"},
                  {label:"Expenses",  value:fmt(exp),  delta:-3.1, chart:wkExp,           color:C.pink,  icon:"💸"},
                  {label:"Saved",     value:`${sav.toFixed(1)}%`, delta:5.2,              color:C.green, icon:"🏦"},
                  {label:"Count",     value:filtered.length, sub:`${days}d window`,       color:C.gold,  icon:"⚡"},
                ].map((s,i)=>(
                  <Card key={s.label} glow={s.color} delay={i*70} style={{padding:18,display:"flex",flexDirection:"column",gap:10}}>
                    <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between"}}>
                      <div>
                        <p style={{fontSize:10,textTransform:"uppercase",letterSpacing:"0.13em",color:"rgba(255,255,255,0.3)",marginBottom:3}}>{s.label}</p>
                        <p style={{fontSize:26,fontWeight:900,fontFamily:"'DM Mono',monospace",color:s.color,lineHeight:1,textShadow:`0 0 18px ${s.color}55`}}>{s.value}</p>
                        {s.sub&&<p style={{fontSize:10,marginTop:3,color:"rgba(255,255,255,0.25)"}}>{s.sub}</p>}
                      </div>
                      <span style={{fontSize:20}}>{s.icon}</span>
                    </div>
                    {s.chart&&<SparkBars data={s.chart} color={s.color}/>}
                    {s.delta!=null&&<div style={{display:"flex",alignItems:"center",gap:5,fontSize:11,fontWeight:600,color:s.delta>=0?C.green:C.pink}}>
                      <span>{s.delta>=0?"▲":"▼"}</span>{Math.abs(s.delta).toFixed(1)}% vs last month
                    </div>}
                  </Card>
                ))}
              </div>

              <div style={{display:"grid",gridTemplateColumns:"3fr 2fr",gap:14}}>
                <Card glow={C.cyan} delay={300} style={{padding:18}}>
                  <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",marginBottom:14}}>
                    <div>
                      <p style={{fontSize:10,textTransform:"uppercase",letterSpacing:"0.13em",color:"rgba(255,255,255,0.3)",marginBottom:3}}>Balance Trend</p>
                      <p style={{fontSize:15,fontWeight:700}}>Running Total</p>
                    </div>
                    <div style={{display:"flex",alignItems:"center",gap:5,fontSize:11,color:C.green}}>
                      <div style={{width:6,height:6,borderRadius:"50%",background:C.green,boxShadow:`0 0 6px ${C.green}`,animation:"pulseG 2s infinite"}}/>Live
                    </div>
                  </div>
                  <LineChart points={dailyBal.length>1?dailyBal:[0,bal]} color={C.cyan} height={125}/>
                </Card>
                <Card glow={C.purple} delay={370} style={{padding:18}}>
                  <p style={{fontSize:10,textTransform:"uppercase",letterSpacing:"0.13em",color:"rgba(255,255,255,0.3)",marginBottom:14}}>Spend Breakdown</p>
                  <div style={{display:"flex",alignItems:"center",gap:10}}>
                    <AnimDonut data={donut}/>
                    <div style={{display:"flex",flexDirection:"column",gap:7,flex:1,minWidth:0}}>
                      {donut.slice(0,5).map(d=>(
                        <div key={d.label} style={{display:"flex",alignItems:"center",gap:5}}>
                          <div style={{width:5,height:5,borderRadius:"50%",flexShrink:0,background:d.color,boxShadow:`0 0 4px ${d.color}`}}/>
                          <span style={{fontSize:11,flex:1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",color:"rgba(255,255,255,0.45)"}}>{d.label}</span>
                          <span style={{fontSize:11,fontFamily:"'DM Mono',monospace",color:"rgba(255,255,255,0.65)"}}>{fmt(d.value)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </Card>
              </div>

              <Card glow={C.blue} delay={440}>
                <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"14px 18px",borderBottom:"1px solid rgba(255,255,255,0.04)"}}>
                  <p style={{fontWeight:600,fontSize:14}}>Recent Activity</p>
                  <button onClick={()=>setView("Transactions")} style={{fontSize:11,color:C.cyan,background:"none",border:"none",cursor:"pointer",fontWeight:600}}>View all →</button>
                </div>
                {transactions.slice(0,6).map((t,i)=><TxnRow key={t.id} t={t} idx={i} onEdit={()=>setModal(t)} onDelete={()=>setConfirm(t.id)}/>)}
              </Card>
            </div>
          )}

          {/* ════ TRANSACTIONS ════════════════════════════ */}
          {view==="Transactions"&&(
            <div key="tx" style={{padding:28,display:"flex",flexDirection:"column",gap:14}}>
              <Card glow={C.cyan} style={{padding:14}}>
                <div style={{display:"flex",flexWrap:"wrap",gap:8,alignItems:"center"}}>
                  <div style={{position:"relative",flex:1,minWidth:180}}>
                    <span style={{position:"absolute",left:10,top:"50%",transform:"translateY(-50%)",fontSize:13,color:"rgba(255,255,255,0.25)"}}>🔍</span>
                    <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search…"
                      style={{...inputStyle,paddingLeft:30}}/>
                  </div>
                  <div style={{display:"flex",gap:2,padding:3,borderRadius:9,background:"rgba(255,255,255,0.04)"}}>
                    {[["all","All"],[C.cyan,"income"],[C.pink,"expense"]].map(([clr,val])=>(
                      <button key={val} onClick={()=>setTypeF(val)}
                        style={{padding:"5px 10px",borderRadius:7,fontSize:11,fontWeight:700,cursor:"pointer",textTransform:"capitalize",transition:"all .18s",...selStyle(typeF===val,val==="income"?C.green:val==="expense"?C.pink:C.cyan)}}>
                        {val}
                      </button>
                    ))}
                  </div>
                  <select value={catF} onChange={e=>setCatF(e.target.value)} style={{...inputStyle,width:"auto",padding:"7px 10px",cursor:"pointer"}}>
                    {["All",...ALL_CATS].map(c=><option key={c}>{c}</option>)}
                  </select>
                  <select value={sort} onChange={e=>setSort(e.target.value)} style={{...inputStyle,width:"auto",padding:"7px 10px",cursor:"pointer"}}>
                    <option value="date">Date ↓</option>
                    <option value="amount">Amount ↓</option>
                    <option value="category">Category</option>
                  </select>
                  <button onClick={exportCSV}
                    style={{padding:"7px 14px",borderRadius:9,fontSize:11,fontWeight:700,cursor:"pointer",
                      background:`${C.green}18`,border:`1px solid ${C.green}33`,color:C.green,whiteSpace:"nowrap"}}>
                    ↓ CSV
                  </button>
                </div>
              </Card>

              <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:10}}>
                {[{l:"Filtered Income",v:fmt(filtered.filter(t=>t.type==="income").reduce((s,t)=>s+t.amount,0)),c:C.green},
                  {l:"Filtered Expenses",v:fmt(filtered.filter(t=>t.type==="expense").reduce((s,t)=>s+t.amount,0)),c:C.pink},
                  {l:"Results",v:filtered.length,c:C.cyan}].map(({l,v,c})=>(
                  <Card key={l} glow={c} style={{padding:"10px 14px"}}>
                    <p style={{fontSize:10,color:"rgba(255,255,255,0.28)",marginBottom:3}}>{l}</p>
                    <p style={{fontSize:20,fontWeight:900,fontFamily:"'DM Mono',monospace",color:c}}>{v}</p>
                  </Card>
                ))}
              </div>

              <Card glow={C.blue}>
                {paged.length===0&&<div style={{textAlign:"center",padding:50,color:"rgba(255,255,255,0.2)",fontSize:13}}>No results</div>}
                {paged.map((t,i)=><TxnRow key={t.id} t={t} idx={i} onEdit={()=>setModal(t)} onDelete={()=>setConfirm(t.id)}/>)}
              </Card>

              {totPg>1&&(
                <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
                  <p style={{fontSize:11,fontFamily:"'DM Mono',monospace",color:"rgba(255,255,255,0.22)"}}>{(page-1)*PER+1}–{Math.min(page*PER,filtered.length)} of {filtered.length}</p>
                  <div style={{display:"flex",gap:5}}>
                    {["←","→"].map((s,i)=>{ const dis=i===0?page===1:page===totPg; return(
                      <button key={s} onClick={()=>setPage(p=>i===0?Math.max(1,p-1):Math.min(totPg,p+1))} disabled={dis}
                        style={{padding:"5px 10px",borderRadius:8,fontSize:12,fontFamily:"'DM Mono',monospace",cursor:dis?"not-allowed":"pointer",
                          background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.07)",
                          color:dis?"rgba(255,255,255,0.15)":"rgba(255,255,255,0.55)"}}>{s}</button>
                    );})}
                    {Array.from({length:Math.min(5,totPg)},(_,i)=>{ const p=Math.max(1,Math.min(page-2,totPg-4))+i; return(
                      <button key={p} onClick={()=>setPage(p)}
                        style={{width:30,height:30,borderRadius:8,fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"'DM Mono',monospace",transition:"all .15s",
                          ...(p===page?{background:`${C.cyan}22`,color:C.cyan,border:`1px solid ${C.cyan}44`}:{background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.07)",color:"rgba(255,255,255,0.38)"})}}>
                        {p}
                      </button>
                    );})}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ════ BUDGET ══════════════════════════════════ */}
          {view==="Budget"&&<BudgetPage budgets={budgets} setBudgets={setBudgets} transactions={transactions} dateRange={range} toast={toast}/>}

          {/* ════ GOALS ═══════════════════════════════════ */}
          {view==="Goals"&&<GoalsPage goals={goals} setGoals={setGoals} transactions={transactions} toast={toast}/>}

          {/* ════ ANALYTICS ═══════════════════════════════ */}
          {view==="Analytics"&&(
            <div key="an" style={{padding:28,display:"flex",flexDirection:"column",gap:14}}>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
                <Card glow={C.green} delay={0} style={{padding:18}}>
                  <p style={{fontSize:10,textTransform:"uppercase",letterSpacing:"0.13em",color:"rgba(255,255,255,0.28)",marginBottom:3}}>Income Trend</p>
                  <p style={{fontFamily:"'DM Mono',monospace",fontSize:28,fontWeight:900,color:C.green,marginBottom:12,textShadow:`0 0 16px ${C.green}66`}}>{fmt(inc)}</p>
                  <LineChart points={moInc.map(v=>v||50)} color={C.green} height={90}/>
                </Card>
                <Card glow={C.pink} delay={70} style={{padding:18}}>
                  <p style={{fontSize:10,textTransform:"uppercase",letterSpacing:"0.13em",color:"rgba(255,255,255,0.28)",marginBottom:3}}>Expense Trend</p>
                  <p style={{fontFamily:"'DM Mono',monospace",fontSize:28,fontWeight:900,color:C.pink,marginBottom:12,textShadow:`0 0 16px ${C.pink}66`}}>{fmt(exp)}</p>
                  <SparkBars data={wkExp} color={C.pink}/>
                </Card>
                <Card glow={C.purple} delay={140} style={{padding:20,gridColumn:"span 2"}}>
                  <p style={{fontWeight:600,fontSize:14,marginBottom:16}}>Spend by Category</p>
                  <div style={{display:"flex",flexDirection:"column",gap:12}}>
                    {donut.map((d,i)=>{ const pct=(d.value/exp)*100; return(
                      <div key={d.label} style={{display:"flex",alignItems:"center",gap:12,animation:`rowIn .35s ease ${i*50}ms both`}}>
                        <span style={{fontSize:15,width:20}}>{CAT_META[d.label].icon}</span>
                        <span style={{fontSize:12,width:110,flexShrink:0,color:"rgba(255,255,255,0.5)"}}>{d.label}</span>
                        <div style={{flex:1,height:7,borderRadius:99,background:"rgba(255,255,255,0.06)"}}>
                          <div style={{height:"100%",borderRadius:99,width:`${pct}%`,
                            background:`linear-gradient(90deg,${d.color},${d.color}88)`,
                            boxShadow:`0 0 5px ${d.color}66`,transition:"width .8s cubic-bezier(.22,1,.36,1)"}}/>
                        </div>
                        <span style={{fontFamily:"'DM Mono',monospace",fontSize:11,width:52,textAlign:"right",color:"rgba(255,255,255,0.45)"}}>{fmt(d.value)}</span>
                        <span style={{fontFamily:"'DM Mono',monospace",fontSize:11,width:40,textAlign:"right",color:d.color}}>{pct.toFixed(1)}%</span>
                      </div>
                    );})}
                  </div>
                </Card>
                <Card glow={sav>20?C.cyan:sav>0?C.gold:C.pink} delay={280} style={{padding:22,gridColumn:"span 2"}}>
                  <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
                    <div>
                      <p style={{fontSize:10,textTransform:"uppercase",letterSpacing:"0.13em",color:"rgba(255,255,255,0.28)",marginBottom:6}}>Savings Health</p>
                      <p style={{fontFamily:"'DM Mono',monospace",fontSize:48,fontWeight:900,lineHeight:1,
                        color:sav>20?C.cyan:sav>0?C.gold:C.pink,textShadow:`0 0 28px ${sav>20?C.cyan:sav>0?C.gold:C.pink}`}}>
                        {sav.toFixed(1)}<span style={{fontSize:22}}>%</span>
                      </p>
                      <p style={{marginTop:8,fontSize:13,color:"rgba(255,255,255,0.4)"}}>
                        {sav>20?"🚀 Excellent!":sav>10?"📈 Good momentum":sav>0?"⚠️ Low rate":"🔴 In deficit"}
                      </p>
                    </div>
                    <div style={{textAlign:"right"}}>
                      <p style={{fontSize:11,color:"rgba(255,255,255,0.28)",marginBottom:5}}>Net Saved</p>
                      <p style={{fontFamily:"'DM Mono',monospace",fontSize:24,fontWeight:900,color:bal>=0?C.green:C.pink,textShadow:`0 0 12px ${bal>=0?C.green:C.pink}88`}}>
                        {bal>=0?"+":""}{fmt(bal)}
                      </p>
                      <p style={{fontSize:10,marginTop:3,color:"rgba(255,255,255,0.22)"}}>last {days} days</p>
                    </div>
                  </div>
                </Card>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ── MODALS ──────────────────────────────────────── */}
      {modal&&(
        <Modal title={modal==="add"?"Add Transaction":"Edit Transaction"} onClose={()=>setModal(null)}>
          <TxnForm
            initial={modal==="add"?null:{...modal,amount:String(modal.amount)}}
            onSave={modal==="add"?addTxn:editTxn}
            onClose={()=>setModal(null)}
          />
        </Modal>
      )}
      {confirm&&<Confirm msg="Delete this transaction?" onYes={()=>deleteTxn(confirm)} onNo={()=>setConfirm(null)}/>}
    </div>
  );
}

// ─── TXN ROW with actions ─────────────────────────────────────────────────────
function TxnRow({t,idx=0,onEdit,onDelete}){
  const meta=CAT_META[t.category]||{icon:"•",color:C.cyan};
  const [hov,setHov]=useState(false);
  return(
    <div onMouseEnter={()=>setHov(true)} onMouseLeave={()=>setHov(false)}
      style={{display:"flex",alignItems:"center",gap:14,padding:"12px 18px",borderRadius:10,
        transition:"background .15s",background:hov?"rgba(255,255,255,0.025)":"transparent",
        animation:`rowIn 0.3s ease ${idx*25}ms both`}}>
      <div style={{width:38,height:38,borderRadius:11,display:"flex",alignItems:"center",justifyContent:"center",
        fontSize:17,flexShrink:0,background:`${meta.color}18`,border:`1px solid ${meta.color}28`,
        boxShadow:`0 0 10px ${meta.color}18`,transition:"transform .2s",transform:hov?"scale(1.08)":"scale(1)"}}>
        {meta.icon}
      </div>
      <div style={{flex:1,minWidth:0}}>
        <p style={{fontSize:13,fontWeight:500,color:"rgba(255,255,255,0.82)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{t.desc}</p>
        <p style={{fontSize:10,marginTop:2,color:"rgba(255,255,255,0.22)"}}>{t.date} · {t.category}{t.note?` · ${t.note}`:""}</p>
      </div>
      <div style={{display:"flex",alignItems:"center",gap:8}}>
        <div style={{textAlign:"right"}}>
          <p style={{fontSize:13,fontWeight:700,fontFamily:"'DM Mono',monospace",color:t.type==="income"?C.green:"rgba(255,255,255,0.7)"}}>
            {t.type==="income"?"+":"−"}${t.amount.toFixed(2)}
          </p>
          <p style={{fontSize:10,color:t.type==="income"?`${C.green}88`:`${C.pink}88`}}>{t.type}</p>
        </div>
        {onEdit&&(
          <div style={{display:"flex",gap:4,opacity:hov?1:0,transition:"opacity .18s"}}>
            <button onClick={onEdit}
              style={{width:26,height:26,borderRadius:7,background:"rgba(255,255,255,0.06)",border:"1px solid rgba(255,255,255,0.1)",
                color:"rgba(255,255,255,0.5)",cursor:"pointer",fontSize:11}}>✎</button>
            <button onClick={onDelete}
              style={{width:26,height:26,borderRadius:7,background:`${C.pink}11`,border:`1px solid ${C.pink}30`,
                color:C.pink,cursor:"pointer",fontSize:11}}>✕</button>
          </div>
        )}
      </div>
    </div>
  );
}
