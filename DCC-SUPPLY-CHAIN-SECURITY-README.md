# DCC Supply-Chain Security

This incremental module adds supply-chain security evidence to DevOps Command Center (DCC). It integrates with the tools already used in CI rather than running scanners inside DCC:

- **Trivy** scans the immutable container image digest and produces a vulnerability report.
- **Syft** generates a CycloneDX JSON SBOM.
- **Cosign** verifies the image signature against the same immutable digest.
- **GitLab CI** posts a compact summary to DCC and retains the full JSON files as pipeline artifacts.
- **DCC** stores scan counts, SBOM fingerprint/component count, signature evidence, and up to 50 top findings.

The dashboard adds scan status cards, a recent image report table, SBOM/signature evidence, and a top-vulnerability detail view.

## 1. What DCC records

For each project + pipeline + image digest, DCC stores:

- GitLab project, pipeline, commit and image reference.
- Immutable image digest (`sha256:...`).
- Trivy counts for CRITICAL, HIGH, MEDIUM, LOW and UNKNOWN severities.
- Up to 50 top findings (CVE ID, package, installed/fixed versions, severity and reference URL).
- SBOM format, SHA-256 fingerprint, component count and GitLab artifact filename.
- Cosign verification result, method, signer identity and issuer when supplied.
- Scan timestamp and report receipt timestamp.

**DCC does not store the full SBOM or full Trivy JSON.** Keep `sbom.cdx.json` and `trivy-report.json` as GitLab artifacts or publish the SBOM beside the OCI image in your registry. DCC stores their fingerprints and artifact names for traceability.

## 2. Default status policy

DCC derives the status server-side; a caller cannot submit its own status:

| DCC status | Rule |
|---|---|
| `FAIL` | One or more CRITICAL vulnerabilities, or Cosign signature verification is false |
| `WARN` | No CRITICAL vulnerabilities and signature is verified, but one or more HIGH or UNKNOWN findings exist |
| `PASS` | Signature is verified and CRITICAL, HIGH and UNKNOWN counts are zero |

MEDIUM and LOW findings are recorded and visible in the counts; they do not change this initial default status. Tune your CI gate to your organization's policy before using this for release approval. A report only represents the evidence submitted by the pipeline; DCC does not independently rescan or reverify the image.

## 3. Apply the source update

Extract `dcc-supply-chain-security-update.tar.gz` into the root of the existing `devops-command-center` repository, preserving the paths:

```bash
cd ~/devops-command-center
tar -xzf ~/Downloads/dcc-supply-chain-security-update.tar.gz
```

The archive contains the V9 Flyway migration, backend entity/repository/service/controller/DTO files, the complete updated `frontend/src/App.tsx` and `App.css`, and this guide/example job. It is an incremental source package, not a complete DCC repository.

Flyway should apply `V9__create_supply_chain_security.sql` automatically during backend startup. Do not edit or re-run an already applied migration; create a new migration for later schema changes.

## 4. Configure the ingestion token

Generate a long random token (32 bytes or more):

```bash
openssl rand -hex 32
```

Configure the value as `DCC_SUPPLY_CHAIN_INGEST_TOKEN` in the **backend process environment**. For local development:

```bash
export DCC_SUPPLY_CHAIN_INGEST_TOKEN='PASTE_GENERATED_TOKEN_HERE'
```

Add the same value to GitLab CI/CD variables as `DCC_SUPPLY_CHAIN_INGEST_TOKEN`, marked **Masked** and **Protected**. Keep it out of source files, `.gitlab-ci.yml`, logs and screenshots. Rotate it if it is exposed. DCC rejects ingestion if the backend token is unset or shorter than 32 characters. The token is checked with a constant-time byte comparison and is never returned by a read endpoint.

The ingestion endpoint is:

```text
POST /api/v1/supply-chain/reports
Header: X-DCC-Ingest-Token: <protected GitLab variable>
Content-Type: application/json
```

Read-only dashboard endpoints:

```text
GET /api/v1/supply-chain/overview
GET /api/v1/supply-chain/reports?limit=50
GET /api/v1/supply-chain/reports/{id}
```

`limit` is clamped to 1–100. Re-sending the same project path, pipeline ID and image digest updates that record rather than creating a duplicate.

## 5. GitLab CI job example

See [`gitlab-supply-chain-job.example.yml`](gitlab-supply-chain-job.example.yml). It assumes your existing image-build job exports `IMAGE_REF` and `IMAGE_DIGEST` as dotenv artifacts. The security job runs in a pinned, internally approved tool image containing `trivy`, `syft`, `cosign`, `jq`, `curl` and `sha256sum`.

Required variables:

- `DCC_API_URL`: base URL reachable from the GitLab runner, for example `https://dcc.internal.example`.
- `DCC_SUPPLY_CHAIN_INGEST_TOKEN`: the protected/masked token configured on the backend.
- `COSIGN_PUBLIC_KEY_FILE`: GitLab **file-type** CI variable containing the public key used to verify signatures.
- `IMAGE_REF` and `IMAGE_DIGEST`: dotenv variables produced by the image-build job.

The example retains the full Trivy report, SBOM and Cosign verification output as GitLab artifacts even when the policy gate fails. It is restricted to protected refs so the DCC ingestion token is not made available to untrusted merge-request pipelines. It posts the compact evidence to DCC before returning a failed exit code for a critical finding or invalid/missing signature. Add `security` to the `stages:` list in your existing pipeline if it is not already present.

The image must be signed before this verification job runs. For key-based signing, perform `cosign sign --key "$COSIGN_PRIVATE_KEY_FILE" "$IMAGE_REF@$IMAGE_DIGEST"` in a protected signing job, with the private key and any key password held only in protected GitLab file/masked variables. The verification job uses a separate public-key file variable.

For internal HTTPS endpoints, install/trust the issuing CA in the security tools image. Do not disable TLS certificate verification or add `curl -k`.

## 6. Manual API smoke test

Use a valid JSON payload and the protected token. The digest strings below are examples only and must be replaced by real SHA-256 values.

```bash
curl --fail-with-body --silent --show-error \
  -X POST "$DCC_API_URL/api/v1/supply-chain/reports" \
  -H "Content-Type: application/json" \
  -H "X-DCC-Ingest-Token: $DCC_SUPPLY_CHAIN_INGEST_TOKEN" \
  --data @supply-chain-report.json
```

Then inspect the stored summary:

```bash
curl --fail-with-body --silent --show-error \
  "$DCC_API_URL/api/v1/supply-chain/overview" | jq .

curl --fail-with-body --silent --show-error \
  "$DCC_API_URL/api/v1/supply-chain/reports?limit=10" | jq .
```

## 7. Build and verification

From the repository root:

```bash
cd backend
mvn clean test
mvn spring-boot:run
```

In another terminal:

```bash
cd frontend
npm run build
npm run dev
```

After startup, verify the V9 migration in `flyway_schema_history`, then use a GitLab test pipeline to submit one signed image report. Check that the dashboard displays the same image digest, severity counts, SBOM component count and signature result as the CI output.

## 8. Security and operational notes

- Use an immutable digest (`image@sha256:...`) for scanning and signature verification. Do not report only a mutable tag.
- Store the Cosign private key only in a protected secret/file variable or use an approved keyless identity workflow. DCC only receives verification evidence; never send private signing keys to DCC.
- Use a read-only public key for verification in the security job. Ensure Trivy and Syft can authenticate to private Zot repositories through the runner’s protected registry credential mechanism; do not write credentials into artifacts.
- Restrict network access to the ingestion endpoint to trusted GitLab runners where possible. The shared token is a PoC-level integration credential, not project-level identity or full OIDC/RBAC.
- The current DCC dashboard read endpoints still rely on the existing DCC network boundary. Do not expose the application publicly until authentication, authorization and audit controls are implemented.
- The status policy is a starting point. Validate scanner coverage, exceptions, base-image handling and policy thresholds before using it as a production release gate.
- Full report artifacts are retained by GitLab according to the configured artifact expiry. DCC does not guarantee their availability after GitLab expires them.
