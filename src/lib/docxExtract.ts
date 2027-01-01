import mammoth from "mammoth";

/** Extract all text from a DOCX file given its URL */
export async function extractDocxText(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to fetch DOCX: ${response.status}`);
  const arrayBuffer = await response.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  return result.value;
}