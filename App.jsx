import { useState, useEffect, useMemo } from "react";

// ── 색상 토큰 ──────────────────────────────────────────────────
const C = {
  bg: "#F5F6F3",
  surface: "#FFFFFF",
  surfaceAlt: "#EDEEE9",
  ink: "#141414",
  inkSub: "#5C5F58",
  inkMute: "#9EA199",
  green: "#1E6B45",
  greenMid: "#3A9668",
  greenPale: "#D4EDE0",
  red: "#C0392B",
  redPale: "#FCEAE8",
  amber: "#B45309",
  amberPale: "#FEF3C7",
  border: "#E2E3DE",
  borderDark: "#C8C9C4",
};

// ── 상수 ───────────────────────────────────────────────────────
const PLATFORMS = ["배달의민족","쿠팡이츠","요기요","땡겨요","네이버","키오스크"];
const PURCHASE_CATS = ["야채","우삼겹","본사-식품","본사-비품","네이버쇼핑","쿠팡","기타거래처","기타물품"];
const FIXED_CATS = ["월세+관리비","가스비","전기세","배달대행사예치금","본사로열티","CCTV+통신비","키오스크이용료","기타고정비"];
const TABS = ["매출입력","발주입력","고정비","진단"];

// ── 유틸 ───────────────────────────────────────────────────────
const todayStr = () => new Date().toISOString().slice(0,10);
const wd = (d) => ["일","월","화","수","목","금","토"][new Date(d + "T00:00:00").getDay()];
const fmt = (n) => Math.round(Number(n)||0).toLocaleString("ko-KR");
const fmtW = (n) => fmt(n)+"원";
const pct = (a,b) => b ? ((a/b)*100).toFixed(1)+"%" : "—";
const num = (v) => parseFloat(v)||0;

const weekOf = (d) => {
  const dt = new Date(d+"T00:00:00");
  const day = dt.getDay();
  const mon = new Date(dt); mon.setDate(dt.getDate() - ((day+6)%7));
  return mon.toISOString().slice(0,10);
};

const LS = {
  get:(k,d)=>{ try{ const v=localStorage.getItem(k); return v?JSON.parse(v):d; }catch{ return d; }},
  set:(k,v)=>{ try{ localStorage.setItem(k,JSON.stringify(v)); }catch{} },
};

async function callClaude(system, user) {
  const r = await fetch("https://api.anthropic.com/v1/messages",{
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body: JSON.stringify({
      model:"claude-sonnet-4-6", max_tokens:1500,
      system, messages:[{role:"user",content:user}]
    })
  });
  const d = await r.json();
  return d.content?.[0]?.text || "오류가 발생했습니다.";
}

// ══════════════════════════════════════════════════════════════
// 매출 입력 탭
// ══════════════════════════════════════════════════════════════
function SalesInputTab({ sales, setSales }) {
  const [date, setDate] = useState(todayStr);
  const entry = sales[date] || { platforms:{} };

  const update = (pl, field, val) => {
    setSales(p => ({
      ...p,
      [date]: {
        ...p[date],
        platforms: {
          ...(p[date]?.platforms||{}),
          [pl]: { ...(p[date]?.platforms?.[pl]||{}), [field]: val }
        }
      }
    }));
  };

  const totOrder = PLATFORMS.reduce((s,pl)=>s+num(entry.platforms?.[pl]?.order),0);
  const totSettle = PLATFORMS.reduce((s,pl)=>s+num(entry.platforms?.[pl]?.settle),0);
  const totalFee = totOrder - totSettle;

  return (
    <div style={{display:"flex",flexDirection:"column",gap:14}}>
      <Card title="날짜 선택">
        <input type="date" value={date} onChange={e=>setDate(e.target.value)}
          style={{...INP, width:"100%", boxSizing:"border-box"}} />
      </Card>

      <Card title={`매출 입력 · ${date} (${wd(date)})`}>
        {/* 헤더 */}
        <div style={{display:"grid",gridTemplateColumns:"90px 1fr 1fr",gap:6,marginBottom:8}}>
          <span/>
          <span style={{fontSize:11,fontWeight:700,color:C.inkMute,textAlign:"center"}}>주문금액</span>
          <span style={{fontSize:11,fontWeight:700,color:C.inkMute,textAlign:"center"}}>정산금</span>
        </div>
        {PLATFORMS.map(pl=>(
          <div key={pl} style={{display:"grid",gridTemplateColumns:"90px 1fr 1fr",gap:6,marginBottom:8,alignItems:"center"}}>
            <span style={{fontSize:13,fontWeight:600}}>{pl}</span>
            <input type="number" placeholder="0"
              value={entry.platforms?.[pl]?.order||""}
              onChange={e=>update(pl,"order",e.target.value)}
              style={{...INP,textAlign:"right",padding:"8px 10px"}}/>
            <input type="number" placeholder="0"
              value={entry.platforms?.[pl]?.settle||""}
              onChange={e=>update(pl,"settle",e.target.value)}
              style={{...INP,textAlign:"right",padding:"8px 10px",
                background: entry.platforms?.[pl]?.settle && num(entry.platforms?.[pl]?.order) > num(entry.platforms?.[pl]?.settle) ? C.amberPale : C.bg}}/>
          </div>
        ))}

        <div style={{borderTop:`1.5px solid ${C.border}`,marginTop:8,paddingTop:12,display:"flex",flexDirection:"column",gap:6}}>
          <SumRow label="총 주문금액" value={fmtW(totOrder)} />
          <SumRow label="총 정산금 (실입금)" value={fmtW(totSettle)} color={C.green} />
          <SumRow label="수수료 합계" value={fmtW(totalFee)} color={C.red}
            sub={totOrder>0?`주문금 대비 ${pct(totalFee,totOrder)}`:""} />
        </div>
      </Card>

      {/* 최근 7일 */}
      <Card title="최근 기록">
        {Array.from({length:7},(_,i)=>{
          const d=new Date(); d.setDate(d.getDate()-i);
          const ds=d.toISOString().slice(0,10);
          const e=sales[ds];
          const tot=Object.values(e?.platforms||{}).reduce((s,p)=>s+num(p.settle),0);
          return(
            <div key={ds} onClick={()=>setDate(ds)}
              style={{display:"flex",justifyContent:"space-between",alignItems:"center",
                padding:"7px 0",borderBottom:i<6?`1px solid ${C.border}`:"none",cursor:"pointer"}}>
              <span style={{fontSize:13,color:ds===date?C.green:C.ink,fontWeight:ds===date?800:400}}>
                {ds.slice(5)} ({wd(ds)})
              </span>
              <span style={{fontSize:13,fontWeight:700,color:tot?C.ink:C.inkMute}}>
                {tot?fmtW(tot):"—"}
              </span>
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

  const update = (cat, val) => {
    setPurchases(p => ({...p, [date]: {...(p[date]||{}), [cat]: val}}));
  };

  const total = PURCHASE_CATS.reduce((s,c)=>s+num(entry[c]),0);

  // 최근 발주일 목록
  const recentDates = Object.keys(purchases).sort((a,b)=>b.localeCompare(a)).slice(0,5);

  return (
    <div style={{display:"flex",flexDirection:"column",gap:14}}>
      <Card title="날짜 선택">
        <input type="date" value={date} onChange={e=>setDate(e.target.value)}
          style={{...INP,width:"100%",boxSizing:"border-box"}}/>
      </Card>

      <Card title={`발주 입력 · ${date} (${wd(date)})`}>
        {PURCHASE_CATS.map(cat=>(
          <div key={cat} style={{display:"flex",alignItems:"center",gap:10,marginBottom:9}}>
            <span style={{width:96,fontSize:13,fontWeight:600,flexShrink:0}}>{cat}</span>
            <input type="number" placeholder="0"
              value={entry[cat]||""}
              onChange={e=>update(cat,e.target.value)}
              style={{...INP,flex:1,textAlign:"right",padding:"8px 10px"}}/>
            <span style={{fontSize:12,color:C.inkMute,flexShrink:0}}>원</span>
          </div>
        ))}
        <div style={{borderTop:`1.5px solid ${C.border}`,paddingTop:12,marginTop:4,display:"flex",justifyContent:"space-between",fontWeight:800,fontSize:16}}>
          <span>합계</span><span style={{color:C.green}}>{fmtW(total)}</span>
        </div>
      </Card>

      {recentDates.length > 0 && (
        <Card title="최근 발주 내역">
          {recentDates.map(d=>{
            const tot=PURCHASE_CATS.reduce((s,c)=>s+num(purchases[d]?.[c]),0);
            return(
              <div key={d} onClick={()=>setDate(d)}
                style={{display:"flex",justifyContent:"space-between",alignItems:"center",
                  padding:"7px 0",borderBottom:`1px solid ${C.border}`,cursor:"pointer"}}>
                <span style={{fontSize:13,color:d===date?C.green:C.ink,fontWeight:d===date?800:400}}>
                  {d} ({wd(d)})
                </span>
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
  const entry = fixed[month] || {};
  const update = (cat,val) => setFixed(p=>({...p,[month]:{...(p[month]||{}),[cat]:val}}));
  const total = FIXED_CATS.reduce((s,c)=>s+num(entry[c]),0);

  return (
    <div style={{display:"flex",flexDirection:"column",gap:14}}>
      <Card title="월 선택">
        <input type="month" value={month} onChange={e=>setMonth(e.target.value)}
          style={{...INP,width:"100%",boxSizing:"border-box"}}/>
      </Card>
      <Card title={`${month} 고정비`}>
        {FIXED_CATS.map(cat=>(
          <div key={cat} style={{display:"flex",alignItems:"center",gap:10,marginBottom:9}}>
            <span style={{flex:1,fontSize:13,fontWeight:600}}>{cat}</span>
            <input type="number" placeholder="0"
              value={entry[cat]||""}
              onChange={e=>update(cat,e.target.value)}
              style={{...INP,width:110,textAlign:"right",padding:"8px 10px"}}/>
            <span style={{fontSize:12,color:C.inkMute,flexShrink:0}}>원</span>
          </div>
        ))}
        <div style={{borderTop:`1.5px solid ${C.border}`,paddingTop:12,marginTop:4,display:"flex",justifyContent:"space-between",fontWeight:800,fontSize:16}}>
          <span>월 고정비 합계</span><span style={{color:C.red}}>{fmtW(total)}</span>
        </div>
      </Card>

      <div style={{background:C.amberPale,borderRadius:12,padding:"12px 14px",fontSize:13,color:C.amber}}>
        💡 고정비는 매월 비슷하면 한 번만 입력해두면 됩니다. 다음 달에도 그대로 불러올 수 있어요.
      </div>
      <GreenBtn onClick={()=>{
        const prev = Object.keys(fixed).sort((a,b)=>b.localeCompare(a)).filter(m=>m!==month)[0];
        if(prev) setFixed(p=>({...p,[month]:{...fixed[prev]}}));
      }} full ghost>지난달 고정비 그대로 불러오기</GreenBtn>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// 진단 탭 — 핵심
// ══════════════════════════════════════════════════════════════
function DiagnosisTab({ sales, purchases, fixed }) {
  const [period, setPeriod] = useState("week");
  const [selWeek, setSelWeek] = useState(weekOf(todayStr()));
  const [selMonth, setSelMonth] = useState(todayStr().slice(0,7));
  const [selDate, setSelDate] = useState(todayStr());
  const [aiText, setAiText] = useState("");
  const [loading, setLoading] = useState(false);

  // ── 계산 ────────────────────────────────────────────────────
  const calc = useMemo(()=>{
    let dates = [];
    if(period==="day") dates=[selDate];
    else if(period==="week"){
      const start=new Date(selWeek+"T00:00:00");
      dates=Array.from({length:7},(_,i)=>{ const d=new Date(start); d.setDate(start.getDate()+i); return d.toISOString().slice(0,10); });
    } else {
      dates=Object.keys(sales).filter(d=>d.startsWith(selMonth));
    }

    // 매출
    let totalOrder=0, totalSettle=0;
    const byPlatform = {};
    PLATFORMS.forEach(pl=>{ byPlatform[pl]={order:0,settle:0}; });

    dates.forEach(d=>{
      const e=sales[d];
      if(!e) return;
      PLATFORMS.forEach(pl=>{
        const o=num(e.platforms?.[pl]?.order);
        const s=num(e.platforms?.[pl]?.settle);
        totalOrder+=o; totalSettle+=s;
        byPlatform[pl].order+=o;
        byPlatform[pl].settle+=s;
      });
    });

    // 발주 (기간 내 날짜 기준)
    let totalPurchase=0;
    const byCat={};
    PURCHASE_CATS.forEach(c=>{ byCat[c]=0; });
    dates.forEach(d=>{
      const e=purchases[d];
      if(!e) return;
      PURCHASE_CATS.forEach(c=>{ const v=num(e[c]); totalPurchase+=v; byCat[c]+=v; });
    });

    // 고정비 (월 기준 → 일/주 비례 배분)
    const monthKey = period==="month" ? selMonth : (period==="week"?selWeek:selDate).slice(0,7);
    const fixedTotal = FIXED_CATS.reduce((s,c)=>s+num(fixed[monthKey]?.[c]),0);
    let allocFixed = fixedTotal;
    if(period==="day") allocFixed = Math.round(fixedTotal/30);
    else if(period==="week") allocFixed = Math.round(fixedTotal/4.3);

    // 손익
    const grossProfit = totalSettle - totalPurchase;          // 총수익 (정산금 - 재료비)
    const netProfit = grossProfit - allocFixed;               // 순수익
    const feeTotal = totalOrder - totalSettle;                // 수수료 합계
    const purchaseRate = totalSettle>0 ? totalPurchase/totalSettle*100 : 0; // 재료비율

    // 일별 손익 (주/월 뷰용)
    const dailyPnl = dates.map(d=>{
      const ds=num(Object.values(sales[d]?.platforms||{}).reduce((s,p)=>s+num(p.settle),0));
      const dp=PURCHASE_CATS.reduce((s,c)=>s+num(purchases[d]?.[c]),0);
      const df=Math.round(fixedTotal/30);
      return { date:d, settle:ds, purchase:dp, fixed:df, net:ds-dp-df };
    }).filter(r=>r.settle>0||r.purchase>0);

    return { totalOrder,totalSettle,totalPurchase,feeTotal,grossProfit,netProfit,allocFixed,purchaseRate,byPlatform,byCat,dailyPnl,dates };
  },[period,selWeek,selMonth,selDate,sales,purchases,fixed]);

  const diagnose = async () => {
    setLoading(true);
    const { totalOrder,totalSettle,totalPurchase,feeTotal,netProfit,allocFixed,purchaseRate,byPlatform,byCat,dailyPnl } = calc;

    const platDetail = PLATFORMS
      .filter(pl=>byPlatform[pl].order>0)
      .map(pl=>{
        const fee=byPlatform[pl].order-byPlatform[pl].settle;
        const feePct=byPlatform[pl].order>0?(fee/byPlatform[pl].order*100).toFixed(1):0;
        return `  ${pl}: 주문 ${fmtW(byPlatform[pl].order)} → 정산 ${fmtW(byPlatform[pl].settle)} (수수료 ${feePct}%)`;
      }).join("\n");

    const catDetail = PURCHASE_CATS
      .filter(c=>byCat[c]>0)
      .map(c=>`  ${c}: ${fmtW(byCat[c])}`)
      .join("\n");

    const lossdays = dailyPnl.filter(r=>r.net<0).map(r=>`  ${r.date}(${wd(r.date)}): ${fmtW(r.net)}`).join("\n");

    const prompt = `
[기간: ${period==="day"?selDate:period==="week"?`${selWeek} 주`:selMonth+"월"}]

■ 매출 현황
- 총 주문금액: ${fmtW(totalOrder)}
- 총 정산금(실입금): ${fmtW(totalSettle)}
- 수수료 합계: ${fmtW(feeTotal)} (주문금 대비 ${totalOrder>0?(feeTotal/totalOrder*100).toFixed(1):0}%)

■ 플랫폼별
${platDetail || "  데이터 없음"}

■ 발주(재료비) 합계: ${fmtW(totalPurchase)}
- 재료비율(정산금 대비): ${purchaseRate.toFixed(1)}%
- 카테고리별:
${catDetail || "  데이터 없음"}

■ 고정비(기간 배분): ${fmtW(allocFixed)}
■ 총수익(정산-재료비): ${fmtW(calc.grossProfit)}
■ 순수익(총수익-고정비): ${fmtW(netProfit)}

■ 손실 발생일:
${lossdays || "  없음"}

---
위 데이터를 바탕으로 다음을 분석해주세요:
1. 순수익에 가장 큰 타격을 주는 요인 1~2가지
2. 재료비율 평가 (외식업 평균 30~35% 기준)
3. 플랫폼별 실효성 평가 (수수료 대비 실이익)
4. 당장 실행할 수 있는 개선 액션 2가지

5줄 이내로 핵심만. 수치 근거를 반드시 포함할 것.`;

    const sys = "당신은 한국 소규모 외식업 경영 진단 전문가입니다. 감정 없이 데이터 기반으로 냉정하게 진단하고, 실행 가능한 조언을 줍니다.";
    const result = await callClaude(sys, prompt);
    setAiText(result);
    setLoading(false);
  };

  const { totalOrder,totalSettle,totalPurchase,feeTotal,grossProfit,netProfit,allocFixed,purchaseRate,byPlatform,byCat,dailyPnl } = calc;

  return (
    <div style={{display:"flex",flexDirection:"column",gap:14}}>
      {/* 기간 선택 */}
      <div style={{display:"flex",gap:6}}>
        {[["day","일별"],["week","주별"],["month","월별"]].map(([k,l])=>(
          <button key={k} onClick={()=>{setPeriod(k);setAiText("");}}
            style={{flex:1,padding:"9px 0",borderRadius:10,border:"none",cursor:"pointer",
              fontWeight:700,fontSize:13,background:period===k?C.green:C.surfaceAlt,color:period===k?"#fff":C.inkSub}}>
            {l}
          </button>
        ))}
      </div>

      {period==="day" && <input type="date" value={selDate} onChange={e=>{setSelDate(e.target.value);setAiText("");}} style={{...INP,width:"100%",boxSizing:"border-box"}}/>}
      {period==="week" && (
        <div style={{display:"flex",alignItems:"center",gap:8}}>
          <button onClick={()=>{ const d=new Date(selWeek+"T00:00:00"); d.setDate(d.getDate()-7); setSelWeek(d.toISOString().slice(0,10)); setAiText(""); }}
            style={NAV_BTN}>◀</button>
          <div style={{flex:1,textAlign:"center",fontWeight:700,fontSize:14}}>{selWeek} 주</div>
          <button onClick={()=>{ const d=new Date(selWeek+"T00:00:00"); d.setDate(d.getDate()+7); setSelWeek(d.toISOString().slice(0,10)); setAiText(""); }}
            style={NAV_BTN}>▶</button>
        </div>
      )}
      {period==="month" && <input type="month" value={selMonth} onChange={e=>{setSelMonth(e.target.value);setAiText("");}} style={{...INP,width:"100%",boxSizing:"border-box"}}/>}

      {/* 핵심 지표 */}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
        <KPI label="총 주문금액" value={fmtW(totalOrder)} />
        <KPI label="실 정산금" value={fmtW(totalSettle)} color={C.green} />
        <KPI label="수수료" value={fmtW(feeTotal)} sub={totalOrder>0?pct(feeTotal,totalOrder):""} color={C.red} />
        <KPI label="재료비율" value={purchaseRate.toFixed(1)+"%"}
          color={purchaseRate>38?C.red:purchaseRate>33?C.amber:C.green}
          sub={purchaseRate>38?"⚠ 높음":purchaseRate>33?"주의":"정상"} />
        <KPI label="총수익" value={fmtW(grossProfit)} color={grossProfit>=0?C.green:C.red} />
        <KPI label="순수익" value={fmtW(netProfit)} color={netProfit>=0?C.green:C.red} big />
      </div>

      {/* 플랫폼별 수수료 */}
      {Object.values(byPlatform).some(p=>p.order>0) && (
        <Card title="플랫폼별 실수익">
          {PLATFORMS.filter(pl=>byPlatform[pl].order>0).map(pl=>{
            const fee=byPlatform[pl].order-byPlatform[pl].settle;
            const feePct=byPlatform[pl].order>0?(fee/byPlatform[pl].order*100):0;
            const barW=Math.min(100,(byPlatform[pl].settle/totalSettle)*100)||0;
            return(
              <div key={pl} style={{marginBottom:12}}>
                <div style={{display:"flex",justifyContent:"space-between",fontSize:13,marginBottom:4}}>
                  <span style={{fontWeight:700}}>{pl}</span>
                  <span style={{color:C.inkSub,fontSize:12}}>수수료 {feePct.toFixed(1)}% · 정산 {fmtW(byPlatform[pl].settle)}</span>
                </div>
                <div style={{height:6,background:C.surfaceAlt,borderRadius:3,overflow:"hidden"}}>
                  <div style={{height:"100%",width:`${barW}%`,background:feePct>20?C.red:feePct>15?C.amber:C.greenMid,borderRadius:3,transition:"width .4s"}}/>
                </div>
              </div>
            );
          })}
        </Card>
      )}

      {/* 발주 카테고리 */}
      {totalPurchase>0 && (
        <Card title="발주 내역">
          {PURCHASE_CATS.filter(c=>byCat[c]>0).map(c=>(
            <div key={c} style={{display:"flex",justifyContent:"space-between",padding:"5px 0",
              borderBottom:`1px solid ${C.border}`,fontSize:13}}>
              <span style={{color:C.inkSub}}>{c}</span>
              <span style={{fontWeight:700}}>{fmtW(byCat[c])} <span style={{color:C.inkMute,fontWeight:400}}>({pct(byCat[c],totalPurchase)})</span></span>
            </div>
          ))}
          <div style={{display:"flex",justifyContent:"space-between",paddingTop:8,fontWeight:800}}>
            <span>합계</span><span style={{color:C.red}}>{fmtW(totalPurchase)}</span>
          </div>
        </Card>
      )}

      {/* 일별 손익 (주/월 뷰) */}
      {period!=="day" && dailyPnl.length>0 && (
        <Card title="일별 손익">
          {dailyPnl.map(r=>(
            <div key={r.date} style={{display:"flex",justifyContent:"space-between",alignItems:"center",
              padding:"6px 0",borderBottom:`1px solid ${C.border}`}}>
              <span style={{fontSize:12,color:C.inkSub}}>{r.date.slice(5)} ({wd(r.date)})</span>
              <div style={{textAlign:"right"}}>
                <div style={{fontSize:12,color:C.inkMute}}>정산 {fmtW(r.settle)}</div>
                <div style={{fontSize:13,fontWeight:800,color:r.net>=0?C.green:C.red}}>{fmtW(r.net)}</div>
              </div>
            </div>
          ))}
        </Card>
      )}

      {/* 손익 요약 */}
      <Card title="손익 요약">
        <SumRow label="정산금(순매출)" value={fmtW(totalSettle)} />
        <SumRow label="재료비" value={`-${fmtW(totalPurchase)}`} color={C.red} />
        <SumRow label="고정비(배분)" value={`-${fmtW(allocFixed)}`} color={C.amber} />
        <div style={{borderTop:`2px solid ${C.ink}`,marginTop:8,paddingTop:8}}>
          <SumRow label="순수익" value={fmtW(netProfit)} color={netProfit>=0?C.green:C.red} big />
        </div>
      </Card>

      {/* AI 진단 */}
      <GreenBtn onClick={diagnose} disabled={loading} full>
        {loading?"분석 중...":"🔍 AI 경영 진단 실행"}
      </GreenBtn>

      {aiText && (
        <div style={{background:C.surface,borderRadius:14,padding:16,border:`2px solid ${C.green}`,boxShadow:`0 0 0 4px ${C.greenPale}`}}>
          <div style={{fontSize:12,fontWeight:800,color:C.green,marginBottom:10,letterSpacing:1}}>AI 진단 결과</div>
          <div style={{fontSize:14,lineHeight:1.9,whiteSpace:"pre-wrap",color:C.ink}}>{aiText}</div>
        </div>
      )}
    </div>
  );
}

// ── 공통 컴포넌트 ──────────────────────────────────────────────
function Card({title,children}) {
  return (
    <div style={{background:C.surface,borderRadius:14,padding:16,boxShadow:"0 1px 4px rgba(0,0,0,0.06)"}}>
      <div style={{fontWeight:800,fontSize:14,marginBottom:12,color:C.ink}}>{title}</div>
      {children}
    </div>
  );
}

function KPI({label,value,sub,color,big}) {
  return (
    <div style={{background:C.surface,borderRadius:12,padding:"12px 14px",boxShadow:"0 1px 3px rgba(0,0,0,0.05)"}}>
      <div style={{fontSize:11,color:C.inkMute,fontWeight:600,marginBottom:4}}>{label}</div>
      <div style={{fontSize:big?20:16,fontWeight:900,color:color||C.ink}}>{value}</div>
      {sub && <div style={{fontSize:11,color:color||C.inkMute,marginTop:2}}>{sub}</div>}
    </div>
  );
}

function SumRow({label,value,color,big}) {
  return (
    <div style={{display:"flex",justifyContent:"space-between",padding:"5px 0"}}>
      <span style={{fontSize:13,color:C.inkSub}}>{label}</span>
      <span style={{fontSize:big?17:14,fontWeight:big?900:700,color:color||C.ink}}>{value}</span>
    </div>
  );
}

function GreenBtn({children,onClick,disabled,full,ghost}) {
  return (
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

const INP = {
  padding:"9px 12px",borderRadius:8,border:`1.5px solid ${C.border}`,
  fontSize:14,background:C.bg,outline:"none",fontFamily:"inherit",
};
const NAV_BTN = {
  padding:"8px 14px",borderRadius:8,border:`1.5px solid ${C.border}`,
  background:C.surface,cursor:"pointer",fontSize:15,fontFamily:"inherit",
};

// ══════════════════════════════════════════════════════════════
// App Root
// ══════════════════════════════════════════════════════════════
export default function App() {
  const [tab, setTab] = useState(0);
  const [sales, setSales] = useState(()=>LS.get("sales_v3",{}));
  const [purchases, setPurchases] = useState(()=>LS.get("purch_v3",{}));
  const [fixed, setFixed] = useState(()=>LS.get("fixed_v3",{}));

  useEffect(()=>{ LS.set("sales_v3",sales); },[sales]);
  useEffect(()=>{ LS.set("purch_v3",purchases); },[purchases]);
  useEffect(()=>{ LS.set("fixed_v3",fixed); },[fixed]);

  return (
    <div style={{fontFamily:"'Apple SD Gothic Neo','Noto Sans KR',sans-serif",background:C.bg,minHeight:"100vh",maxWidth:480,margin:"0 auto"}}>
      <div style={{background:C.green,padding:"18px 18px 14px",color:"#fff"}}>
        <div style={{fontSize:10,fontWeight:700,letterSpacing:3,opacity:.6,marginBottom:3}}>PROFIT TRACKER</div>
        <div style={{fontSize:22,fontWeight:900}}>매입매출 관리</div>
        <div style={{fontSize:12,opacity:.75,marginTop:3}}>{todayStr()} ({wd(todayStr())}요일)</div>
      </div>

      <div style={{display:"flex",background:C.surface,borderBottom:`1px solid ${C.border}`,position:"sticky",top:0,zIndex:10}}>
        {TABS.map((t,i)=>(
          <button key={i} onClick={()=>setTab(i)}
            style={{flex:1,padding:"12px 2px",border:"none",background:"none",cursor:"pointer",
              fontSize:12,fontWeight:tab===i?800:500,
              color:tab===i?C.green:C.inkMute,
              borderBottom:`3px solid ${tab===i?C.green:"transparent"}`,transition:"all .12s"}}>
            {t}
          </button>
        ))}
      </div>

      <div style={{padding:"14px 14px 80px"}}>
        {tab===0 && <SalesInputTab sales={sales} setSales={setSales}/>}
        {tab===1 && <PurchaseInputTab purchases={purchases} setPurchases={setPurchases}/>}
        {tab===2 && <FixedCostTab fixed={fixed} setFixed={setFixed}/>}
        {tab===3 && <DiagnosisTab sales={sales} purchases={purchases} fixed={fixed}/>}
      </div>
    </div>
  );
}
