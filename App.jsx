import { useState, useEffect, useMemo } from "react";

const C = {
  bg: "#F5F6F3", surface: "#FFFFFF", surfaceAlt: "#EDEEE9",
  ink: "#141414", inkSub: "#5C5F58", inkMute: "#9EA199",
  green: "#1E6B45", greenMid: "#3A9668", greenPale: "#D4EDE0",
  red: "#C0392B", redPale: "#FCEAE8",
  amber: "#B45309", amberPale: "#FEF3C7",
  border: "#E2E3DE", borderDark: "#C8C9C4",
};

const PLATFORMS   = ["배달의민족","쿠팡이츠","요기요","땡겨요","네이버","키오스크"];
const PURCHASE_CATS = ["야채","우삼겹","본사-식품","본사-비품","네이버쇼핑","쿠팡","기타거래처","기타물품"];
const FIXED_CATS  = ["월세+관리비","가스비","전기세","배달대행사예치금","본사로열티","CCTV+통신비","키오스크이용료","기타고정비"];
const TABS        = ["재고·발주","매출입력","발주입력","고정비","진단"];
const UNITS       = ["kg","g","개","봉","박스","팩","L","ml"];

const DEFAULT_ITEMS = [
  {id:1,name:"로메인 상추",unit:"kg",stock:0,minStock:3,dailyUse:2},
  {id:2,name:"닭가슴살",unit:"kg",stock:0,minStock:5,dailyUse:3},
  {id:3,name:"토마토",unit:"kg",stock:0,minStock:3,dailyUse:1.5},
  {id:4,name:"드레싱(시저)",unit:"개",stock:0,minStock:6,dailyUse:4},
  {id:5,name:"크루통",unit:"봉",stock:0,minStock:5,dailyUse:3},
];

const todayStr = () => new Date().toISOString().slice(0,10);
const wd  = (d) => ["일","월","화","수","목","금","토"][new Date(d+"T00:00:00").getDay()];
const fmt = (n) => Math.round(Number(n)||0).toLocaleString("ko-KR");
const fmtW= (n) => fmt(n)+"원";
const pct = (a,b) => b ? ((a/b)*100).toFixed(1)+"%" : "—";
const num = (v) => parseFloat(v)||0;

const weekOf = (d) => {
  const dt=new Date(d+"T00:00:00"), day=dt.getDay();
  const mon=new Date(dt); mon.setDate(dt.getDate()-((day+6)%7));
  return mon.toISOString().slice(0,10);
};

const LS = {
  get:(k,d)=>{try{const v=localStorage.getItem(k);return v?JSON.parse(v):d;}catch{return d;}},
  set:(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch{}},
};

async function callClaude(system,user){
  const r=await fetch("https://api.anthropic.com/v1/messages",{
    method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({model:"claude-sonnet-4-6",max_tokens:1500,system,messages:[{role:"user",content:user}]})
  });
  const d=await r.json();
  return d.content?.[0]?.text||"오류가 발생했습니다.";
}

// ══════════════════════════════════════════════════════════════
// 발주 알림 팝업
// ══════════════════════════════════════════════════════════════
function OrderAlertModal({ items, onClose, onGoStock }) {
  const urgent = items.filter(it => {
    const days = it.stock / (it.dailyUse || 1);
    return days <= 1;
  });
  const warn = items.filter(it => {
    const days = it.stock / (it.dailyUse || 1);
    return days > 1 && days <= 2;
  });

  return (
    <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.55)",zIndex:200,display:"flex",alignItems:"flex-end",justifyContent:"center"}}>
      <div style={{background:C.surface,borderRadius:"20px 20px 0 0",padding:"24px 20px 40px",width:"100%",maxWidth:480,boxSizing:"border-box"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
          <div>
            <div style={{fontSize:11,fontWeight:700,color:C.inkMute,letterSpacing:1,marginBottom:2}}>오늘의 발주 알림</div>
            <div style={{fontSize:20,fontWeight:900}}>발주가 필요한 품목이 있어요</div>
          </div>
          <button onClick={onClose} style={{background:"none",border:"none",fontSize:22,cursor:"pointer",color:C.inkMute}}>×</button>
        </div>

        {urgent.length > 0 && (
          <div style={{marginBottom:12}}>
            <div style={{fontSize:12,fontWeight:800,color:C.red,marginBottom:6}}>🔴 긴급 (오늘 소진 예상)</div>
            {urgent.map(it=>(
              <div key={it.id} style={{display:"flex",justifyContent:"space-between",
                background:C.redPale,borderRadius:8,padding:"9px 12px",marginBottom:6}}>
                <span style={{fontWeight:700,fontSize:14}}>{it.name}</span>
                <span style={{fontSize:13,color:C.red,fontWeight:700}}>
                  현재 {it.stock}{it.unit} · 최소 {it.minStock}{it.unit}
                </span>
              </div>
            ))}
          </div>
        )}

        {warn.length > 0 && (
          <div style={{marginBottom:16}}>
            <div style={{fontSize:12,fontWeight:800,color:C.amber,marginBottom:6}}>🟡 주의 (1~2일 내 부족)</div>
            {warn.map(it=>(
              <div key={it.id} style={{display:"flex",justifyContent:"space-between",
                background:C.amberPale,borderRadius:8,padding:"9px 12px",marginBottom:6}}>
                <span style={{fontWeight:700,fontSize:14}}>{it.name}</span>
                <span style={{fontSize:13,color:C.amber,fontWeight:700}}>
                  현재 {it.stock}{it.unit} · 최소 {it.minStock}{it.unit}
                </span>
              </div>
            ))}
          </div>
        )}

        <div style={{display:"flex",gap:8}}>
          <button onClick={onGoStock} style={{flex:1,padding:"13px 0",borderRadius:12,border:"none",
            background:C.green,color:"#fff",fontWeight:800,fontSize:15,cursor:"pointer"}}>
            재고 탭으로 이동
          </button>
          <button onClick={onClose} style={{flex:1,padding:"13px 0",borderRadius:12,
            border:`1.5px solid ${C.borderDark}`,background:"transparent",
            fontWeight:700,fontSize:15,cursor:"pointer",color:C.inkSub}}>
            나중에
          </button>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// 재고·발주 탭
// ══════════════════════════════════════════════════════════════
function StockTab({ items, setItems }) {
  const [drafts, setDrafts]   = useState({});
  const [showAdd, setShowAdd] = useState(false);
  const [editItem, setEditItem]= useState(null);
  const [orderText, setOrderText]= useState("");
  const [loading, setLoading] = useState(false);
  const [newItem, setNewItem] = useState({name:"",unit:"kg",stock:0,minStock:0,dailyUse:0});

  const statusOf = (it) => {
    if (it.stock <= 0) return "danger";
    const days = it.stock / (it.dailyUse || 1);
    if (days <= 1) return "danger";
    if (days <= 2) return "warn";
    return "ok";
  };
  const sColor = {danger:C.red, warn:C.amber, ok:C.greenMid};
  const sBg    = {danger:C.redPale, warn:C.amberPale, ok:C.greenPale};
  const sLabel = {danger:"긴급", warn:"주의", ok:"정상"};

  const needOrder = items.filter(it => statusOf(it) !== "ok");

  const applyDraft = (id) => {
    const v = parseFloat(drafts[id]);
    if (isNaN(v)) return;
    setItems(p => p.map(it => it.id===id ? {...it, stock:v} : it));
    setDrafts(p => { const n={...p}; delete n[id]; return n; });
  };

  const generateOrder = async () => {
    if (!needOrder.length) { setOrderText("✅ 현재 발주가 필요한 품목이 없습니다."); return; }
    setLoading(true);
    const list = needOrder.map(it=>{
      const qty = Math.ceil(it.dailyUse*5 - it.stock);
      return `- ${it.name}: ${qty > 0 ? qty : it.dailyUse*3}${it.unit}`;
    }).join("\n");
    const result = await callClaude(
      "소규모 식당 발주 도우미. 납품처 구분 없이 품목·수량만 간결하게. 인사는 한 줄로.",
      `오늘(${todayStr()}, ${wd(todayStr())}요일) 발주 필요:\n${list}\n\n발주 문자를 작성해주세요.`
    );
    setOrderText(result);
    setLoading(false);
  };

  const saveEdit = () => {
    if (editItem.id === "new") {
      setItems(p=>[...p, {...newItem, id:Date.now(), stock:num(newItem.stock), minStock:num(newItem.minStock), dailyUse:num(newItem.dailyUse)}]);
      setNewItem({name:"",unit:"kg",stock:0,minStock:0,dailyUse:0});
    } else {
      setItems(p=>p.map(it=>it.id===editItem.id ? editItem : it));
    }
    setEditItem(null);
  };

  return (
    <div style={{display:"flex",flexDirection:"column",gap:14}}>
      {needOrder.length > 0 && (
        <div style={{background:C.redPale,borderRadius:12,padding:"12px 14px",border:`1.5px solid ${C.red}33`}}>
          <div style={{fontWeight:800,color:C.red,marginBottom:4}}>⚠ 발주 필요 {needOrder.length}개</div>
          <div style={{fontSize:13}}>{needOrder.map(it=>it.name).join(" · ")}</div>
        </div>
      )}

      <Card title="재고 현황" action={
        <button onClick={()=>{ setEditItem({id:"new",...newItem}); }} style={GHOST_BTN}>+ 품목 추가</button>
      }>
        {items.map(it=>{
          const s=statusOf(it);
          return (
            <div key={it.id} style={{background:sBg[s],borderRadius:10,padding:"11px 12px",marginBottom:8,border:`1px solid ${sColor[s]}22`}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
                <span style={{fontWeight:800,fontSize:14}}>{it.name}</span>
                <div style={{display:"flex",gap:6,alignItems:"center"}}>
                  <span style={{fontSize:11,fontWeight:800,color:sColor[s],background:`${sColor[s]}22`,borderRadius:20,padding:"2px 8px"}}>{sLabel[s]}</span>
                  <button onClick={()=>setEditItem({...it})} style={{...GHOST_BTN,padding:"2px 8px",fontSize:11}}>편집</button>
                </div>
              </div>
              <div style={{fontSize:12,color:C.inkSub,marginBottom:8}}>
                현재 <b style={{color:C.ink}}>{it.stock}{it.unit}</b> · 최소 {it.minStock}{it.unit} · 일소비 {it.dailyUse}{it.unit}
              </div>
              <div style={{display:"flex",gap:8,alignItems:"center"}}>
                <input type="number" placeholder="수량 입력"
                  value={drafts[it.id]??""} 
                  onChange={e=>setDrafts(p=>({...p,[it.id]:e.target.value}))}
                  onKeyDown={e=>{ if(e.key==="Enter") applyDraft(it.id); }}
                  style={{...INP,flex:1,padding:"7px 10px",textAlign:"right"}}/>
                <span style={{fontSize:12,color:C.inkSub,flexShrink:0}}>{it.unit}</span>
                <button onClick={()=>applyDraft(it.id)}
                  style={{padding:"7px 14px",borderRadius:8,border:"none",background:C.green,color:"#fff",fontWeight:700,fontSize:13,cursor:"pointer",flexShrink:0}}>
                  적용
                </button>
              </div>
            </div>
          );
        })}
      </Card>

      <GreenBtn onClick={generateOrder} disabled={loading} full>
        {loading ? "생성 중..." : "📋 발주 문자 생성"}
      </GreenBtn>

      {orderText && (
        <div style={{background:C.surfaceAlt,borderRadius:12,padding:14}}>
          <pre style={{fontSize:13,lineHeight:1.8,whiteSpace:"pre-wrap",margin:0,fontFamily:"inherit"}}>{orderText}</pre>
          <button onClick={()=>navigator.clipboard.writeText(orderText)} style={{...GHOST_BTN,marginTop:8}}>📋 복사</button>
        </div>
      )}

      {/* 편집 모달 */}
      {editItem && (
        <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.5)",zIndex:100,display:"flex",alignItems:"flex-end",justifyContent:"center"}}>
          <div style={{background:C.surface,borderRadius:"20px 20px 0 0",padding:"22px 20px 40px",width:"100%",maxWidth:480,boxSizing:"border-box"}}
            onClick={e=>e.stopPropagation()}>
            <div style={{fontWeight:900,fontSize:16,marginBottom:16}}>{editItem.id==="new"?"품목 추가":"품목 편집"}</div>
            {[
              ["품목명","name","text"],["단위","unit","select"],
              ["현재고","stock","number"],["최소재고","minStock","number"],["일소비량","dailyUse","number"]
            ].map(([label,key,type])=>(
              <div key={key} style={{marginBottom:10}}>
                <div style={{fontSize:12,fontWeight:700,color:C.inkSub,marginBottom:4}}>{label}</div>
                {type==="select"
                  ? <select value={editItem[key]||"kg"} onChange={e=>setEditItem(p=>({...p,[key]:e.target.value}))} style={{...INP,width:"100%",boxSizing:"border-box"}}>
                      {UNITS.map(u=><option key={u}>{u}</option>)}
                    </select>
                  : <input type={type} value={editItem[key]||""} onChange={e=>setEditItem(p=>({...p,[key]:e.target.value}))} style={{...INP,width:"100%",boxSizing:"border-box"}}/>
                }
              </div>
            ))}
            <div style={{display:"flex",gap:8,marginTop:14}}>
              <GreenBtn onClick={saveEdit} full>저장</GreenBtn>
              {editItem.id!=="new" && (
                <button onClick={()=>{ setItems(p=>p.filter(it=>it.id!==editItem.id)); setEditItem(null); }}
                  style={{padding:"13px 18px",borderRadius:12,border:"none",background:C.redPale,color:C.red,fontWeight:700,fontSize:14,cursor:"pointer"}}>
                  삭제
                </button>
              )}
              <button onClick={()=>setEditItem(null)}
                style={{padding:"13px 18px",borderRadius:12,border:`1.5px solid ${C.borderDark}`,background:"transparent",fontWeight:700,fontSize:14,cursor:"pointer",color:C.inkSub}}>
                취소
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// 매출 입력 탭
// ══════════════════════════════════════════════════════════════
function SalesInputTab({ sales, setSales }) {
  const [date, setDate] = useState(todayStr);
  const entry = sales[date] || { platforms:{} };

  const update = (pl, field, val) => {
    setSales(p => ({...p,[date]:{...p[date],platforms:{...(p[date]?.platforms||{}),[pl]:{...(p[date]?.platforms?.[pl]||{}),[field]:val}}}}));
  };

  const totOrder  = PLATFORMS.reduce((s,pl)=>s+num(entry.platforms?.[pl]?.order),0);
  const totSettle = PLATFORMS.reduce((s,pl)=>s+num(entry.platforms?.[pl]?.settle),0);
  const totalFee  = totOrder - totSettle;

  return (
    <div style={{display:"flex",flexDirection:"column",gap:14}}>
      <Card title="날짜 선택">
        <input type="date" value={date} onChange={e=>setDate(e.target.value)} style={{...INP,width:"100%",boxSizing:"border-box"}}/>
      </Card>
      <Card title={`매출 입력 · ${date} (${wd(date)})`}>
        <div style={{display:"grid",gridTemplateColumns:"90px 1fr 1fr",gap:6,marginBottom:8}}>
          <span/><span style={{fontSize:11,fontWeight:700,color:C.inkMute,textAlign:"center"}}>주문금액</span>
          <span style={{fontSize:11,fontWeight:700,color:C.inkMute,textAlign:"center"}}>정산금</span>
        </div>
        {PLATFORMS.map(pl=>(
          <div key={pl} style={{display:"grid",gridTemplateColumns:"90px 1fr 1fr",gap:6,marginBottom:8,alignItems:"center"}}>
            <span style={{fontSize:13,fontWeight:600}}>{pl}</span>
            <input type="number" placeholder="0" value={entry.platforms?.[pl]?.order||""}
              onChange={e=>update(pl,"order",e.target.value)} style={{...INP,textAlign:"right",padding:"8px 10px"}}/>
            <input type="number" placeholder="0" value={entry.platforms?.[pl]?.settle||""}
              onChange={e=>update(pl,"settle",e.target.value)}
              style={{...INP,textAlign:"right",padding:"8px 10px",
                background:entry.platforms?.[pl]?.settle && num(entry.platforms?.[pl]?.order)>num(entry.platforms?.[pl]?.settle)?C.amberPale:C.bg}}/>
          </div>
        ))}
        <div style={{borderTop:`1.5px solid ${C.border}`,marginTop:8,paddingTop:12,display:"flex",flexDirection:"column",gap:6}}>
          <SumRow label="총 주문금액" value={fmtW(totOrder)}/>
          <SumRow label="총 정산금 (실입금)" value={fmtW(totSettle)} color={C.green}/>
          <SumRow label="수수료 합계" value={fmtW(totalFee)} color={C.red} sub={totOrder>0?`주문금 대비 ${pct(totalFee,totOrder)}`:""}/>
        </div>
      </Card>
      <Card title="최근 기록">
        {Array.from({length:7},(_,i)=>{
          const d=new Date(); d.setDate(d.getDate()-i);
          const ds=d.toISOString().slice(0,10);
          const tot=Object.values(sales[ds]?.platforms||{}).reduce((s,p)=>s+num(p.settle),0);
          return(
            <div key={ds} onClick={()=>setDate(ds)}
              style={{display:"flex",justifyContent:"space-between",alignItems:"center",
                padding:"7px 0",borderBottom:i<6?`1px solid ${C.border}`:"none",cursor:"pointer"}}>
              <span style={{fontSize:13,color:ds===date?C.green:C.ink,fontWeight:ds===date?800:400}}>
                {ds.slice(5)} ({wd(ds)})
              </span>
              <span style={{fontSize:13,fontWeight:700,color:tot?C.ink:C.inkMute}}>{tot?fmtW(tot):"—"}</span>
            </div>
          );
        })}
      </Card>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// 발주 입력 탭
// ══════════════════════════════════════════════════════════════
function PurchaseInputTab({ purchases, setPurchases }) {
  const [date, setDate] = useState(todayStr);
  const entry = purchases[date] || {};
  const update = (cat,val) => setPurchases(p=>({...p,[date]:{...(p[date]||{}),[cat]:val}}));
  const total  = PURCHASE_CATS.reduce((s,c)=>s+num(entry[c]),0);
  const recentDates = Object.keys(purchases).sort((a,b)=>b.localeCompare(a)).slice(0,5);

  return (
    <div style={{display:"flex",flexDirection:"column",gap:14}}>
      <Card title="날짜 선택">
        <input type="date" value={date} onChange={e=>setDate(e.target.value)} style={{...INP,width:"100%",boxSizing:"border-box"}}/>
      </Card>
      <Card title={`발주 입력 · ${date} (${wd(date)})`}>
        {PURCHASE_CATS.map(cat=>(
          <div key={cat} style={{display:"flex",alignItems:"center",gap:10,marginBottom:9}}>
            <span style={{width:96,fontSize:13,fontWeight:600,flexShrink:0}}>{cat}</span>
            <input type="number" placeholder="0" value={entry[cat]||""}
              onChange={e=>update(cat,e.target.value)} style={{...INP,flex:1,textAlign:"right",padding:"8px 10px"}}/>
            <span style={{fontSize:12,color:C.inkMute,flexShrink:0}}>원</span>
          </div>
        ))}
        <div style={{borderTop:`1.5px solid ${C.border}`,paddingTop:12,marginTop:4,display:"flex",justifyContent:"space-between",fontWeight:800,fontSize:16}}>
          <span>합계</span><span style={{color:C.green}}>{fmtW(total)}</span>
        </div>
      </Card>
      {recentDates.length>0&&(
        <Card title="최근 발주 내역">
          {recentDates.map(d=>{
            const tot=PURCHASE_CATS.reduce((s,c)=>s+num(purchases[d]?.[c]),0);
            return(
              <div key={d} onClick={()=>setDate(d)}
                style={{display:"flex",justifyContent:"space-between",alignItems:"center",
                  padding:"7px 0",borderBottom:`1px solid ${C.border}`,cursor:"pointer"}}>
                <span style={{fontSize:13,color:d===date?C.green:C.ink,fontWeight:d===date?800:400}}>{d} ({wd(d)})</span>
                <span style={{fontSize:13,fontWeight:700}}>{fmtW(tot)}</span>
              </div>
            );
          })}
        </Card>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// 고정비 탭
// ══════════════════════════════════════════════════════════════
function FixedCostTab({ fixed, setFixed }) {
  const [month, setMonth] = useState(todayStr().slice(0,7));
  const entry = fixed[month]||{};
  const update = (cat,val) => setFixed(p=>({...p,[month]:{...(p[month]||{}),[cat]:val}}));
  const total  = FIXED_CATS.reduce((s,c)=>s+num(entry[c]),0);

  return (
    <div style={{display:"flex",flexDirection:"column",gap:14}}>
      <Card title="월 선택">
        <input type="month" value={month} onChange={e=>setMonth(e.target.value)} style={{...INP,width:"100%",boxSizing:"border-box"}}/>
      </Card>
      <Card title={`${month} 고정비`}>
        {FIXED_CATS.map(cat=>(
          <div key={cat} style={{display:"flex",alignItems:"center",gap:10,marginBottom:9}}>
            <span style={{flex:1,fontSize:13,fontWeight:600}}>{cat}</span>
            <input type="number" placeholder="0" value={entry[cat]||""}
              onChange={e=>update(cat,e.target.value)} style={{...INP,width:110,textAlign:"right",padding:"8px 10px"}}/>
            <span style={{fontSize:12,color:C.inkMute,flexShrink:0}}>원</span>
          </div>
        ))}
        <div style={{borderTop:`1.5px solid ${C.border}`,paddingTop:12,marginTop:4,display:"flex",justifyContent:"space-between",fontWeight:800,fontSize:16}}>
          <span>합계</span><span style={{color:C.red}}>{fmtW(total)}</span>
        </div>
      </Card>
      <div style={{background:C.amberPale,borderRadius:12,padding:"12px 14px",fontSize:13,color:C.amber}}>
        💡 매월 비슷하면 한 번만 입력 후 아래 버튼으로 불러오세요.
      </div>
      <GreenBtn ghost full onClick={()=>{
        const prev=Object.keys(fixed).sort((a,b)=>b.localeCompare(a)).filter(m=>m!==month)[0];
        if(prev) setFixed(p=>({...p,[month]:{...fixed[prev]}}));
      }}>지난달 고정비 불러오기</GreenBtn>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// 진단 탭
// ══════════════════════════════════════════════════════════════
function DiagnosisTab({ sales, purchases, fixed }) {
  const [period,setPeriod]=useState("week");
  const [selWeek,setSelWeek]=useState(weekOf(todayStr()));
  const [selMonth,setSelMonth]=useState(todayStr().slice(0,7));
  const [selDate,setSelDate]=useState(todayStr());
  const [aiText,setAiText]=useState("");
  const [loading,setLoading]=useState(false);

  const calc=useMemo(()=>{
    let dates=[];
    if(period==="day") dates=[selDate];
    else if(period==="week"){
      const s=new Date(selWeek+"T00:00:00");
      dates=Array.from({length:7},(_,i)=>{const d=new Date(s);d.setDate(s.getDate()+i);return d.toISOString().slice(0,10);});
    } else {
      dates=Object.keys(sales).filter(d=>d.startsWith(selMonth));
    }
    let totalOrder=0,totalSettle=0;
    const byPlatform={};
    PLATFORMS.forEach(pl=>{byPlatform[pl]={order:0,settle:0};});
    dates.forEach(d=>{
      const e=sales[d]; if(!e) return;
      PLATFORMS.forEach(pl=>{
        const o=num(e.platforms?.[pl]?.order),s=num(e.platforms?.[pl]?.settle);
        totalOrder+=o;totalSettle+=s;byPlatform[pl].order+=o;byPlatform[pl].settle+=s;
      });
    });
    let totalPurchase=0;const byCat={};
    PURCHASE_CATS.forEach(c=>{byCat[c]=0;});
    dates.forEach(d=>{const e=purchases[d];if(!e) return;PURCHASE_CATS.forEach(c=>{const v=num(e[c]);totalPurchase+=v;byCat[c]+=v;});});
    const monthKey=period==="month"?selMonth:(period==="week"?selWeek:selDate).slice(0,7);
    const fixedTotal=FIXED_CATS.reduce((s,c)=>s+num(fixed[monthKey]?.[c]),0);
    let allocFixed=fixedTotal;
    if(period==="day") allocFixed=Math.round(fixedTotal/30);
    else if(period==="week") allocFixed=Math.round(fixedTotal/4.3);
    const grossProfit=totalSettle-totalPurchase,netProfit=grossProfit-allocFixed,feeTotal=totalOrder-totalSettle;
    const purchaseRate=totalSettle>0?totalPurchase/totalSettle*100:0;
    const dailyPnl=dates.map(d=>{
      const ds=num(Object.values(sales[d]?.platforms||{}).reduce((s,p)=>s+num(p.settle),0));
      const dp=PURCHASE_CATS.reduce((s,c)=>s+num(purchases[d]?.[c]),0);
      const df=Math.round(fixedTotal/30);
      return{date:d,settle:ds,purchase:dp,fixed:df,net:ds-dp-df};
    }).filter(r=>r.settle>0||r.purchase>0);
    return{totalOrder,totalSettle,totalPurchase,feeTotal,grossProfit,netProfit,allocFixed,purchaseRate,byPlatform,byCat,dailyPnl};
  },[period,selWeek,selMonth,selDate,sales,purchases,fixed]);

  const diagnose=async()=>{
    setLoading(true);
    const{totalOrder,totalSettle,totalPurchase,feeTotal,netProfit,allocFixed,purchaseRate,byPlatform,byCat,dailyPnl}=calc;
    const platDetail=PLATFORMS.filter(pl=>byPlatform[pl].order>0).map(pl=>{
      const fee=byPlatform[pl].order-byPlatform[pl].settle;
      const fp=byPlatform[pl].order>0?(fee/byPlatform[pl].order*100).toFixed(1):0;
      return `  ${pl}: 주문 ${fmtW(byPlatform[pl].order)} → 정산 ${fmtW(byPlatform[pl].settle)} (수수료 ${fp}%)`;
    }).join("\n");
    const catDetail=PURCHASE_CATS.filter(c=>byCat[c]>0).map(c=>`  ${c}: ${fmtW(byCat[c])}`).join("\n");
    const lossdays=dailyPnl.filter(r=>r.net<0).map(r=>`  ${r.date}(${wd(r.date)}): ${fmtW(r.net)}`).join("\n");
    const prompt=`[기간: ${period==="day"?selDate:period==="week"?selWeek+" 주":selMonth+"월"}]\n■ 총주문: ${fmtW(totalOrder)} / 정산금: ${fmtW(totalSettle)} / 수수료: ${fmtW(feeTotal)}\n■ 플랫폼별:\n${platDetail||"  없음"}\n■ 재료비: ${fmtW(totalPurchase)} (재료비율 ${purchaseRate.toFixed(1)}%)\n${catDetail||""}\n■ 고정비(배분): ${fmtW(allocFixed)}\n■ 총수익: ${fmtW(calc.grossProfit)} / 순수익: ${fmtW(netProfit)}\n■ 손실일:\n${lossdays||"  없음"}\n\n1) 순수익 타격 요인 1~2개 2) 재료비율 평가(외식업 평균 30~35%) 3) 플랫폼 효율 4) 즉시 실행 액션 2개. 수치 근거 포함, 5줄 이내.`;
    const result=await callClaude("한국 소규모 외식업 경영 진단 전문가. 데이터 기반 냉정한 진단.",prompt);
    setAiText(result);setLoading(false);
  };

  const{totalOrder,totalSettle,totalPurchase,feeTotal,grossProfit,netProfit,allocFixed,purchaseRate,byPlatform,byCat,dailyPnl}=calc;

  return(
    <div style={{display:"flex",flexDirection:"column",gap:14}}>
      <div style={{display:"flex",gap:6}}>
        {[["day","일별"],["week","주별"],["month","월별"]].map(([k,l])=>(
          <button key={k} onClick={()=>{setPeriod(k);setAiText("");}}
            style={{flex:1,padding:"9px 0",borderRadius:10,border:"none",cursor:"pointer",
              fontWeight:700,fontSize:13,background:period===k?C.green:C.surfaceAlt,color:period===k?"#fff":C.inkSub}}>
            {l}
          </button>
        ))}
      </div>
      {period==="day"&&<input type="date" value={selDate} onChange={e=>{setSelDate(e.target.value);setAiText("");}} style={{...INP,width:"100%",boxSizing:"border-box"}}/>}
      {period==="week"&&(
        <div style={{display:"flex",alignItems:"center",gap:8}}>
          <button onClick={()=>{const d=new Date(selWeek+"T00:00:00");d.setDate(d.getDate()-7);setSelWeek(d.toISOString().slice(0,10));setAiText("");}} style={NAV_BTN}>◀</button>
          <div style={{flex:1,textAlign:"center",fontWeight:700,fontSize:14}}>{selWeek} 주</div>
          <button onClick={()=>{const d=new Date(selWeek+"T00:00:00");d.setDate(d.getDate()+7);setSelWeek(d.toISOString().slice(0,10));setAiText("");}} style={NAV_BTN}>▶</button>
        </div>
      )}
      {period==="month"&&<input type="month" value={selMonth} onChange={e=>{setSelMonth(e.target.value);setAiText("");}} style={{...INP,width:"100%",boxSizing:"border-box"}}/>}

      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
        <KPI label="총 주문금액" value={fmtW(totalOrder)}/>
        <KPI label="실 정산금" value={fmtW(totalSettle)} color={C.green}/>
        <KPI label="수수료" value={fmtW(feeTotal)} sub={totalOrder>0?pct(feeTotal,totalOrder):""} color={C.red}/>
        <KPI label="재료비율" value={purchaseRate.toFixed(1)+"%"}
          color={purchaseRate>38?C.red:purchaseRate>33?C.amber:C.green}
          sub={purchaseRate>38?"⚠ 높음":purchaseRate>33?"주의":"정상"}/>
        <KPI label="총수익" value={fmtW(grossProfit)} color={grossProfit>=0?C.green:C.red}/>
        <KPI label="순수익" value={fmtW(netProfit)} color={netProfit>=0?C.green:C.red} big/>
      </div>

      {Object.values(byPlatform).some(p=>p.order>0)&&(
        <Card title="플랫폼별 실수익">
          {PLATFORMS.filter(pl=>byPlatform[pl].order>0).map(pl=>{
            const fee=byPlatform[pl].order-byPlatform[pl].settle;
            const fp=byPlatform[pl].order>0?(fee/byPlatform[pl].order*100):0;
            const bw=Math.min(100,(byPlatform[pl].settle/totalSettle)*100)||0;
            return(
              <div key={pl} style={{marginBottom:12}}>
                <div style={{display:"flex",justifyContent:"space-between",fontSize:13,marginBottom:4}}>
                  <span style={{fontWeight:700}}>{pl}</span>
                  <span style={{color:C.inkSub,fontSize:12}}>수수료 {fp.toFixed(1)}% · 정산 {fmtW(byPlatform[pl].settle)}</span>
                </div>
                <div style={{height:6,background:C.surfaceAlt,borderRadius:3,overflow:"hidden"}}>
                  <div style={{height:"100%",width:`${bw}%`,background:fp>20?C.red:fp>15?C.amber:C.greenMid,borderRadius:3}}/>
                </div>
              </div>
            );
          })}
        </Card>
      )}

      {totalPurchase>0&&(
        <Card title="발주 내역">
          {PURCHASE_CATS.filter(c=>byCat[c]>0).map(c=>(
            <div key={c} style={{display:"flex",justifyContent:"space-between",padding:"5px 0",borderBottom:`1px solid ${C.border}`,fontSize:13}}>
              <span style={{color:C.inkSub}}>{c}</span>
              <span style={{fontWeight:700}}>{fmtW(byCat[c])} <span style={{color:C.inkMute,fontWeight:400}}>({pct(byCat[c],totalPurchase)})</span></span>
            </div>
          ))}
          <div style={{display:"flex",justifyContent:"space-between",paddingTop:8,fontWeight:800}}>
            <span>합계</span><span style={{color:C.red}}>{fmtW(totalPurchase)}</span>
          </div>
        </Card>
      )}

      {period!=="day"&&dailyPnl.length>0&&(
        <Card title="일별 손익">
          {dailyPnl.map(r=>(
            <div key={r.date} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"6px 0",borderBottom:`1px solid ${C.border}`}}>
              <span style={{fontSize:12,color:C.inkSub}}>{r.date.slice(5)} ({wd(r.date)})</span>
              <div style={{textAlign:"right"}}>
                <div style={{fontSize:12,color:C.inkMute}}>정산 {fmtW(r.settle)}</div>
                <div style={{fontSize:13,fontWeight:800,color:r.net>=0?C.green:C.red}}>{fmtW(r.net)}</div>
              </div>
            </div>
          ))}
        </Card>
      )}

      <Card title="손익 요약">
        <SumRow label="정산금(순매출)" value={fmtW(totalSettle)}/>
        <SumRow label="재료비" value={`-${fmtW(totalPurchase)}`} color={C.red}/>
        <SumRow label="고정비(배분)" value={`-${fmtW(allocFixed)}`} color={C.amber}/>
        <div style={{borderTop:`2px solid ${C.ink}`,marginTop:8,paddingTop:8}}>
          <SumRow label="순수익" value={fmtW(netProfit)} color={netProfit>=0?C.green:C.red} big/>
        </div>
      </Card>

      <GreenBtn onClick={diagnose} disabled={loading} full>
        {loading?"분석 중...":"🔍 AI 경영 진단 실행"}
      </GreenBtn>
      {aiText&&(
        <div style={{background:C.surface,borderRadius:14,padding:16,border:`2px solid ${C.green}`,boxShadow:`0 0 0 4px ${C.greenPale}`}}>
          <div style={{fontSize:12,fontWeight:800,color:C.green,marginBottom:10,letterSpacing:1}}>AI 진단 결과</div>
          <div style={{fontSize:14,lineHeight:1.9,whiteSpace:"pre-wrap",color:C.ink}}>{aiText}</div>
        </div>
      )}
    </div>
  );
}

// ── 공통 컴포넌트 ──────────────────────────────────────────────
function Card({title,action,children}){
  return(
    <div style={{background:C.surface,borderRadius:14,padding:16,boxShadow:"0 1px 4px rgba(0,0,0,0.06)"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
        <div style={{fontWeight:800,fontSize:14,color:C.ink}}>{title}</div>
        {action}
      </div>
      {children}
    </div>
  );
}
function KPI({label,value,sub,color,big}){
  return(
    <div style={{background:C.surface,borderRadius:12,padding:"12px 14px",boxShadow:"0 1px 3px rgba(0,0,0,0.05)"}}>
      <div style={{fontSize:11,color:C.inkMute,fontWeight:600,marginBottom:4}}>{label}</div>
      <div style={{fontSize:big?20:16,fontWeight:900,color:color||C.ink}}>{value}</div>
      {sub&&<div style={{fontSize:11,color:color||C.inkMute,marginTop:2}}>{sub}</div>}
    </div>
  );
}
function SumRow({label,value,color,big,sub}){
  return(
    <div style={{display:"flex",justifyContent:"space-between",padding:"5px 0"}}>
      <span style={{fontSize:13,color:C.inkSub}}>{label}</span>
      <div style={{textAlign:"right"}}>
        <span style={{fontSize:big?17:14,fontWeight:big?900:700,color:color||C.ink}}>{value}</span>
        {sub&&<div style={{fontSize:11,color:color||C.inkMute}}>{sub}</div>}
      </div>
    </div>
  );
}
function GreenBtn({children,onClick,disabled,full,ghost}){
  return(
    <button onClick={onClick} disabled={disabled} style={{
      padding:"13px 20px",borderRadius:12,
      border:ghost?`1.5px solid ${C.borderDark}`:"none",
      background:ghost?"transparent":disabled?C.borderDark:C.green,
      color:ghost?C.inkSub:"#fff",
      fontWeight:700,fontSize:15,cursor:disabled?"not-allowed":"pointer",
      width:full?"100%":"auto",opacity:disabled?.7:1,
    }}>{children}</button>
  );
}
const INP={padding:"9px 12px",borderRadius:8,border:`1.5px solid ${C.border}`,fontSize:14,background:C.bg,outline:"none",fontFamily:"inherit"};
const NAV_BTN={padding:"8px 14px",borderRadius:8,border:`1.5px solid ${C.border}`,background:C.surface,cursor:"pointer",fontSize:15,fontFamily:"inherit"};
const GHOST_BTN={background:"none",border:`1px solid ${C.borderDark}`,borderRadius:8,padding:"5px 12px",fontSize:12,color:C.inkSub,cursor:"pointer",fontFamily:"inherit"};

// ══════════════════════════════════════════════════════════════
// App Root
// ══════════════════════════════════════════════════════════════
export default function App(){
  const [tab,setTab]=useState(0);
  const [sales,setSales]=useState(()=>LS.get("sales_v3",{}));
  const [purchases,setPurchases]=useState(()=>LS.get("purch_v3",{}));
  const [fixed,setFixed]=useState(()=>LS.get("fixed_v3",{}));
  const [items,setItems]=useState(()=>LS.get("stock_items",DEFAULT_ITEMS));
  const [showAlert,setShowAlert]=useState(false);

  useEffect(()=>{LS.set("sales_v3",sales);},[sales]);
  useEffect(()=>{LS.set("purch_v3",purchases);},[purchases]);
  useEffect(()=>{LS.set("fixed_v3",fixed);},[fixed]);
  useEffect(()=>{LS.set("stock_items",items);},[items]);

  // 앱 열 때 발주 알림 체크
  useEffect(()=>{
    const lastAlert=LS.get("last_alert_date","");
    const today=todayStr();
    // 오늘 이미 알림 봤으면 스킵
    if(lastAlert===today) return;
    const needOrder=items.filter(it=>{
      const days=it.stock/(it.dailyUse||1);
      return days<=2;
    });
    if(needOrder.length>0){
      setShowAlert(true);
      LS.set("last_alert_date",today);
    }
  },[]);

  const alertItems=items.filter(it=>{
    const days=it.stock/(it.dailyUse||1);
    return days<=2;
  });

  const d=todayStr();
  return(
    <div style={{fontFamily:"'Apple SD Gothic Neo','Noto Sans KR',sans-serif",background:C.bg,minHeight:"100vh",maxWidth:480,margin:"0 auto"}}>
      {/* 발주 알림 팝업 */}
      {showAlert&&alertItems.length>0&&(
        <OrderAlertModal
          items={alertItems}
          onClose={()=>setShowAlert(false)}
          onGoStock={()=>{ setShowAlert(false); setTab(0); }}
        />
      )}

      <div style={{background:C.green,padding:"18px 18px 14px",color:"#fff"}}>
        <div style={{fontSize:10,fontWeight:700,letterSpacing:3,opacity:.6,marginBottom:3}}>PROFIT TRACKER</div>
        <div style={{fontSize:22,fontWeight:900}}>매입매출 관리</div>
        <div style={{fontSize:12,opacity:.75,marginTop:3}}>{d} ({wd(d)}요일)</div>
      </div>

      <div style={{display:"flex",background:C.surface,borderBottom:`1px solid ${C.border}`,position:"sticky",top:0,zIndex:10}}>
        {TABS.map((t,i)=>(
          <button key={i} onClick={()=>setTab(i)}
            style={{flex:1,padding:"11px 2px",border:"none",background:"none",cursor:"pointer",
              fontSize:11,fontWeight:tab===i?800:500,
              color:tab===i?C.green:C.inkMute,
              borderBottom:`3px solid ${tab===i?C.green:"transparent"}`,transition:"all .12s",
              position:"relative"}}>
            {t}
            {/* 재고 탭 뱃지 */}
            {i===0&&alertItems.length>0&&(
              <span style={{position:"absolute",top:6,right:4,background:C.red,color:"#fff",
                borderRadius:"50%",width:16,height:16,fontSize:10,fontWeight:900,
                display:"flex",alignItems:"center",justifyContent:"center"}}>
                {alertItems.length}
              </span>
            )}
          </button>
        ))}
      </div>

      <div style={{padding:"14px 14px 80px"}}>
        {tab===0&&<StockTab items={items} setItems={setItems}/>}
        {tab===1&&<SalesInputTab sales={sales} setSales={setSales}/>}
        {tab===2&&<PurchaseInputTab purchases={purchases} setPurchases={setPurchases}/>}
        {tab===3&&<FixedCostTab fixed={fixed} setFixed={setFixed}/>}
        {tab===4&&<DiagnosisTab sales={sales} purchases={purchases} fixed={fixed}/>}
      </div>
    </div>
  );
}
