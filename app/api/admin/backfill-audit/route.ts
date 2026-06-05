import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';

function parseCsv(csv: string) {
  const lines = csv.split(/\r?\n/).filter(Boolean);
  if (lines.length === 0) return [];
  const headers = lines[0].split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(h => h.replace(/^"|"$/g, ''));
  const rows: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(c => c.replace(/^"|"$/g, ''));
    const obj: Record<string, string> = {};
    for (let j = 0; j < headers.length; j++) obj[headers[j]] = cols[j] ?? '';
    rows.push(obj);
  }
  return rows;
}

export async function GET() {
  try {
    const csvPath = path.resolve(process.cwd(), 'scripts', 'backfill_audit.csv');
    const text = await fs.readFile(csvPath, 'utf8');
    const data = parseCsv(text);
    return NextResponse.json({ ok: true, rows: data });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: String(err.message || err) }, { status: 500 });
  }
}
