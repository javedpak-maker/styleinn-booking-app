import React, { useEffect, useState } from 'react';
import { CheckCircle2, Banknote, X } from 'lucide-react';
import type { Appointment, PaymentMethod } from '../types';
import { formatPKR } from '../lib/formatters';

interface CollectFeeModalProps {
  appointment: Appointment | null;
  clientName: string;
  onClose: () => void;
  onConfirm: (totalPaidAmount: number, method: PaymentMethod) => Promise<void>;
}

const METHODS: PaymentMethod[] = ['Cash', 'JazzCash', 'EasyPaisa', 'Bank Transfer'];

export const CollectFeeModal: React.FC<CollectFeeModalProps> = ({
  appointment,
  clientName,
  onClose,
  onConfirm
}) => {
  const [collectNow, setCollectNow] = useState<number>(0);
  const [method, setMethod] = useState<PaymentMethod>('Cash');
  const [saving, setSaving] = useState(false);

  const alreadyPaid = Number(appointment?.paid_amount) || 0;
  const totalFee = Number(appointment?.fee_pkr) || 0;
  const remainingDue = Math.max(0, totalFee - alreadyPaid);
  const isAlreadyCompleted = appointment?.status === 'completed';

  useEffect(() => {
    if (!appointment) return;
    const paid = Number(appointment.paid_amount) || 0;
    const fee = Number(appointment.fee_pkr) || 0;
    const due = Math.max(0, fee - paid);
    setCollectNow(due > 0 ? due : fee);
    setMethod(appointment.payment_method !== 'Unpaid' ? appointment.payment_method : 'Cash');
  }, [appointment]);

  if (!appointment) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const added = Math.max(0, Number(collectNow) || 0);
    const nextTotalPaid = alreadyPaid + added;
    await onConfirm(nextTotalPaid, added > 0 ? method : appointment.payment_method);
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
                {isAlreadyCompleted ? 'Collect Pending Balance' : 'Complete & Collect Fee'}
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

        {/* Fee Breakdown Strip */}
        <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-[#FAF8F5] p-3 text-center text-xs">
          <div>
            <p className="text-[10px] font-semibold uppercase text-[#6B7280]">Total Fee</p>
            <p className="font-mono-num mt-0.5 font-bold text-[#141619]">{formatPKR(totalFee)}</p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase text-[#6B7280]">Paid</p>
            <p className="font-mono-num mt-0.5 font-bold text-[#0F766E]">
              {formatPKR(alreadyPaid)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase text-[#6B7280]">Pending</p>
            <p className="font-mono-num mt-0.5 font-bold text-[#D97706]">
              {formatPKR(remainingDue)}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#374151]">
              Amount Receiving Now (PKR)
            </label>
            <input
              type="number"
              min={0}
              required
              value={collectNow}
              onChange={(e) => setCollectNow(Number(e.target.value) || 0)}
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
            {saving
              ? 'Saving...'
              : isAlreadyCompleted
              ? `Collect ${formatPKR(collectNow)}`
              : `Confirm ${formatPKR(collectNow)} & Complete`}
          </button>
        </form>
      </div>
    </div>
  );
};
