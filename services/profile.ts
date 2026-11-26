import "server-only";

import { prisma } from "@/lib/prisma";

export async function updateUserProfile(params: {
  userId: string;
  tenantId: string;
  name: string;
  bio: string;
  avatarUrl?: string;
}) {
  const current = await prisma.user.findUniqueOrThrow({
    where: { id: params.userId },
    select: { name: true, metadata: true, avatarUrl: true },
  });

  const metadata =
    current.metadata &&
    typeof current.metadata === "object" &&
    !Array.isArray(current.metadata)
      ? current.metadata
      : {};
  const currentBio =
    typeof metadata.profileBio === "string" ? metadata.profileBio : null;

  await prisma.user.update({
    where: { id: params.userId },
    data: {
      name: params.name,
      ...(params.avatarUrl ? { avatarUrl: params.avatarUrl } : {}),
      metadata: { ...metadata, profileBio: params.bio || null },
    },
  });

  try {
    await prisma.auditLog.create({
      data: {
        tenantId: params.tenantId,
        actorId: params.userId,
        action: "USER_PROFILE_UPDATED",
        entityType: "User",
        entityId: params.userId,
        beforeData: {
          name: current.name,
          bio: currentBio,
          avatarUrl: current.avatarUrl,
        },
        afterData: {
          name: params.name,
          bio: params.bio || null,
          avatarUrl: params.avatarUrl ?? current.avatarUrl,
        },
      },
    });
  } catch (error) {
    console.error("Failed to record profile audit log", error);
  }

  return current.avatarUrl;
}

export async function updateNotificationPreferences(params: {
  userId: string;
  tenantId: string;
  preferences: {
    muteAll: boolean;
    newOrderEmail: boolean;
    newMessagePush: boolean;
    weeklyDigest: boolean;
    productUpdates: boolean;
    featureAnnouncements: boolean;
  };
}) {
  const current = await prisma.user.findUniqueOrThrow({
    where: { id: params.userId },
    select: { metadata: true },
  });
  const metadata =
    current.metadata &&
    typeof current.metadata === "object" &&
    !Array.isArray(current.metadata)
      ? current.metadata
      : {};
  const currentPreferences =
    metadata.notificationPreferences &&
    typeof metadata.notificationPreferences === "object" &&
    !Array.isArray(metadata.notificationPreferences)
      ? metadata.notificationPreferences
      : null;

  await prisma.user.update({
    where: { id: params.userId },
    data: { metadata: { ...metadata, notificationPreferences: params.preferences } },
  });

  try {
    await prisma.auditLog.create({
      data: {
        tenantId: params.tenantId,
        actorId: params.userId,
        action: "USER_NOTIFICATION_PREFERENCES_UPDATED",
        entityType: "User",
        entityId: params.userId,
        beforeData: currentPreferences ?? undefined,
        afterData: params.preferences,
      },
    });
  } catch (error) {
    console.error("Failed to record notification audit log", error);
  }
}
