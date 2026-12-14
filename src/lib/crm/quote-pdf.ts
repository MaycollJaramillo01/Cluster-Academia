import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import { totals, type Quote } from './commercial';
import { money } from './format';

const ink = rgb(0.04,0.11,0.14);
const accent = rgb(0,0.45,0.37);
const muted = rgb(0.29,0.36,0.41);
const line = rgb(0.86,0.9,0.91);
const date = (day:string) => day.split('-').reverse().join('/');

function wrap(text:string, font:PDFFont, size:number, max:number) {
  const lines:string[] = [];
  for (const paragraph of text.normalize('NFC').replaceAll('\r','').split('\n')) {
    let current = '';
    for (const word of paragraph.trim().split(/\s+/)) {
      if (current && font.widthOfTextAtSize(current+' '+word,size) > max) {
        lines.push(current);
        current = '';
      }
      if (current) current += ' ';
      for (const ch of word) {
        if (font.widthOfTextAtSize(current+ch,size) > max) {
          lines.push(current);
          current = '';
        }
        current += ch;
      }
    }
    lines.push(current);
  }
  return lines;
}

export async function renderQuote(quote:Quote) {
  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const data = quote.document;
  doc.setTitle(quote.number+' · '+data.title);
  doc.setAuthor(data.company);
  const width = 595, height = 842, left = 42, right = width-left;
  let page:PDFPage;
  let y = 0;
  function text(value:string, x:number, top:number, size=10, font=regular, color=ink, alignRight=false) {
    page.drawText(value,{ x:alignRight ? x-font.widthOfTextAtSize(value,size) : x, y:height-top, size, font, color });
  }
  function rule() {
    page.drawLine({start:{x:left,y:height-y},end:{x:right,y:height-y},thickness:0.7,color:line});
  }
  function newPage() {
    page = doc.addPage([width,height]);
    page.drawRectangle({ x:0,y:height-84,width,height:84,color:ink });
    text('COTIZACIÓN',left,34,10,bold,rgb(0.22,0.91,0.74));
    text(quote.number,left,60,19,bold,rgb(1,1,1));
    text(quote.state.toUpperCase(),right,35,10,bold,rgb(1,1,1),true);
    text('Válida hasta el '+date(data.expires),right,59,11,regular,rgb(1,1,1),true);
    text('Documento comercial  /  '+quote.number+'  /  USD',left,811,9,regular,muted);
    text('Página '+doc.getPageCount(),right,811,9,regular,muted,true);
    y = 116;
  }
  function room(space:number) { if (y+space > 778) newPage(); }
  function paragraph(content:string,size=11,font=regular,color=ink) {
    for (const row of wrap(content,font,size,right-left)) {
      room(size+5);
      text(row,left,y,size,font,color);
      y += size+5;
    }
  }
  function tableHead() {
    text('CONCEPTO',left,y,9,bold,muted);
    text('CANT.',310,y,9,bold,muted,true);
    text('PRECIO UNIT.',420,y,9,bold,muted,true);
    text('IMPORTE',right,y,9,bold,muted,true);
    y += 11;
    rule();
    y += 20;
  }
  newPage();
  paragraph(data.company,12,bold,accent);
  y += 11;
  paragraph(data.title,21,bold);
  y += 14;
  paragraph('PREPARADA PARA',9,bold,muted);
  paragraph(data.customer,12,bold);
  if (!data.email.toLowerCase().endsWith('.invalid')) paragraph(data.email,10,regular,muted);
  paragraph((quote.state === 'borrador' ? 'Preparación' : 'Fecha')+' · '+date(data.issued),10,regular,muted);
  y += 14;
  if (data.scope) { paragraph(data.scope); y += 18; }
  let head = true;
  for (const row of data.items) {
    const lines = wrap(row.title,regular,10,215);
    const size = lines.length*14 + 17;
    if (y+size+(head ? 31 : 0) > 778) { newPage(); head=true; }
    if (head) { tableHead(); head=false; }
    lines.forEach((value,i) => text(value,left,y+14*i));
    text(String(row.quantity),310,y,10,regular,ink,true);
    text(money(row.cents),420,y,10,regular,ink,true);
    text(money(row.cents*row.quantity),right,y,10,bold,ink,true);
    y += size-18;
    rule();
    y += 18;
  }
  const sum = totals(data.items,data.discount);
  room(96);
  y += 7;
  text('Subtotal',310,y,10,regular,muted);
  text(money(sum.subtotal),right,y,10,regular,ink,true);
  y += 19;
  text('Descuento ('+data.discount+'%)',310,y,10,regular,muted);
  text(money(sum.reduction),right,y,10,regular,ink,true);
  y += 30;
  text('Total USD',310,y,14,bold,accent);
  text(money(sum.total),right,y,14,bold,accent,true);
  y += 38;
  if (data.terms) {
    room(46);
    paragraph('CONDICIONES COMERCIALES',9,bold,accent);
    paragraph(data.terms,10,regular,muted);
  }
  return doc.save();
}
