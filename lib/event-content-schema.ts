import { z } from "zod";

const optionalUrl = z
  .string()
  .trim()
  .max(2000, "URL terlalu panjang.")
  .refine((value) => {
    if (value === "") return true;
    try {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch {
      return false;
    }
  }, "URL harus menggunakan http:// atau https://.")
  .nullish();

export const eventPersonSchema = z.object({
  role: z.enum(["SPEAKER", "MODERATOR", "HOST"]),
  name: z.string().trim().min(1).max(160),
  position: z.string().trim().max(160).nullish(),
  organization: z.string().trim().max(160).nullish(),
  photoUrl: optionalUrl,
  bio: z.string().trim().max(1000).nullish(),
  sortOrder: z.number().int().min(0).max(1000),
});

const agendaItemSchema = z.object({
  title: z.string().trim().min(1).max(200),
  startTime: z.string().trim().min(1).max(20),
  endTime: z.string().trim().min(1).max(20),
  presenter: z.string().trim().max(160).nullish(),
  sortOrder: z.number().int().min(0).max(1000),
});

export const agendaSchema = z.object({
  mode: z.enum(["NONE", "IMAGE", "MANUAL"]),
  imageUrl: optionalUrl,
  items: z.array(agendaItemSchema).max(100),
});

export const organizerContactSchema = z.object({
  name: z.string().trim().min(1).max(160),
  organization: z.string().trim().max(160).nullish(),
  email: z
    .string()
    .trim()
    .max(254)
    .refine((value) => value === "" || z.string().email().safeParse(value).success, "Email tidak valid.")
    .nullish(),
  phone: z.string().trim().max(40).nullish(),
}).refine((value) => Boolean(value.email || value.phone), {
  message: "Isi email atau nomor telepon/WhatsApp.",
  path: ["email"],
});

export const eventPartnerSchema = z.object({
  name: z.string().trim().min(1).max(160),
  logoUrl: optionalUrl,
  websiteUrl: optionalUrl,
  sortOrder: z.number().int().min(0).max(1000),
});
