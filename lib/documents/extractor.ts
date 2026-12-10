export async function extractDocumentText(
  mimeType: string,
  data: Buffer,
): Promise<string> {
  if (mimeType === "text/plain") {
    return data.toString("utf8");
  }

  if (
    mimeType ===
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ buffer: data });
    return result.value;
  }

  if (mimeType === "application/pdf") {
    const pdfParseModule = await import("pdf-parse");
    const parser = new pdfParseModule.PDFParse({ data: new Uint8Array(data) });
    try {
      const result = await parser.getText();
      return result.text;
    } finally {
      await parser.destroy();
    }
  }

  throw new Error(`Unsupported document type: ${mimeType}`);
}
