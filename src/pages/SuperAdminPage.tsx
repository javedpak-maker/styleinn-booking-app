import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Shield,
  Plus,
  MessageCircle,
  ExternalLink,
  CheckCircle2,
  XCircle,
  Building2,
  ArrowLeft,
  Mail,
  Lock,
  Copy,
  Check
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { buildWhatsAppUrl } from '../lib/formatters';

export const SuperAdminPage: React.FC = () => {
  const { isSuperAdmin, isDemoMode, tenants, createTenantBusiness, toggleTenantActive, refreshTenants } =
    useApp();

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [businessType, setBusinessType] = useState<'clinic' | 'salon'>('clinic');
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [initialPassword, setInitialPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Lahore');
  const [address, setAddress] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const [createdCredentials, setCreatedCredentials] = useState<{
    businessName: string;
    ownerName: string;
    email: string;
    password: string;
    phone: string;
    slug: string;
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  useEffect(() => {
    void refreshTenants();
  }, [refreshTenants]);

  if (!isSuperAdmin && !isDemoMode) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF8F5] p-6">
        <div className="max-w-md rounded-2xl border border-[#E7E4DD] bg-white p-7 text-center shadow-editorial">
          <Shield className="mx-auto h-10 w-10 text-[#DC2626]" />
          <h1 className="mt-3 font-heading text-xl font-bold text-[#141619]">
            Super Admin Restricted
          </h1>
          <p className="mt-2 text-sm text-[#6B7280]">
            This console is accessible only when logged in with the configured{' '}
            <code className="font-mono-num text-xs">VITE_SUPER_ADMIN_EMAIL</code> account.
          </p>
          <Link
            to="/"
            className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#141619] px-5 text-sm font-semibold text-white"
          >
            Return to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const handleAddTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setCreatedCredentials(null);

    if (initialPassword.trim() && initialPassword.trim().length < 6) {
      setError('Initial password must be at least 6 characters (or leave blank for Google/Magic Link login only).');
      return;
    }

    setSaving(true);
    const res = await createTenantBusiness({
      name,
      slug: slug || name,
      business_type: businessType,
      owner_name: ownerName,
      owner_email: ownerEmail,
      initial_password: initialPassword,
      phone,
      city,
      address: address || city,
      is_active: isActive
    });
    setSaving(false);

    if (res.error) {
      setError(res.error);
      return;
    }

    setCreatedCredentials({
      businessName: name.trim(),
      ownerName: ownerName.trim(),
      email: ownerEmail.trim().toLowerCase(),
      password: initialPassword.trim(),
      phone: phone.trim(),
      slug: res.tenant?.slug || slug
    });

    setName('');
    setSlug('');
    setOwnerName('');
    setOwnerEmail('');
    setInitialPassword('');
    setPhone('');
    setAddress('');
  };

  const buildOnboardingMessage = (creds: NonNullable<typeof createdCredentials>) => {
    const loginUrl = `${window.location.origin}/login`;
    const bookingUrl = `${window.location.origin}/book/${creds.slug}`;
    return [
      `Assalam-o-Alaikum *${creds.ownerName || creds.businessName}*!`,
      `Welcome to *StyleInn Booking* — your account for *${creds.businessName}* is now live!`,
      ``,
      `• *Login URL:* ${loginUrl}`,
      `• *Login Email:* ${creds.email}`,
      creds.password
        ? `• *Password:* ${creds.password} (or sign in with Google / 1-Click Email Link)`
        : `• *Login Method:* Sign in with Google (Gmail) or 1-Click Email Link`,
      `• *Owner PIN:* 1234`,
      `• *Your Public Booking Link:* ${bookingUrl}`,
      ``,
      `Share your public booking link on Instagram & WhatsApp so clients can book directly!`
    ].join('\n');
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Dashboard
            </Link>
            <h1 className="mt-1 flex items-center gap-2 font-heading text-2xl font-extrabold text-[#141619]">
              <Shield className="h-6 w-6 text-[#0F766E]" />
              Style Inn Super Admin — Multi-Tenant Console
            </h1>
            <p className="text-xs text-[#6B7280]">
              Provision Pakistani clinics &amp; salons with instant login credentials, control
              active subscriptions, and onboard owners on WhatsApp.
            </p>
          </div>
          <span className="font-mono-num rounded-xl border border-[#E7E4DD] bg-white px-3.5 py-2 text-xs font-bold text-[#141619]">
            {tenants.length} Tenants • {tenants.filter((t) => t.is_active).length} Active
          </span>
        </div>

        {/* Newly Created Tenant Credentials Banner */}
        {createdCredentials && (
          <div className="rounded-2xl border border-[#0F766E]/30 bg-white p-5 shadow-editorial">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0F766E]">
                  <CheckCircle2 className="h-4 w-4" /> Tenant Created &amp; Login Provisioned
                </p>
                <h3 className="mt-1 font-heading text-lg font-bold text-[#141619]">
                  {createdCredentials.businessName}
                </h3>
                <div className="mt-2 space-y-1 text-xs text-[#374151]">
                  <p>
                    Login Email:{' '}
                    <strong className="font-mono-num text-[#141619]">
                      {createdCredentials.email}
                    </strong>
                  </p>
                  {createdCredentials.password ? (
                    <p>
                      Initial Password:{' '}
                      <strong className="font-mono-num text-[#141619]">
                        {createdCredentials.password}
                      </strong>
                    </p>
                  ) : (
                    <p className="text-[#6B7280]">
                      Client can sign in with Google (Gmail) or 1-Click Email Link using this email.
                    </p>
                  )}
                  <p>
                    Public Link:{' '}
                    <strong className="font-mono-num text-[#0F766E]">
                      {window.location.origin}/book/{createdCredentials.slug}
                    </strong>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <a
                  href={buildWhatsAppUrl(
                    createdCredentials.phone,
                    buildOnboardingMessage(createdCredentials)
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0F766E] px-4 text-xs font-semibold text-white hover:bg-[#0D635C]"
                >
                  <MessageCircle className="h-4 w-4" />
                  Send Login on WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(buildOnboardingMessage(createdCredentials));
                    setCopiedCreds(true);
                    setTimeout(() => setCopiedCreds(false), 2000);
                  }}
                  className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3.5 text-xs font-semibold text-[#141619] hover:bg-white"
                >
                  {copiedCreds ? <Check className="h-4 w-4 text-[#0F766E]" /> : <Copy className="h-4 w-4" />}
                  {copiedCreds ? 'Copied!' : 'Copy Details'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Add New Tenant Form */}
        <form
          onSubmit={handleAddTenant}
          className="rounded-2xl border border-[#E7E4DD] bg-white p-5 shadow-card"
        >
          <h2 className="mb-4 flex items-center gap-2 font-heading text-base font-bold text-[#141619]">
            <Plus className="h-4 w-4 text-[#0F766E]" />
            Add New Tenant Business &amp; Client Login
          </h2>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">
                Business Name *
              </label>
              <input
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!slug) {
                    setSlug(
                      e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, '-')
                        .replace(/^-|-$/g, '')
                    );
                  }
                }}
                placeholder="e.g. Pearl Dental Studio"
                className="min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-sm outline-none focus:border-[#0F766E] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">URL Slug *</label>
              <input
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="pearl-dental-studio"
                className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-sm outline-none focus:border-[#0F766E] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">Type</label>
              <select
                value={businessType}
                onChange={(e) => setBusinessType(e.target.value as 'clinic' | 'salon')}
                className="min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-sm outline-none focus:border-[#0F766E] focus:bg-white"
              >
                <option value="clinic">Clinic / Doctor / Dentist</option>
                <option value="salon">Beauty Salon / Studio</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">
                Owner Name *
              </label>
              <input
                required
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="Dr. Bilal / Mrs. Sana"
                className="min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-sm outline-none focus:border-[#0F766E] focus:bg-white"
              />
            </div>

            {/* Client Login Email */}
            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-[#374151]">
                <Mail className="h-3.5 w-3.5 text-[#0F766E]" /> Client Login Email *
              </label>
              <input
                required
                type="email"
                value={ownerEmail}
                onChange={(e) => setOwnerEmail(e.target.value)}
                placeholder="client@gmail.com"
                className="min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-sm outline-none focus:border-[#0F766E] focus:bg-white"
              />
            </div>

            {/* Initial Password */}
            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-[#374151]">
                <Lock className="h-3.5 w-3.5 text-[#0F766E]" /> Initial Password (6+ chars)
              </label>
              <input
                type="text"
                value={initialPassword}
                onChange={(e) => setInitialPassword(e.target.value)}
                placeholder="e.g. Clinic@123 (or blank for Gmail)"
                className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-sm outline-none focus:border-[#0F766E] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">
                WhatsApp Phone *
              </label>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+92 300 1234567"
                className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-sm outline-none focus:border-[#0F766E] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">City *</label>
              <input
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Lahore / Karachi / Islamabad"
                className="min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-sm outline-none focus:border-[#0F766E] focus:bg-white"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="mb-1 block text-xs font-semibold text-[#374151]">Address</label>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street / Plaza / Sector / Area"
                className="min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-sm outline-none focus:border-[#0F766E] focus:bg-white"
              />
            </div>

            <div className="flex items-end justify-between gap-3">
              <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-semibold text-[#141619]">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 accent-[#0F766E]"
                />
                Active
              </label>

              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] flex-1 rounded-xl bg-[#0F766E] px-4 text-sm font-semibold text-white transition hover:bg-[#0D635C]"
              >
                {saving ? 'Creating...' : 'Add Tenant'}
              </button>
            </div>
          </div>

          {error && <p className="mt-3 text-xs font-medium text-[#DC2626]">{error}</p>}
        </form>

        {/* Tenant Directory */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {tenants.map((t) => {
            const waUrl = buildWhatsAppUrl(
              t.phone,
              [
                `Assalam-o-Alaikum *${t.owner_name || t.name}*!`,
                `Your StyleInn Booking portal for *${t.name}* is ready:`,
                `• Login: ${window.location.origin}/login`,
                t.owner_email ? `• Email: ${t.owner_email}` : '',
                `• Public Booking Link: ${window.location.origin}/book/${t.slug}`
              ]
                .filter(Boolean)
                .join('\n')
            );
            return (
              <div
                key={t.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E7E4DD] bg-white p-5 shadow-card"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-[#0F766E]" />
                      <span className="rounded-full bg-[#FAF8F5] px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#6B7280]">
                        {t.business_type}
                      </span>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        t.is_active
                          ? 'bg-[#0F766E]/10 text-[#0F766E]'
                          : 'bg-[#DC2626]/10 text-[#DC2626]'
                      }`}
                    >
                      {t.is_active ? (
                        <>
                          <CheckCircle2 className="h-3 w-3" /> Active
                        </>
                      ) : (
                        <>
                          <XCircle className="h-3 w-3" /> Suspended
                        </>
                      )}
                    </span>
                  </div>

                  <h3 className="mt-3 font-heading text-base font-bold text-[#141619]">{t.name}</h3>
                  <p className="text-xs text-[#6B7280]">
                    {t.owner_name ? `${t.owner_name} • ` : ''}
                    {t.city || t.address}
                  </p>
                  {t.owner_email && (
                    <p className="mt-1 flex items-center gap-1 text-xs font-medium text-[#141619]">
                      <Mail className="h-3 w-3 text-[#0F766E]" />
                      {t.owner_email}
                    </p>
                  )}
                  <p className="font-mono-num mt-1 text-xs text-[#4B5563]">{t.phone}</p>
                  <p className="font-mono-num mt-1 text-[11px] text-[#0F766E]">/book/{t.slug}</p>
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-[#E7E4DD] pt-3">
                  <button
                    type="button"
                    onClick={() => void toggleTenantActive(t.id, !t.is_active)}
                    className={`min-h-[40px] flex-1 rounded-xl px-3 text-xs font-semibold transition ${
                      t.is_active
                        ? 'border border-[#DC2626]/30 bg-[#DC2626]/5 text-[#DC2626] hover:bg-[#DC2626]/10'
                        : 'bg-[#0F766E] text-white hover:bg-[#0D635C]'
                    }`}
                  >
                    {t.is_active ? 'Suspend' : 'Activate'}
                  </button>
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-xs font-semibold text-[#141619] hover:bg-white"
                  >
                    <MessageCircle className="h-3.5 w-3.5 text-[#0F766E]" />
                    WhatsApp
                  </a>
                  <Link
                    to={`/book/${t.slug}`}
                    className="flex min-h-[40px] items-center justify-center rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-2.5 text-[#6B7280] hover:text-[#141619]"
                    title="Open Public Booking Page"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
