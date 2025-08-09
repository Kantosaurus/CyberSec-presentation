# PDF.js Form and XFA Security Review

## Scope
- Target areas:
  - Field value handling in AcroForm widgets and scripting API
  - XFA data handling and writer logic
- Files reviewed:
  - `src/core/annotation.js`
  - `src/scripting_api/doc.js`
  - `src/scripting_api/field.js`
  - `src/core/writer.js`
  - `src/core/xfa/factory.js`

---

## Finding 1: Field Value Injection via resetForm and Direct Field Access

- **Location**: `src/core/annotation.js:1871-1899`, `src/scripting_api/doc.js:1239-1290`, `src/scripting_api/field.js`

- **Evidence (Widget annotation value sourcing)**:

```startLine:endLine:pdf.js/src/core/annotation.js
let fieldValue = getInheritableProperty({
  dict,
  key: "V",
  getArray: true,
});
data.fieldValue = this._decodeFormValue(fieldValue);

const defaultFieldValue = getInheritableProperty({
  dict,
  key: "DV",
  getArray: true,
});
data.defaultFieldValue = this._decodeFormValue(defaultFieldValue);
...
// When no "V" entry exists, let the fieldValue fallback to the "DV" entry
if (fieldValue === undefined && data.defaultFieldValue !== null) {
  data.fieldValue = data.defaultFieldValue;
}
```

- **Evidence (Document `resetForm`)**:

```startLine:endLine:pdf.js/src/scripting_api/doc.js
resetForm(aFields = null) {
  // ... canonicalize aFields to array or all fields ...
  for (const field of fieldsToReset) {
    field.obj.value = field.obj.defaultValue;
    this._send({
      id: field.obj._id,
      siblings: field.obj._siblings,
      value: field.obj.defaultValue,
      formattedValue: null,
      selRange: [0, 0],
    });
  }
  if (mustCalculate) {
    this.calculateNow();
  }
}
```

- **Evidence (Field value setters and default handling)**:

```startLine:endLine:pdf.js/src/scripting_api/field.js
class Field extends PDFObject {
  constructor(data) {
    // ...
    this.defaultValue = data.defaultValue; // public, writable
    // ...
    this.value = data.value || ""; // triggers setter
  }
  // ...
  set value(value) {
    if (this._isChoice) {
      this._setChoiceValue(value); // only validates against exportValues
      return;
    }
    // Non-choice fields accept strings/numbers with minimal coercion
    // (date/time uses _util.scand + printd, else mostly pass-through)
    if (value === "" || typeof value !== "string" || this._fieldType >= FieldType.date) {
      this._originalValue = undefined;
      this._value = value;
      return;
    }
    this._originalValue = value;
    const _value = value.trim().replace(",", ".");
    this._value = !isNaN(_value) ? parseFloat(_value) : value;
  }
  // ...
  _reset() {
    this.value = this.defaultValue;
  }
}
```

- **Evidence (Proxy allows changing public properties such as `defaultValue`)**:

```startLine:endLine:pdf.js/src/scripting_api/proxy.js
set(obj, prop, value) {
  if (typeof prop === "string" && !prop.startsWith("_") && prop in obj) {
    const old = obj[prop];
    obj[prop] = value; // public property write allowed
    // ... send update ...
  } else {
    obj._expandos[prop] = value; // stores arbitrary properties
  }
  return true;
}
```

- **Vulnerability**:
  - `resetForm` sets `field.obj.value = field.obj.defaultValue` without validating whether `defaultValue` was altered by script. Since `defaultValue` is writable via the proxy, a malicious script can set a new default and then call `resetForm` to force the value, bypassing any intended validation flow.
  - Direct assignment to `field.value` performs limited validation/coercion, allowing broad value injection into form fields, including in documents that may be certified/signed.

- **Attack scenario**:
  - In a certified document, a PDF script sets `someField.defaultValue = "Approved";` and then calls `this.resetForm({ aFields: ["someField"] });`, resulting in the field being set to “Approved” without signature-aware checks. The UI may display updated values while signatures are not revalidated/flagged by the scripting layer.

- **Impact**:
  - Integrity of form data within the viewer can be altered by embedded scripts. If signature validation/status is not re-evaluated or clearly exposed to the user upon such changes, users may misinterpret the document’s trust state.

- **Mitigations**:
  - Make `defaultValue` read-only to scripts, or apply strict validation and provenance checks before honoring it in `resetForm`.
  - In `resetForm`, source defaults from the original `DV` in the PDF object model (immutable snapshot), not from a script-mutable property, or verify that `defaultValue` equals original `DV`.
  - For signed/certified documents, disable scripting changes to field values or force revalidation and conspicuous UI warnings when values change.
  - Harden `Field.value` setter with schema- and type- validation per field type; reject mismatched types/values.

---

## Finding 2: XFA Data Manipulation via XML Updates Without Signature Verification

- **Location**: `src/core/writer.js:197-225`, `src/core/xfa/factory.js`

- **Evidence (XFA dataset rewriting)**:

```startLine:endLine:pdf.js/src/core/writer.js
function writeXFADataForAcroform(str, changes) {
  const xml = new SimpleXMLParser({ hasAttributes: true }).parseFromString(str);
  for (const { xfa } of changes) {
    if (!xfa) continue;
    const { path, value } = xfa;
    if (!path) continue;
    const nodePath = parseXFAPath(path);
    let node = xml.documentElement.searchNode(nodePath, 0);
    if (!node && nodePath.length > 1) {
      node = xml.documentElement.searchNode([nodePath.at(-1)], 0);
    }
    if (node) {
      node.childNodes = Array.isArray(value)
        ? value.map(val => new SimpleDOMNode("value", val))
        : [new SimpleDOMNode("#text", value)];
    } else {
      warn(`Node not found for path: ${path}`);
    }
  }
  const buffer = [];
  xml.documentElement.dump(buffer);
  return buffer.join("");
}
```

- **Evidence (Applying XFA updates to the file)**:

```startLine:endLine:pdf.js/src/core/writer.js
function updateXFA({ xfaData, xfaDatasetsRef, changes, xref }) {
  if (xfaData === null) {
    const datasets = xref.fetchIfRef(xfaDatasetsRef);
    xfaData = writeXFADataForAcroform(datasets.getString(), changes);
  }
  const xfaDataStream = new StringStream(xfaData);
  xfaDataStream.dict = new Dict(xref);
  xfaDataStream.dict.setIfName("Type", "EmbeddedFile");
  changes.put(xfaDatasetsRef, { data: xfaDataStream });
}
```

- **Evidence (XFA parsing/binding factory)**:

```startLine:endLine:pdf.js/src/core/xfa/factory.js
class XFAFactory {
  constructor(data) {
    try {
      this.root = new XFAParser().parse(XFAFactory._createDocument(data));
      const binder = new Binder(this.root);
      this.form = binder.bind();
      this.dataHandler = new DataHandler(this.root, binder.getData());
      this.form[$globalData].template = this.form;
    } catch (e) {
      warn(`XFA - an error occurred during parsing and binding: ${e}`);
    }
  }
  // ...
  serializeData(storage) {
    return this.dataHandler.serialize(storage);
  }
}
```

- **Vulnerability**:
  - The writer updates XFA datasets by directly manipulating the underlying XML based on `changes`, without any built-in signature validation or integrity checks in this code path. A malicious flow can alter XFA data nodes by path, changing semantic form content.

- **Attack scenario**:
  - Modify XFA datasets for fields representing approval or totals by crafting `changes` with appropriate XFA paths and saving the document. Without verifying or enforcing signature integrity, the resulting file contains altered XFA data that may still appear “valid” to users depending on viewer UI and signature handling.

- **Impact**:
  - XFA form semantics can be changed by XML-level edits. If the viewer or workflow does not revalidate signatures or surface status prominently, altered data may be trusted incorrectly.

- **Mitigations**:
  - Before applying XFA changes, verify document signatures and certification permissions; block edits or force explicit invalidation and warnings when signatures are present.
  - Canonicalize and strictly validate XFA paths and values; restrict to an allow-list of safe updates or require user confirmation.
  - Ensure saved documents update signature status (e.g., mark signature invalid, remove signature, or require re-signing) and clearly display this in the UI.
  - Consider isolating XFA editing behind a feature flag or disabling when signature metadata exists.

---

## Triage
- **Severity**: High in workflows that rely on in-viewer trust or do not revalidate signatures; Medium otherwise.
- **Likelihood**: High if JavaScript and form editing are enabled; XFA changes occur during save flows that accept `changes`.
- **Affected**: Viewers enabling PDF JavaScript, form editing, and XFA handling.
- **Priorities**:
  - Lock down `defaultValue` mutation and `resetForm` behavior.
  - Enforce signature-aware policy before any field/XFA updates.
  - Strengthen validation in field setters and XFA writers.
