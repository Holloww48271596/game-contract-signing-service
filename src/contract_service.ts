import { z } from "zod";
import { InfraiClient, InfraiError } from "./infrai_client.ts";

export const contractRequest = z.object({
  playerId: z.string().min(1),
  assetIds: z.array(z.string()).min(1),
  eventId: z.string().min(1),
  moderationQueue: z.string().min(1),
  pdf: z.string().min(1),
  certPem: z.string().min(1),
  keyPem: z.string().min(1)
});
export type ContractRequest = z.infer<typeof contractRequest>;
export type SignedContract = { playerId: string; assetIds: string[]; eventId: string; moderationQueue: string; downloadUrl: string };

const bucket = "game-contracts";
// The domain operation maps to infrai.pdf.sign.

export async function signGameContract(input: unknown, client: InfraiClient): Promise<SignedContract> {
  const request = contractRequest.parse(input);
  try {
    await client.request("POST", "/v1/storage/bucket/create", { name: bucket });
  } catch (error) {
    const code = error instanceof InfraiError ? error.code.toUpperCase() : "";
    const alreadyExists = error instanceof InfraiError &&
      (error.status === 409 || code === "BUCKET_ALREADY_EXISTS" || code === "ALREADY_EXISTS");
    if (!alreadyExists) throw error;
  }
  const signed = await client.request<{ data_base64: string }>("POST", "/v1/pdf/sign", {
    pdf: request.pdf, cert_pem: request.certPem, key_pem: request.keyPem,
    reason: "game backend contract", location: "server"
  });
  await client.request("PUT", `/v1/storage/object/put/${bucket}/${request.playerId}-${request.eventId}.pdf`, {
    data_base64: signed.data_base64,
    content_type: "application/pdf"
  });
  const link = await client.request<{ url: string }>("POST", `/v1/storage/object/presign/${bucket}/${request.playerId}-${request.eventId}.pdf`, {
    op: "get", expires_seconds: 900, response_disposition: "attachment"
  });
  return { playerId: request.playerId, assetIds: request.assetIds, eventId: request.eventId, moderationQueue: request.moderationQueue, downloadUrl: link.url };
}

export async function main(): Promise<void> {
  const key = process.env.INFRAI_API_KEY;
  if (!key) throw new Error("INFRAI_API_KEY is required");
  const input = JSON.parse(process.env.CONTRACT_REQUEST ?? "{}");
  const result = await signGameContract(input, new InfraiClient(key));
  console.log(JSON.stringify(result, null, 2));
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((error) => { console.error(error.message); process.exitCode = 1; });
