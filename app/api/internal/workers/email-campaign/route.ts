import { NextResponse } from "next/server";
import { processEmailCampaignJobs } from "@/services/email-campaign-worker";

export async function POST(request: Request) {
  const configuredSecret = process.env.WORKER_SECRET?.trim();
  const providedSecret = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (!configuredSecret || providedSecret !== configuredSecret) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  return NextResponse.json(await processEmailCampaignJobs(), { status: 200 });
}
