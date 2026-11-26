"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { createEventAction, updateEventAction } from "@/actions/event";
import { agendaSchema, eventPartnerSchema, eventPersonSchema, organizerContactSchema } from "@/lib/event-content-schema";
import { ImageUploadField } from "@/components/events/image-upload-field";
import { MarkdownEditor } from "@/components/events/markdown-editor";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

const eventTypeOptions = [
  { value: "ONLINE", label: "Online" },
  { value: "OFFLINE", label: "Offline" },
  { value: "HYBRID", label: "Hybrid" },
] as const;

const pricingOptions = [
  { value: "FREE", label: "Gratis" },
  { value: "PAID", label: "Berbayar" },
] as const;

const paymentMethodOptions = [
  { value: "GATEWAY", label: "Payment gateway terhubung (BYOG)", description: "Peserta membayar otomatis melalui akun gateway milik Anda." },
  { value: "BANK_TRANSFER", label: "Transfer bank manual", description: "Peserta transfer ke rekening Anda dan mengunggah bukti untuk diverifikasi panitia." },
  { value: "QRIS", label: "QRIS manual", description: "Peserta membayar melalui QRIS Anda dan mengunggah bukti pembayaran." },
  { value: "BANK_AND_QRIS", label: "Transfer bank + QRIS", description: "Peserta memilih transfer bank atau QRIS; bukti pembayaran diverifikasi panitia." },
] as const;

const onlinePlatformValues = [
  "ZOOM",
  "GOOGLE_MEET",
  "MICROSOFT_TEAMS",
  "WEBEX",
  "YOUTUBE_LIVE",
  "OTHER",
] as const;

const onlinePlatformOptions = [
  { value: "ZOOM", label: "Zoom" },
  { value: "GOOGLE_MEET", label: "Google Meet" },
  { value: "MICROSOFT_TEAMS", label: "Microsoft Teams" },
  { value: "WEBEX", label: "Cisco Webex" },
  { value: "YOUTUBE_LIVE", label: "YouTube Live" },
  { value: "OTHER", label: "Lainnya" },
] as const satisfies readonly {
  value: (typeof onlinePlatformValues)[number];
  label: string;
}[];

type OnlinePlatformValue = (typeof onlinePlatformValues)[number];

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

const optionalHttpUrl = z
  .string()
  .trim()
  .max(2000, "URL terlalu panjang.")
  .refine(
    (value) => value === "" || isHttpUrl(value),
    "URL harus menggunakan http:// atau https://.",
  )
  .nullish();

const eventFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, "Judul event minimal 3 karakter.")
      .max(200, "Judul event maksimal 200 karakter."),
    description: z
      .string()
      .max(50_000, "Deskripsi terlalu panjang.")
      .optional(),
    type: z.enum(["ONLINE", "OFFLINE", "HYBRID"]),
    startAt: z.string().min(1, "Waktu mulai wajib diisi."),
    endAt: z.string().min(1, "Waktu selesai wajib diisi."),
    quota: z.string().trim().optional(),
    pricing: z.enum(["FREE", "PAID"]),
    price: z.string().trim().optional(),
    paymentMethod: z.enum(["GATEWAY", "BANK_TRANSFER", "QRIS", "BANK_AND_QRIS"]),
    bankName: z.string().trim().max(100).optional(),
    bankAccountNumber: z.string().trim().max(40).optional(),
    bankAccountName: z.string().trim().max(160).optional(),
    paymentInstructions: z.string().trim().max(2000).optional(),
    qrisImageUrl: optionalHttpUrl,
    paymentConnectionId: z.string().uuid().nullable().optional(),

    isPublic: z.boolean(),
    coverImageUrl: optionalHttpUrl,
    virtualBackgroundUrl: optionalHttpUrl,

    onlinePlatform: z
      .enum(onlinePlatformValues)
      .or(z.literal(""))
      .optional(),
    meetingUrl: optionalHttpUrl,
    meetingPassword: z.string().trim().max(120).optional(),
    eventPeople: z.array(eventPersonSchema).max(50),
    agenda: agendaSchema,
    organizerContact: organizerContactSchema,
    eventPartners: z.array(eventPartnerSchema).max(50),
  })
  .superRefine((value, ctx) => {
    const start = parseJakartaDateTime(value.startAt);
    const end = parseJakartaDateTime(value.endAt);

    if (Number.isNaN(start.getTime())) {
      ctx.addIssue({
        code: "custom",
        message: "Waktu mulai tidak valid.",
        path: ["startAt"],
      });
    }

    if (Number.isNaN(end.getTime())) {
      ctx.addIssue({
        code: "custom",
        message: "Waktu selesai tidak valid.",
        path: ["endAt"],
      });
    }

    if (
      !Number.isNaN(start.getTime()) &&
      !Number.isNaN(end.getTime()) &&
      end.getTime() <= start.getTime()
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Waktu selesai harus setelah waktu mulai.",
        path: ["endAt"],
      });
    }

    if (value.quota) {
      if (!/^\d+$/.test(value.quota) || Number(value.quota) < 1) {
        ctx.addIssue({
          code: "custom",
          message: "Kuota harus bilangan bulat minimal 1.",
          path: ["quota"],
        });
      }
    }

    if (value.pricing === "PAID") {
      const price = parseIdrPrice(value.price);

      if (!value.price || !Number.isFinite(price) || price <= 0) {
        ctx.addIssue({
          code: "custom",
          message: "Harga tiket wajib lebih dari 0.",
          path: ["price"],
        });
      }
      const needsBank = value.paymentMethod === "BANK_TRANSFER" || value.paymentMethod === "BANK_AND_QRIS";
      const needsQris = value.paymentMethod === "QRIS" || value.paymentMethod === "BANK_AND_QRIS";
      if (needsBank && (!value.bankName || !value.bankAccountNumber || !value.bankAccountName)) {
        ctx.addIssue({ code: "custom", message: "Lengkapi data rekening organizer.", path: ["bankAccountNumber"] });
      }
      if (needsQris && !value.qrisImageUrl) ctx.addIssue({ code: "custom", message: "Unggah gambar QRIS.", path: ["qrisImageUrl"] });
    }
  });

type EventFormValues = z.infer<typeof eventFormSchema>;

export interface EventFormDefaults {
  title: string;
  description: string;
  type: (typeof eventTypeOptions)[number]["value"];
  /** Wall-clock value for `<input type="datetime-local">` in the event timezone. */
  startAt: string;
  endAt: string;
  quota: string;
  pricing: (typeof pricingOptions)[number]["value"];
  price: string;
  paymentMethod: "GATEWAY" | "BANK_TRANSFER" | "QRIS" | "BANK_AND_QRIS";
  bankName: string;
  bankAccountNumber: string;
  bankAccountName: string;
  paymentInstructions: string;
  qrisImageUrl: string | null;
  paymentConnectionId: string | null;
  paymentConnections?: Array<{ id: string; label: string }>;
  isPublic: boolean;
  coverImageUrl: string | null;
  virtualBackgroundUrl: string | null;
  onlinePlatform: OnlinePlatformValue | "";
  meetingUrl: string;
  meetingPassword: string;
  eventPeople: Array<{ role: "SPEAKER" | "MODERATOR" | "HOST"; name: string; position?: string | null; organization?: string | null; photoUrl?: string | null; bio?: string | null; sortOrder: number }>;
  agenda: { mode: "NONE" | "IMAGE" | "MANUAL"; imageUrl?: string | null; items: Array<{ title: string; startTime: string; endTime: string; presenter?: string | null; sortOrder: number }> };
  organizerContact: { name: string; organization?: string | null; email?: string | null; phone?: string | null };
  eventPartners: Array<{ name: string; logoUrl?: string | null; websiteUrl?: string | null; sortOrder: number }>;
}

const EMPTY_DEFAULTS: EventFormDefaults = {
  title: "",
  description: "",
  type: "ONLINE",
  startAt: "",
  endAt: "",
  quota: "",
  pricing: "FREE",
  price: "",
  paymentMethod: "GATEWAY",
  bankName: "",
  bankAccountNumber: "",
  bankAccountName: "",
  paymentInstructions: "",
  qrisImageUrl: null,
  paymentConnectionId: null,
  paymentConnections: [],
  isPublic: true,
  coverImageUrl: null,
  virtualBackgroundUrl: null,
  onlinePlatform: "",
  meetingUrl: "",
  meetingPassword: "",
  eventPeople: [],
  agenda: { mode: "NONE", imageUrl: null, items: [] },
  organizerContact: { name: "", organization: "", email: "", phone: "" },
  eventPartners: [],
};

/**
 * `datetime-local` returns a wall-clock string without an offset. Events are
 * stored in the tenant's Asia/Jakarta timezone, so interpret the input as WIB
 * instead of the browser's local timezone.
 */
function parseJakartaDateTime(value: string): Date {
  const withSeconds = value.length === 16 ? `${value}:00` : value;
  return new Date(`${withSeconds}+07:00`);
}

/**
 * IDR amounts are entered as whole rupiah. Users commonly type thousands
 * separators ("150.000"), so keep digits only before converting.
 */
function parseIdrPrice(value: string | undefined): number {
  if (!value) return Number.NaN;
  const digits = value.replace(/[^\d]/g, "");
  return digits ? Number(digits) : Number.NaN;
}

export function EventForm({
  mode,
  tenantId,
  eventId,
  expectedVersion,
  defaultValues,
  paymentConnections = [],
}: {
  mode: "create" | "edit";
  tenantId: string;
  eventId?: string;
  expectedVersion?: number;
  defaultValues?: Partial<EventFormDefaults>;
  paymentConnections?: Array<{ id: string; label: string }>;
}) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const isEdit = mode === "edit";

  const form = useForm<
    z.input<typeof eventFormSchema>,
    unknown,
    EventFormValues
  >({
    resolver: zodResolver(eventFormSchema),
    defaultValues: { ...EMPTY_DEFAULTS, ...defaultValues },
  });

  const type = useWatch({ control: form.control, name: "type" });
  const pricing = useWatch({ control: form.control, name: "pricing" });
  const paymentMethod = useWatch({ control: form.control, name: "paymentMethod" });
  const eventPeople = useWatch({ control: form.control, name: "eventPeople" });
  const agenda = useWatch({ control: form.control, name: "agenda" });
  const eventPartners = useWatch({ control: form.control, name: "eventPartners" });
  const isSubmitting = form.formState.isSubmitting;
  const showOnlineFields = type === "ONLINE" || type === "HYBRID";

  function addPerson(role: "SPEAKER" | "MODERATOR" | "HOST") {
    const people = form.getValues("eventPeople");
    form.setValue("eventPeople", [...people, { role, name: "", position: "", organization: "", photoUrl: "", bio: "", sortOrder: people.length }]);
  }

  function addAgendaItem() {
    const agenda = form.getValues("agenda");
    form.setValue("agenda", { ...agenda, mode: "MANUAL", items: [...agenda.items, { title: "", startTime: "", endTime: "", presenter: "", sortOrder: agenda.items.length }] });
  }

  function addPartner() {
    const partners = form.getValues("eventPartners");
    form.setValue("eventPartners", [...partners, { name: "", logoUrl: "", websiteUrl: "", sortOrder: partners.length }]);
  }

  async function onSubmit(values: EventFormValues) {
    setServerError(null);

    const online = values.type === "ONLINE" || values.type === "HYBRID";
    const fields = {
      title: values.title,
      description: values.description?.trim() ? values.description : null,
      type: values.type,
      startAt: parseJakartaDateTime(values.startAt),
      endAt: parseJakartaDateTime(values.endAt),
      quota: values.quota ? Number(values.quota) : null,
      isPaid: values.pricing === "PAID",
      price: values.pricing === "PAID" ? parseIdrPrice(values.price) : 0,
      currency: "IDR",
      paymentMethod: values.pricing === "PAID" ? values.paymentMethod : "GATEWAY",
      bankName: values.bankName?.trim() || null,
      bankAccountNumber: values.bankAccountNumber?.trim() || null,
      bankAccountName: values.bankAccountName?.trim() || null,
      paymentInstructions: values.paymentInstructions?.trim() || null,
      qrisImageUrl: values.qrisImageUrl?.trim() || null,
      paymentConnectionId: values.paymentConnectionId ?? null,
      timezone: "Asia/Jakarta",
      isPublic: values.isPublic,
      coverImageUrl: values.coverImageUrl?.trim() || null,
      virtualBackgroundUrl: values.virtualBackgroundUrl?.trim() || null,
      onlinePlatform:
        online && values.onlinePlatform ? values.onlinePlatform : null,
      meetingUrl: online ? values.meetingUrl?.trim() || null : null,
      meetingPassword: online ? values.meetingPassword?.trim() || null : null,
      eventPeople: values.eventPeople.map((person) => ({
        ...person,
        position: person.position?.trim() || null,
        organization: person.organization?.trim() || null,
        photoUrl: person.photoUrl?.trim() || null,
        bio: person.bio?.trim() || null,
      })),
      agenda: {
        ...values.agenda,
        imageUrl: values.agenda.imageUrl?.trim() || null,
        items: values.agenda.items.map((item) => ({
          ...item,
          presenter: item.presenter?.trim() || null,
        })),
      },
      organizerContact: {
        ...values.organizerContact,
        organization: values.organizerContact.organization?.trim() || null,
        email: values.organizerContact.email?.trim() || null,
        phone: values.organizerContact.phone?.trim() || null,
      },
      eventPartners: values.eventPartners.map((partner) => ({
        ...partner,
        logoUrl: partner.logoUrl?.trim() || null,
        websiteUrl: partner.websiteUrl?.trim() || null,
      })),
    };

    try {
      const result = isEdit
        ? await updateEventAction({
            eventId: eventId!,
            expectedVersion,
            ...fields,
          })
        : await createEventAction({ tenantId, ...fields });

      if (!result.success) {
        setServerError(result.error);
        toast.error(result.error);
        return;
      }

      if (isEdit) {
        toast.success("Perubahan event berhasil disimpan.");
        router.push(`/dashboard/events/${result.data.id}`);
        router.refresh();
        return;
      }

      toast.success("Event berhasil dibuat.");
      router.push(`/dashboard/events/${result.data.id}`);
    } catch {
      const message =
        "Tidak dapat menghubungi server. Periksa koneksi Anda lalu coba lagi.";
      setServerError(message);
      toast.error(message);
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-6">
        <Card>
          <CardHeader className="border-b">
            <CardTitle>Informasi event</CardTitle>
            <CardDescription>
              {isEdit
                ? "Perbarui detail event. Perubahan langsung tersimpan setelah disubmit."
                : "Event baru disimpan sebagai draft. Publikasikan dari halaman detail setelah data selesai diperiksa."}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5 pt-4">
            {serverError ? (
              <Alert variant="destructive">
                <AlertTitle>Gagal menyimpan event</AlertTitle>
                <AlertDescription>{serverError}</AlertDescription>
              </Alert>
            ) : null}

            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Judul</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Contoh: Webinar Transformasi Digital 2026"
                      autoComplete="off"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Deskripsi</FormLabel>
                  <MarkdownEditor
                    id={field.name}
                    name={field.name}
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    disabled={isSubmitting}
                    invalid={Boolean(form.formState.errors.description)}
                    placeholder="Jelaskan agenda, narasumber, dan manfaat event."
                  />
                  <FormDescription>
                    <span className="block">Panduan Markdown:</span>
                    <span className="mt-1 block">
                      <code className="rounded bg-muted px-1 py-0.5">**teks tebal**</code>{" "}
                      untuk <strong>teks tebal</strong>; <code className="rounded bg-muted px-1 py-0.5">*teks miring*</code>{" "}
                      untuk <em>teks miring</em>.
                    </span>
                    <span className="mt-1 block">
                      Untuk teks tautan, gunakan <code className="rounded bg-muted px-1 py-0.5">[Daftar lengkap](https://contoh.id)</code>.
                    </span>
                    <span className="mt-1 block">
                      Untuk daftar, awali baris dengan <code className="rounded bg-muted px-1 py-0.5">- Poin agenda</code>. HTML mentah tidak didukung. Maksimal 50.000 karakter.
                    </span>
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tipe event</FormLabel>
                    <FormControl>
                      <Select
                        items={[...eventTypeOptions]}
                        value={field.value}
                        onValueChange={(value) => {
                          if (value) field.onChange(value);
                        }}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Pilih tipe" />
                        </SelectTrigger>
                        <SelectContent>
                          {eventTypeOptions.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormDescription>
                      Pilih format pelaksanaan event.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="quota"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Kuota</FormLabel>
                    <FormControl>
                      <Input
                        inputMode="numeric"
                        placeholder="Kosongkan untuk tak terbatas"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>Opsional, minimal 1.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="startAt"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Waktu mulai</FormLabel>
                    <FormControl>
                      <Input type="datetime-local" {...field} />
                    </FormControl>
                    <FormDescription>
                      Zona waktu Asia/Jakarta (WIB).
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="endAt"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Waktu selesai</FormLabel>
                    <FormControl>
                      <Input type="datetime-local" {...field} />
                    </FormControl>
                    <FormDescription>
                      Zona waktu Asia/Jakarta (WIB).
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="pricing"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Jenis tiket</FormLabel>
                    <FormControl>
                      <Select
                        items={[...pricingOptions]}
                        value={field.value}
                        onValueChange={(value) => {
                          if (value) field.onChange(value);
                        }}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Pilih jenis tiket" />
                        </SelectTrigger>
                        <SelectContent>
                          {pricingOptions.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormDescription>
                      Pilih apakah peserta perlu membayar tiket.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {pricing === "PAID" ? (
                <>
                <FormField
                  control={form.control}
                  name="paymentMethod"
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel>Metode pembayaran</FormLabel>
                      <FormControl>
                        <Select items={[...paymentMethodOptions]} value={field.value} onValueChange={(value) => value && field.onChange(value)}>
                          <SelectTrigger className="w-full"><SelectValue placeholder="Pilih metode pembayaran" /></SelectTrigger>
                          <SelectContent>{paymentMethodOptions.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent>
                        </Select>
                      </FormControl>
                      <FormDescription>{paymentMethodOptions.find((option) => option.value === field.value)?.description}</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {paymentMethod === "GATEWAY" ? <FormField control={form.control} name="paymentConnectionId" render={({ field }) => <FormItem className="sm:col-span-2"><FormLabel>Akun Midtrans organizer</FormLabel><FormControl><Select items={paymentConnections.map((item) => ({ value: item.id, label: item.label }))} value={field.value ?? undefined} onValueChange={(value) => value && field.onChange(value)}><SelectTrigger className="w-full"><SelectValue placeholder="Pilih koneksi Midtrans" /></SelectTrigger><SelectContent>{paymentConnections.map((item) => <SelectItem key={item.id} value={item.id}>{item.label}</SelectItem>)}</SelectContent></Select></FormControl><FormDescription>Koneksi dibuat di Pengaturan → Payment gateway organizer.</FormDescription><FormMessage /></FormItem>} /> : null}
                {(paymentMethod === "BANK_TRANSFER" || paymentMethod === "BANK_AND_QRIS") ? (
                  <div className="grid gap-4 sm:col-span-2 sm:grid-cols-2">
                    <FormField control={form.control} name="bankName" render={({ field }) => <FormItem><FormLabel>Nama bank</FormLabel><FormControl><Input placeholder="Contoh: BCA" {...field} /></FormControl><FormMessage /></FormItem>} />
                    <FormField control={form.control} name="bankAccountNumber" render={({ field }) => <FormItem><FormLabel>Nomor rekening</FormLabel><FormControl><Input inputMode="numeric" autoComplete="off" {...field} /></FormControl><FormMessage /></FormItem>} />
                    <FormField control={form.control} name="bankAccountName" render={({ field }) => <FormItem><FormLabel>Nama pemilik rekening</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>} />
                    <FormField control={form.control} name="paymentInstructions" render={({ field }) => <FormItem><FormLabel>Instruksi tambahan (opsional)</FormLabel><FormControl><Input placeholder="Cantumkan kode tiket pada berita transfer" {...field} /></FormControl><FormMessage /></FormItem>} />
                  </div>
                ) : null}
                {(paymentMethod === "QRIS" || paymentMethod === "BANK_AND_QRIS") ? (
                  <FormField control={form.control} name="qrisImageUrl" render={({ field }) => <FormItem className="sm:col-span-2"><FormLabel>QRIS organizer</FormLabel><FormControl><ImageUploadField tenantId={tenantId} eventId={eventId} kind="qris" value={field.value ?? null} onChange={field.onChange} alt="QRIS pembayaran event" /></FormControl><FormDescription>Unggah QRIS resmi milik organizer. Dana dibayarkan langsung ke organizer.</FormDescription><FormMessage /></FormItem>} />
                ) : null}
                <FormField
                  control={form.control}
                  name="price"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Harga (IDR)</FormLabel>
                      <FormControl>
                        <Input
                          inputMode="numeric"
                          placeholder="Contoh: 150000"
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>
                        Angka rupiah tanpa desimal, mis. 150000.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                </>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b">
            <CardTitle>Pengisi event</CardTitle>
            <CardDescription>Tambahkan host, moderator, dan narasumber yang akan tampil di halaman event.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-4">
            {eventPeople.map((person, index) => (
              <div key={`${person.role}-${index}`} className="rounded-xl border border-line p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1.5 text-sm font-medium text-forest-ink">Peran<select {...form.register(`eventPeople.${index}.role`)} className="h-10 rounded-lg border border-line bg-paper-white px-3 text-sm"><option value="HOST">Host</option><option value="MODERATOR">Moderator</option><option value="SPEAKER">Narasumber</option></select></label>
                  <label className="grid gap-1.5 text-sm font-medium text-forest-ink">Nama<input {...form.register(`eventPeople.${index}.name`)} placeholder="Nama lengkap" className="h-10 rounded-lg border border-line px-3 text-sm" /></label>
                  <label className="grid gap-1.5 text-sm font-medium text-forest-ink">Jabatan<input {...form.register(`eventPeople.${index}.position`)} placeholder="Contoh: Peneliti Konservasi" className="h-10 rounded-lg border border-line px-3 text-sm" /></label>
                  <label className="grid gap-1.5 text-sm font-medium text-forest-ink">Organisasi<input {...form.register(`eventPeople.${index}.organization`)} placeholder="Nama organisasi (opsional)" className="h-10 rounded-lg border border-line px-3 text-sm" /></label>
                  <div className="sm:col-span-2"><FormLabel>Foto (opsional)</FormLabel><ImageUploadField tenantId={tenantId} eventId={eventId} kind="event-person" value={person.photoUrl ?? null} onChange={(url) => form.setValue(`eventPeople.${index}.photoUrl`, url)} alt={`Foto ${person.name || "pengisi event"}`} aspect="wide" /></div>
                </div>
                <button type="button" onClick={() => form.setValue("eventPeople", eventPeople.filter((_, itemIndex) => itemIndex !== index).map((item, itemIndex) => ({ ...item, sortOrder: itemIndex })))} className="mt-3 text-sm font-medium text-plum hover:underline">Hapus</button>
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              {(["HOST", "MODERATOR", "SPEAKER"] as const).map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={(event) => {
                    event.preventDefault();
                    addPerson(role);
                  }}
                  className="inline-flex h-10 items-center justify-center rounded-[29px] border border-forest-ink bg-transparent px-4 text-sm font-medium text-forest-ink transition-colors hover:bg-meadow"
                >
                  + {role === "HOST" ? "Host" : role === "MODERATOR" ? "Moderator" : "Narasumber"}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b"><CardTitle>Agenda / rundown <span className="text-sm font-normal text-muted-foreground">(opsional)</span></CardTitle><CardDescription>Pilih gambar rundown atau susun agenda secara manual.</CardDescription></CardHeader>
          <CardContent className="space-y-4 pt-4">
            <div className="flex flex-wrap gap-2">
              {(["NONE", "IMAGE", "MANUAL"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={(event) => {
                    event.preventDefault();
                    form.setValue("agenda.mode", mode);
                  }}
                  className={cn(
                    "inline-flex h-10 items-center justify-center rounded-[29px] border px-4 text-sm font-medium transition-colors",
                    agenda.mode === mode
                      ? "border-deep-teal bg-meadow text-deep-forest"
                      : "border-forest-ink bg-transparent text-forest-ink hover:bg-meadow",
                  )}
                >
                  {mode === "NONE" ? "Tidak ada" : mode === "IMAGE" ? "Upload gambar" : "Input manual"}
                </button>
              ))}
            </div>
            {agenda.mode === "IMAGE" ? <div><FormLabel>Gambar rundown</FormLabel><ImageUploadField tenantId={tenantId} eventId={eventId} kind="agenda" value={agenda.imageUrl ?? null} onChange={(url) => form.setValue("agenda.imageUrl", url)} alt="Rundown event" aspect="wide" /></div> : null}
            {agenda.mode === "MANUAL" ? <div className="space-y-3">{agenda.items.map((item, index) => <div key={index} className="grid gap-3 rounded-lg border border-line p-3 sm:grid-cols-[1fr_1fr_2fr_2fr_auto]"><input {...form.register(`agenda.items.${index}.startTime`)} type="time" aria-label="Jam mulai" className="h-10 rounded-lg border border-line px-2 text-sm" /><input {...form.register(`agenda.items.${index}.endTime`)} type="time" aria-label="Jam selesai" className="h-10 rounded-lg border border-line px-2 text-sm" /><input {...form.register(`agenda.items.${index}.title`)} placeholder="Nama agenda" className="h-10 rounded-lg border border-line px-3 text-sm" /><input {...form.register(`agenda.items.${index}.presenter`)} placeholder="Pengisi" className="h-10 rounded-lg border border-line px-3 text-sm" /><button type="button" onClick={() => form.setValue("agenda.items", agenda.items.filter((_, itemIndex) => itemIndex !== index).map((row, rowIndex) => ({ ...row, sortOrder: rowIndex })))} className="text-sm text-plum hover:underline">Hapus</button></div>)}<button type="button" onClick={(event) => { event.preventDefault(); addAgendaItem(); }} className="inline-flex h-10 items-center justify-center rounded-[29px] border border-forest-ink bg-transparent px-4 text-sm font-medium text-forest-ink hover:bg-meadow">+ Tambah agenda</button></div> : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b">
            <CardTitle>Media & branding</CardTitle>
            <CardDescription>
              Gambar diunggah ke Supabase Storage dan URL-nya disimpan pada
              event.
            </CardDescription>
          </CardHeader>

          <CardContent className="grid gap-6 pt-4 md:grid-cols-2">
            <FormField
              control={form.control}
              name="coverImageUrl"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Cover image (banner)</FormLabel>
                  <ImageUploadField
                    tenantId={tenantId}
                    eventId={eventId}
                    kind="cover"
                    value={field.value ?? null}
                    onChange={field.onChange}
                    disabled={isSubmitting}
                    alt="Cover event"
                    aspect="video"
                  />
                  <FormDescription>
                    Tampil di halaman pendaftaran publik. Rasio 16:9
                    direkomendasikan, maksimal 3 MB.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="virtualBackgroundUrl"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Virtual background</FormLabel>
                  <ImageUploadField
                    tenantId={tenantId}
                    eventId={eventId}
                    kind="virtual-background"
                    value={field.value ?? null}
                    onChange={field.onChange}
                    disabled={isSubmitting}
                    alt="Virtual background event"
                    aspect="video"
                  />
                  <FormDescription>
                    Opsional. Dapat dibagikan ke peserta sebagai latar virtual
                    meeting, maksimal 3 MB.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        {showOnlineFields ? (
          <Card>
            <CardHeader className="border-b">
              <CardTitle>Platform online</CardTitle>
              <CardDescription>
                Kredensial meeting tidak pernah ditampilkan di halaman publik.
              </CardDescription>
            </CardHeader>

            <CardContent className="grid gap-4 pt-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="onlinePlatform"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Platform</FormLabel>
                    <FormControl>
                      <Select
                        items={[...onlinePlatformOptions]}
                        value={field.value || ""}
                        onValueChange={(value) => field.onChange(value ?? "")}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Pilih platform" />
                        </SelectTrigger>
                        <SelectContent>
                          {onlinePlatformOptions.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormDescription>
                      Pilih layanan yang digunakan untuk meeting.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="meetingUrl"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>URL meeting</FormLabel>
                    <FormControl>
                      <Input
                        type="url"
                        inputMode="url"
                        placeholder="https://zoom.us/j/..."
                        autoComplete="off"
                        name={field.name}
                        ref={field.ref}
                        value={field.value ?? ""}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                      />
                    </FormControl>
                    <FormDescription>
                      Wajib diawali http:// atau https://.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="meetingPassword"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Password meeting</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Opsional"
                        autoComplete="off"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      Hanya terlihat oleh panitia di dashboard. Jangan gunakan
                      password akun pribadi.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader className="border-b"><CardTitle>Kontak penyelenggara</CardTitle><CardDescription>Kontak ini membantu peserta mendapatkan bantuan terkait event.</CardDescription></CardHeader>
          <CardContent className="grid gap-4 pt-4 sm:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-medium text-forest-ink">Nama kontak<input {...form.register("organizerContact.name")} placeholder="Nama PIC" className="h-10 rounded-lg border border-line px-3 text-sm" /></label>
            <label className="grid gap-1.5 text-sm font-medium text-forest-ink">Organisasi<input {...form.register("organizerContact.organization")} placeholder="Nama organisasi" className="h-10 rounded-lg border border-line px-3 text-sm" /></label>
            <label className="grid gap-1.5 text-sm font-medium text-forest-ink">Email<input {...form.register("organizerContact.email")} type="email" placeholder="kontak@organisasi.id" className="h-10 rounded-lg border border-line px-3 text-sm" /></label>
            <label className="grid gap-1.5 text-sm font-medium text-forest-ink">Telepon / WhatsApp<input {...form.register("organizerContact.phone")} placeholder="08..." className="h-10 rounded-lg border border-line px-3 text-sm" /></label>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b"><CardTitle>Sponsor / partner <span className="text-sm font-normal text-muted-foreground">(opsional)</span></CardTitle><CardDescription>Tampilkan dukungan sponsor atau partner di halaman event.</CardDescription></CardHeader>
          <CardContent className="space-y-4 pt-4">
            {eventPartners.map((partner, index) => <div key={index} className="grid gap-3 rounded-lg border border-line p-4 sm:grid-cols-2"><input {...form.register(`eventPartners.${index}.name`)} placeholder="Nama sponsor / partner" className="h-10 rounded-lg border border-line px-3 text-sm" /><input {...form.register(`eventPartners.${index}.logoUrl`)} type="url" placeholder="URL logo (opsional)" className="h-10 rounded-lg border border-line px-3 text-sm" /><input {...form.register(`eventPartners.${index}.websiteUrl`)} type="url" placeholder="Website (opsional)" className="h-10 rounded-lg border border-line px-3 text-sm" /><button type="button" onClick={() => form.setValue("eventPartners", eventPartners.filter((_, itemIndex) => itemIndex !== index).map((item, itemIndex) => ({ ...item, sortOrder: itemIndex })))} className="text-left text-sm text-plum hover:underline">Hapus partner</button></div>)}
            <button type="button" onClick={(event) => { event.preventDefault(); addPartner(); }} className="inline-flex h-10 items-center justify-center rounded-[29px] border border-forest-ink bg-transparent px-4 text-sm font-medium text-forest-ink hover:bg-meadow">+ Tambah sponsor / partner</button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b">
            <CardTitle>Visibilitas</CardTitle>
            <CardDescription>
              Atur siapa yang dapat menemukan dan membuka event ini.
            </CardDescription>
          </CardHeader>

          <CardContent className="pt-4">
            <FormField
              control={form.control}
              name="isPublic"
              render={({ field }) => (
                <FormItem
                  className={cn(
                    "flex flex-row items-start justify-between gap-6 rounded-lg border p-4",
                  )}
                >
                  <div className="space-y-1">
                    <FormLabel>Event publik</FormLabel>
                    <FormDescription>
                      Jika dinonaktifkan, event tidak muncul di katalog dan
                      hanya dapat diakses melalui URL spesifik yang dibagikan
                      panitia.
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={(checked) => field.onChange(checked)}
                      disabled={isSubmitting}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              router.push(isEdit && eventId ? `/dashboard/events/${eventId}` : "/dashboard/events")
            }
            disabled={isSubmitting}
          >
            Batal
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Save className="size-4" />
            )}
            {isSubmitting
              ? "Menyimpan..."
              : isEdit
                ? "Simpan Perubahan"
                : "Simpan Event"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
