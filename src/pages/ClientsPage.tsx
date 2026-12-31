import React, { useMemo, useState } from 'react';
import { Search, Phone, CalendarPlus, MessageCircle, FileText, Save } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Client } from '../types';
import { buildWhatsAppUrl, formatPKR, formatReadableDate } from '../lib/formatters';

interface ClientsPageProps {
  onRebookClient: (client: Client) => void;
}

export const ClientsPage: React.FC<ClientsPageProps> = ({ onRebookClient }) => {
  const { business, clients, appointments, services, specialists, upsertClient } = useApp();
  const [query, setQuery] = useState('');
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [editingNotes, setEditingNotes] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  const filteredClients = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) => c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q)
    );
  }, [clients, query]);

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
            Client &amp; Patient Directory
          </h1>
          <p className="text-xs text-[#6B7280]">
            {clients.length} registered records • Complete visit history &amp; 1-click re-booking
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or phone..."
            className="min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-white pl-10 pr-3.5 text-sm outline-none focus:border-[#0F766E]"
          />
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
              const active = selectedClient?.id === client.id;

              return (
                <button
                  key={client.id}
                  type="button"
                  onClick={() => handleSelectClient(client)}
                  className={`flex w-full items-center justify-between rounded-2xl border p-4 text-left transition ${
                    active
                      ? 'border-[#0F766E] bg-white ring-1 ring-[#0F766E] shadow-card'
                      : 'border-[#E7E4DD] bg-white hover:border-[#D6D3CB]'
                  }`}
                >
                  <div className="min-w-0 pr-2">
                    <p className="truncate font-heading text-sm font-bold text-[#141619]">
                      {client.name}
                    </p>
                    <p className="font-mono-num mt-0.5 flex items-center gap-1 text-xs text-[#6B7280]">
                      <Phone className="h-3 w-3" /> {client.phone}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-mono-num text-xs font-bold text-[#0F766E]">
                      {formatPKR(spent)}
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
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#FAF8F5] p-3.5">
                  <p className="text-[11px] font-semibold uppercase text-[#6B7280]">Total Visits</p>
                  <p className="font-mono-num mt-1 text-xl font-bold text-[#141619]">
                    {clientHistory.length}
                  </p>
                </div>
                <div className="rounded-xl bg-[#FAF8F5] p-3.5">
                  <p className="text-[11px] font-semibold uppercase text-[#6B7280]">Total Spent</p>
                  <p className="font-mono-num mt-1 text-xl font-bold text-[#0F766E]">
                    {formatPKR(totalSpent)}
                  </p>
                </div>
              </div>

              {/* Medical / Service Notes */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-[#374151]">
                    <FileText className="h-3.5 w-3.5 text-[#0F766E]" />
                    Medical / Service Notes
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
                    placeholder="Allergies, treatment preferences, skin type..."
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
                      return (
                        <div
                          key={appt.id}
                          className="flex items-center justify-between rounded-xl border border-[#E7E4DD] bg-[#FAF8F5]/60 px-3.5 py-2.5 text-xs"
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
                          <div className="text-right">
                            <p className="font-mono-num font-bold text-[#141619]">
                              {formatPKR(appt.paid_amount || appt.fee_pkr)}
                            </p>
                            <p className="capitalize text-[11px] text-[#0F766E]">
                              {appt.status.replace('_', ' ')}
                            </p>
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
    </div>
  );
};
