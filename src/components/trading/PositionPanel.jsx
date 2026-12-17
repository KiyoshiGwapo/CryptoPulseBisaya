import { useEffect, useState } from 'react'
import { Panel } from './Panel'
import { Kv } from './QuantLab'

/**
 * Paper-trading futures positions on the REAL live price. Only the position is
 * simulated: no orders are sent anywhere and no API keys are used.
 */

const KEY = 'cpb:ts:paper'
const START = 10000
const TAKER = 0.0004
const MAKER = 0.0002
const MMR = 0.005
const QUICK = [5, 10, 20, 50, 100]

const fresh = () => ({ balance: START, positions: [], orders: [], history: [] })

function read() {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (!p || typeof p.balance !== 'number') return fresh()
    return {
      balance: p.balance,
      positions: Array.isArray(p.positions) ? p.positions : [],
      orders: Array.isArray(p.orders) ? p.orders : [],
      history: Array.isArray(p.history) ? p.history : [],
    }
  } catch {
    return fresh()
  }
}

const dp = (v) => (v >= 1000 ? 1 : v >= 10 ? 2 : 4)
const px = (v) => (v == null || !isFinite(v) ? '—' : v.toLocaleString('en-US', { minimumFractionDigits: dp(v), maximumFractionDigits: dp(v) }))
const usd = (v) => (v == null || !isFinite(v) ? '—' : `${v >= 0 ? '+' : '-'}${Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`)
const plain = (v) => (v == null || !isFinite(v) ? '—' : v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
const qtyFmt = (v) => (v >= 1 ? v.toFixed(3) : v.toFixed(5))
const tone = (v) => (v > 0 ? 'ts-green' : v < 0 ? 'ts-red' : 'ts-dim')

const dir = (side) => (side === 'long' ? 1 : -1)
const pnlOf = (p, price) => dir(p.side) * (price - p.entry) * p.qty
const liqOf = (side, entry, lev) => (side === 'long' ? entry * (1 - 1 / lev + MMR) : entry * (1 + 1 / lev - MMR))

function makePosition(o, entry, fee) {
  const notional = o.margin * o.lev
  return {
    id: `${Date.now()}${Math.random().toString(36).slice(2, 6)}`,
    coin: o.coin,
    side: o.side,
    lev: o.lev,
    margin: o.margin,
    qty: notional / entry,
    entry,
    liq: liqOf(o.side, entry, o.lev),
    tp: o.tp,
    sl: o.sl,
    fee,
    mark: entry,
    t: Date.now(),
  }
}

function closeTrade(state, p, exit, reason) {
  const gross = reason === 'LIQUIDATED' ? -p.margin : pnlOf(p, exit)
  const closeFee = reason === 'LIQUIDATED' ? 0 : p.qty * exit * TAKER
  const realised = gross - p.fee - closeFee
  return {
    ...state,
    balance: state.balance + Math.max(0, p.margin + gross - closeFee),
    positions: state.positions.filter((x) => x.id !== p.id),
    history: [{ id: p.id, coin: p.coin, side: p.side, lev: p.lev, qty: p.qty, entry: p.entry, exit, pnl: realised, reason, t: Date.now() }, ...state.history].slice(0, 50),
  }
}

/** Pure price-tick step: fill limit orders, then check TP / SL / liquidation. */
function tick(state, coin, last, mark) {
  let st = state
  let changed = false
  for (const o of state.orders) {
    if (o.coin !== coin) continue
    const hit = o.side === 'long' ? last <= o.price : last >= o.price
    if (!hit) continue
    const fee = o.margin * o.lev * MAKER
    st = { ...st, orders: st.orders.filter((x) => x.id !== o.id), positions: [...st.positions, makePosition(o, o.price, fee)] }
    changed = true
  }
  for (const p of st.positions) {
    if (p.coin !== coin) continue
    let reason = null
    let exit = last
    const long = p.side === 'long'
    if (long ? last <= p.liq : last >= p.liq) {
      reason = 'LIQUIDATED'
      exit = p.liq
    } else if (p.sl && (long ? last <= p.sl : last >= p.sl)) {
      reason = 'SL'
      exit = p.sl
    } else if (p.tp && (long ? last >= p.tp : last <= p.tp)) {
      reason = 'TP'
      exit = p.tp
    }
    if (reason) {
      st = closeTrade(st, p, exit, reason)
      changed = true
    } else if (p.mark !== mark) {
      st = { ...st, positions: st.positions.map((x) => (x.id === p.id ? { ...x, mark } : x)) }
      changed = true
    }
  }
  return changed ? st : state
}

export function PositionPanel({ s }) {
  const [st, setSt] = useState(read)
  const [side, setSide] = useState('long')
  const [type, setType] = useState('MARKET')
  const [limit, setLimit] = useState('')
  const [margin, setMargin] = useState('100')
  const [lev, setLev] = useState(10)
  const [tp, setTp] = useState('')
  const [sl, setSl] = useState('')
  const [err, setErr] = useState('')

  const last = s.last
  const mark = s.mark ?? s.last

  useEffect(() => {
    if (last == null) return
    setSt((prev) => tick(prev, s.coin, last, mark))
  }, [last, mark, s.coin])

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(st))
    } catch {
      /* private mode */
    }
  }, [st])

  const isLimit = type === 'LIMIT'
  const limitNum = parseFloat(limit)
  const limitPx = isLimit ? (limit === '' ? last : limitNum) : null
  const marginNum = parseFloat(margin)
  const entry = isLimit ? limitPx : side === 'long' ? s.ask ?? last : s.bid ?? last
  const levNum = Math.min(125, Math.max(1, Math.round(lev) || 1))
  const validForm = isFinite(marginNum) && marginNum > 0 && entry > 0 && isFinite(entry)
  const notional = validForm ? marginNum * levNum : null
  const qty = validForm ? notional / entry : null
  const liq = validForm ? liqOf(side, entry, levNum) : null
  const fee = validForm ? notional * (isLimit ? MAKER : TAKER) : null

  const open = () => {
    setErr('')
    if (!validForm) return setErr('INVALID MARGIN OR PRICE')
    const tpN = tp === '' ? null : parseFloat(tp)
    const slN = sl === '' ? null : parseFloat(sl)
    if ((tp !== '' && !(tpN > 0)) || (sl !== '' && !(slN > 0))) return setErr('INVALID TP / SL')
    const long = side === 'long'
    if (tpN && (long ? tpN <= entry : tpN >= entry)) return setErr('TP ON WRONG SIDE OF ENTRY')
    if (slN && (long ? slN >= entry : slN <= entry)) return setErr('SL ON WRONG SIDE OF ENTRY')
    if (marginNum + fee > st.balance) return setErr('NOT ENOUGH BALANCE')
    const o = { id: `${Date.now()}${Math.random().toString(36).slice(2, 6)}`, coin: s.coin, side, lev: levNum, margin: marginNum, tp: tpN, sl: slN, price: limitPx }
    if (isLimit) {
      const marketable = long ? limitPx >= last : limitPx <= last
      if (marketable) {
        // limit already through the market: it would fill immediately, so say so rather than fake it
        return setErr(long ? 'BUY LIMIT MUST BE BELOW LAST PRICE' : 'SELL LIMIT MUST BE ABOVE LAST PRICE')
      }
      setSt((p) => ({ ...p, balance: p.balance - marginNum, orders: [...p.orders, o] }))
    } else {
      setSt((p) => ({ ...p, balance: p.balance - marginNum - fee, positions: [...p.positions, makePosition(o, entry, fee)] }))
    }
  }

  const closeNow = (p) => {
    const price = p.coin === s.coin ? last : p.mark
    setSt((prev) => {
      const cur = prev.positions.find((x) => x.id === p.id)
      return cur ? closeTrade(prev, cur, price, 'MANUAL') : prev
    })
  }
  const cancel = (o) => setSt((p) => ({ ...p, balance: p.balance + o.margin, orders: p.orders.filter((x) => x.id !== o.id) }))
  const reset = () => setSt(fresh())

  const markOf = (p) => (p.coin === s.coin ? mark : p.mark)
  const locked = st.positions.reduce((a, p) => a + p.margin, 0) + st.orders.reduce((a, o) => a + o.margin, 0)
  const upnl = st.positions.reduce((a, p) => a + pnlOf(p, markOf(p)), 0)
  const equity = st.balance + locked + upnl
  const realised = st.history.reduce((a, h) => a + h.pnl, 0)
  const long = side === 'long'

  return (
    <Panel title="POSITIONS · PAPER TRADING" subtitle={`${s.pair} PERP · LIVE ${s.exchange} PRICE`} badge="SIMULATED" badgeTone="amber" className="ts-fut-wide">
      <div className="ts-fut-body ts-pos">
        <div className="ts-fut-kvs ts-pos-wallet">
          <Kv label="BALANCE" value={st.balance} display={`${plain(st.balance)} USDT`} tone="white" />
          <Kv label="EQUITY" value={equity} display={`${plain(equity)} USDT`} tone={equity >= START ? 'green' : 'red'} />
          <Kv label="UNREALISED PnL" value={upnl} display={usd(upnl)} tone={upnl >= 0 ? 'green' : 'red'} />
          <Kv label="TOTAL REALISED PnL" value={realised} display={usd(realised)} tone={realised >= 0 ? 'green' : 'red'} />
          <button type="button" className="ts-pos-reset" onClick={reset}>RESET</button>
        </div>

        <div className="ts-pos-form">
          <div className="ts-pos-row">
            <div className="ts-view-tabs">
              <button type="button" className={`ts-view-tab ts-pos-long ${long ? 'is-active' : ''}`} onClick={() => setSide('long')}>LONG / BUY</button>
              <button type="button" className={`ts-view-tab ts-pos-short ${!long ? 'is-active' : ''}`} onClick={() => setSide('short')}>SHORT / SELL</button>
            </div>
            <div className="ts-view-tabs">
              {['MARKET', 'LIMIT'].map((t) => (
                <button key={t} type="button" className={`ts-view-tab ${type === t ? 'is-active' : ''}`} onClick={() => { setType(t); if (t === 'LIMIT' && limit === '') setLimit(String(last)) }}>{t}</button>
              ))}
            </div>
          </div>

          <div className="ts-pos-grid">
            {isLimit && (
              <label className="ts-pos-field">
                <span>LIMIT PRICE</span>
                <input type="number" step="any" value={limit} placeholder={String(last)} onChange={(e) => setLimit(e.target.value)} />
              </label>
            )}
            <label className="ts-pos-field">
              <span>MARGIN (USDT)</span>
              <input type="number" step="any" min="0" value={margin} onChange={(e) => setMargin(e.target.value)} />
            </label>
            <label className="ts-pos-field">
              <span>LEVERAGE (1-125X)</span>
              <input type="number" min="1" max="125" step="1" value={lev} onChange={(e) => setLev(e.target.value === '' ? '' : Math.min(125, Math.max(1, +e.target.value)))} />
            </label>
            <label className="ts-pos-field">
              <span>TAKE PROFIT</span>
              <input type="number" step="any" value={tp} placeholder="OPTIONAL" onChange={(e) => setTp(e.target.value)} />
            </label>
            <label className="ts-pos-field">
              <span>STOP LOSS</span>
              <input type="number" step="any" value={sl} placeholder="OPTIONAL" onChange={(e) => setSl(e.target.value)} />
            </label>
          </div>

          <div className="ts-pos-quick">
            {QUICK.map((q) => (
              <button key={q} type="button" className={`ts-view-tab ${levNum === q ? 'is-active' : ''}`} onClick={() => setLev(q)}>{q}x</button>
            ))}
          </div>

          <div className="ts-fut-kvs ts-pos-preview">
            <Kv label="ENTRY" value={entry} display={px(entry)} tone="cyan" />
            <Kv label="POSITION SIZE" value={notional} display={notional == null ? '—' : `${plain(notional)} USDT`} tone="white" />
            <Kv label={`QTY (${s.coin})`} value={qty} display={qty == null ? '—' : qtyFmt(qty)} tone="white" />
            <Kv label="EST. LIQ. PRICE" value={liq} display={px(liq)} tone="amber" />
            <Kv label={`FEE (${isLimit ? '0.02% MAKER' : '0.04% TAKER'})`} value={fee} display={fee == null ? '—' : `${plain(fee)} USDT`} tone="dim" />
          </div>

          <button type="button" className={`ts-pos-open ${long ? 'is-long' : 'is-short'}`} onClick={open}>
            {isLimit ? 'PLACE ' : 'OPEN '}{long ? 'LONG' : 'SHORT'} {s.coin}
          </button>
          {err && <span className="ts-pos-err">{err}</span>}
        </div>

        <span className="ts-kv-label">OPEN POSITIONS ({st.positions.length})</span>
        <div className="ts-pos-table">
          <div className="ts-pos-head">
            <span>SIDE</span><span>COIN</span><span>SIZE</span><span>ENTRY</span><span>MARK</span><span>LIQ</span><span>MARGIN</span><span>uPnL (ROE)</span><span>TP / SL</span><span />
          </div>
          {st.positions.length === 0 && <div className="ts-pos-empty">NO OPEN POSITIONS</div>}
          {st.positions.map((p) => {
            const m = markOf(p)
            const u = pnlOf(p, m)
            const roe = (u / p.margin) * 100
            return (
              <div key={p.id} className="ts-pos-line">
                <span className={p.side === 'long' ? 'ts-green' : 'ts-red'}>{p.side.toUpperCase()} {p.lev}x</span>
                <span>{p.coin}</span>
                <span>{qtyFmt(p.qty)}</span>
                <span>{px(p.entry)}</span>
                <span>{px(m)}</span>
                <span className="ts-amber">{px(p.liq)}</span>
                <span>{plain(p.margin)}</span>
                <span className={tone(u)}>{usd(u)} ({roe >= 0 ? '+' : ''}{roe.toFixed(2)}%)</span>
                <span className="ts-dim">{p.tp ? px(p.tp) : '—'} / {p.sl ? px(p.sl) : '—'}</span>
                <button type="button" className="ts-pos-x" onClick={() => closeNow(p)}>CLOSE</button>
              </div>
            )
          })}
        </div>

        {st.orders.length > 0 && (
          <>
            <span className="ts-kv-label">OPEN ORDERS ({st.orders.length})</span>
            <div className="ts-pos-table">
              {st.orders.map((o) => (
                <div key={o.id} className="ts-pos-order">
                  <span className={o.side === 'long' ? 'ts-green' : 'ts-red'}>{o.side === 'long' ? 'BUY' : 'SELL'} LIMIT {o.lev}x</span>
                  <span>{o.coin}</span>
                  <span>@ {px(o.price)}</span>
                  <span>{plain(o.margin)} USDT</span>
                  <span className="ts-dim">{o.tp ? px(o.tp) : '—'} / {o.sl ? px(o.sl) : '—'}</span>
                  <button type="button" className="ts-pos-x" onClick={() => cancel(o)}>CANCEL</button>
                </div>
              ))}
            </div>
          </>
        )}

        <span className="ts-kv-label">HISTORY ({st.history.length})</span>
        <div className="ts-pos-table">
          {st.history.length === 0 && <div className="ts-pos-empty">NO CLOSED TRADES</div>}
          {st.history.slice(0, 10).map((h) => (
            <div key={h.id} className="ts-pos-order">
              <span className={h.side === 'long' ? 'ts-green' : 'ts-red'}>{h.side.toUpperCase()} {h.lev}x</span>
              <span>{h.coin}</span>
              <span>{px(h.entry)} → {px(h.exit)}</span>
              <span className={tone(h.pnl)}>{usd(h.pnl)} USDT</span>
              <span className={h.reason === 'LIQUIDATED' || h.reason === 'SL' ? 'ts-red' : h.reason === 'TP' ? 'ts-green' : 'ts-dim'}>{h.reason}</span>
            </div>
          ))}
        </div>

        <p className="ts-fut-note">Simulated on the live {s.exchange} price. Only your position is paper: no orders are sent and no keys are used. Fees 0.04% taker / 0.02% maker, isolated margin.</p>
      </div>
    </Panel>
  )
}
