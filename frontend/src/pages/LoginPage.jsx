import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Leaf, ArrowRight, Sparkles, Lock, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { resolveImageUrl } from '../api/client';

export default function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(email, password);
      showToast('Welcome back to VerdantPulse!', 'success');
      navigate('/overview');
    } catch (err) {
      showToast(err.response?.data?.error || 'Invalid email or password.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoFill = async () => {
    setEmail('demo@verdant.app');
    setPassword('PlantCare123!');
    setLoading(true);
    try {
      await login('demo@verdant.app', 'PlantCare123!');
      showToast('Signed into the demo botanical workspace!', 'success');
      navigate('/overview');
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not sign into demo account.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
        background: 'var(--bg-cream)',
      }}
    >
      {/* Left Hero Panel */}
      <div
        style={{
          background: 'linear-gradient(160deg, #102a1f 0%, #1b4332 60%, #2d6a4f 100%)',
          color: '#fff',
          padding: '48px 44px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="sidebar-logo">
            <Leaf size={22} />
          </div>
          <div>
            <div style={{ fontFamily: 'Plus Jakarta Sans', fontWeight: 800, fontSize: '1.25rem' }}>
              VerdantPulse
            </div>
            <div style={{ fontSize: '0.75rem', color: '#a7d7bc', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              Botanical Care Platform
            </div>
          </div>
        </div>

        <div style={{ maxWidth: 460, margin: '40px 0' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              borderRadius: 999,
              background: 'rgba(116,198,157,0.18)',
              color: '#b7e4c7',
              fontSize: '0.78rem',
              fontWeight: 600,
              marginBottom: 18,
            }}
          >
            <Sparkles size={14} /> Intelligent Watering Automation
          </span>
          <h1 style={{ color: '#fff', fontSize: 'clamp(1.9rem, 3vw, 2.6rem)', lineHeight: 1.15, marginBottom: 16 }}>
            Every plant watered right on time.
          </h1>
          <p style={{ color: '#d8f3dc', fontSize: '1rem', lineHeight: 1.65 }}>
            Track custom watering intervals, inspect interactive schedules & calendars, monitor plant care logs, and export detailed botanical analytics.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginTop: 28 }}>
            {[
              { img: '/uploads/defaults/monstera.jpg', label: 'Monstera' },
              { img: '/uploads/defaults/money-plant.jpg', label: 'Money Plant' },
              { img: '/uploads/defaults/peace-lily.jpg', label: 'Peace Lily' },
            ].map((item) => (
              <div
                key={item.label}
                style={{
                  borderRadius: 14,
                  overflow: 'hidden',
                  border: '1px solid rgba(255,255,255,0.16)',
                  background: 'rgba(255,255,255,0.06)',
                }}
              >
                <img
                  src={resolveImageUrl(item.img)}
                  alt={item.label}
                  style={{ width: '100%', height: 100, objectFit: 'cover', display: 'block' }}
                />
                <div style={{ padding: '6px 10px', fontSize: '0.75rem', fontWeight: 600, color: '#e9f5ee' }}>
                  {item.label}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ fontSize: '0.82rem', color: '#a7d7bc' }}>
          Private per-user botanical records • Automated SQLite persistence
        </div>
      </div>

      {/* Right Sign-in Form */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '40px 24px',
        }}
      >
        <div className="card animate-in" style={{ width: '100%', maxWidth: 440, padding: 34 }}>
          <h2 style={{ fontSize: '1.6rem', marginBottom: 6 }}>Sign in to your garden</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: 24 }}>
            Access your private plants, watering schedules, and analytics.
          </p>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <div style={{ position: 'relative' }}>
                <Mail
                  size={16}
                  style={{ position: 'absolute', left: 12, top: 13, color: 'var(--text-muted)' }}
                />
                <input
                  type="email"
                  className="form-input"
                  style={{ paddingLeft: 38 }}
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Password</label>
              <div style={{ position: 'relative' }}>
                <Lock
                  size={16}
                  style={{ position: 'absolute', left: 12, top: 13, color: 'var(--text-muted)' }}
                />
                <input
                  type="password"
                  className="form-input"
                  style={{ paddingLeft: 38 }}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary" style={{ marginTop: 6, height: 44 }} disabled={loading}>
              {loading ? 'Signing in...' : 'Sign In'}
              <ArrowRight size={16} />
            </button>
          </form>

          <div
            style={{
              marginTop: 20,
              padding: 14,
              borderRadius: 12,
              background: 'var(--bg-sage)',
              border: '1px solid rgba(27,67,50,0.12)',
            }}
          >
            <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--forest-800)', marginBottom: 6 }}>
              Want to explore right away?
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: 10 }}>
              Demo account: <code>demo@verdant.app</code> / <code>PlantCare123!</code>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ width: '100%' }}
              onClick={handleDemoFill}
              disabled={loading}
            >
              <Sparkles size={14} /> One-Click Demo Sign In
            </button>
          </div>

          <p style={{ textAlign: 'center', marginTop: 22, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
            New to VerdantPulse?{' '}
            <Link to="/register" style={{ color: 'var(--forest-800)', fontWeight: 700 }}>
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
