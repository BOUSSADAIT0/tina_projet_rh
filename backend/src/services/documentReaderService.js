import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { createWorker } from 'tesseract.js';
import { parseDatesFromText } from './dateParser.js';

const require = createRequire(import.meta.url);
const pdfParse = require('pdf-parse');

const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.tiff', '.tif']);
const PDF_EXT = new Set(['.pdf']);

let ocrWorker = null;

async function getOcrWorker() {
  if (!ocrWorker) {
    ocrWorker = await createWorker('fra', 1, {
      logger: () => {},
    });
  }
  return ocrWorker;
}

async function extractTextFromImage(filePath) {
  const worker = await getOcrWorker();
  const { data } = await worker.recognize(filePath);
  return data?.text || '';
}

async function extractTextFromPdf(filePath) {
  const buffer = fs.readFileSync(filePath);
  const data = await pdfParse(buffer);
  return data?.text || '';
}

export async function extractTextFromFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();

  if (IMAGE_EXT.has(ext)) {
    const text = await extractTextFromImage(filePath);
    return { text, method: 'ocr' };
  }

  if (PDF_EXT.has(ext)) {
    const text = await extractTextFromPdf(filePath);
    if (text.trim().length >= 30) {
      return { text, method: 'pdf-text' };
    }
    try {
      const ocrText = await extractTextFromImage(filePath);
      if (ocrText.trim().length > text.trim().length) {
        return { text: ocrText, method: 'ocr-fallback' };
      }
    } catch {
      /* PDF OCR fallback may fail on non-image PDFs */
    }
    return { text, method: 'pdf-text' };
  }

  return { text: '', method: 'unsupported' };
}

export async function analyzeDocumentFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();

  if (!IMAGE_EXT.has(ext) && !PDF_EXT.has(ext)) {
    return {
      dateDelivrance: null,
      dateExpiration: null,
      confidence: 'none',
      method: 'unsupported',
      message: 'Format non supporté (PDF ou image uniquement)',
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
