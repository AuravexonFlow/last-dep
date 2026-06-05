const fs = require('fs');
let pdf = require('pdf-parse');
// handle ESM default export
if (pdf && typeof pdf.default === 'function') pdf = pdf.default;
const path = require('path');

const pdfPath = path.resolve(__dirname, '../components/resources/Sinhala-Quality-book.pdf');
const outPath = path.resolve(__dirname, '../components/resources/Sinhala-Quality-book.txt');

(async () => {
  try {
    const dataBuffer = fs.readFileSync(pdfPath);
    const data = await pdf(dataBuffer);
    fs.writeFileSync(outPath, data.text, 'utf8');
    console.log('Extracted text length:', data.text.length);
    console.log('Wrote to', outPath);
  } catch (err) {
    console.error('Error extracting PDF text:', err);
    process.exit(1);
  }
})();