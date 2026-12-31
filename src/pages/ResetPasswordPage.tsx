import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound, Lock, CheckCircle2, ArrowLeft } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const ResetPasswordPage: React.FC = () => {
  const { updatePassword } = useApp();
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    const res = await updatePassword(password);
    setSubmitting(false);

    if (res.error) {
      setError(res.error);
      return;
    }

    setSuccess(true);
    setTimeout(() => navigate('/login'), 1800);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAF8F5] px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-[#E7E4DD] bg-white p-6 shadow-editorial sm:p-8">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
        </Link>

        <div className="mt-4 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0F766E]/10 text-[#0F766E]">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-heading text-xl font-bold text-[#141619]">Set New Password</h1>
            <p className="text-xs text-[#6B7280]">
              Choose a strong new password for your StyleInn Booking account.
            </p>
          </div>
        </div>

        {success ? (
          <div className="mt-6 rounded-xl border border-[#0F766E]/25 bg-[#0F766E]/5 p-4 text-center">
            <CheckCircle2 className="mx-auto h-8 w-8 text-[#0F766E]" />
            <p className="mt-2 font-heading text-sm font-bold text-[#141619]">
              Password Updated Successfully!
            </p>
            <p className="mt-1 text-xs text-[#6B7280]">Redirecting you to Sign In...</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#374151]">
                New Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] pl-10 pr-3.5 text-sm outline-none focus:border-[#0F766E] focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#374151]">
                Confirm New Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Re-enter new password"
                  className="min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] pl-10 pr-3.5 text-sm outline-none focus:border-[#0F766E] focus:bg-white"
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
              className="flex min-h-[46px] w-full items-center justify-center rounded-xl bg-[#0F766E] px-4 text-sm font-semibold text-white transition hover:bg-[#0D635C] disabled:opacity-60"
            >
              {submitting ? 'Updating Password...' : 'Save New Password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
