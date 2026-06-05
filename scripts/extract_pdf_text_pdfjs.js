const fs = require('fs');
const path = require('path');
let pdfjsLib;
async function loadPdfJs() {
  // dynamically import the ESM build
  const mod = await import('pdfjs-dist/legacy/build/pdf.mjs');
  return mod;
}

const pdfPath = path.resolve(__dirname, '../components/resources/Sinhala-Quality-book.pdf');
const outPath = path.resolve(__dirname, '../components/resources/Sinhala-Quality-book.txt');

(async () => {
  try {
    const data = fs.readFileSync(pdfPath);
    pdfjsLib = await loadPdfJs();
    const uint8 = new Uint8Array(data);
    const loadingTask = pdfjsLib.getDocument({ data: uint8 });
    const doc = await loadingTask.promise;
    let out = '';
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const strings = content.items.map(item => item.str).join(' ');
      out += `\n\n--- PAGE ${i} ---\n` + strings;
    }
    fs.writeFileSync(outPath, out, 'utf8');
    console.log('Wrote text to', outPath);
  } catch (err) {
    console.error('PDFJS extraction error:', err);
    process.exit(1);
  }
})();