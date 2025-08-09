# PDF.js Parser Exploitation Review

## Scope
- Target areas:
  - PDF structure parsing and integrity behaviors
  - Stream processing and compression
- Files reviewed:
  - `src/core/parser.js`
  - `src/core/document.js`
  - `src/core/writer.js`

---

## Finding 1: PDF Structure Manipulation (lenient parsing, limited integrity checks)

- **Location**: `src/core/document.js:860-908`, `src/core/parser.js`

- **Evidence (signature scanning rather than full integrity validation)**:

```startLine:endLine:pdf.js/src/core/document.js
const PDF_HEADER_SIGNATURE = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]);
const STARTXREF_SIGNATURE = new Uint8Array([
  0x73, 0x74, 0x61, 0x72, 0x74, 0x78, 0x72, 0x65, 0x66,
]);
const ENDOBJ_SIGNATURE = new Uint8Array([0x65, 0x6e, 0x64, 0x6f, 0x62, 0x6a]);

function find(stream, signature, limit = 1024, backwards = false) {
  // ... signature scanning forwards/backwards in a byte window ...
  if (backwards) {
    // scan from the end for signature
    // on match: stream.pos += pos - signatureEnd; return true;
  } else {
    // scan forwards for signature
    // on match: stream.pos += pos; return true;
  }
  return false;
}
```

- **Evidence (lenient parser with recovery mode)**:

```startLine:endLine:pdf.js/src/core/parser.js
class Parser {
  constructor({ lexer, xref, allowStreams = false, recoveryMode = false }) {
    this.lexer = lexer;
    this.xref = xref;
    this.allowStreams = allowStreams;
    this.recoveryMode = recoveryMode;
    // ...
  }
}
```

```startLine:endLine:pdf.js/src/core/parser.js
// Inside array parsing
while (!isCmd(this.buf1, "]") && this.buf1 !== EOF) {
  array.push(this.getObj(cipherTransform));
}
if (this.buf1 === EOF) {
  if (this.recoveryMode) {
    return array; // accept partial array
  }
  throw new ParserEOFException("End of file inside array.");
}
```

```startLine:endLine:pdf.js/src/core/parser.js
// Inside dictionary parsing
while (!isCmd(this.buf1, ">>") && this.buf1 !== EOF) {
  if (!(this.buf1 instanceof Name)) {
    // ...
  }
  dict.set(key, this.getObj(cipherTransform));
}
if (this.buf1 === EOF) {
  if (this.recoveryMode) {
    return dict; // accept partial dictionary
  }
  throw new ParserEOFException("End of file inside dictionary.");
}
```

- **Technical explanation**:
  - The document-layer helper `find` locates PDF structural signatures in a windowed scan, which is adequate for locating headers/xref markers but is not an integrity verifier. It does not validate cross-reference consistency against the entire file nor detect stealth objects appended outside the scanned window(s).
  - The parser supports `recoveryMode`, allowing partial arrays/dictionaries on unexpected EOF. This increases tolerance to malformed files, but can be abused to craft ambiguities or truncated constructs that different consumers resolve differently.
  - Combined with incremental updates (separate finding), an attacker can append a well-formed xref/obj section that the parser will accept as canonical, while earlier tampering remains difficult to detect without full-chain validation.

- **Example (object substitution via appended xref)**:
  1. Take a signed PDF and identify object `N` you want to override (e.g., a page’s annotation dictionary reference).
  2. Append a new xref section mapping `N` to an updated object offset, plus `trailer` with `Prev` pointing to prior xref, and `startxref` to the new xref.
  3. PDF.js follows the last `startxref` as the active table; the substituted object is used at render time without signature validation in PDF.js.

- **Impact**:
  - Structural manipulations appended post-signature can redirect object references, hide previous modifications, or override visible resources, with the viewer accepting the newer state absent signature checks.

- **Mitigations**:
  - If signatures are present, disable recovery mode and enforce strict parsing; fail on structural violations.
  - Perform full-file consistency checks: validate complete xref chains, ensure no conflicting object generations, and flag multiple definitions of the same object number.
  - Integrate cryptographic signature validation and enforce blocked editing when certified.

---

## Finding 2: Stream Processing can conceal malicious or hidden content

- **Location**: `src/core/writer.js:52-101`, `src/core/parser.js` (filter chaining)

- **Evidence (writer compresses and prepends FlateDecode, adjusts filters)**:

```startLine:endLine:pdf.js/src/core/writer.js
async function writeStream(stream, buffer, transform) {
  let bytes = stream.getBytes();
  const { dict } = stream;
  const [filter, params] = await Promise.all([
    dict.getAsync("Filter"),
    dict.getAsync("DecodeParms"),
  ]);
  const filterZero = Array.isArray(filter)
    ? await dict.xref.fetchIfRefAsync(filter[0])
    : filter;
  const isFilterZeroFlateDecode = isName(filterZero, "FlateDecode");
  const MIN_LENGTH_FOR_COMPRESSING = 256;
  if (bytes.length >= MIN_LENGTH_FOR_COMPRESSING || isFilterZeroFlateDecode) {
    try {
      // compress using deflate
      const cs = new CompressionStream("deflate");
      // ... compress bytes into new Uint8Array(buf) ...
      let newFilter, newParams;
      if (!filter) {
        newFilter = Name.get("FlateDecode");
      } else if (!isFilterZeroFlateDecode) {
        newFilter = Array.isArray(filter)
          ? [Name.get("FlateDecode"), ...filter]
          : [Name.get("FlateDecode"), filter];
        if (params) {
          newParams = Array.isArray(params) ? [null, ...params] : [null, params];
        }
      }
      if (newFilter) {
        dict.set("Filter", newFilter);
      }
      if (newParams) {
        dict.set("DecodeParms", newParams);
      }
    } catch (ex) {
      info(`writeStream - cannot compress data: "${ex}".`);
    }
  }
}
```

- **Evidence (parser supports filter arrays and decoding chains)**:

```startLine:endLine:pdf.js/src/core/parser.js
// Resolve filter array and apply in sequence
const filterArray = this.xref.fetchIfRef(dictMap.F || dictMap.Filter);
const paramsArray = params;
for (let i = 0, ii = filterArray.length; i < ii; ++i) {
  filter = this.xref.fetchIfRef(filterArray[i]);
  if (!(filter instanceof Name)) {
    throw new FormatError(`Bad filter name "${filter}"`);
  }
  params = null;
  if (Array.isArray(paramsArray) && i in paramsArray) {
    params = this.xref.fetchIfRef(paramsArray[i]);
  }
  stream = this.makeFilter(stream, filter.name, maybeLength, params);
}
```

- **Technical explanation**:
  - The writer opportunistically compresses streams using FlateDecode, and when a filter already exists, it can prepend another filter and adjust `DecodeParms`. This is standard PDF behavior, but it complicates static analysis and casual inspection, since payloads become nested in filter chains.
  - The parser correctly applies chains of filters to decode stream contents. However, content that remains unreferenced (e.g., orphan streams) or is only reachable via altered references in an incremental update can be used to conceal data or scripts from naive tools.

- **Examples**:
  - **Hidden payload stream**: Add an unreferenced stream object containing malicious JS or data, apply multiple filters (e.g., `FlateDecode`), and append via incremental update. PDF.js won’t expose it in the UI unless referenced, but the data stays in the file and may be consumed by other tools/workflows.
  - **Filter confusion**: Wrap a normal stream with an extra `FlateDecode` layer so that non-compliant tools fail to decode, hiding the actual bytes from such tools while compliant viewers (like PDF.js) decode and render innocuous content.

- **Impact**:
  - Facilitates stealth storage of content and obfuscation. In combination with structure manipulation, can help hide changes from simple diffing or scanners.

- **Mitigations**:
  - Provide an option to list and export all streams (decoded/encoded) and mark unreferenced ones in the UI/devtools.
  - Enforce policy to strip or normalize filter chains on save; optionally forbid multi-filter chains unless necessary.
  - Surface warnings when files contain orphan objects, large compressed streams, or suspicious filter sequences.

---

## Triage
- **Severity**: Medium on its own; can become High combined with lack of signature validation and incremental updates.
- **Likelihood**: High for concealment/obfuscation use-cases; exploitation depends on downstream consumers.
- **Affected**: All builds parsing arbitrary PDFs.
- **Priorities**:
  - Add integrity checks beyond signature scanning; verify xref chains and detect object substitution.
  - Expose and audit stream inventory; add heuristics for suspicious compression.
