import "server-only";

type TeamInvitationEmailInput = {
  to: string;
  tenantName: string;
  roleLabel: string;
  inviteUrl: string;
  expiresAt: Date;
};

export type TeamInvitationEmailResult = {
  sent: boolean;
  message: string;
};

/**
 * Sends a lightweight transactional invitation through Resend when configured.
 * Keeping this behind a small adapter makes local development usable without a
 * provider while ensuring production never silently invents an email send.
 */
export async function sendTeamInvitationEmail(
  input: TeamInvitationEmailInput,
): Promise<TeamInvitationEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from =
    process.env.TEAM_INVITATION_FROM?.trim() ??
    process.env.EMAIL_FROM?.trim();

  if (!apiKey || !from) {
    return {
      sent: false,
      message:
        "Email belum dikirim. Konfigurasikan RESEND_API_KEY dan TEAM_INVITATION_FROM untuk mengaktifkan pengiriman otomatis.",
    };
  }

  const expires = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeZone: "Asia/Jakarta",
  }).format(input.expiresAt);

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [input.to],
      subject: `Undangan bergabung ke ${input.tenantName}`,
      html: buildInvitationHtml(input, expires),
      text: buildInvitationText(input, expires),
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    let detail = "Provider email menolak pengiriman.";
    try {
      const body = (await response.json()) as { message?: string };
      if (body.message) detail = body.message;
    } catch {
      // Keep provider internals out of the user-facing action response.
    }

    return {
      sent: false,
      message: `Email tidak terkirim: ${detail}`,
    };
  }

  return { sent: true, message: "Email undangan berhasil dikirim." };
}

function buildInvitationText(
  input: TeamInvitationEmailInput,
  expires: string,
): string {
  return [
    `Anda diundang ke ${input.tenantName} di Atmacara.`,
    `Role: ${input.roleLabel}`,
    `Terima undangan: ${input.inviteUrl}`,
    `Tautan berlaku sampai ${expires}.`,
  ].join("\n");
}

function buildInvitationHtml(
  input: TeamInvitationEmailInput,
  expires: string,
): string {
  const escapedName = escapeHtml(input.tenantName);
  const escapedRole = escapeHtml(input.roleLabel);
  const escapedUrl = escapeHtml(input.inviteUrl);

  return `<!doctype html>
<html lang="id">
  <body style="margin:0;background:#f4f1e8;color:#173d38;font-family:Arial,sans-serif;line-height:1.6">
    <div style="max-width:560px;margin:32px auto;padding:32px;background:#fffdf8;border:1px solid #d9dfd5;border-radius:16px">
      <p style="margin:0 0 20px;color:#23635a;font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase">ATMACARA</p>
      <h1 style="margin:0 0 12px;font-size:26px">Anda diundang ke ruang kerja</h1>
      <p style="margin:0 0 20px;color:#5d706d">Anda diundang untuk bergabung ke <strong>${escapedName}</strong> sebagai <strong>${escapedRole}</strong>.</p>
      <p style="margin:28px 0"><a href="${escapedUrl}" style="display:inline-block;padding:12px 20px;background:#173d38;color:#fff;text-decoration:none;border-radius:8px;font-weight:700">Terima undangan</a></p>
      <p style="margin:0;color:#788783;font-size:13px">Tautan ini berlaku sampai ${escapeHtml(expires)}. Jika Anda tidak mengenal undangan ini, abaikan email ini.</p>
    </div>
  </body>
</html>`;
}

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ] ?? character,
  );
}
