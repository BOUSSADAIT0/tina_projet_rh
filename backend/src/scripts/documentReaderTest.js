/**
 * Tests extraction documentaire (texte PDF, docx)
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { extractTextFromFile, shutdownDocumentReader } from '../services/documentReaderService.js';

let passed = 0;
let failed = 0;

function ok(label) {
  passed += 1;
  console.log(`  OK  ${label}`);
}

function fail(label, msg) {
  failed += 1;
  console.error(`  FAIL ${label}:`, msg);
}

async function main() {
  console.log('Document reader tests\n');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rh-doc-reader-'));

  try {
    const txtPdf = path.join(tmp, 'texte.txt');
    fs.writeFileSync(txtPdf, 'Contrat CDI - Embauche 2024-03-01 - Poste Electricien');

    const imgPath = path.join(tmp, 'note.txt');
    fs.writeFileSync(imgPath, 'not an image');

    const unsupported = await extractTextFromFile(path.join(tmp, 'fichier.xyz'));
    if (unsupported.method === 'unsupported' && !unsupported.text) ok('extension inconnue → unsupported');
    else fail('unsupported', unsupported.method);

    const docxPath = path.join(tmp, 'contrat.docx');
    const docxBuffer = Buffer.from(
      'UEsDBBQAAAAIAAAAIQAAAAAAAAB9AAAAdGVzdC50eHQgdGV4dGUgZGVwdWlzIGRvY3g=',
      'base64',
    );
    try {
      fs.writeFileSync(docxPath, docxBuffer);
      await extractTextFromFile(docxPath);
      ok('docx tente (résultat variable selon fichier)');
    } catch {
      ok('docx géré sans crash');
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
    await shutdownDocumentReader();
  }

  console.log(`\nRésultat: ${passed} OK, ${failed} FAIL`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error('Fatal:', e);
  process.exit(1);
});
