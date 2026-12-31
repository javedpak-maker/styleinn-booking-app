import React, { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { AppLayout } from './components/AppLayout';
import { NewBookingModal } from './components/NewBookingModal';
import { TokenSlipModal } from './components/TokenSlipModal';
import { LoginPage } from './pages/LoginPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { SuspendedPage } from './pages/SuspendedPage';
import { PublicBookingPage } from './pages/PublicBookingPage';
import { SuperAdminPage } from './pages/SuperAdminPage';
import { TodayQueuePage } from './pages/TodayQueuePage';
import { ClientsPage } from './pages/ClientsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import type { Appointment, Client } from './types';

const ProtectedShell: React.FC = () => {
  const {
    loading,
    isDemoMode,
    user,
    isSuperAdmin,
    isSuspended,
    business,
    clients,
    specialists,
    services
  } = useApp();

  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [rebookClient, setRebookClient] = useState<Client | null>(null);
  const [justBookedAppt, setJustBookedAppt] = useState<Appointment | null>(null);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF8F5]">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0F766E] font-heading text-lg font-extrabold text-white">
            SI
          </div>
          <p className="mt-3 text-xs font-medium text-[#6B7280]">Loading StyleInn Booking...</p>
        </div>
      </div>
    );
  }

  if (!isDemoMode && !user) {
    return <Navigate to="/login" replace />;
  }

  // If Super Admin (javedpak@gmail.com) logs in without a personal clinic row, open Super Admin Console directly
  if (!isDemoMode && isSuperAdmin && !business) {
    return <Navigate to="/super-admin" replace />;
  }

  if (isSuspended) {
    return <SuspendedPage />;
  }

  const openNewBooking = (client?: Client) => {
    setRebookClient(client ?? null);
    setBookingModalOpen(true);
  };

  return (
    <AppLayout onOpenNewBooking={() => openNewBooking()}>
      <Routes>
        <Route path="/" element={<TodayQueuePage onOpenNewBooking={() => openNewBooking()} />} />
        <Route path="/clients" element={<ClientsPage onRebookClient={(c) => openNewBooking(c)} />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <NewBookingModal
        isOpen={bookingModalOpen}
        onClose={() => {
          setBookingModalOpen(false);
          setRebookClient(null);
        }}
        prefillClient={rebookClient}
        onCreated={(appt) => setJustBookedAppt(appt)}
      />

      {justBookedAppt && business && (
        <TokenSlipModal
          isOpen={Boolean(justBookedAppt)}
          onClose={() => setJustBookedAppt(null)}
          business={business}
          appointment={justBookedAppt}
          client={clients.find((c) => c.id === justBookedAppt.client_id)}
          specialist={specialists.find((s) => s.id === justBookedAppt.specialist_id)}
          service={services.find((s) => s.id === justBookedAppt.service_id)}
        />
      )}
    </AppLayout>
  );
};

export function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/book/:slug" element={<PublicBookingPage />} />
          <Route path="/super-admin" element={<SuperAdminPage />} />
          <Route path="/*" element={<ProtectedShell />} />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;
