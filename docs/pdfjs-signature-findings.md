# PDF.js Digital Signature Bypass Review

## Scope
- Target areas:
  - Signature validation behavior in the viewer and core
  - Certificate handling and telemetry
- Files reviewed:
  - `web/app.js`
  - `src/core/document.js`

---

## Finding 1: No Signature Validation in Viewer

- **Location**: `web/app.js:1723-1725`
- **Evidence**:

```startLine:endLine:pdf.js/web/app.js
if (info.IsSignaturesPresent) {
  console.warn("Warning: Digital signatures validation is not supported");
}
```

- **Technical explanation**:
  - When metadata indicates signatures are present, the viewer logs a warning but performs no cryptographic verification or policy enforcement. There is no UI state change preventing edits or download; no trust indicators beyond a console warning.

- **Impact**:
  - Users can open signed/certified PDFs without any verification, potentially trusting altered documents. Subsequent edits (annotations, form changes, XFA updates, incremental updates) are not blocked by the viewer on the basis of signature presence alone.

- **Example**:
  1. Open a signed PDF in the viewer.
  2. Observe only a console warning; proceed to add an annotation (e.g., highlight or free text) and save/download.
  3. The saved file contains modifications; viewer never validated the original signature nor flagged the save as invalidating it.

---

## Finding 2: Certificate Collection Only (Telemetry), No Validation

- **Location**: `src/core/document.js:1108-1149` and `web/app.js:1677-1682`

- **Evidence (collect certificate indicators in core)**:

```startLine:endLine:pdf.js/src/core/document.js
#collectSignatureCertificates(
  fields,
  collectedSignatureCertificates,
  visited = new RefSet()
) {
  // ... walk fields, find Sig fields ...
  const value = field.get("V");
  if (!(value instanceof Dict)) {
    continue;
  }
  const subFilter = value.get("SubFilter");
  if (!(subFilter instanceof Name)) {
    continue;
  }
  collectedSignatureCertificates.add(subFilter.name);
}
```

- **Evidence (report to telemetry in viewer)**:

```startLine:endLine:pdf.js/web/app.js
if (info.collectedSignatureCertificates) {
  this.externalServices.reportTelemetry({
    type: "signatureCertificates",
    data: info.collectedSignatureCertificates,
  });
}
```

- **Technical explanation**:
  - Core extracts signature field metadata (e.g., SubFilter names) to a set and exposes it via `documentInfo`. The viewer forwards these indicators to telemetry only. No certificate chain validation, revocation status checks, or signature byte-range verification are performed.

- **Impact**:
  - Certified/signed documents are effectively treated like regular PDFs. Viewers relying on PDF.js do not enforce restrictions or show strong trust warnings, enabling unrestricted modification without cryptographic verification.

- **Example**:
  - Open a certified document; add annotations or edit form fields; save the document. PDF.js logs certificate indicators to telemetry, but does not validate the signature, block edits, or mark the document as untrusted.

---

## Attack Scenarios Enabled

- **Annotation and Form Edits**: Add/modify/delete annotations and form values in a signed PDF. Without validation, alterations go unchecked and users may not realize integrity is lost.
- **Incremental Update Overwrite**: Append an incremental update replacing critical objects (e.g., page/annotation dicts). Viewer accepts the final xref table and renders modified content without verifying signatures.

---

## Mitigations

- Add cryptographic signature validation support (byte-range checks, SubFilter-specific verification, certificate chain validation, revocation/OCSP/CRL handling).
- Gate editing/saving when signatures are present: require explicit user acknowledgment, visually mark the document as unverified/modified, and optionally disable edits.
- Provide clear UI trust indicators: signature panel with validation results and per-signature status.
- On save, either remove signatures or mark them invalid, and communicate this clearly to the user.

---

## Triage
- **Severity**: High for environments expecting signature trust in the viewer.
- **Likelihood**: High; all signed PDFs opened in the viewer are affected.
- **Affected**: All builds using PDF.js viewer without external signature validation.
- **Priority**: Implement validation and edit restrictions; expose trust UX.
