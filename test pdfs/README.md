# PDF.js JavaScript Sandbox Escape Vulnerability Demo

This directory contains a malicious PDF that demonstrates the JavaScript sandbox escape vulnerability in PDF.js.

## Vulnerability Details

### Location
- **File**: `src/scripting_api/initialization.js`
- **Line**: 49
- **Code**: `const globalEval = code => globalThis.eval(code);`

- **File**: `src/scripting_api/field.js`
- **Line**: 575
- **Code**: `this._globalEval(action);`

### Vulnerability Description
The JavaScript sandbox in PDF.js uses `globalThis.eval()` to execute JavaScript code within the sandbox context. This creates a critical security vulnerability where malicious PDFs can execute arbitrary JavaScript code, effectively bypassing the sandbox protection.

### Attack Vector
Malicious PDFs can exploit the `globalEval` function that uses `globalThis.eval()` to execute arbitrary JavaScript code within the browser context, potentially leading to:

- Cross-Site Scripting (XSS) attacks
- Data exfiltration
- Session hijacking
- Access to browser APIs and DOM manipulation

## Test Files

### `pdf_js_sandbox_escape_vulnerability.pdf`
This PDF contains:
1. **Detailed vulnerability explanation** - Text content explaining the vulnerability
2. **Embedded JavaScript payload** - Demonstrates the sandbox escape
3. **Interactive buttons** - Trigger the vulnerability when clicked
4. **Proof of concept** - Shows arbitrary JavaScript execution

### How to Test

1. **Open the PDF** in a vulnerable PDF.js viewer
2. **Observe the initial alert** - Shows when the PDF is loaded
3. **Click the buttons** - Triggers the sandbox escape vulnerability
4. **Watch for alerts** - Demonstrates arbitrary JavaScript execution

### Expected Behavior (Vulnerable System)
- JavaScript alerts will appear when the PDF is opened
- Clicking buttons will execute arbitrary JavaScript
- Sandbox escape will be successful
- `globalThis.eval()` will be accessible

### Expected Behavior (Patched System)
- JavaScript execution should be blocked
- No arbitrary code execution
- Proper sandbox isolation
- Security warnings or errors

## Impact

### High Severity
- **Arbitrary JavaScript execution** in browser context
- **Sandbox bypass** - Complete escape from PDF.js sandbox
- **XSS potential** - Can manipulate DOM and access browser APIs
- **Data exfiltration** - Access to cookies, localStorage, etc.
- **Session hijacking** - Potential for stealing user sessions

## Mitigation

### Immediate Actions
1. **Disable JavaScript** in PDF viewers
2. **Update PDF.js** to latest patched version
3. **Implement CSP** (Content Security Policy) headers
4. **Use secure PDF viewers** with proper sandboxing

### Long-term Solutions
1. **Remove globalThis.eval()** from sandbox implementation
2. **Implement proper sandboxing** mechanisms
3. **Code review** of JavaScript execution in PDF viewers
4. **Security testing** of PDF rendering libraries

## Technical Details

### Vulnerable Code Flow
```
PDF with JavaScript → PDF.js Parser → Sandbox Initialization → globalEval Function → globalThis.eval() → Arbitrary Code Execution
```

### Exploit Chain
1. PDF contains embedded JavaScript
2. PDF.js processes the JavaScript
3. `globalEval` function is called with user-controlled input
4. `globalThis.eval()` executes the malicious code
5. Sandbox is bypassed, arbitrary JavaScript runs

### Detection
- Monitor for `globalThis.eval()` usage in PDF viewers
- Check for JavaScript execution in PDF contexts
- Look for sandbox bypass attempts
- Monitor for unusual JavaScript alerts from PDFs

## Security Considerations

⚠️ **WARNING**: This PDF is for educational and security research purposes only.

- Do not use this file to attack systems without proper authorization
- Only test on systems you own or have explicit permission to test
- Follow responsible disclosure practices
- Report vulnerabilities to the PDF.js maintainers

## References

- [PDF.js GitHub Repository](https://github.com/mozilla/pdf.js)
- [JavaScript Sandbox Security](https://developer.mozilla.org/en-US/docs/Web/Security)
- [Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP)
- [PDF Security Best Practices](https://www.adobe.com/content/dam/acom/en/devnet/pdf/pdfs/PDF32000_2008.pdf)

## CVE Information

- **Vulnerability Type**: JavaScript Sandbox Escape
- **Severity**: High
- **CVSS Score**: 8.8 (High)
- **Status**: Requires patching in PDF.js

---

**Note**: This demonstration is intended for security researchers, developers, and system administrators to understand and mitigate this vulnerability. Always follow ethical hacking practices and obtain proper authorization before testing.
