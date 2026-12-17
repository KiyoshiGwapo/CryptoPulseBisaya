import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Eye, EyeOff, Lock, LogIn, User } from 'lucide-react'
import { navigate } from '../lib/router'
import { signIn, DEFAULT_USERNAME, DEFAULT_PASSWORD } from '../lib/auth'
import './login.css'

const FACES = [
  { key: 'front', ticker: 'BTC / USD', value: '60,914.20', change: '+2.41%', bars: [40, 62, 48, 74, 58, 88, 70] },
  { key: 'back', ticker: 'ETH / USD', value: '3,412.80', change: '+1.18%', bars: [30, 44, 52, 46, 64, 58, 72] },
  { key: 'right', ticker: 'SOL / USD', value: '184.37', change: '+3.06%', bars: [22, 38, 34, 55, 49, 68, 80] },
  { key: 'left', ticker: 'QUANT MODEL', value: 'EDGE +2.7¢', change: 'SWARM LIVE', bars: [48, 36, 60, 42, 70, 52, 78] },
  { key: 'top', ticker: 'WIN RATE', value: '68.4%', change: '473 FILLS', bars: [35, 52, 45, 66, 60, 82, 74] },
  { key: 'bottom', ticker: 'MONTE CARLO', value: 'P(UP) 0.61', change: 'N = 2,000', bars: [44, 58, 40, 62, 50, 71, 64] },
]

export function LoginPage() {
  const rootRef = useRef(null)
  const timerRef = useRef(null)
  const [username, setUsername] = useState(DEFAULT_USERNAME)
  const [password, setPassword] = useState(DEFAULT_PASSWORD)
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(
    () => () => {
      window.clearTimeout(timerRef.current)
    },
    [],
  )

  const onMove = (e) => {
    const el = rootRef.current
    if (!el) return
    const x = (e.clientX / window.innerWidth - 0.5) * 2
    const y = (e.clientY / window.innerHeight - 0.5) * 2
    el.style.setProperty('--tx', `${(x * 16).toFixed(2)}deg`)
    el.style.setProperty('--ty', `${(-y * 12).toFixed(2)}deg`)
  }

  const onLeave = () => {
    const el = rootRef.current
    if (!el) return
    el.style.setProperty('--tx', '0deg')
    el.style.setProperty('--ty', '0deg')
  }

  const onSubmit = (e) => {
    e.preventDefault()
    if (busy) return
    setError('')
    setBusy(true)
    timerRef.current = window.setTimeout(() => {
      if (signIn(username, password)) {
        navigate('/trading')
      } else {
        setBusy(false)
        setError('Wrong username or password. Use the default login below.')
      }
    }, 420)
  }

  const goHome = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
    e.preventDefault()
    navigate('/')
  }

  return (
    <div className="lg-root" ref={rootRef} onMouseMove={onMove} onMouseLeave={onLeave}>
      {/* 3D decoration */}
      <div className="lg-stage" aria-hidden="true">
        <div className="lg-grid" />
        <div className="lg-ring r2" />
        <div className="lg-ring r1" />
        <div className="lg-ring r3" />

        <div className="lg-tilt">
          <div className="lg-cube">
            {FACES.map((f) => (
              <div key={f.key} className={`lg-face lg-face--${f.key}`}>
                <span className="lg-face-ticker">{f.ticker}</span>
                <span className="lg-face-value">{f.value}</span>
                <span className="lg-face-change">{f.change}</span>
                <div className="lg-face-bars">
                  {f.bars.map((b, i) => (
                    <span key={i} style={{ height: `${b}%` }} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg-chip c1">
          <span className="lg-dot" /> BTC / USD <b>$60,914</b> <em>+2.41%</em>
        </div>
        <div className="lg-chip c2">
          <span className="lg-dot lg-dot--amber" /> EDGE <b>+2.7¢</b> <em>LIVE</em>
        </div>
        <div className="lg-chip c3">
          <span className="lg-dot" /> SWARM P(UP) <b>0.61</b>
        </div>
        <div className="lg-chip c4">
          <span className="lg-dot lg-dot--amber" /> MONTE CARLO <b>N = 2,000</b>
        </div>
      </div>

      <main className="lg-main">
        <a className="lg-back" href="/" onClick={goHome}>
          <ArrowLeft size={13} /> CryptoPulse Bisaya
        </a>

        <form className={`lg-card ${error ? 'is-error' : ''}`} onSubmit={onSubmit} noValidate>
          <div className="lg-card-top">
            <span className="lg-mark">Q</span>
            <span className="lg-eyebrow">QUANT // TRADING SYSTEM</span>
          </div>

          <h1 className="lg-title">Sign in to the desk</h1>
          <p className="lg-sub">
            Open the simulated trading dashboard. No database: this login is checked in your browser only.
          </p>

          <label className="lg-label" htmlFor="lg-user">
            Username
          </label>
          <div className="lg-field">
            <User size={15} className="lg-field-icon" aria-hidden="true" />
            <input
              id="lg-user"
              className="lg-input"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="username"
            />
          </div>

          <label className="lg-label" htmlFor="lg-pass">
            Password
          </label>
          <div className="lg-field">
            <Lock size={15} className="lg-field-icon" aria-hidden="true" />
            <input
              id="lg-pass"
              className="lg-input"
              type={show ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              placeholder="password"
            />
            <button
              type="button"
              className="lg-eye"
              onClick={() => setShow((s) => !s)}
              aria-label={show ? 'Hide password' : 'Show password'}
              title={show ? 'Hide password' : 'Show password'}
            >
              {show ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>

          {error && (
            <p className="lg-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="lg-submit" disabled={busy}>
            {busy ? 'Checking…' : 'Log in'} {!busy && <LogIn size={15} />}
          </button>

          <div className="lg-hint">
            <span className="lg-hint-title">Default login</span>
            <span>
              <b>Username</b> {DEFAULT_USERNAME}
            </span>
            <span>
              <b>Password</b> {DEFAULT_PASSWORD}
            </span>
          </div>
        </form>

        <p className="lg-foot">Simulated data only · Not financial advice</p>
      </main>
    </div>
  )
}
