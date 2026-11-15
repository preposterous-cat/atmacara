"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { createEventAction, updateEventAction } from "@/actions/event";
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

    isPublic: z.boolean(),
    coverImageUrl: optionalHttpUrl,
    virtualBackgroundUrl: optionalHttpUrl,

    onlinePlatform: z
      .enum(onlinePlatformValues)
      .or(z.literal(""))
      .optional(),
    meetingUrl: optionalHttpUrl,
    meetingPassword: z.string().trim().max(120).optional(),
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
  isPublic: boolean;
  coverImageUrl: string | null;
  virtualBackgroundUrl: string | null;
  onlinePlatform: OnlinePlatformValue | "";
  meetingUrl: string;
  meetingPassword: string;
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
  isPublic: true,
  coverImageUrl: null,
  virtualBackgroundUrl: null,
  onlinePlatform: "",
  meetingUrl: "",
  meetingPassword: "",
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
}: {
  mode: "create" | "edit";
  tenantId: string;
  eventId?: string;
  expectedVersion?: number;
  defaultValues?: Partial<EventFormDefaults>;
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
  const isSubmitting = form.formState.isSubmitting;
  const showOnlineFields = type === "ONLINE" || type === "HYBRID";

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
      timezone: "Asia/Jakarta",
      isPublic: values.isPublic,
      coverImageUrl: values.coverImageUrl?.trim() || null,
      virtualBackgroundUrl: values.virtualBackgroundUrl?.trim() || null,
      onlinePlatform:
        online && values.onlinePlatform ? values.onlinePlatform : null,
      meetingUrl: online ? values.meetingUrl?.trim() || null : null,
      meetingPassword: online ? values.meetingPassword?.trim() || null : null,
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
                    placeholder={
                      "Jelaskan agenda, narasumber, dan manfaat event.\n\nMendukung Markdown: **tebal**, *miring*, daftar, dan tautan."
                    }
                  />
                  <FormDescription>
                    Markdown didukung (tanpa HTML mentah). Maksimal 50.000
                    karakter.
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
                    <FormMessage />
                  </FormItem>
                )}
              />

              {pricing === "PAID" ? (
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
              ) : null}
            </div>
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
              router.push(isEdit && eventId ? `/dashboard/events/${eventId}` : "/dashboard")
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
