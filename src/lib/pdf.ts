import "server-only";
import { extractText, getDocumentProxy } from "unpdf";

export const MAX_PDF_BYTES = 15 * 1024 * 1024; // 15 MB

export interface ExtractedPdfResult {
  text: string;
  pageCount: number;
  isLowText: boolean;
}

/**
 * Extracts readable text from a PDF byte buffer using unpdf.
 * Marks isLowText=true when a PDF looks scanned or image-based.
 */
export async function extractTextFromPdf(
  bytes: Uint8Array
): Promise<ExtractedPdfResult> {
  // Pass a copy so PDF.js worker transfer cannot detach the caller's buffer.
  const pdf = await getDocumentProxy(bytes.slice());

  try {
    const { totalPages, text } = await extractText(pdf, { mergePages: true });
    const cleanedText = text
      .replace(/\r\n/g, "\n")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    return {
      text: cleanedText,
      pageCount: totalPages,
      isLowText: cleanedText.length < 40,
    };
  } finally {
    await pdf.loadingTask.destroy();
  }
}
