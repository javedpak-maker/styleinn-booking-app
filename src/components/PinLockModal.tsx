import React, { useState } from 'react';
import { Lock, X, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';

interface PinLockModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  title?: string;
  subtitle?: string;
}

export const PinLockModal: React.FC<PinLockModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  title = 'Owner PIN Required',
  subtitle = 'Enter your 4-digit Owner PIN to unlock reports, settings, and deletions.'
}) => {
  const { verifyOwnerPin, isDemoMode } = useApp();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleDigit = (d: string) => {
    setError('');
    if (pin.length < 4) {
      const next = pin + d;
      setPin(next);
      if (next.length === 4) {
        if (verifyOwnerPin(next)) {
          setPin('');
          onSuccess();
        } else {
          setError('Incorrect PIN. Please try again.');
          setTimeout(() => setPin(''), 300);
        }
      }
    }
  };

  const handleBackspace = () => {
    setError('');
    setPin((p) => p.slice(0, -1));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#141619]/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-sm rounded-2xl border border-[#E7E4DD] bg-white p-6 shadow-editorial">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0F766E]/10 text-[#0F766E]">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-heading text-lg font-bold text-[#141619]">{title}</h3>
              <p className="text-xs text-[#6B7280]">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setPin('');
              setError('');
              onClose();
            }}
            className="flex h-11 w-11 items-center justify-center rounded-xl text-[#6B7280] hover:bg-[#FAF8F5]"
            aria-label="Close PIN modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {isDemoMode && (
          <div className="mt-3 flex items-center gap-2 rounded-lg bg-[#FAF8F5] px-3 py-2 text-xs text-[#0F766E]">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>
              Demo Owner PIN is <strong className="font-mono-num">1234</strong>
            </span>
          </div>
        )}

        {/* PIN Dots */}
        <div className="my-6 flex justify-center gap-4">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`h-4 w-4 rounded-full border-2 transition-all ${
                pin.length > idx
                  ? 'border-[#0F766E] bg-[#0F766E] scale-110'
                  : 'border-[#D6D3CB] bg-transparent'
              }`}
            />
          ))}
        </div>

        {error && (
          <p className="mb-4 text-center text-xs font-medium text-[#DC2626]">{error}</p>
        )}

        {/* Keypad */}
        <div className="grid grid-cols-3 gap-2.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handleDigit(digit)}
              className="font-mono-num min-h-[48px] rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] text-lg font-semibold text-[#141619] transition hover:border-[#0F766E] hover:bg-white active:scale-95"
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setPin('');
              setError('');
            }}
            className="min-h-[48px] rounded-xl border border-[#E7E4DD] bg-white text-xs font-semibold text-[#6B7280] hover:bg-[#FAF8F5]"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="font-mono-num min-h-[48px] rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] text-lg font-semibold text-[#141619] transition hover:border-[#0F766E] hover:bg-white active:scale-95"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            className="min-h-[48px] rounded-xl border border-[#E7E4DD] bg-white text-xs font-semibold text-[#6B7280] hover:bg-[#FAF8F5]"
          >
            Del
          </button>
        </div>
      </div>
    </div>
  );
};
