import fs from 'fs';
import path from 'path';
import os from 'os';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { createRequire } from 'module';
import { createWorker } from 'tesseract.js';
import mammoth from 'mammoth';
import { parseDatesFromText } from './dateParser.js';

const require = createRequire(import.meta.url);
const pdfParse = require('pdf-parse');

const execFileAsync = promisify(execFile);

const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.tiff', '.tif']);
const PDF_EXT = new Set(['.pdf']);
const DOCX_EXT = new Set(['.docx']);

const PDF_OCR_MAX_PAGES = Number(process.env.PDF_OCR_MAX_PAGES || 10);
const PDF_TEXT_MIN_CHARS = 30;

let ocrWorker = null;
let popplerAvailable = null;
let pdfJsModule = null;
let canvasModule = null;

async function getOcrWorker() {
  if (!ocrWorker) {
    ocrWorker = await createWorker('fra', 1, {
      logger: () => {},
    });
  }
  return ocrWorker;
}

async function checkPoppler() {
  if (popplerAvailable !== null) return popplerAvailable;
  try {
    await execFileAsync('pdftoppm', ['-v']);
    popplerAvailable = true;
  } catch {
    popplerAvailable = false;
  }
  return popplerAvailable;
}

async function loadPdfJsCanvas() {
  if (!pdfJsModule) {
    pdfJsModule = await import('pdfjs-dist/legacy/build/pdf.mjs');
  }
  if (!canvasModule) {
    canvasModule = await import('canvas');
  }
  return { pdfjs: pdfJsModule, createCanvas: canvasModule.createCanvas };
}

async function extractTextFromImageSource(source) {
  const worker = await getOcrWorker();
  const { data } = await worker.recognize(source);
  return data?.text || '';
}

async function extractTextFromImage(filePath) {
  return extractTextFromImageSource(filePath);
}

async function extractTextFromPdfEmbedded(filePath) {
  const buffer = fs.readFileSync(filePath);
  const data = await pdfParse(buffer);
  return data?.text || '';
}

async function extractTextFromPdfViaPoppler(filePath, maxPages = PDF_OCR_MAX_PAGES) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdf-ocr-'));
  try {
    await execFileAsync('pdftoppm', [
      '-png',
      '-l',
      String(maxPages),
      filePath,
      path.join(tmpDir, 'page'),
    ]);
    const images = fs.readdirSync(tmpDir).filter((f) => f.endsWith('.png')).sort();
    const parts = [];
    for (const img of images) {
      const text = await extractTextFromImage(path.join(tmpDir, img));
      if (text.trim()) parts.push(text);
    }
    return parts.join('\n\n');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function extractTextFromPdfViaPdfJs(filePath, maxPages = PDF_OCR_MAX_PAGES) {
  const { pdfjs, createCanvas } = await loadPdfJsCanvas();
  const data = new Uint8Array(fs.readFileSync(filePath));
  const doc = await pdfjs.getDocument({ data, disableWorker: true }).promise;
  const worker = await getOcrWorker();
  const parts = [];
  const pages = Math.min(doc.numPages, maxPages);

  for (let i = 1; i <= pages; i += 1) {
    const page = await doc.getPage(i);
    const viewport = page.getViewport({ scale: 2.0 });
    const canvas = createCanvas(viewport.width, viewport.height);
    const ctx = canvas.getContext('2d');
    await page.render({ canvasContext: ctx, viewport }).promise;
    const pngBuffer = canvas.toBuffer('image/png');
    const { data: ocrData } = await worker.recognize(pngBuffer);
    if (ocrData?.text?.trim()) parts.push(ocrData.text);
  }

  return parts.join('\n\n');
}

async function extractTextFromPdfOcr(filePath) {
  if (await checkPoppler()) {
    try {
      const text = await extractTextFromPdfViaPoppler(filePath);
      if (text.trim()) return { text, method: 'pdf-ocr-poppler' };
    } catch {
      /* try pdfjs fallback */
    }
  }

  try {
    const text = await extractTextFromPdfViaPdfJs(filePath);
    if (text.trim()) return { text, method: 'pdf-ocr' };
  } catch {
    /* no ocr */
  }

  return { text: '', method: 'pdf-ocr-failed' };
}

async function extractTextFromDocx(filePath) {
  const buffer = fs.readFileSync(filePath);
  const { value } = await mammoth.extractRawText({ buffer });
  return value || '';
}

export async function extractTextFromFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();

  if (IMAGE_EXT.has(ext)) {
    const text = await extractTextFromImage(filePath);
    return { text, method: 'ocr' };
  }

  if (DOCX_EXT.has(ext)) {
    const text = await extractTextFromDocx(filePath);
    return { text, method: 'docx-text' };
  }

  if (PDF_EXT.has(ext)) {
    const text = await extractTextFromPdfEmbedded(filePath);
    if (text.trim().length >= PDF_TEXT_MIN_CHARS) {
      return { text, method: 'pdf-text' };
    }
    const ocrResult = await extractTextFromPdfOcr(filePath);
    if (ocrResult.text.trim().length > text.trim().length) {
      return ocrResult;
    }
    return { text, method: 'pdf-text' };
  }

  return { text: '', method: 'unsupported' };
}

export async function analyzeDocumentFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();

  if (!IMAGE_EXT.has(ext) && !PDF_EXT.has(ext) && !DOCX_EXT.has(ext)) {
    return {
      dateDelivrance: null,
      dateExpiration: null,
      confidence: 'none',
      method: 'unsupported',
      message: 'Format non supporté (PDF, image ou .docx)',
      rawDates: [],
      textPreview: '',
    };
  }

  try {
    const { text, method } = await extractTextFromFile(filePath);
    const parsed = parseDatesFromText(text);

    return {
      ...parsed,
      method,
      message: parsed.dateDelivrance || parsed.dateExpiration
        ? 'Dates détectées automatiquement'
        : (text.trim().length < 10
          ? 'Texte insuffisant — saisissez les dates manuellement'
          : 'Aucune date reconnue — vérifiez ou saisissez manuellement'),
      textPreview: text.slice(0, 300).replace(/\s+/g, ' ').trim(),
    };
  } catch (err) {
    return {
      dateDelivrance: null,
      dateExpiration: null,
      confidence: 'none',
      method: 'error',
      message: `Analyse impossible : ${err.message}`,
      rawDates: [],
      textPreview: '',
    };
  }
}

export async function shutdownDocumentReader() {
  if (ocrWorker) {
    await ocrWorker.terminate();
    ocrWorker = null;
  }
}

const OCR_TEXT_DB_LIMIT = 8000;
const OCR_CONCURRENCY = 2;

export function truncateOcrText(text) {
  if (!text) return '';
  return text.length > OCR_TEXT_DB_LIMIT ? `${text.slice(0, OCR_TEXT_DB_LIMIT)}…` : text;
}

async function mapPool(items, concurrency, fn) {
  const results = [];
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const i = idx;
      idx += 1;
      results[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => worker()));
  return results;
}

export async function extractTextBatch(filePaths) {
  return mapPool(filePaths, OCR_CONCURRENCY, async (filePath) => {
    try {
      const { text, method } = await extractTextFromFile(filePath);
      return {
        filePath,
        text: truncateOcrText(text),
        method,
        status: text.trim().length > 0 ? 'OK' : 'EMPTY',
      };
    } catch (err) {
      return {
        filePath,
        text: '',
        method: 'error',
        status: 'ERROR',
        error: err.message,
      };
    }
  });
}
