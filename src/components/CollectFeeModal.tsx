import React, { useEffect, useState } from 'react';
import { CheckCircle2, Banknote, X } from 'lucide-react';
import type { Appointment, PaymentMethod } from '../types';
import { formatPKR } from '../lib/formatters';

interface CollectFeeModalProps {
  appointment: Appointment | null;
  clientName: string;
  onClose: () => void;
  onConfirm: (paidAmount: number, method: PaymentMethod) => Promise<void>;
}

const METHODS: PaymentMethod[] = ['Cash', 'JazzCash', 'EasyPaisa', 'Bank Transfer'];

export const CollectFeeModal: React.FC<CollectFeeModalProps> = ({
  appointment,
  clientName,
  onClose,
  onConfirm
}) => {
  const [amount, setAmount] = useState<number>(0);
  const [method, setMethod] = useState<PaymentMethod>('Cash');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!appointment) return;
    setAmount(appointment.paid_amount > 0 ? appointment.paid_amount : appointment.fee_pkr);
    setMethod(appointment.payment_method !== 'Unpaid' ? appointment.payment_method : 'Cash');
  }, [appointment]);

  if (!appointment) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await onConfirm(Number(amount) || 0, method);
    setSaving(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#141619]/55 p-4 backdrop-blur-xs">
      <div className="w-full max-w-sm rounded-2xl border border-[#E7E4DD] bg-white p-5 shadow-editorial">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F766E]/10 text-[#0F766E]">
              <Banknote className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-heading text-base font-bold text-[#141619]">
                Complete &amp; Collect Fee
              </h3>
              <p className="text-xs text-[#6B7280]">
                {appointment.token_number} • {clientName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#6B7280] hover:bg-[#FAF8F5]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#374151]">
              Amount Collected (PKR) — Fee: {formatPKR(appointment.fee_pkr)}
            </label>
            <input
              type="number"
              min={0}
              required
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value) || 0)}
              className="font-mono-num min-h-[46px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3.5 text-base font-bold text-[#141619] outline-none focus:border-[#0F766E] focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#374151]">
              Payment Method
            </label>
            <div className="grid grid-cols-2 gap-2">
              {METHODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethod(m)}
                  className={`min-h-[44px] rounded-xl border px-3 text-xs font-semibold transition ${
                    method === m
                      ? 'border-[#0F766E] bg-[#0F766E] text-white'
                      : 'border-[#E7E4DD] bg-[#FAF8F5] text-[#141619] hover:border-[#0F766E]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 text-sm font-semibold text-white transition hover:bg-[#0D635C]"
          >
            <CheckCircle2 className="h-4 w-4" />
            {saving ? 'Completing...' : `Confirm ${formatPKR(amount)} & Complete`}
          </button>
        </form>
      </div>
    </div>
  );
};
