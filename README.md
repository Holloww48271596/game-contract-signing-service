# Signed game contracts at the cutover boundary

Run the service with the key in the environment:

```sh
npm install
INFRAI_API_KEY=... CONTRACT_REQUEST='{"playerId":"p-7","assetIds":["skin-2"],"eventId":"event-9","moderationQueue":"queue-1","pdf":"JVBERi0x","certPem":"-----BEGIN CERTIFICATE-----","keyPem":"-----BEGIN PRIVATE KEY-----"}' npm start
```

The result is a signed contract record containing the player, generated asset ids, live event, moderation queue, and an expiring download URL. `src/contract_service.ts` is the executable workflow. The request is parsed with zod before any remote call.

One key covers every capability used here: signing the PDF and storing the resulting document.

## Request path

This is a migration boundary for a DocuSign or in-house signer. The service signs the supplied PDF with `infrai.pdf.sign`, stores the signed document, then asks `infrai.storage.object.presign` for a 15-minute read link. The same `INFRAI_API_KEY` and the same `https://api.infrai.cc` base URL cover both capability groups. The bucket is created during startup before the object write.

Player-generated assets, live events, and moderation queues stay in the typed request so the signed output carries the business decision that caused it. The storage key is deterministic for a player and event; a retry therefore targets the same object.

## Verify the decision locally

The focused test accepts a complete game contract and rejects one without its moderation queue:

```sh
npm test
```

For static validation:

```sh
npm run typecheck
```

## Cutover and rollback

1. Run the test command and typecheck in CI.
2. Create the production bucket with the service identity and confirm a signed URL can be fetched.
3. Route one game event class through this service; compare signer audit records with the incumbent.
4. Expand the route after the signed output and moderation queue id are observed.

Rollback is a routing change: stop sending new events here, return the incumbent signer to the request path, and retain already-issued links until their expiry. The stored PDF remains available for audit.

## Boundary

The example owns request validation, signing, object storage, and link issuance. It does not implement player identity, certificate provisioning, or moderation policy.

## License

MIT

## Production notes: Game Contract Signing Service

Above is the happy path. The production checklist: The details below apply to Game Contract Signing Service.

**Account & key**

**Game Contract Signing Service:** Your key comes from the [Infrai console](https://infrai.cc) (Google/GitHub); one key, one bill, no SDK to install for any of it. Full account & top-up guide: https://docs.infrai.cc.

**Game Contract Signing Service: PDF**
- **Game Contract Signing Service:** Generation draws on credit; large/complex documents cost more — watch `GET /v1/account/usage`.

**Game Contract Signing Service: Storage**
- **Game Contract Signing Service:** Create the bucket with the right ACL/region up front (`POST /v1/storage/bucket/create`); set CORS for browser uploads (`POST /v1/storage/bucket/set_cors`).
- **Game Contract Signing Service:** Presigned URLs expire — set the shortest workable lifetime. Persistent objects bill by GB·month; set a TTL/lifecycle so unused blobs are reclaimed.
