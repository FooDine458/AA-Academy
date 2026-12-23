import { ApiError, apiFetch } from "./client";

/** Saves an invoice, receipt or credit note as a PDF. Returns what went wrong, or null. */
export async function downloadDocument(paymentId: string, documentId: string) {
  const path = `/payments/${encodeURIComponent(paymentId)}/documents/${encodeURIComponent(documentId)}`;
  try {
    // apiFetch surfaces the error answers and renews the session; the browser then saves the PDF.
    await apiFetch(path);
    window.location.assign(new URL(`/api${path}`, window.location.origin));
    return null;
  } catch (e) {
    const code = e instanceof ApiError ? (e.body as { code?: string } | null)?.code : undefined;
    return code === "document_not_ready" ? "documentNotReady" : "generic";
  }
}
