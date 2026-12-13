import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Lock, Mail, Shield, Sparkles, User } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function LoginPage() {
  const { login } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = location.state?.from;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const performLogin = async (loginEmail, loginPassword) => {
    setError('');
    const res = await login(loginEmail, loginPassword);
    if (!res.success) {
      setError(res.error);
      return;
    }
    if (fromPath) {
      navigate(fromPath, { replace: true });
    } else if (res.user.role === 'admin') {
      navigate('/admin', { replace: true });
    } else {
      navigate('/bookings', { replace: true });
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    performLogin(email, password);
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid w-full grid-cols-1 overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-xl md:grid-cols-2">
        {/* Left Visual Panel */}
        <div className="relative hidden flex-col justify-between bg-zinc-950 p-10 text-white md:flex">
          <img
            src="https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=900&q=80"
            alt="Event hall"
            className="absolute inset-0 h-full w-full object-cover opacity-30"
          />
          <div className="relative">
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-300">
              <Sparkles className="h-3.5 w-3.5" />
              EventEase Portal
            </span>
            <h2 className="mt-6 font-display text-3xl font-semibold leading-tight">
              Welcome back to effortless event planning.
            </h2>
            <p className="mt-3 text-sm text-zinc-300 leading-relaxed">
              Manage your venue reservations, customize additional services, and review itemized
              billing snapshots in one place.
            </p>
          </div>

          <div className="relative rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
              Quick Demo Access
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => performLogin('ananya@example.com', 'Customer@123')}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-white/95 px-3 py-2 text-xs font-semibold text-zinc-900 hover:bg-white cursor-pointer"
              >
                <User className="h-3.5 w-3.5 text-amber-700" />
                Customer Demo
              </button>
              <button
                type="button"
                onClick={() => performLogin('admin@eventease.com', 'Admin@123')}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-400 cursor-pointer"
              >
                <Shield className="h-3.5 w-3.5" />
                Admin Demo
              </button>
            </div>
          </div>
        </div>

        {/* Right Form */}
        <div className="p-8 sm:p-10">
          <h1 className="font-display text-3xl font-semibold text-zinc-950">Sign In</h1>
          <p className="mt-1.5 text-sm text-zinc-500">
            Enter your credentials to access your EventEase account.
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-5">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3 h-4 w-4 text-zinc-400" />
                <input
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 pl-10 pr-4 py-2.5 text-sm focus:border-amber-600 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3 h-4 w-4 text-zinc-400" />
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 pl-10 pr-4 py-2.5 text-sm focus:border-amber-600 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <p className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-950 py-3 text-sm font-semibold text-white transition hover:bg-amber-800 cursor-pointer"
            >
              Sign In
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {/* Mobile Quick Demo */}
          <div className="mt-6 md:hidden rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Quick Demo Sign-In
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => performLogin('ananya@example.com', 'Customer@123')}
                className="rounded-lg border border-zinc-300 bg-white py-2 text-xs font-semibold text-zinc-900"
              >
                Customer Demo
              </button>
              <button
                type="button"
                onClick={() => performLogin('admin@eventease.com', 'Admin@123')}
                className="rounded-lg bg-amber-500 py-2 text-xs font-semibold text-zinc-950"
              >
                Admin Demo
              </button>
            </div>
          </div>

          <p className="mt-6 text-center text-sm text-zinc-600">
            New to EventEase?{' '}
            <Link to="/register" className="font-semibold text-amber-800 hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
