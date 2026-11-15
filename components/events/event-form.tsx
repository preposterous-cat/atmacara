"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { createEventAction } from "@/actions/event";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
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
import { Textarea } from "@/components/ui/textarea";

const eventTypeOptions = [
  { value: "ONLINE", label: "Online" },
  { value: "OFFLINE", label: "Offline" },
  { value: "HYBRID", label: "Hybrid" },
] as const;

const pricingOptions = [
  { value: "FREE", label: "Gratis" },
  { value: "PAID", label: "Berbayar" },
] as const;

const eventFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, "Judul event minimal 3 karakter.")
      .max(200, "Judul event maksimal 200 karakter."),
    description: z
      .string()
      .trim()
      .max(50_000, "Deskripsi terlalu panjang.")
      .optional(),
    type: z.enum(["ONLINE", "OFFLINE", "HYBRID"]),
    startAt: z.string().min(1, "Waktu mulai wajib diisi."),
    endAt: z.string().min(1, "Waktu selesai wajib diisi."),
    quota: z.string().trim().optional(),
    pricing: z.enum(["FREE", "PAID"]),
    price: z.string().trim().optional(),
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

export function EventForm({ tenantId }: { tenantId: string }) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: {
      title: "",
      description: "",
      type: "ONLINE",
      startAt: "",
      endAt: "",
      quota: "",
      pricing: "FREE",
      price: "",
    },
  });

  const pricing = useWatch({ control: form.control, name: "pricing" });
  const isSubmitting = form.formState.isSubmitting;

  async function onSubmit(values: EventFormValues) {
    setServerError(null);

    try {
      const result = await createEventAction({
        tenantId,
        title: values.title,
        description: values.description?.trim() || undefined,
        type: values.type,
        startAt: parseJakartaDateTime(values.startAt),
        endAt: parseJakartaDateTime(values.endAt),
        quota: values.quota ? Number(values.quota) : null,
        isPaid: values.pricing === "PAID",
        price: values.pricing === "PAID" ? parseIdrPrice(values.price) : 0,
        currency: "IDR",
        timezone: "Asia/Jakarta",
      });

      if (!result.success) {
        setServerError(result.error);
        toast.error(result.error);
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
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <Card>
          <CardHeader className="border-b">
            <CardTitle>Informasi event</CardTitle>
            <CardDescription>
              Event baru disimpan sebagai draft. Publikasikan dari halaman
              detail setelah data selesai diperiksa.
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
                  <FormControl>
                    <Textarea
                      rows={5}
                      placeholder="Jelaskan agenda, narasumber, dan manfaat event."
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>Opsional, maksimal 50.000 karakter.</FormDescription>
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

          <CardFooter className="justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push("/dashboard")}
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
              {isSubmitting ? "Menyimpan..." : "Simpan Event"}
            </Button>
          </CardFooter>
        </Card>
      </form>
    </Form>
  );
}
