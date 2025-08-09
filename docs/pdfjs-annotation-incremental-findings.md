# PDF.js Annotation and Incremental Update Review

## Scope
- Target areas:
  - Annotation creation and saving path
  - Incremental update writer path
- Files reviewed:
  - `src/core/annotation.js`
  - `src/core/document.js`
  - `src/core/worker.js`
  - `src/core/writer.js`

---

## Finding 1: Annotation Bypass (no signature validation gating)

- **Locations**:
  - `src/core/annotation.js:344-433` (create and stage new annotations)
  - `src/core/document.js:339-383` (update page `Annots` array and changes map)

- **Evidence (annotation creation & staging)**:

```startLine:endLine:pdf.js/src/core/annotation.js
static async saveNewAnnotations(evaluator, task, annotations, imagePromises, changes) {
  const xref = evaluator.xref;
  // ... builds new objects (fonts/images) and new annotation objects ...
  switch (annotation.annotationType) {
    case AnnotationEditorType.FREETEXT:
      if (!baseFontRef) { /* create Helvetica font object */ }
      promises.push(FreeTextAnnotation.createNewAnnotation(xref, annotation, changes, { evaluator, task, baseFontRef }));
      break;
    case AnnotationEditorType.HIGHLIGHT:
      // highlight or ink
      promises.push(HighlightAnnotation.createNewAnnotation(xref, annotation, changes));
      break;
    case AnnotationEditorType.INK:
      promises.push(InkAnnotation.createNewAnnotation(xref, annotation, changes));
      break;
    case AnnotationEditorType.STAMP:
      // optional image streams and smask
      promises.push(StampAnnotation.createNewAnnotation(xref, annotation, changes, { image }));
      break;
    case AnnotationEditorType.SIGNATURE:
      promises.push(StampAnnotation.createNewAnnotation(xref, annotation, changes, {}));
      break;
  }
  return { annotations: (await Promise.all(promises)).flat() };
}
```

- **Evidence (page `Annots` update and deletions)**:

```startLine:endLine:pdf.js/src/core/document.js
async saveNewAnnotations(handler, task, annotations, imagePromises, changes) {
  const partialEvaluator = this.#createPartialEvaluator(handler);
  const deletedAnnotations = new RefSetCache();
  const existingAnnotations = new RefSet();
  await this.#replaceIdByRef(annotations, deletedAnnotations, existingAnnotations);

  const pageDict = this.pageDict;
  const annotationsArray = this.annotations.filter(a => !(a instanceof Ref && deletedAnnotations.has(a)));
  const newData = await AnnotationFactory.saveNewAnnotations(partialEvaluator, task, annotations, imagePromises, changes);
  for (const { ref } of newData.annotations) {
    if (ref instanceof Ref && !existingAnnotations.has(ref)) {
      annotationsArray.push(ref);
    }
  }
  const dict = pageDict.clone();
  dict.set("Annots", annotationsArray);
  changes.put(this.ref, { data: dict });
  for (const deletedRef of deletedAnnotations) {
    changes.put(deletedRef, { data: null });
  }
}
```

- **Vulnerability**:
  - The annotation creation and saving flow has no signature-aware gating in this path. If a document is signed/certified, these APIs still build new annotation objects and update the page’s `Annots` array via the `changes` map.

- **Attack**:
  - Open a certified PDF; add free text or highlight, then save. New annotation objects and page updates are appended to the file through the writer (see Finding 2), without any signature validation by PDF.js.

- **Impact**:
  - An adversary can add, modify, or remove annotations in a signed PDF using the built-in editing features, and the viewer will accept the result without cryptographic verification.

- **Mitigations**:
  - When signatures are present, disable annotation editing and saving unless the user explicitly acknowledges invalidating signatures; clearly mark document state.
  - Integrate signature validation and enforce policy before applying changes.

---

## Finding 2: Incremental Update Abuse

- **Locations**:
  - `src/core/worker.js:645-695` (prepares incremental update request)
  - `src/core/writer.js` (incremental writing routines)

- **Evidence (prepare incremental update)**:

```startLine:endLine:pdf.js/src/core/worker.js
// When saving, build xrefInfo and call incrementalUpdate with original bytes and changes
return incrementalUpdate({
  originalData: stream.bytes,
  xrefInfo: newXrefInfo,
  changes,
  xref,
  hasXfa: !!xfa,
  xfaDatasetsRef,
  hasXfaDatasetsEntry,
  needAppearances,
  acroFormRef,
  acroForm,
  xfaData,
  useXrefStream: isDict(xref.topDict, "XRef"),
}).finally(() => { xref.resetNewTemporaryRef(); });
```

- **Evidence (incremental update writer core)**:

```startLine:endLine:pdf.js/src/core/writer.js
async function incrementalUpdate({ originalData, xrefInfo, changes, xref, hasXfa, xfaDatasetsRef, hasXfaDatasetsEntry, needAppearances, acroFormRef, acroForm, xfaData, useXrefStream }) {
  // ... update AcroForm/XFA if needed ...
  const newXref = getTrailerDict(xrefInfo, changes, useXrefStream);
  const buffer = [];
  const newRefs = await writeChanges(changes, xref, buffer);
  let baseOffset = originalData.length;
  // ... write xref (table or stream) with Prev pointing to prior startxref ...
  await (useXrefStream ? getXRefStreamTable(...) : getXRefTable(...));
  // returns originalData + appended changes + trailer/xref + startxref
}
```

- **Vulnerability**:
  - Incremental update appends changes, new objects, and a new xref/trailer to the end of the file while preserving the original structure. Without signature validation, this allows attackers to add or replace objects (including annotations, form dicts, resources) without invalidating anything at the viewer level.

- **Attack**:
  - Append malicious objects (e.g., a new page object or altered annotation dict) via the `changes` map; the final `startxref` points to the appended xref, so the modified content is used by the viewer while any pre-existing signature remains unchecked.

- **Impact**:
  - Malicious content or object rewrites can be layered over an originally signed document. Combined with Finding 1, this enables practical post-signature edits accepted by the viewer.

- **Mitigations**:
  - If signatures are present, block saving or force removal/invalidating of signatures with explicit UI warning.
  - Provide an option to force full rewrite rather than incremental append, and surface warnings for files with multiple incremental sections.
  - Integrate cryptographic validation to detect appended modifications relative to signed byte-ranges.

---

## Triage
- **Severity**: High in contexts expecting signature enforcement.
- **Likelihood**: High with editing features enabled.
- **Affected**: All builds enabling annotation editing and save.
- **Priority**: Enforce signature-aware policy, integrate validation, and gate incremental saves.
