"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";

import { requireCurrentUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

const tenantIdSchema = z.string().uuid();

export async function switchTenantAction(input: { tenantId: string }) {
  const tenantId = tenantIdSchema.parse(input.tenantId);
  const user = await requireCurrentUser();
  const membership = await prisma.membership.findFirst({
    where: {
      tenantId,
      userId: user.id,
      status: "ACTIVE",
      tenant: {
        deletedAt: null,
        status: { notIn: ["SUSPENDED", "CANCELLED", "ARCHIVED"] },
      },
    },
    select: { id: true },
  });

  if (!membership) throw new Error("Anda tidak memiliki akses ke workspace ini.");

  const cookieStore = await cookies();
  cookieStore.set(`atmacara-active-tenant-${user.id}`, tenantId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  revalidatePath("/", "layout");
}
