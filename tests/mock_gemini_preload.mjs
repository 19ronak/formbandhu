// Test-only preload helper for E2E verification (TC-22).
// Redirects official @google/genai fetch requests to the local mock Gemini HTTP server
// only when MOCK_GEMINI_FORWARD_URL is set by the test runner.
const forwardUrl = process.env.MOCK_GEMINI_FORWARD_URL;
if (forwardUrl && typeof globalThis.fetch === 'function') {
  const originalFetch = globalThis.fetch.bind(globalThis);
  globalThis.fetch = async (input, init) => {
    const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (urlStr.includes('generativelanguage.googleapis.com')) {
      const target = new URL(urlStr);
      const mockTarget = new URL(forwardUrl);
      mockTarget.pathname = target.pathname;
      mockTarget.search = target.search;
      return originalFetch(mockTarget.toString(), init);
    }
    return originalFetch(input, init);
  };
}
