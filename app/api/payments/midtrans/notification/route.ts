import { applyMidtransNotification } from "@/services/payment";

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as Record<string, unknown>;
    const result = await applyMidtransNotification({
      orderId: String(payload.order_id ?? ""), statusCode: String(payload.status_code ?? ""),
      grossAmount: String(payload.gross_amount ?? ""), signatureKey: String(payload.signature_key ?? ""),
      transactionStatus: String(payload.transaction_status ?? ""), fraudStatus: payload.fraud_status ? String(payload.fraud_status) : undefined,
      paymentType: payload.payment_type ? String(payload.payment_type) : undefined, transactionId: payload.transaction_id ? String(payload.transaction_id) : undefined,
      rawPayload: payload,
    });
    return Response.json(result);
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Notifikasi tidak valid." }, { status: 400 });
  }
}
