import { useEffect, useState, type FormEvent, type CSSProperties } from "react";
import { authClient } from "./platform/neon-auth";
const p={"repo":"project-management-system","brand":"Waypoint","tag":"PROJECT DELIVERY","accent":"#a34b75","bg":"#f6f0f3","nav":["Portfolio","Projects","My work","Timeline","People","Reports"],"headline":"Make progress visible. Keep the next move clear.","metrics":[["Active projects","12","3 milestones this week"],["Tasks in motion","48","11 due this week"],["Delivery health","86%","Across active work"]],"records":[["WEB-24","Client portal refresh","Due 12 Jan","On track"],["OPS-11","Warehouse rollout","Due 16 Jan","At risk"],["BRD-08","Brand launch","Due 22 Jan","On track"]]} as const;
export default function App(){
 const {data:session,isPending}=authClient.useSession();
 const [workspaceLoading,setWorkspaceLoading]=useState(true);
 const [workspaces,setWorkspaces]=useState<{scope_id:string;workspace_name:string;role:string}[]>([]);
 const [selectedWorkspaceId,setSelectedWorkspaceId]=useState("");
 const [workspaceAccess,setWorkspaceAccess]=useState(false);
 const [workspaceMessage,setWorkspaceMessage]=useState("Checking your workspace access…");
 const [workspaceName,setWorkspaceName]=useState("");
 const [workspaceBusy,setWorkspaceBusy]=useState(false);
 const [overview,setOverview]=useState<{metrics:string[][];records:string[][];projects?:{id:string;code:string;name:string}[];assignableTasks?:{id:string;title:string;project_code:string}[];members?:{auth_user_id:string;role:string}[];milestones?:{id:string;project_id:string;name:string;due_date:string|null;project_code:string}[]}|null>(null);
 const [overviewStatus,setOverviewStatus]=useState<"loading"|"ready"|"error">("loading");
 const [createBusy,setCreateBusy]=useState(false);
 const [createMessage,setCreateMessage]=useState("");
 useEffect(()=>{
  let cancelled=false;
  async function checkWorkspace(){
   setWorkspaceLoading(true);setWorkspaceAccess(false);
   if(!session?.user){setWorkspaceLoading(false);setWorkspaceAccess(false);return;}
   try{
    const tokenResult=await authClient.token();
    const token=tokenResult.data?.token;
    if(!token)throw new Error("Could not verify your secure session. Please sign in again.");
    const result=await fetch("/api/me",{headers:{Authorization:"Bearer "+token,"x-workspace-id":selectedWorkspaceId}});
    const body=await result.json();
    if(!result.ok)throw new Error(body.error||"Workspace access is unavailable.");
    if(!cancelled){const available=Array.isArray(body.memberships)?body.memberships.filter((m:any)=>typeof m.scope_id==="string"&&typeof m.workspace_name==="string"):[];setWorkspaces(available);const saved=window.localStorage.getItem("active-workspace");const selected=available.find((m:any)=>m.scope_id===saved)?.scope_id??(available.length===1?available[0].scope_id:"");setSelectedWorkspaceId(selected);setWorkspaceAccess(Boolean(selected));setWorkspaceMessage(available.length>1&&!selected?"Select the workplace you want to open.":"Workspace access verified.");}
   }catch(error){
    if(!cancelled){setWorkspaceAccess(false);setWorkspaceMessage(error instanceof Error?error.message:"Unable to verify workspace access.");}
   }finally{if(!cancelled)setWorkspaceLoading(false);}
  }
  checkWorkspace();
  return ()=>{cancelled=true;};
 },[session?.user?.id]);
 useEffect(()=>{
  let cancelled=false;
  if(!session?.user||!workspaceAccess){setOverview(null);setOverviewStatus("loading");return;}
  setOverviewStatus("loading");
  async function loadOverview(){
   try{
    const tokenResult=await authClient.token();
    const token=tokenResult.data?.token;
    if(!token)throw new Error("Secure session unavailable.");
    const result=await fetch("/api/overview",{headers:{Authorization:"Bearer "+token,"x-workspace-id":selectedWorkspaceId}});
    const body=await result.json();
    if(!result.ok)throw new Error(body.error||"Live workspace data is unavailable.");
    if(!cancelled){setOverview({metrics:Array.isArray(body.metrics)?body.metrics:[],records:Array.isArray(body.records)?body.records:[],projects:Array.isArray(body.projects)?body.projects:[],assignableTasks:Array.isArray(body.assignableTasks)?body.assignableTasks:[],members:Array.isArray(body.members)?body.members:[],milestones:Array.isArray(body.milestones)?body.milestones:[]});setOverviewStatus("ready");}
   }catch{
    if(!cancelled){setOverview(null);setOverviewStatus("error");}
   }
  }
  loadOverview();
  return ()=>{cancelled=true;};
 },[workspaceAccess,selectedWorkspaceId,session?.user?.id]);
 function selectWorkspace(id:string){setSelectedWorkspaceId(id);if(id)window.localStorage.setItem("active-workspace",id);else window.localStorage.removeItem("active-workspace");setWorkspaceAccess(Boolean(id));setWorkspaceMessage(id?"Workspace access verified.":"Choose a workplace to continue.");}
 async function createRecord(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  const form=e.currentTarget;
  setCreateBusy(true);setCreateMessage("");
  try{
   const tokenResult=await authClient.token();
   const token=tokenResult.data?.token;
   if(!token)throw new Error("Your secure session has expired. Sign in again.");
   const payload:any=Object.fromEntries(new FormData(form).entries());
   const endpoint=payload.kind==="task"?"/api/create-task":payload.kind==="milestone"?"/api/create-milestone":"/api/create-record";
   const result=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token,"x-workspace-id":selectedWorkspaceId},body:JSON.stringify(payload)});
   const body=await result.json();
   if(!result.ok)throw new Error(body.error||"The record could not be saved.");
   form.reset();
   setCreateMessage("Saved successfully.");
   try{
    const freshToken=await authClient.token();
    const refreshed=await fetch("/api/overview",{headers:{Authorization:"Bearer "+freshToken.data?.token,"x-workspace-id":selectedWorkspaceId}});
    if(refreshed.ok){const data=await refreshed.json();setOverview({metrics:Array.isArray(data.metrics)?data.metrics:[],records:Array.isArray(data.records)?data.records:[],projects:Array.isArray(data.projects)?data.projects:[],assignableTasks:Array.isArray(data.assignableTasks)?data.assignableTasks:[],members:Array.isArray(data.members)?data.members:[],milestones:Array.isArray(data.milestones)?data.milestones:[]});setOverviewStatus("ready");}
   }catch{}
  }catch(error){setCreateMessage(error instanceof Error?error.message:"The record could not be saved.");}
  finally{setCreateBusy(false);}
 }
 async function assignTask(e:FormEvent<HTMLFormElement>){e.preventDefault();const form=e.currentTarget;setCreateBusy(true);setCreateMessage("");
  try{const t=await authClient.token();const token=t.data?.token;if(!token)throw new Error("Your secure session has expired. Sign in again.");const payload=Object.fromEntries(new FormData(form).entries());
   const result=await fetch("/api/assign-task",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token,"x-workspace-id":selectedWorkspaceId},body:JSON.stringify(payload)});const body=await result.json();if(!result.ok)throw new Error(body.error||"Task assignment failed.");
   setCreateMessage("Task assignment saved.");const fresh=await authClient.token();const refreshed=await fetch("/api/overview",{headers:{Authorization:"Bearer "+fresh.data?.token,"x-workspace-id":selectedWorkspaceId}});if(refreshed.ok){const data=await refreshed.json();setOverview({metrics:Array.isArray(data.metrics)?data.metrics:[],records:Array.isArray(data.records)?data.records:[],projects:Array.isArray(data.projects)?data.projects:[],assignableTasks:Array.isArray(data.assignableTasks)?data.assignableTasks:[],members:Array.isArray(data.members)?data.members:[]});}
  }catch(error){setCreateMessage(error instanceof Error?error.message:"Task assignment failed.");}finally{setCreateBusy(false);}
 }
 async function addTaskDependency(e:FormEvent<HTMLFormElement>){e.preventDefault();const form=e.currentTarget;setCreateBusy(true);setCreateMessage("");try{const t=await authClient.token();if(!t.data?.token)throw new Error("Your secure session has expired.");const payload=Object.fromEntries(new FormData(form).entries());const r=await fetch("/api/add-task-dependency",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+t.data.token,"x-workspace-id":selectedWorkspaceId},body:JSON.stringify(payload)});const b=await r.json();if(!r.ok)throw new Error(b.error||"Dependency could not be saved.");form.reset();setCreateMessage("Task dependency saved.");}catch(e){setCreateMessage(e instanceof Error?e.message:"Dependency could not be saved.");}finally{setCreateBusy(false);}}
 async function createWorkspace(e:FormEvent){
  e.preventDefault();setWorkspaceBusy(true);setWorkspaceMessage("");
  try{
   const tokenResult=await authClient.token();
   const token=tokenResult.data?.token;
   if(!token)throw new Error("Your session could not be verified. Please sign in again.");
   const result=await fetch("/api/create-workspace",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token,"x-workspace-id":selectedWorkspaceId},body:JSON.stringify({name:workspaceName})});
   const body=await result.json();
   if(!result.ok)throw new Error(body.error||"Workspace setup failed.");
   const refreshedToken=await authClient.token();const membershipResponse=await fetch("/api/me",{headers:{Authorization:"Bearer "+refreshedToken.data?.token}});const membershipBody=await membershipResponse.json();if(!membershipResponse.ok)throw new Error(membershipBody.error||"Workspace was created but membership could not be refreshed.");const available=Array.isArray(membershipBody.memberships)?membershipBody.memberships.filter((m:any)=>typeof m.scope_id==="string"&&typeof m.workspace_name==="string"):[];setWorkspaces(available);setSelectedWorkspaceId(available[0]?.scope_id??"");if(available[0]?.scope_id)window.localStorage.setItem("active-workspace",available[0].scope_id);setWorkspaceAccess(available.length>0);setWorkspaceMessage("Workspace created successfully.");
  }catch(error){setWorkspaceMessage(error instanceof Error?error.message:"Workspace setup failed.");}
  finally{setWorkspaceBusy(false);}
 }

 const [email,setEmail]=useState("");const [password,setPassword]=useState("");const [fullName,setFullName]=useState("");const [mode,setMode]=useState<"signin"|"signup">("signin");const [error,setError]=useState("");const [busy,setBusy]=useState(false);const [active,setActive]=useState<string>(p.nav[0]);
 async function signIn(e:FormEvent){
  e.preventDefault();setBusy(true);setError("");
  try{
   if(mode==="signup"){
    if(fullName.trim().length<2)throw new Error("Enter your full name.");
    const created=await authClient.signUp.email({email,password,name:fullName.trim()});
    if(created.error)throw new Error(created.error.message||"Account creation failed.");
   }
   const result=await authClient.signIn.email({email,password});
   if(result.error)throw new Error(result.error.message||"Sign-in failed. Check your details.");
  }catch(error){setError(error instanceof Error?error.message:"Unable to complete authentication.");}
  finally{setBusy(false);}
 }
 if(isPending||workspaceLoading)return <div className="auth-page">Checking secure workspace access…</div>;
 if(session?.user&&!workspaceAccess&&workspaces.length>1)return <div className="auth-page"><section className="login"><p className="eyebrow">WORKSPACE SELECTION</p><h1>Choose a workplace.</h1><p>Select the organisation you intend to work in. All protected requests will be limited to this selection.</p><label>Active workplace<select value={selectedWorkspaceId} onChange={e=>selectWorkspace(e.target.value)}><option value="">Choose a workplace…</option>{workspaces.map(w=><option key={w.scope_id} value={w.scope_id}>{w.workspace_name} · {w.role}</option>)}</select></label><button type="button" onClick={()=>authClient.signOut()}>Sign out</button></section></div>;
 if(session?.user&&!workspaceAccess)return <div className="auth-page"><section className="login"><div className="mark">!</div><small>ACCESS CONTROL</small><h1>Workspace access pending.</h1><p>{workspaceMessage}</p><p className="note">Create your first workspace below, or ask an administrator to invite you to an existing one.</p><form onSubmit={createWorkspace}><label>Workspace name<input value={workspaceName} onChange={e=>setWorkspaceName(e.target.value)} minLength={2} maxLength={100} required placeholder="e.g. Acacia Business" /></label><button type="submit" disabled={workspaceBusy}>{workspaceBusy?"Creating workspace…":"Create workspace"}</button></form><button type="button" onClick={()=>authClient.signOut()}>Sign out</button></section></div>;
 if(isPending)return <div className="auth-page">Opening secure workspace…</div>;
 if(!session?.user)return <div className="auth-page"><form className="login" onSubmit={signIn}><div className="mark">{p.brand[0]}</div><small>{p.tag}</small><h1>{mode==="signin"?"Welcome back.":"Create your account."}</h1><p>{mode==="signin"?"Sign in to your "+p.brand+" workspace.":"Create an account to set up your workspace."}</p>{mode==="signup"&&<label>Full name<input value={fullName} onChange={e=>setFullName(e.target.value)} minLength={2} required autoComplete="name"/></label>}<label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required/></label>{error&&<div className="error">{error}</div>}<button disabled={busy}>{busy?(mode==="signin"?"Signing in…":"Creating account…"):(mode==="signin"?"Sign in securely":"Create account")}</button><button type="button" className="quiet" onClick={()=>{setMode(mode==="signin"?"signup":"signin");setError("");}}>{mode==="signin"?"New here? Create an account":"Already registered? Sign in"}</button><small className="note">Workspace access is managed by your administrator.</small></form></div>;
 return <div className="layout" style={{"--accent":p.accent,"--paper":p.bg} as CSSProperties}><aside><div className="identity"><b className="mark">{p.brand[0]}</b><strong>{p.brand}</strong></div><small className="tag">{p.tag}</small><nav>{p.nav.map(n=><button className={active===n?"selected":""} onClick={()=>setActive(n)} key={n}>{n}</button>)}</nav><div className="workspace-switcher"><label htmlFor="active-workspace">ACTIVE WORKSPACE</label><select id="active-workspace" value={selectedWorkspaceId} onChange={e=>selectWorkspace(e.target.value)} aria-label="Select active workspace">{workspaces.map(w=><option key={w.scope_id} value={w.scope_id}>{w.workspace_name} · {w.role}</option>)}</select></div><div className="connection"><i/> Secure workspace</div></aside><main><header><div><small>{p.tag} / WORKSPACE</small><h1>{active}</h1></div><div className="account"><span>{session.user.name||session.user.email}</span><button className="out" onClick={()=>authClient.signOut()}>Sign out</button></div></header><section className="intro"><div><small>OPERATIONS SNAPSHOT</small><h2>{p.headline}</h2><p>Purpose-built tools for the work your team handles every day.</p></div><span className="date">01 JAN 2027 · DEVELOPMENT</span></section><section className="metrics">{(overview?.metrics??p.metrics.map(m=>[m[0],"—",overviewStatus==="error"?"Live data unavailable":"Loading live data…"] as string[])).map(m=><article key={m[0]}><label>{m[0]}</label><strong>{m[1]}</strong><small>{m[2]}</small></article>)}</section><section className="quick-create"><div><p className="eyebrow">WORKSPACE SETUP</p><h3>Create a project</h3></div><form onSubmit={createRecord}><label>Project name<input name="name" required minLength={2} maxLength={160}/></label><label>Project code<input name="code" required minLength={2} maxLength={30} placeholder="e.g. WEB-27"/></label><label>Start date<input name="start_date" type="date"/></label><label>Due date<input name="due_date" type="date"/></label><label>Description<input name="description" maxLength={1000}/></label><input type="hidden" name="status" value="planned"/><button type="submit" disabled={createBusy}>{createBusy?"Saving…":"Save record"}</button>{createMessage&&<p className="form-feedback" role="status">{createMessage}</p>}</form></section><section className="quick-create"><div><p className="eyebrow">PROJECT PLANNING</p><h3>Create a milestone</h3></div><form onSubmit={createRecord}><input type="hidden" name="kind" value="milestone"/><label>Project<select name="project_id" required defaultValue=""><option value="" disabled>Choose project</option>{(overview?.projects??[]).map(p=><option key={p.id} value={p.id}>{p.code} · {p.name}</option>)}</select></label><label>Milestone name<input name="name" required minLength={2} maxLength={160}/></label><label>Due date<input name="due_date" type="date"/></label><button type="submit" disabled={createBusy||!overview?.projects?.length}>Create milestone</button>{createMessage&&<p className="form-feedback" role="status">{createMessage}</p>}</form></section><section className="quick-create"><div><p className="eyebrow">DELIVERY</p><h3>Create a task</h3></div><form onSubmit={createRecord}><input type="hidden" name="kind" value="task"/><label>Project<select name="project_id" required defaultValue=""><option value="" disabled>Choose project</option>{(overview?.projects??[]).map(p=><option key={p.id} value={p.id}>{p.code} · {p.name}</option>)}</select></label><label>Task title<input name="title" required minLength={2} maxLength={200}/></label><label>Milestone<select name="milestone_id" defaultValue=""><option value="">No milestone</option>{(overview?.milestones??[]).map(m=><option key={m.id} value={m.id}>{m.project_code} · {m.name}</option>)}</select></label><label>Priority<select name="priority"><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option></select></label><label>Due date<input name="due_at" type="date"/></label><label>Description<input name="description" maxLength={1200}/></label><button type="submit" disabled={createBusy||!overview?.projects?.length}>{createBusy?"Saving…":"Create task"}</button>{createMessage&&<p className="form-feedback" role="status">{createMessage}</p>}</form></section><section className="quick-create"><div><p className="eyebrow">TEAM COORDINATION</p><h3>Assign a task</h3></div><form onSubmit={assignTask}><label>Task<select name="task_id" required defaultValue=""><option value="" disabled>Choose an open task</option>{(overview?.assignableTasks??[]).map(t=><option key={t.id} value={t.id}>{t.project_code} · {t.title}</option>)}</select></label><label>Team member<select name="assignee_user_id" required defaultValue=""><option value="" disabled>Choose a member</option>{(overview?.members??[]).map(m=><option key={m.auth_user_id} value={m.auth_user_id}>{m.auth_user_id} · {m.role}</option>)}</select></label><button type="submit" disabled={createBusy||!overview?.assignableTasks?.length||!overview?.members?.length}>{createBusy?"Saving…":"Assign task"}</button>{createMessage&&<p className="form-feedback" role="status">{createMessage}</p>}</form></section><section className="quick-create"><div><p className="eyebrow">TASK DEPENDENCIES</p><h3>Set a prerequisite</h3><p>Tasks cannot be marked done until their prerequisites are complete. Circular dependencies are rejected.</p></div><form onSubmit={addTaskDependency}><label>Task<select name="task_id" required defaultValue=""><option value="" disabled>Choose task</option>{(overview?.assignableTasks??[]).map(t=><option key={t.id} value={t.id}>{t.project_code} · {t.title}</option>)}</select></label><label>Depends on<select name="depends_on_task_id" required defaultValue=""><option value="" disabled>Choose prerequisite</option>{(overview?.assignableTasks??[]).map(t=><option key={t.id} value={t.id}>{t.project_code} · {t.title}</option>)}</select></label><button type="submit" disabled={createBusy||(overview?.assignableTasks?.length??0)<2}>Save dependency</button>{createMessage&&<p className="form-feedback" role="status">{createMessage}</p>}</form></section><section className="work"><div className="work-head"><div><small>WORK QUEUE</small><h3>Recent activity</h3></div><span>{overviewStatus==="ready"?"Live workspace data":overviewStatus==="error"?"Live data unavailable":"Loading live data…"}</span></div><div className="scroll"><table><thead><tr><th>REFERENCE</th><th>DETAIL</th><th>VALUE / CONTEXT</th><th>STATUS</th></tr></thead><tbody>{(overview?.records??[]).map((r,i)=><tr key={r[0]}>{r.map((v,j)=><td key={j}>{j===3?<em className={"s s"+i}>{v}</em>:v}</td>)}</tr>)}{(!overview||overview.records.length===0)&&<tr><td colSpan={4}>{overviewStatus==="error"?"Unable to load live records.":overviewStatus==="loading"?"Loading records…":"No records have been created yet."}</td></tr>}</tbody></table></div></section><footer>{p.brand} · Development workspace · Live workspace data</footer></main></div>
}
