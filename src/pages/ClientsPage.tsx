import React, { useMemo, useState } from 'react';
import { Search, Phone, CalendarPlus, MessageCircle, FileText, Save, Banknote } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Appointment, Client } from '../types';
import { buildWhatsAppUrl, formatPKR, formatReadableDate, getTerminology } from '../lib/formatters';
import { CollectFeeModal } from '../components/CollectFeeModal';

interface ClientsPageProps {
  onRebookClient: (client: Client) => void;
}

export const ClientsPage: React.FC<ClientsPageProps> = ({ onRebookClient }) => {
  const {
    business,
    clients,
    appointments,
    services,
    specialists,
    upsertClient,
    updateAppointmentStatus
  } = useApp();
  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'pending'>('all');
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [editingNotes, setEditingNotes] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [collectAppt, setCollectAppt] = useState<Appointment | null>(null);

  const terms = getTerminology(business?.business_type);

  const getClientPending = (clientId: string) => {
    return appointments
      .filter(
        (a) => a.client_id === clientId && a.status !== 'cancelled' && a.status !== 'no_show'
      )
      .reduce(
        (s, a) => s + Math.max(0, (Number(a.fee_pkr) || 0) - (Number(a.paid_amount) || 0)),
        0
      );
  };

  const pendingClientsCount = useMemo(() => {
    return clients.filter((c) => getClientPending(c.id) > 0).length;
  }, [clients, appointments]);

  const filteredClients = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clients.filter((c) => {
      if (filterMode === 'pending' && getClientPending(c.id) <= 0) return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q);
    });
  }, [clients, query, filterMode, appointments]);

  const selectedClient = clients.find((c) => c.id === selectedClientId) || filteredClients[0] || null;

  const clientHistory = useMemo(() => {
    if (!selectedClient) return [];
    return appointments
      .filter((a) => a.client_id === selectedClient.id)
      .sort((a, b) => b.appointment_date.localeCompare(a.appointment_date));
  }, [appointments, selectedClient]);

  const totalSpent = useMemo(() => {
    return clientHistory.reduce((s, a) => s + (Number(a.paid_amount) || 0), 0);
  }, [clientHistory]);

  const totalPending = useMemo(() => {
    return clientHistory
      .filter((a) => a.status !== 'cancelled' && a.status !== 'no_show')
      .reduce((s, a) => s + Math.max(0, (Number(a.fee_pkr) || 0) - (Number(a.paid_amount) || 0)), 0);
  }, [clientHistory]);

  const handleSelectClient = (client: Client) => {
    setSelectedClientId(client.id);
    setEditingNotes(client.notes || '');
    setSavedNotice(false);
  };

  const handleSaveNotes = async () => {
    if (!selectedClient) return;
    await upsertClient({ ...selectedClient, notes: editingNotes });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-extrabold tracking-tight text-[#141619]">
            {terms.person} Directory
          </h1>
          <p className="text-xs text-[#6B7280]">
            {clients.length} registered {terms.people.toLowerCase()} • Complete visit history,
            pending dues &amp; 1-click re-booking
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <div className="flex rounded-xl border border-[#E7E4DD] bg-white p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`min-h-[38px] rounded-lg px-3 transition ${
                filterMode === 'all'
                  ? 'bg-[#141619] text-white'
                  : 'text-[#6B7280] hover:text-[#141619]'
              }`}
            >
              All ({clients.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('pending')}
              className={`min-h-[38px] rounded-lg px-3 transition ${
                filterMode === 'pending'
                  ? 'bg-[#D97706] text-white'
                  : 'text-[#B45309] hover:bg-[#D97706]/10'
              }`}
            >
              Pending Dues ({pendingClientsCount})
            </button>
          </div>

          <div className="relative flex-1 sm:w-64 sm:flex-none">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${terms.person.toLowerCase()} or phone...`}
              className="min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-white pl-10 pr-3.5 text-sm outline-none focus:border-[#0F766E]"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left List */}
        <div className="space-y-2.5 lg:col-span-5">
          {filteredClients.length === 0 ? (
            <div className="rounded-2xl border border-[#E7E4DD] bg-white p-6 text-center text-xs text-[#6B7280]">
              No matching clients found.
            </div>
          ) : (
            filteredClients.map((client) => {
              const visitCount = appointments.filter((a) => a.client_id === client.id).length;
              const spent = appointments
                .filter((a) => a.client_id === client.id)
                .reduce((s, a) => s + (Number(a.paid_amount) || 0), 0);
              const due = getClientPending(client.id);
              const active = selectedClient?.id === client.id;

              return (
                <button
                  key={client.id}
                  type="button"
                  onClick={() => handleSelectClient(client)}
                  className={`flex w-full items-center justify-between rounded-2xl border p-4 text-left transition ${
                    active
                      ? 'border-[#0F766E] bg-white ring-1 ring-[#0F766E] shadow-card'
                      : due > 0
                      ? 'border-[#D97706]/35 bg-white hover:border-[#D97706]'
                      : 'border-[#E7E4DD] bg-white hover:border-[#D6D3CB]'
                  }`}
                >
                  <div className="min-w-0 pr-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate font-heading text-sm font-bold text-[#141619]">
                        {client.name}
                      </p>
                      {due > 0 && (
                        <span className="font-mono-num rounded-full bg-[#D97706]/15 px-2 py-0.5 text-[10px] font-bold text-[#B45309]">
                          Due: {formatPKR(due)}
                        </span>
                      )}
                    </div>
                    <p className="font-mono-num mt-0.5 flex items-center gap-1 text-xs text-[#6B7280]">
                      <Phone className="h-3 w-3" /> {client.phone}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-mono-num text-xs font-bold text-[#0F766E]">
                      Paid {formatPKR(spent)}
                    </p>
                    <p className="text-[11px] text-[#6B7280]">
                      {visitCount} {visitCount === 1 ? 'visit' : 'visits'}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Right Detail Panel */}
        <div className="lg:col-span-7">
          {selectedClient ? (
            <div className="rounded-2xl border border-[#E7E4DD] bg-white p-5 shadow-card space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E7E4DD] pb-4">
                <div>
                  <h2 className="font-heading text-xl font-bold text-[#141619]">
                    {selectedClient.name}
                  </h2>
                  <p className="font-mono-num mt-0.5 text-sm text-[#6B7280]">
                    {selectedClient.phone}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onRebookClient(selectedClient)}
                    className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#0F766E] px-4 text-xs font-semibold text-white transition hover:bg-[#0D635C]"
                  >
                    <CalendarPlus className="h-4 w-4" />
                    Re-book
                  </button>
                  <a
                    href={buildWhatsAppUrl(
                      selectedClient.phone,
                      `Assalam-o-Alaikum ${selectedClient.name}! Reaching out from ${business?.name || 'our clinic'}.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3.5 text-xs font-semibold text-[#141619] hover:bg-white"
                  >
                    <MessageCircle className="h-4 w-4 text-[#0F766E]" />
                    WhatsApp
                  </a>
                </div>
              </div>

              {/* Client Summary KPIs */}
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-[#FAF8F5] p-3.5">
                  <p className="text-[11px] font-semibold uppercase text-[#6B7280]">Total Visits</p>
                  <p className="font-mono-num mt-1 text-xl font-bold text-[#141619]">
                    {clientHistory.length}
                  </p>
                </div>
                <div className="rounded-xl bg-[#FAF8F5] p-3.5">
                  <p className="text-[11px] font-semibold uppercase text-[#6B7280]">Total Paid</p>
                  <p className="font-mono-num mt-1 text-xl font-bold text-[#0F766E]">
                    {formatPKR(totalSpent)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#FAF8F5] p-3.5">
                  <p className="text-[11px] font-semibold uppercase text-[#6B7280]">Pending Dues</p>
                  <p
                    className={`font-mono-num mt-1 text-xl font-bold ${
                      totalPending > 0 ? 'text-[#D97706]' : 'text-[#6B7280]'
                    }`}
                  >
                    {formatPKR(totalPending)}
                  </p>
                </div>
              </div>

              {/* Medical / Service Notes */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-[#374151]">
                    <FileText className="h-3.5 w-3.5 text-[#0F766E]" />
                    {terms.notesLabel}
                  </label>
                  {savedNotice && (
                    <span className="text-xs font-semibold text-[#0F766E]">Saved!</span>
                  )}
                </div>
                <div className="flex gap-2">
                  <textarea
                    rows={2}
                    value={
                      selectedClientId === selectedClient.id
                        ? editingNotes
                        : selectedClient.notes || ''
                    }
                    onFocus={() => {
                      if (selectedClientId !== selectedClient.id) {
                        setSelectedClientId(selectedClient.id);
                        setEditingNotes(selectedClient.notes || '');
                      }
                    }}
                    onChange={(e) => setEditingNotes(e.target.value)}
                    placeholder={terms.notesPlaceholder}
                    className="w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] p-3 text-sm outline-none focus:border-[#0F766E] focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSaveNotes()}
                    className="flex min-h-[44px] shrink-0 items-center justify-center rounded-xl border border-[#E7E4DD] bg-white px-3.5 text-xs font-semibold text-[#141619] hover:bg-[#FAF8F5]"
                  >
                    <Save className="h-4 w-4 text-[#0F766E]" />
                  </button>
                </div>
              </div>

              {/* Visit History */}
              <div>
                <h3 className="mb-2.5 font-heading text-sm font-bold text-[#141619]">
                  Visit History
                </h3>
                {clientHistory.length === 0 ? (
                  <p className="text-xs text-[#6B7280]">No appointments recorded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {clientHistory.map((appt) => {
                      const srv = services.find((s) => s.id === appt.service_id);
                      const spec = specialists.find((s) => s.id === appt.specialist_id);
                      const pending =
                        appt.status !== 'cancelled' && appt.status !== 'no_show'
                          ? Math.max(0, (Number(appt.fee_pkr) || 0) - (Number(appt.paid_amount) || 0))
                          : 0;
                      return (
                        <div
                          key={appt.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E7E4DD] bg-[#FAF8F5]/60 px-3.5 py-2.5 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-[#141619]">
                              {srv?.name || 'Service'}{' '}
                              <span className="font-mono-num text-[#6B7280]">
                                ({appt.token_number})
                              </span>
                            </p>
                            <p className="mt-0.5 text-[#6B7280]">
                              {formatReadableDate(appt.appointment_date)} • {appt.time_slot} •{' '}
                              {spec?.name}
                            </p>
                          </div>
                          <div className="flex items-center gap-2.5">
                            <div className="text-right">
                              <p className="font-mono-num font-bold text-[#141619]">
                                Paid: {formatPKR(appt.paid_amount)}
                              </p>
                              {pending > 0 ? (
                                <p className="font-mono-num text-[11px] font-semibold text-[#D97706]">
                                  Pending: {formatPKR(pending)}
                                </p>
                              ) : (
                                <p className="capitalize text-[11px] text-[#0F766E]">
                                  {appt.status.replace('_', ' ')}
                                </p>
                              )}
                            </div>
                            {pending > 0 && (
                              <button
                                type="button"
                                onClick={() => setCollectAppt(appt)}
                                className="flex min-h-[36px] items-center gap-1 rounded-lg bg-[#D97706] px-2.5 text-[11px] font-semibold text-white hover:bg-[#B45309]"
                              >
                                <Banknote className="h-3.5 w-3.5" />
                                Collect
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E7E4DD] bg-white p-8 text-center text-sm text-[#6B7280]">
              Select a client to view their visit history.
            </div>
          )}
        </div>
      </div>
      <CollectFeeModal
        appointment={collectAppt}
        clientName={selectedClient?.name || 'Client'}
        onClose={() => setCollectAppt(null)}
        onConfirm={async (totalPaid, method) => {
          if (!collectAppt) return;
          await updateAppointmentStatus(
            collectAppt.id,
            collectAppt.status === 'booked' || collectAppt.status === 'checked_in'
              ? 'completed'
              : collectAppt.status,
            { paidAmount: totalPaid, paymentMethod: method }
          );
        }}
      />
    </div>
  );
};
