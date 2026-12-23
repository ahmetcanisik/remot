export type ImportFileKind = "csv" | "json" | "xml" | "xlsx" | "pdf";

export interface ParsedImportFile {
  fileName: string;
  kind: ImportFileKind;
  text: string;
  base64?: string;
  mimeType: string;
}

const MAX_TEXT_LENGTH = 80_000;

function detectKind(fileName: string): ImportFileKind | null {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".csv")) return "csv";
  if (lower.endsWith(".json")) return "json";
  if (lower.endsWith(".xml")) return "xml";
  if (lower.endsWith(".xlsx")) return "xlsx";
  if (lower.endsWith(".pdf")) return "pdf";
  return null;
}

function capText(text: string): string {
  if (text.length <= MAX_TEXT_LENGTH) return text;
  return `${text.slice(0, MAX_TEXT_LENGTH)}\n...[truncated]`;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

async function inflateBytes(data: Uint8Array, format: "deflate-raw" | "deflate"): Promise<Uint8Array> {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("Browser decompression is unavailable.");
  }
  const blob = new Blob([data.slice()]);
  const stream = blob.stream().pipeThrough(new DecompressionStream(format));
  const out = await new Response(stream).arrayBuffer();
  return new Uint8Array(out);
}

interface ZipEntry {
  name: string;
  compressionMethod: number;
  compressedSize: number;
  localHeaderOffset: number;
}

function findEocdOffset(view: DataView): number {
  const minOffset = Math.max(0, view.byteLength - 65557);
  for (let i = view.byteLength - 22; i >= minOffset; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      return i;
    }
  }
  return -1;
}

async function extractZipFiles(buffer: ArrayBuffer): Promise<Map<string, string>> {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const eocdOffset = findEocdOffset(view);
  if (eocdOffset < 0) {
    throw new Error("Invalid XLSX archive (missing central directory).");
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  const decoder = new TextDecoder("utf-8");

  const entries: ZipEntry[] = [];
  let cursor = cdOffset;
  for (let i = 0; i < totalEntries; i++) {
    if (cursor + 46 > view.byteLength) break;
    const sig = view.getUint32(cursor, true);
    if (sig !== 0x02014b50) break;

    const compressionMethod = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const fileNameLen = view.getUint16(cursor + 28, true);
    const extraLen = view.getUint16(cursor + 30, true);
    const commentLen = view.getUint16(cursor + 32, true);
    const localHeaderOffset = view.getUint32(cursor + 42, true);
    const name = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + fileNameLen));

    entries.push({ name, compressionMethod, compressedSize, localHeaderOffset });
    cursor += 46 + fileNameLen + extraLen + commentLen;
  }

  const result = new Map<string, string>();
  for (const entry of entries) {
    const isRelevant =
      entry.name === "xl/sharedStrings.xml" ||
      entry.name === "xl/workbook.xml" ||
      (entry.name.startsWith("xl/worksheets/sheet") && entry.name.endsWith(".xml"));
    if (!isRelevant) continue;

    const lh = entry.localHeaderOffset;
    if (lh + 30 > view.byteLength || view.getUint32(lh, true) !== 0x04034b50) continue;

    const lhNameLen = view.getUint16(lh + 26, true);
    const lhExtraLen = view.getUint16(lh + 28, true);
    const dataStart = lh + 30 + lhNameLen + lhExtraLen;
    const dataEnd = dataStart + entry.compressedSize;
    if (dataEnd > view.byteLength) continue;

    const rawSlice = bytes.subarray(dataStart, dataEnd);
    let contentBytes: Uint8Array;
    if (entry.compressionMethod === 0) {
      contentBytes = rawSlice;
    } else if (entry.compressionMethod === 8) {
      contentBytes = await inflateBytes(rawSlice, "deflate-raw");
    } else {
      continue;
    }
    result.set(entry.name, decoder.decode(contentBytes));
  }

  return result;
}

function colRefToIndex(ref: string): number {
  const letters = ref.replace(/[^A-Za-z]/g, "").toUpperCase();
  let index = 0;
  for (let i = 0; i < letters.length; i++) {
    index = index * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, index - 1);
}

function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function parseSharedStrings(xml: string | undefined): string[] {
  if (!xml) return [];
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const items = Array.from(doc.getElementsByTagName("si"));
  return items.map((si) =>
    Array.from(si.getElementsByTagName("t"))
      .map((t) => t.textContent ?? "")
      .join("")
  );
}

function parseSheetNames(workbookXml: string | undefined): string[] {
  if (!workbookXml) return [];
  const doc = new DOMParser().parseFromString(workbookXml, "application/xml");
  return Array.from(doc.getElementsByTagName("sheet")).map(
    (s, idx) => s.getAttribute("name") || `Sheet${idx + 1}`
  );
}

async function parseXlsxToCsv(buffer: ArrayBuffer): Promise<string> {
  const files = await extractZipFiles(buffer);
  const sharedStrings = parseSharedStrings(files.get("xl/sharedStrings.xml"));
  const sheetNames = parseSheetNames(files.get("xl/workbook.xml"));

  const sheetPaths = Array.from(files.keys())
    .filter((k) => k.startsWith("xl/worksheets/sheet") && k.endsWith(".xml"))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  if (sheetPaths.length === 0) {
    throw new Error("No worksheets found inside XLSX file.");
  }

  const sections: string[] = [];
  sheetPaths.forEach((path, idx) => {
    const xml = files.get(path);
    if (!xml) return;
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    const rowNodes = Array.from(doc.getElementsByTagName("row"));
    const lines: string[] = [];

    for (const rowNode of rowNodes) {
      const cells = Array.from(rowNode.getElementsByTagName("c"));
      const values: string[] = [];
      for (const cell of cells) {
        const ref = cell.getAttribute("r") ?? "";
        const colIdx = ref ? colRefToIndex(ref) : values.length;
        const type = cell.getAttribute("t") ?? "";
        const vNode = cell.getElementsByTagName("v")[0];
        let text = "";

        if (type === "s") {
          const strIdx = Number(vNode?.textContent ?? "-1");
          text = sharedStrings[strIdx] ?? "";
        } else if (type === "inlineStr") {
          text = Array.from(cell.getElementsByTagName("t"))
            .map((t) => t.textContent ?? "")
            .join("");
        } else if (type === "str") {
          text = vNode?.textContent ?? "";
        } else {
          text = vNode?.textContent ?? "";
        }

        while (values.length < colIdx) values.push("");
        values[colIdx] = text.trim();
      }
      if (values.some((v) => v.length > 0)) {
        lines.push(values.map(csvEscape).join(","));
      }
    }

    if (lines.length > 0) {
      const label = sheetNames[idx] ?? `Sheet${idx + 1}`;
      sections.push(`# Sheet: ${label}\n${lines.join("\n")}`);
    }
  });

  if (sections.length === 0) {
    throw new Error("XLSX file appears empty.");
  }

  return capText(sections.join("\n\n"));
}

function unescapePdfString(raw: string): string {
  return raw
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\r")
    .replace(/\\t/g, "\t")
    .replace(/\\b/g, "\b")
    .replace(/\\f/g, "\f")
    .replace(/\\\(/g, "(")
    .replace(/\\\)/g, ")")
    .replace(/\\\\/g, "\\");
}

function extractTextFromPdfChunk(content: string): string[] {
  const tokens: string[] = [];
  const btBlocks = content.match(/BT[\s\S]*?ET/g) ?? [];
  for (const block of btBlocks) {
    const tjMatches = block.match(/\((?:\\.|[^\\()])*\)\s*Tj/g) ?? [];
    for (const m of tjMatches) {
      const inner = m.slice(1, m.lastIndexOf(")"));
      const text = unescapePdfString(inner).trim();
      if (text) tokens.push(text);
    }

    const tjArrayMatches = block.match(/\[[\s\S]*?\]\s*TJ/g) ?? [];
    for (const arr of tjArrayMatches) {
      const parts = arr.match(/\((?:\\.|[^\\()])*\)/g) ?? [];
      const joined = parts
        .map((p) => unescapePdfString(p.slice(1, -1)))
        .join("")
        .trim();
      if (joined) tokens.push(joined);
    }
  }
  return tokens;
}

async function extractPdfText(buffer: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(buffer);
  const latin1 = new TextDecoder("latin1");
  const raw = latin1.decode(bytes);
  const chunks: string[] = [];

  let pos = 0;
  while (pos < bytes.length) {
    const streamIdx = raw.indexOf("stream", pos);
    if (streamIdx === -1) break;
    let dataStart = streamIdx + 6;
    if (bytes[dataStart] === 0x0d && bytes[dataStart + 1] === 0x0a) {
      dataStart += 2;
    } else if (bytes[dataStart] === 0x0a || bytes[dataStart] === 0x0d) {
      dataStart += 1;
    } else {
      pos = streamIdx + 6;
      continue;
    }

    const endIdx = raw.indexOf("endstream", dataStart);
    if (endIdx === -1) break;

    let dataEnd = endIdx;
    if (bytes[dataEnd - 2] === 0x0d && bytes[dataEnd - 1] === 0x0a) dataEnd -= 2;
    else if (bytes[dataEnd - 1] === 0x0a || bytes[dataEnd - 1] === 0x0d) dataEnd -= 1;

    const dictWindow = raw.slice(Math.max(0, streamIdx - 260), streamIdx);
    const streamBytes = bytes.subarray(dataStart, Math.max(dataStart, dataEnd));
    let decoded = "";

    if (dictWindow.includes("/FlateDecode")) {
      try {
        const inflated = await inflateBytes(streamBytes, "deflate");
        decoded = latin1.decode(inflated);
      } catch {
        try {
          const inflated = await inflateBytes(streamBytes, "deflate-raw");
          decoded = latin1.decode(inflated);
        } catch {
          decoded = "";
        }
      }
    } else {
      decoded = latin1.decode(streamBytes);
    }

    if (decoded) {
      const extracted = extractTextFromPdfChunk(decoded);
      if (extracted.length > 0) {
        chunks.push(extracted.join(" "));
      }
    }

    pos = endIdx + 9;
  }

  return capText(chunks.join("\n"));
}

export async function parseEarningsFile(file: File): Promise<ParsedImportFile> {
  const kind = detectKind(file.name);
  if (!kind) {
    throw new Error("Unsupported file type. Use CSV, XLSX, XML, JSON, or PDF.");
  }

  if (kind === "csv" || kind === "json" || kind === "xml") {
    const text = capText(await file.text());
    const mimeType =
      kind === "csv"
        ? "text/csv"
        : kind === "json"
        ? "application/json"
        : "application/xml";
    return { fileName: file.name, kind, text, mimeType };
  }

  const buffer = await file.arrayBuffer();

  if (kind === "xlsx") {
    const text = await parseXlsxToCsv(buffer);
    return {
      fileName: file.name,
      kind,
      text,
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    };
  }

  const base64 = arrayBufferToBase64(buffer);
  const text = await extractPdfText(buffer);
  return {
    fileName: file.name,
    kind: "pdf",
    text,
    base64,
    mimeType: "application/pdf",
  };
}
