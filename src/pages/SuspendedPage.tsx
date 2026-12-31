import React from 'react';
import { ShieldAlert, MessageCircle, LogOut } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { STYLEINN_WHATSAPP } from '../lib/supabase';
import { buildWhatsAppUrl } from '../lib/formatters';

export const SuspendedPage: React.FC = () => {
  const { business, signOut } = useApp();

  const supportUrl = buildWhatsAppUrl(
    STYLEINN_WHATSAPP,
    `Assalam-o-Alaikum Style Inn Support! Our account (${business?.name || 'Clinic/Salon'}) is showing as suspended. Please assist with reactivation.`
  );

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAF8F5] p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#DC2626]/25 bg-white p-7 text-center shadow-editorial">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#DC2626]/10 text-[#DC2626]">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="mt-4 font-heading text-xl font-bold text-[#141619]">
          Account Suspended
        </h1>
        <p className="mt-2 text-sm text-[#4B5563]">
          Account Suspended — Contact Style Inn Support on WhatsApp to reactivate{' '}
          <strong>{business?.name}</strong>.
        </p>

        <div className="mt-6 space-y-2.5">
          <a
            href={supportUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0D635C]"
          >
            <MessageCircle className="h-4 w-4" />
            Contact Style Inn Support on WhatsApp
          </a>
          <button
            type="button"
            onClick={() => void signOut()}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#E7E4DD] bg-white px-4 py-2 text-xs font-semibold text-[#6B7280] hover:bg-[#FAF8F5]"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
};
