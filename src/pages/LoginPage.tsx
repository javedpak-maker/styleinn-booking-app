import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Lock,
  Mail,
  ArrowRight,
  ArrowLeft,
  ExternalLink,
  CheckCircle2,
  KeyRound,
  MessageCircle
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { isSupabaseConfigured, STYLEINN_WHATSAPP } from '../lib/supabase';
import { buildWhatsAppUrl } from '../lib/formatters';

export const LoginPage: React.FC = () => {
  const { enterDemoMode, signInWithPassword, sendPasswordResetEmail } = useApp();
  const navigate = useNavigate();

  const [view, setView] = useState<'login' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [resetSent, setResetSent] = useState(false);

  const handleTryDemo = () => {
    enterDemoMode();
    navigate('/?demo=true');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    const res = await signInWithPassword(email.trim(), password);
    setSubmitting(false);
    if (res.error) {
      setError(res.error);
    } else {
      navigate('/');
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResetSent(false);
    setSubmitting(true);
    const res = await sendPasswordResetEmail(email.trim());
    setSubmitting(false);
    if (res.error) {
      setError(res.error);
    } else {
      setResetSent(true);
    }
  };

  const whatsappSales = buildWhatsAppUrl(
    STYLEINN_WHATSAPP,
    'Assalam-o-Alaikum Style Inn! I would like to purchase the Clinic & Salon Booking System (Rs. 9,999).'
  );

  const whatsappResetSupport = buildWhatsAppUrl(
    STYLEINN_WHATSAPP,
    `Assalam-o-Alaikum Style Inn Support! I forgot my login password for ${email || 'my clinic/salon account'}. Please help me reset it.`
  );

  return (
    <div className="min-h-screen bg-[#FAF8F5] px-4 py-8 sm:px-6 lg:flex lg:items-center lg:justify-center">
      <div className="mx-auto grid w-full max-w-5xl gap-8 lg:grid-cols-12 lg:items-center">
        {/* Left Editorial Pitch */}
        <div className="space-y-5 lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#E7E4DD] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0F766E] shadow-xs">
            <span className="h-2 w-2 rounded-full bg-[#0F766E]" />
            StyleInn Booking • styleinn.co.uk
          </div>

          <h1 className="font-heading text-3xl font-extrabold tracking-tight text-[#141619] sm:text-4xl">
            Clinic &amp; Salon Reception, Token Queue &amp; Online Booking.
          </h1>

          <p className="text-sm leading-relaxed text-[#4B5563] sm:text-base">
            Built for Pakistani doctors, dental clinics, dermatologists, and beauty studios.
            Eliminate double-bookings, send crisp WhatsApp token slips, and track daily cash
            drawer collections — even when the internet drops.
          </p>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {[
              'Shareable /book/your-clinic link',
              'HD WhatsApp Token Cards & 80mm Print',
              'Owner PIN Lock vs. Receptionist Mode',
              'Offline-First PWA + Android & Windows'
            ].map((item) => (
              <div
                key={item}
                className="flex items-center gap-2 rounded-xl border border-[#E7E4DD] bg-white px-3.5 py-2.5 text-xs font-medium text-[#141619]"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0F766E]" />
                <span>{item}</span>
              </div>
            ))}
          </div>

          {/* Prominent 1-Click Demo CTA */}
          <div className="rounded-2xl border border-[#0F766E]/25 bg-white p-5 shadow-editorial">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-heading text-base font-bold text-[#141619]">
                  Instant Interactive Demo
                </p>
                <p className="text-xs text-[#6B7280]">
                  Pre-loaded with Al-Shifa Dental &amp; Skin Clinic, Lahore
                </p>
              </div>
              <span className="font-mono-num rounded-lg bg-[#FAF8F5] px-2.5 py-1 text-xs font-bold text-[#0F766E]">
                Rs. 9,999
              </span>
            </div>

            <button
              type="button"
              onClick={handleTryDemo}
              className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#0D635C]"
            >
              <Sparkles className="h-4 w-4" />
              Try Live Demo (No Login Needed)
              <ArrowRight className="h-4 w-4" />
            </button>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <Link
                to="/book/demo"
                className="inline-flex items-center gap-1 font-semibold text-[#0F766E] hover:underline"
              >
                Preview Patient Self-Booking Link <ExternalLink className="h-3.5 w-3.5" />
              </Link>
              <a
                href={whatsappSales}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[#6B7280] hover:text-[#141619]"
              >
                WhatsApp Style Inn Sales
              </a>
            </div>
          </div>
        </div>

        {/* Right Client Login / Forgot Password Card */}
        <div className="lg:col-span-6">
          <div className="rounded-2xl border border-[#E7E4DD] bg-white p-6 shadow-editorial sm:p-8">
            {view === 'login' ? (
              <>
                <h2 className="font-heading text-xl font-bold text-[#141619]">
                  Client &amp; Clinic Sign In
                </h2>
                <p className="mt-1 text-xs text-[#6B7280]">
                  Sign in with your Style Inn tenant email &amp; password.
                </p>

                {!isSupabaseConfigured && (
                  <div className="mt-4 rounded-xl border border-[#D97706]/30 bg-[#D97706]/5 px-3.5 py-2.5 text-xs text-[#92400E]">
                    Supabase keys are not configured in this environment. Use{' '}
                    <strong>Try Live Demo</strong> to test every feature locally.
                  </div>
                )}

                <form onSubmit={handleLogin} className="mt-5 space-y-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#374151]">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="owner@alshifaclinic.pk"
                        className="min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] pl-10 pr-3.5 text-sm text-[#141619] outline-none transition focus:border-[#0F766E] focus:bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label className="block text-xs font-semibold text-[#374151]">Password</label>
                      <button
                        type="button"
                        onClick={() => {
                          setError('');
                          setResetSent(false);
                          setView('forgot');
                        }}
                        className="text-xs font-semibold text-[#0F766E] hover:underline"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] pl-10 pr-3.5 text-sm text-[#141619] outline-none transition focus:border-[#0F766E] focus:bg-white"
                      />
                    </div>
                  </div>

                  {error && (
                    <div className="rounded-xl border border-[#DC2626]/20 bg-[#DC2626]/5 px-3.5 py-2.5 text-xs font-medium text-[#DC2626]">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex min-h-[46px] w-full items-center justify-center rounded-xl bg-[#141619] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#272A30] disabled:opacity-60"
                  >
                    {submitting ? 'Signing in...' : 'Sign In to Dashboard'}
                  </button>
                </form>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setResetSent(false);
                    setView('login');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:underline"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
                </button>

                <div className="mt-3 flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F766E]/10 text-[#0F766E]">
                    <KeyRound className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-heading text-xl font-bold text-[#141619]">
                      Reset Your Password
                    </h2>
                    <p className="text-xs text-[#6B7280]">
                      We&apos;ll email you a secure password recovery link.
                    </p>
                  </div>
                </div>

                {resetSent ? (
                  <div className="mt-5 space-y-4">
                    <div className="rounded-xl border border-[#0F766E]/25 bg-[#0F766E]/5 p-4 text-xs leading-relaxed text-[#0F766E]">
                      <p className="font-semibold">Password reset link sent!</p>
                      <p className="mt-1 text-[#141619]">
                        Check your inbox (and spam folder) at <strong>{email}</strong> and click the
                        link to choose a new password.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setResetSent(false);
                        setView('login');
                      }}
                      className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#141619] px-4 text-sm font-semibold text-white hover:bg-[#272A30]"
                    >
                      Return to Sign In
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleForgotSubmit} className="mt-5 space-y-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#374151]">
                        Registered Email Address
                      </label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="owner@alshifaclinic.pk"
                          className="min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] pl-10 pr-3.5 text-sm text-[#141619] outline-none transition focus:border-[#0F766E] focus:bg-white"
                        />
                      </div>
                    </div>

                    {error && (
                      <div className="rounded-xl border border-[#DC2626]/20 bg-[#DC2626]/5 px-3.5 py-2.5 text-xs font-medium text-[#DC2626]">
                        {error}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex min-h-[46px] w-full items-center justify-center rounded-xl bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0D635C] disabled:opacity-60"
                    >
                      {submitting ? 'Sending Reset Link...' : 'Send Password Reset Link'}
                    </button>

                    <div className="border-t border-[#E7E4DD] pt-3 text-center">
                      <a
                        href={whatsappResetSupport}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B7280] hover:text-[#0F766E]"
                      >
                        <MessageCircle className="h-3.5 w-3.5 text-[#0F766E]" />
                        No email access? Request reset on WhatsApp Support
                      </a>
                    </div>
                  </form>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
