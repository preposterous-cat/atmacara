"use client";

import { useRef, useState, type ChangeEvent, type ReactNode } from "react";
import {
  Bell,
  Check,
  CreditCard,
  CalendarDays,
  LockKeyhole,
  Upload,
  UserRound,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { updateProfileAction } from "@/actions/profile";
import { updateNotificationPreferencesAction } from "@/actions/notification-preferences";
import { changePasswordAction, requestEmailChangeAction } from "@/actions/account";
import { toast } from "sonner";
import { updateTenantWorkspaceSettingsAction } from "@/actions/tenant-settings";
import { ORGANIZATION_TYPE_LABELS, TENANT_TIMEZONES, canManageWorkspace } from "@/lib/tenant-settings";
import type { OrganizationType, TenantRole } from "@/lib/generated/prisma/enums";

type SettingsTab = "Workspace" | "Profile" | "Notifications" | "Security" | "Billing";

const tabs: Array<{ label: SettingsTab; icon: typeof UserRound }> = [
  { label: "Workspace", icon: CalendarDays },
  { label: "Profile", icon: UserRound },
  { label: "Notifications", icon: Bell },
  { label: "Security", icon: LockKeyhole },
  { label: "Billing", icon: CreditCard },
];

export function SettingsPage({
  initialName,
  initialBio,
  initialAvatarUrl,
  initialNotificationPreferences,
  email,
  tenantRole,
  workspace,
}: {
  initialName: string;
  initialBio: string;
  initialAvatarUrl: string | null;
  initialNotificationPreferences: Record<string, unknown> | null;
  email: string;
  tenantRole: TenantRole;
  workspace: {
    id: string;
    name: string;
    legalName: string | null;
    organizationType: OrganizationType;
    timezone: string;
    locale: string;
    supportEmail: string | null;
    emailFromName: string | null;
    emailFromEmail: string | null;
  };
}) {
  const [activeTab, setActiveTab] = useState<SettingsTab>("Profile");
  const [displayName, setDisplayName] = useState(initialName);
  const [bio, setBio] = useState(initialBio);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(initialAvatarUrl);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [saved, setSaved] = useState(false);
  const [muteAll, setMuteAll] = useState(initialNotificationPreferences?.muteAll === true);
  const [notifications, setNotifications] = useState({
    newOrderEmail: initialNotificationPreferences?.newOrderEmail !== false,
    newMessagePush: initialNotificationPreferences?.newMessagePush !== false,
    weeklyDigest: initialNotificationPreferences?.weeklyDigest === true,
    productUpdates: initialNotificationPreferences?.productUpdates !== false,
    featureAnnouncements: initialNotificationPreferences?.featureAnnouncements === true,
  });
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [workspaceForm, setWorkspaceForm] = useState(workspace);
  const [workspaceSaving, setWorkspaceSaving] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [emailChange, setEmailChange] = useState("");
  const [emailSaving, setEmailSaving] = useState(false);
  const [securitySaving, setSecuritySaving] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  function handleAvatarChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Ukuran avatar maksimal 2 MB.");
      return;
    }
    if (!["image/png", "image/jpeg"].includes(file.type)) {
      toast.error("Format avatar harus PNG atau JPG.");
      return;
    }
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  }

  async function saveChanges() {
    if (activeTab === "Profile") {
      setProfileSaving(true);
      const result = await updateProfileAction({ name: displayName, bio, avatar: avatarFile });
      setProfileSaving(false);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2400);
      toast.success("Profil disimpan.");
      setAvatarFile(null);
      return;
    }

    if (activeTab === "Notifications") {
      const result = await updateNotificationPreferencesAction({ muteAll, ...notifications });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2400);
      toast.success("Preferensi notifikasi disimpan.");
      return;
    }

    if (activeTab !== "Workspace") {
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2400);
      return;
    }

    setWorkspaceSaving(true);
    const result = await updateTenantWorkspaceSettingsAction({
      tenantId: workspaceForm.id,
      name: workspaceForm.name,
      legalName: workspaceForm.legalName,
      organizationType: workspaceForm.organizationType,
      timezone: workspaceForm.timezone as (typeof TENANT_TIMEZONES)[number],
      locale: workspaceForm.locale as "id-ID" | "en-US",
      supportEmail: workspaceForm.supportEmail,
      emailFromName: workspaceForm.emailFromName,
      emailFromEmail: workspaceForm.emailFromEmail,
    });
    setWorkspaceSaving(false);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2400);
    toast.success("Pengaturan workspace disimpan.");
  }

  async function changeEmail() {
    setEmailSaving(true);
    const result = await requestEmailChangeAction({ email: emailChange });
    setEmailSaving(false);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    setEmailChange("");
    toast.success("Tautan konfirmasi perubahan email telah dikirim.");
  }

  async function changePassword() {
    setSecuritySaving(true);
    const result = await changePasswordAction({ currentPassword, newPassword });
    setSecuritySaving(false);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    toast.success("Password berhasil diubah.");
  }

  function updateNotification(key: keyof typeof notifications, checked: boolean) {
    setNotifications((current) => ({ ...current, [key]: checked }));
    setSaved(false);
  }

  const passwordStrength = getPasswordStrength(newPassword);
  const passwordValid =
    currentPassword.length > 0 &&
    passwordStrength.level !== "weak" &&
    newPassword.length >= 8 &&
    confirmPassword === newPassword;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="font-heading text-3xl font-medium tracking-[-0.024em] text-forest-ink">Settings</h1>
        <p className="mt-1 text-sm text-lichen-gray">Kelola profil dan preferensi ruang kerja Anda.</p>
      </div>

      <div className="overflow-x-auto border-b border-line">
        <nav aria-label="Settings sections" className="flex min-w-max gap-6">
          {tabs.map(({ label, icon: Icon }) => (
            <button
              key={label}
              type="button"
              onClick={() => { setActiveTab(label); setSaved(false); }}
              aria-current={activeTab === label ? "page" : undefined}
              className={`relative inline-flex items-center gap-2 py-3 text-sm font-medium transition-colors ${activeTab === label ? "text-deep-teal" : "text-lichen-gray hover:text-forest-ink"}`}
            >
              <Icon className="size-4" aria-hidden="true" />
              {label}
              {activeTab === label ? <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-deep-teal" /> : null}
            </button>
          ))}
        </nav>
      </div>

      <div className="rounded-xl bg-paper-white shadow-paper">
        {activeTab === "Workspace" ? (
          <WorkspaceSettings
            value={workspaceForm}
            disabled={!canManageWorkspace(tenantRole)}
            onChange={setWorkspaceForm}
          />
        ) : activeTab === "Profile" ? (
          <div className="p-5 sm:p-8">
            <div>
              <h2 className="font-heading text-xl font-medium text-forest-ink">Profile</h2>
              <p className="mt-1 text-sm text-lichen-gray">Informasi profil yang terlihat oleh tim Anda.</p>
            </div>

            <div className="mt-8 flex flex-col gap-8 sm:flex-row">
              <div className="shrink-0">
                <p className="text-sm font-medium text-forest-ink">Avatar</p>
                <div className="mt-3 flex items-center gap-4">
                  {avatarPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={avatarPreview} alt="Avatar preview" className="size-20 rounded-full object-cover ring-4 ring-sage-glow" />
                  ) : (
                    <span className="flex size-20 items-center justify-center rounded-full bg-meadow text-xl font-semibold text-forest-ink ring-4 ring-sage-glow">
                      {initialName.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <div>
                    <input ref={avatarInputRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={handleAvatarChange} className="sr-only" />
                     <button type="button" onClick={() => avatarInputRef.current?.click()} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line px-3 text-sm font-medium text-forest-ink transition-colors hover:bg-parchment focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none">
                       <Upload className="size-4" /> Pilih avatar
                    </button>
                     <p className="mt-1.5 text-xs text-stone">Pratinjau lokal. Upload avatar akan tersedia berikutnya.</p>
                  </div>
                </div>
              </div>

              <div className="grid min-w-0 flex-1 gap-5">
                <label className="grid gap-1.5 text-sm font-medium text-forest-ink">
                  Display name
                  <input value={displayName} onChange={(event) => setDisplayName(event.target.value)} className="h-10 rounded-lg border border-line bg-paper-white px-3 text-sm font-normal outline-none transition-colors focus:border-deep-teal focus:ring-3 focus:ring-deep-teal/10" />
                </label>
                <label className="grid gap-1.5 text-sm font-medium text-forest-ink">
                  Email
                  <div className="flex gap-2">
                    <input value={email} readOnly className="h-10 min-w-0 flex-1 rounded-lg border border-line bg-slate-50 px-3 text-sm font-normal text-lichen-gray outline-none" />
                    <button type="button" onClick={() => setEmailChange(email)} className="h-10 shrink-0 rounded-lg border border-line px-3 text-sm font-medium text-deep-teal hover:bg-sage-glow">Ubah</button>
                  </div>
                  {emailChange ? <div className="mt-3 flex gap-2"><input type="email" value={emailChange} onChange={(event) => setEmailChange(event.target.value)} placeholder="email-baru@contoh.id" className="h-10 min-w-0 flex-1 rounded-lg border border-line bg-paper-white px-3 text-sm outline-none focus:border-deep-teal focus:ring-3 focus:ring-deep-teal/10" /><button type="button" onClick={() => void changeEmail()} disabled={emailSaving} className="h-10 shrink-0 rounded-lg bg-forest-ink px-3 text-sm font-medium text-white disabled:opacity-50">{emailSaving ? "Mengirim..." : "Kirim konfirmasi"}</button></div> : null}
                </label>
                <label className="grid gap-1.5 text-sm font-medium text-forest-ink">
                  Bio
                  <textarea value={bio} maxLength={280} onChange={(event) => setBio(event.target.value)} placeholder="Tell your team a little about yourself" rows={4} className="resize-none rounded-lg border border-line bg-paper-white px-3 py-2.5 text-sm font-normal outline-none transition-colors placeholder:text-mist focus:border-deep-teal focus:ring-3 focus:ring-deep-teal/10" />
                  <span className="text-right text-xs font-normal text-stone">{bio.length}/280</span>
                </label>
              </div>
            </div>
          </div>
        ) : activeTab === "Notifications" ? (
          <div className="p-5 sm:p-8">
            <div>
              <h2 className="font-heading text-xl font-medium text-forest-ink">Notifications</h2>
               <p className="mt-1 text-sm text-lichen-gray">Pilih notifikasi yang ingin Anda terima.</p>
            </div>

            <div className="mt-8 rounded-lg border border-line bg-parchment/45 p-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                   <p className="text-sm font-medium text-forest-ink">Matikan semua</p>
                  <p className="mt-1 text-sm text-lichen-gray">Matikan seluruh notifikasi untuk sementara.</p>
                </div>
                <Switch checked={muteAll} onCheckedChange={(checked) => { setMuteAll(checked); setSaved(false); }} aria-label="Mute all notifications" />
              </div>
            </div>

            <NotificationSection title="Aktivitas">
              <NotificationToggle title="Email saat ada pesanan baru" description="Terima email setiap kali pesanan baru dibuat." checked={notifications.newOrderEmail} disabled={muteAll} onCheckedChange={(checked) => updateNotification("newOrderEmail", checked)} />
              <NotificationToggle title="Push saat ada pesan baru" description="Terima notifikasi ketika seseorang mengirim pesan." checked={notifications.newMessagePush} disabled={muteAll} onCheckedChange={(checked) => updateNotification("newMessagePush", checked)} />
              <NotificationToggle title="Email ringkasan mingguan" description="Terima ringkasan aktivitas workspace setiap minggu." checked={notifications.weeklyDigest} disabled={muteAll} onCheckedChange={(checked) => updateNotification("weeklyDigest", checked)} />
            </NotificationSection>

            <NotificationSection title="Produk">
              <NotificationToggle title="Pembaruan produk" description="Dapatkan informasi tentang peningkatan produk." checked={notifications.productUpdates} disabled={muteAll} onCheckedChange={(checked) => updateNotification("productUpdates", checked)} />
              <NotificationToggle title="Pengumuman fitur" description="Jadilah yang pertama mengetahui fitur baru." checked={notifications.featureAnnouncements} disabled={muteAll} onCheckedChange={(checked) => updateNotification("featureAnnouncements", checked)} />
            </NotificationSection>
          </div>
        ) : activeTab === "Security" ? (
            <SecuritySettings
            currentPassword={currentPassword}
            newPassword={newPassword}
            confirmPassword={confirmPassword}
            passwordStrength={passwordStrength}
            passwordValid={passwordValid}
            onCurrentPasswordChange={setCurrentPassword}
            onNewPasswordChange={setNewPassword}
            onConfirmPasswordChange={setConfirmPassword}
            saving={securitySaving}
            onChangePassword={() => void changePassword()}
          />
        ) : activeTab === "Billing" ? (
          <BillingSettings
          />
        ) : (
          <div className="p-5 sm:p-8">
            <h2 className="font-heading text-xl font-medium text-forest-ink">{String(activeTab)}</h2>
            <p className="mt-1 text-sm text-lichen-gray">Atur preferensi {String(activeTab).toLowerCase()} Anda di sini.</p>
            <div className="mt-8 rounded-lg border border-dashed border-line bg-parchment/40 px-5 py-10 text-center text-sm text-lichen-gray">
              Pengaturan {String(activeTab).toLowerCase()} siap dikonfigurasi.
            </div>
          </div>
        )}

        <div className="flex flex-col gap-3 border-t border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-end sm:px-8">
          {saved ? <span className="inline-flex items-center gap-1.5 text-sm text-success"><Check className="size-4" /> Changes saved</span> : null}
           <button type="button" onClick={() => void saveChanges()} disabled={workspaceSaving || profileSaving || (activeTab === "Workspace" && !canManageWorkspace(tenantRole)) || activeTab === "Security" || activeTab === "Billing"} className="inline-flex h-10 items-center justify-center rounded-lg bg-forest-ink px-4 text-sm font-medium text-white transition-colors hover:bg-deep-teal focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50">
            {workspaceSaving || profileSaving ? "Menyimpan..." : activeTab === "Security" || activeTab === "Billing" ? "Belum tersedia" : "Simpan perubahan"}
          </button>
        </div>
      </div>
    </div>
  );
}

type WorkspaceFormValue = {
  id: string;
  name: string;
  legalName: string | null;
  organizationType: OrganizationType;
  timezone: string;
  locale: string;
  supportEmail: string | null;
  emailFromName: string | null;
  emailFromEmail: string | null;
};

function WorkspaceSettings({
  value,
  disabled,
  onChange,
}: {
  value: WorkspaceFormValue;
  disabled: boolean;
  onChange: (value: WorkspaceFormValue) => void;
}) {
  const update = <K extends keyof WorkspaceFormValue>(key: K, next: WorkspaceFormValue[K]) =>
    onChange({ ...value, [key]: next });

  return (
    <div className="p-5 sm:p-8">
      <h2 className="font-heading text-xl font-medium text-forest-ink">Workspace</h2>
      <p className="mt-1 text-sm text-lichen-gray">Pengaturan organisasi yang digunakan oleh seluruh tim.</p>
      {!disabled ? null : <p className="mt-4 rounded-lg border border-line bg-parchment/50 p-3 text-sm text-lichen-gray">Hanya Owner dan Admin yang dapat mengubah pengaturan workspace.</p>}
      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        <Field label="Nama workspace"><input disabled={disabled} value={value.name} onChange={(event) => update("name", event.target.value)} className={inputClass} /></Field>
        <Field label="Nama legal"><input disabled={disabled} value={value.legalName ?? ""} onChange={(event) => update("legalName", event.target.value || null)} className={inputClass} /></Field>
        <Field label="Jenis organisasi"><select disabled={disabled} value={value.organizationType} onChange={(event) => update("organizationType", event.target.value as OrganizationType)} className={inputClass}>{Object.entries(ORGANIZATION_TYPE_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></Field>
        <Field label="Zona waktu"><select disabled={disabled} value={value.timezone} onChange={(event) => update("timezone", event.target.value)} className={inputClass}>{TENANT_TIMEZONES.map((timezone) => <option key={timezone} value={timezone}>{timezone}</option>)}</select></Field>
        <Field label="Locale"><select disabled={disabled} value={value.locale} onChange={(event) => update("locale", event.target.value)} className={inputClass}><option value="id-ID">Bahasa Indonesia</option><option value="en-US">English</option></select></Field>
        <Field label="Email support"><input disabled={disabled} type="email" value={value.supportEmail ?? ""} onChange={(event) => update("supportEmail", event.target.value || null)} placeholder="support@organisasi.id" className={inputClass} /></Field>
        <Field label="Nama pengirim email"><input disabled={disabled} value={value.emailFromName ?? ""} onChange={(event) => update("emailFromName", event.target.value || null)} placeholder="Atmacara" className={inputClass} /></Field>
        <Field label="Alamat pengirim email"><input disabled={disabled} type="email" value={value.emailFromEmail ?? ""} onChange={(event) => update("emailFromEmail", event.target.value || null)} placeholder="noreply@organisasi.id" className={inputClass} /></Field>
      </div>
    </div>
  );
}

const inputClass = "h-10 rounded-lg border border-line bg-paper-white px-3 text-sm outline-none focus:border-deep-teal focus:ring-3 focus:ring-deep-teal/10 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-lichen-gray";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="grid gap-1.5 text-sm font-medium text-forest-ink">{label}{children}</label>;
}

function BillingSettings() {
  const invoices = [
    { date: "Nov 01, 2025", description: "Pro plan subscription", amount: "$29.00", status: "Paid" },
    { date: "Oct 01, 2025", description: "Pro plan subscription", amount: "$29.00", status: "Paid" },
    { date: "Sep 01, 2025", description: "Pro plan subscription", amount: "$29.00", status: "Paid" },
    { date: "Aug 01, 2025", description: "Pro plan subscription", amount: "$29.00", status: "Pending" },
  ];

  return (
    <div className="p-5 sm:p-8">
      <div>
        <h2 className="font-heading text-xl font-medium text-forest-ink">Billing</h2>
        <p className="mt-1 text-sm text-lichen-gray">Kelola paket dan riwayat pembayaran Anda.</p>
      </div>

      <section className="mt-8 rounded-xl border border-deep-teal/20 bg-mint-surface/60 p-5 sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-[0.08em] text-deep-teal uppercase">Current plan</p>
            <h3 className="mt-2 font-heading text-2xl font-medium text-forest-ink">Pro</h3>
            <p className="mt-1 text-sm text-lichen-gray"><span className="font-medium text-forest-ink">$29/month</span> · Renews Dec 01, 2025</p>
             <p className="mt-2 text-sm text-lichen-gray">Integrasi subscription belum diaktifkan.</p>
          </div>
          <div className="flex flex-wrap gap-2">
             <span className="rounded-lg border border-line bg-parchment/50 px-3.5 py-2 text-sm text-lichen-gray">Segera hadir</span>
          </div>
        </div>
      </section>

      <section className="mt-8">
        <h3 className="text-base font-medium text-forest-ink">Payment method</h3>
        <div className="mt-3 flex flex-col gap-4 rounded-lg border border-line p-4 sm:flex-row sm:items-center">
          <span className="flex size-10 items-center justify-center rounded-lg bg-lavender-surface text-iris"><CreditCard className="size-5" /></span>
          <div className="min-w-0 flex-1"><p className="text-sm font-medium text-forest-ink">Visa ending in 4242</p><p className="mt-1 text-xs text-lichen-gray">Expires 12/27</p></div>
           <span className="text-sm text-mist">Segera hadir</span>
        </div>
      </section>

      <section className="mt-8">
        <div className="flex items-center justify-between gap-3"><h3 className="text-base font-medium text-forest-ink">Billing history</h3><CalendarDays className="size-4 text-mist" /></div>
        <div className="mt-3 overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-[650px] text-sm">
            <thead className="bg-parchment/50 text-left text-xs tracking-[0.06em] text-lichen-gray uppercase"><tr><th className="px-4 py-3 font-medium">Date</th><th className="px-4 py-3 font-medium">Description</th><th className="px-4 py-3 font-medium">Amount</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3 text-right font-medium">Invoice</th></tr></thead>
           <tbody>{invoices.map((invoice) => <tr key={invoice.date} className="border-t border-line/60"><td className="px-4 py-3 text-lichen-gray">{invoice.date}</td><td className="px-4 py-3 font-medium text-forest-ink">{invoice.description}</td><td className="px-4 py-3 text-forest-ink">{invoice.amount}</td><td className="px-4 py-3"><span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-lichen-gray">Contoh</span></td><td className="px-4 py-3 text-right"><span className="text-sm text-mist">Segera hadir</span></td></tr>)}</tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function getPasswordStrength(password: string): { level: "weak" | "medium" | "strong"; score: number } {
  if (!password) return { level: "weak", score: 0 };
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  if (score <= 1) return { level: "weak", score: 1 };
  if (score <= 2) return { level: "medium", score: 2 };
  return { level: "strong", score: 3 };
}

function SecuritySettings({
  currentPassword,
  newPassword,
  confirmPassword,
  passwordStrength,
  passwordValid,
  onCurrentPasswordChange,
  onNewPasswordChange,
  onConfirmPasswordChange,
  saving,
  onChangePassword,
}: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
  passwordStrength: { level: "weak" | "medium" | "strong"; score: number };
  passwordValid: boolean;
  onCurrentPasswordChange: (value: string) => void;
  onNewPasswordChange: (value: string) => void;
  onConfirmPasswordChange: (value: string) => void;
  saving: boolean;
  onChangePassword: () => void;
}) {
  const sessions = [
    { id: "current", device: "Sesi saat ini", location: "Perangkat aktif", active: "Aktif sekarang" },
  ];

  return (
    <div className="p-5 sm:p-8">
      <div>
        <h2 className="font-heading text-xl font-medium text-forest-ink">Security</h2>
        <p className="mt-1 text-sm text-lichen-gray">Jaga keamanan akun dan kelola sesi yang sedang aktif.</p>
      </div>

      <section className="mt-8">
        <h3 className="text-base font-medium text-forest-ink">Password</h3>
        <div className="mt-4 grid max-w-xl gap-4">
          <PasswordField label="Current password" value={currentPassword} onChange={onCurrentPasswordChange} />
          <PasswordField label="New password" value={newPassword} onChange={onNewPasswordChange} />
          {newPassword ? (
            <div className="-mt-2">
              <div className="flex gap-1">
                {[1, 2, 3].map((step) => (
                  <span key={step} className={`h-1.5 flex-1 rounded-full ${step <= passwordStrength.score ? passwordStrength.level === "strong" ? "bg-success" : passwordStrength.level === "medium" ? "bg-warning" : "bg-danger" : "bg-slate-200"}`} />
                ))}
              </div>
              <p className="mt-1 text-xs capitalize text-stone">{passwordStrength.level} password</p>
            </div>
          ) : null}
          <PasswordField label="Confirm password" value={confirmPassword} onChange={onConfirmPasswordChange} error={confirmPassword && confirmPassword !== newPassword ? "Passwords do not match." : undefined} />
          <button type="button" onClick={onChangePassword} disabled={!passwordValid || saving} className="h-10 w-fit rounded-lg bg-forest-ink px-4 text-sm font-medium text-white transition-colors hover:bg-deep-teal disabled:cursor-not-allowed disabled:opacity-40">{saving ? "Menyimpan..." : "Ubah password"}</button>
        </div>
      </section>

      <section className="mt-10 border-t border-line pt-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-base font-medium text-forest-ink">Autentikasi dua faktor</h3>
            <p className="mt-1 text-sm text-lichen-gray">Integrasi MFA Supabase akan tersedia setelah konfigurasi keamanan akun diaktifkan.</p>
          </div>
            <Switch checked={false} disabled aria-label="Autentikasi dua faktor" />
        </div>
        <p className="mt-4 rounded-lg border border-line bg-parchment/40 p-4 text-sm text-lichen-gray">Belum tersedia. Tidak ada status MFA palsu yang ditampilkan.</p>
      </section>

      <section className="mt-10 border-t border-line pt-8">
        <h3 className="text-base font-medium text-forest-ink">Active sessions</h3>
        <div className="mt-4 overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-[600px] text-sm">
            <thead className="bg-parchment/50 text-left text-xs tracking-[0.06em] text-lichen-gray uppercase">
              <tr><th className="px-4 py-3 font-medium">Device</th><th className="px-4 py-3 font-medium">Location</th><th className="px-4 py-3 font-medium">Last active</th><th className="px-4 py-3 text-right font-medium">Action</th></tr>
            </thead>
            <tbody>
              {sessions.map((session) => (
                <tr key={session.id} className="border-t border-line/60">
                  <td className="px-4 py-3 font-medium text-forest-ink">{session.device}</td>
                  <td className="px-4 py-3 text-lichen-gray">{session.location}</td>
                  <td className="px-4 py-3 text-lichen-gray">{session.active}</td>
                  <td className="px-4 py-3 text-right"><button type="button" disabled className="text-sm font-medium text-mist">Segera hadir</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function PasswordField({ label, value, onChange, error }: { label: string; value: string; onChange: (value: string) => void; error?: string }) {
  return (
    <label className="grid gap-1.5 text-sm font-medium text-forest-ink">
      {label}
      <input type="password" value={value} onChange={(event) => onChange(event.target.value)} className={`h-10 rounded-lg border bg-paper-white px-3 text-sm font-normal outline-none transition-colors focus:border-deep-teal focus:ring-3 focus:ring-deep-teal/10 ${error ? "border-plum" : "border-line"}`} />
      {error ? <span className="text-xs font-normal text-plum">{error}</span> : null}
    </label>
  );
}

function NotificationSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h3 className="text-xs font-semibold tracking-[0.08em] text-lichen-gray uppercase">{title}</h3>
      <div className="mt-3 divide-y divide-line rounded-lg border border-line">{children}</div>
    </section>
  );
}

function NotificationToggle({
  title,
  description,
  checked,
  disabled,
  onCheckedChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  disabled: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div className={`flex items-center justify-between gap-4 px-4 py-4 ${disabled ? "opacity-50" : ""}`}>
      <div className="min-w-0">
        <p className="text-sm font-medium text-forest-ink">{title}</p>
        <p className="mt-1 text-sm text-lichen-gray">{description}</p>
      </div>
      <Switch checked={checked} disabled={disabled} onCheckedChange={onCheckedChange} aria-label={title} />
    </div>
  );
}
