import { Platform } from 'react-native';
import * as Print from 'expo-print';
import { Invoice, InvoicePaperSize } from '@/types/invoice';
import { formatRupiah, formatDate } from './formatters';

/**
 * Escapes characters for PDF literal text strings
 */
function escapePdfText(text: string): string {
  if (!text) return '';
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    // replace non-latin1 characters with standard safe characters
    .replace(/[^\x20-\x7E]/g, (char) => {
      const code = char.charCodeAt(0);
      if (code === 8211 || code === 8212) return '-'; // en-dash, em-dash
      if (code === 8216 || code === 8217) return "'"; // quotes
      if (code === 8220 || code === 8221) return '"';
      return ' ';
    });
}

/**
 * Formats a raw number to Rupiah string for PDF (plain ASCII)
 */
function formatRupiahAscii(val: number): string {
  const formatted = formatRupiah(val);
  return formatted.replace(/\u00a0/g, ' ').replace(/[^\x20-\x7E]/g, '');
}

/**
 * Generates a valid ISO PDF-1.4 binary/text document for an invoice
 */
export function buildInvoicePdfBinary(invoice: Invoice): string {
  const ops: string[] = [];

  // Helper drawing functions
  const fillRect = (x: number, y: number, w: number, h: number, r: number, g: number, b: number) => {
    ops.push(`${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg`);
    ops.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  };

  const strokeRect = (
    x: number,
    y: number,
    w: number,
    h: number,
    lineWidth: number,
    r: number,
    g: number,
    b: number
  ) => {
    ops.push(`${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG`);
    ops.push(`${lineWidth.toFixed(2)} w`);
    ops.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
  };

  const line = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    lineWidth: number,
    r: number,
    g: number,
    b: number
  ) => {
    ops.push(`${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG`);
    ops.push(`${lineWidth.toFixed(2)} w`);
    ops.push(`${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
  };

  const drawText = (
    text: string,
    x: number,
    y: number,
    size: number,
    bold = false,
    r = 0.094,
    g = 0.2,
    b = 0.149
  ) => {
    const font = bold ? '/F2' : '/F1';
    ops.push('BT');
    ops.push(`${font} ${size} Tf`);
    ops.push(`${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg`);
    ops.push(`${x.toFixed(2)} ${y.toFixed(2)} Td`);
    ops.push(`(${escapePdfText(text)}) Tj`);
    ops.push('ET');
  };

  // Dimensions (A4: 595.28 x 841.89)
  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const marginX = 40;
  const contentWidth = pageWidth - marginX * 2; // 515.28

  // Top decorative brand bar
  fillRect(0, pageHeight - 12, pageWidth, 12, 0.251, 0.569, 0.424); // #40916C Grass

  // 1. Header Section
  let currentY = pageHeight - 50;

  // Petani Tech Brand
  drawText('PETANI TECH', marginX, currentY, 18, true, 0.192, 0.341, 0.173);
  drawText('SELLER CENTER', marginX + 130, currentY, 12, false, 0.392, 0.455, 0.416);
  currentY -= 16;
  drawText(
    'Platform Ekosistem Pertanian Digital Indonesia',
    marginX,
    currentY,
    9,
    false,
    0.392,
    0.455,
    0.416
  );

  // Invoice Title on Right
  drawText('NOTA PENJUALAN', pageWidth - marginX - 160, pageHeight - 48, 16, true, 0.094, 0.2, 0.149);
  
  // Status Badge (LUNAS)
  fillRect(pageWidth - marginX - 85, pageHeight - 74, 85, 20, 0.196, 0.569, 0.337);
  drawText('[ LUNAS ]', pageWidth - marginX - 70, pageHeight - 69, 10, true, 1, 1, 1);

  currentY -= 20;
  line(marginX, currentY, pageWidth - marginX, currentY, 1.5, 0.251, 0.569, 0.424);

  // 2. Metadata Grid (Seller & Buyer / Transaction details)
  currentY -= 24;
  const colWidth = (contentWidth - 20) / 2;

  // Box Left: Seller
  fillRect(marginX, currentY - 80, colWidth, 96, 0.98, 0.988, 0.98);
  strokeRect(marginX, currentY - 80, colWidth, 96, 0.8, 0.867, 0.91, 0.878);
  drawText('IDENTITAS PENJUAL', marginX + 12, currentY + 3, 9, true, 0.251, 0.569, 0.424);
  drawText(invoice.seller.storeName, marginX + 12, currentY - 12, 11, true, 0.094, 0.2, 0.149);
  drawText(`Pemilik: ${invoice.seller.sellerName || 'Fahda Febriya'}`, marginX + 12, currentY - 26, 8.5);
  drawText(
    `Telp: ${invoice.seller.storePhone || '0812-3456-7890'} | Email: ${invoice.seller.storeEmail || 'fahda@petanitech.id'}`,
    marginX + 12,
    currentY - 40,
    8.5
  );
  const sellerAddrSnippet = invoice.seller.storeAddress.length > 55
    ? invoice.seller.storeAddress.slice(0, 52) + '...'
    : invoice.seller.storeAddress;
  drawText(sellerAddrSnippet, marginX + 12, currentY - 54, 8);
  if (invoice.seller.storeId) {
    drawText(`ID Toko: ${invoice.seller.storeId}`, marginX + 12, currentY - 68, 8, false, 0.392, 0.455, 0.416);
  }

  // Box Right: Transaction & Invoice Info
  const col2X = marginX + colWidth + 20;
  fillRect(col2X, currentY - 80, colWidth, 96, 0.98, 0.988, 0.98);
  strokeRect(col2X, currentY - 80, colWidth, 96, 0.8, 0.867, 0.91, 0.878);
  drawText('INFORMASI TRANSAKSI', col2X + 12, currentY + 3, 9, true, 0.251, 0.569, 0.424);
  drawText(`No. Nota: ${invoice.invoiceNumber}`, col2X + 12, currentY - 12, 9.5, true);
  drawText(`No. Pesanan: ${invoice.orderNumber}`, col2X + 12, currentY - 26, 9);
  drawText(`Tgl Transaksi: ${formatDate(invoice.transactionDate)}`, col2X + 12, currentY - 40, 8.5);
  drawText(`Tgl Diterbitkan: ${formatDate(invoice.issuedAt)}`, col2X + 12, currentY - 54, 8.5);
  drawText(`Metode Bayar: ${invoice.paymentMethod}`, col2X + 12, currentY - 68, 8.5, false, 0.094, 0.2, 0.149);

  // Buyer Info Banner
  currentY -= 105;
  fillRect(marginX, currentY - 40, contentWidth, 48, 0.95, 0.97, 0.95);
  strokeRect(marginX, currentY - 40, contentWidth, 48, 0.8, 0.867, 0.91, 0.878);
  drawText('TUJUAN PENGIRIMAN & PEMBELI', marginX + 12, currentY - 2, 8.5, true, 0.251, 0.569, 0.424);
  drawText(
    `${invoice.buyer.buyerName} (${invoice.buyer.buyerPhone})`,
    marginX + 12,
    currentY - 16,
    9.5,
    true
  );
  const buyerAddrSnippet = invoice.buyer.buyerAddress.length > 90
    ? invoice.buyer.buyerAddress.slice(0, 87) + '...'
    : invoice.buyer.buyerAddress;
  drawText(buyerAddrSnippet, marginX + 12, currentY - 30, 8.5);

  // 3. Table of Products
  currentY -= 65;
  const colNoX = marginX + 8;
  const colNameX = marginX + 38;
  const colQtyX = marginX + 270;
  const colPriceX = marginX + 340;
  const colSubtotalX = marginX + 430;

  // Table Header
  fillRect(marginX, currentY - 8, contentWidth, 24, 0.251, 0.569, 0.424);
  drawText('NO', colNoX, currentY, 9, true, 1, 1, 1);
  drawText('NAMA PRODUK & SATUAN', colNameX, currentY, 9, true, 1, 1, 1);
  drawText('JUMLAH', colQtyX, currentY, 9, true, 1, 1, 1);
  drawText('HARGA SATUAN', colPriceX, currentY, 9, true, 1, 1, 1);
  drawText('SUBTOTAL', colSubtotalX, currentY, 9, true, 1, 1, 1);

  // Table Body
  invoice.items.forEach((item, index) => {
    currentY -= 26;
    const isEven = index % 2 === 0;
    if (isEven) {
      fillRect(marginX, currentY - 6, contentWidth, 24, 0.97, 0.985, 0.97);
    }
    line(marginX, currentY - 6, marginX + contentWidth, currentY - 6, 0.5, 0.87, 0.91, 0.88);

    drawText(String(index + 1), colNoX + 4, currentY + 2, 8.5);
    const prodTitle = item.unit ? `${item.productName} (${item.unit})` : item.productName;
    const truncatedTitle = prodTitle.length > 40 ? prodTitle.slice(0, 38) + '...' : prodTitle;
    drawText(truncatedTitle, colNameX, currentY + 2, 8.5, true);
    drawText(`${item.quantity} ${item.unit || 'Pcs'}`, colQtyX, currentY + 2, 8.5);
    drawText(formatRupiahAscii(item.unitPrice), colPriceX, currentY + 2, 8.5);
    drawText(formatRupiahAscii(item.subtotal), colSubtotalX, currentY + 2, 8.5, true);
  });

  // 4. Financial Summary Box
  currentY -= 35;
  const sumBoxW = 230;
  const sumBoxX = pageWidth - marginX - sumBoxW;
  const sumBoxY = currentY - 85;

  fillRect(sumBoxX, sumBoxY, sumBoxW, 95, 0.98, 0.988, 0.98);
  strokeRect(sumBoxX, sumBoxY, sumBoxW, 95, 0.8, 0.867, 0.91, 0.878);

  let sumRowY = currentY - 4;
  drawText('Subtotal Produk:', sumBoxX + 12, sumRowY, 8.5);
  drawText(formatRupiahAscii(invoice.subtotal), sumBoxX + 140, sumRowY, 8.5);

  sumRowY -= 16;
  drawText('Diskon:', sumBoxX + 12, sumRowY, 8.5);
  drawText(invoice.discount ? `-${formatRupiahAscii(invoice.discount)}` : 'Rp 0', sumBoxX + 140, sumRowY, 8.5);

  sumRowY -= 16;
  drawText('Biaya Pengiriman:', sumBoxX + 12, sumRowY, 8.5);
  drawText(formatRupiahAscii(invoice.shippingFee), sumBoxX + 140, sumRowY, 8.5);

  sumRowY -= 10;
  line(sumBoxX + 8, sumRowY, sumBoxX + sumBoxW - 8, sumRowY, 1, 0.251, 0.569, 0.424);

  sumRowY -= 18;
  drawText('TOTAL PEMBAYARAN:', sumBoxX + 12, sumRowY, 9.5, true, 0.192, 0.341, 0.173);
  drawText(formatRupiahAscii(invoice.totalAmount), sumBoxX + 130, sumRowY, 10.5, true, 0.192, 0.341, 0.173);

  // Left Details (Courier, Note)
  let leftY = currentY - 4;
  drawText('Informasi Pengiriman & Catatan:', marginX, leftY, 9, true, 0.251, 0.569, 0.424);
  leftY -= 16;
  drawText(`Kurir: ${invoice.courier}`, marginX, leftY, 8.5);
  if (invoice.trackingNumber) {
    leftY -= 14;
    drawText(`No. Resi Pengiriman: ${invoice.trackingNumber}`, marginX, leftY, 8.5, true);
  }
  if (invoice.note) {
    leftY -= 14;
    const cleanNote = invoice.note.length > 55 ? invoice.note.slice(0, 52) + '...' : invoice.note;
    drawText(`Catatan: "${cleanNote}"`, marginX, leftY, 8, false, 0.392, 0.455, 0.416);
  }

  // 5. Footer & Legal Stamp
  const footerY = 50;
  line(marginX, footerY + 35, pageWidth - marginX, footerY + 35, 0.8, 0.867, 0.91, 0.878);

  drawText(
    invoice.thankYouNote || 'Terima kasih telah berbelanja kebutuhan pertanian di Petani Tech!',
    marginX,
    footerY + 20,
    9,
    true,
    0.192,
    0.341,
    0.173
  );
  drawText(
    'Nota ini diterbitkan secara otomatis dan sah sebagai bukti transaksi jual-beli resmi.',
    marginX,
    footerY + 8,
    7.5,
    false,
    0.392,
    0.455,
    0.416
  );
  drawText(
    `Dokumen ID: ${invoice.id} | Dibuat pada: ${invoice.issuedAt}`,
    marginX,
    footerY - 4,
    7,
    false,
    0.5,
    0.5,
    0.5
  );

  // Bottom green bar
  fillRect(0, 0, pageWidth, 8, 0.251, 0.569, 0.424);

  // Assemble PDF Objects
  const streamContent = ops.join('\n');
  const streamLength = streamContent.length;

  const objects: string[] = [];
  objects[1] = '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj';
  objects[2] = '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj';
  objects[3] =
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth.toFixed(2)} ${pageHeight.toFixed(2)}] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj`;
  objects[4] = `4 0 obj\n<< /Length ${streamLength} >>\nstream\n${streamContent}\nendstream\nendobj`;
  objects[5] = '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj';
  objects[6] = '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj';

  let pdfText = '%PDF-1.4\n';
  const offsets: number[] = [];
  offsets[0] = 0;

  for (let i = 1; i <= 6; i++) {
    offsets[i] = pdfText.length;
    pdfText += objects[i] + '\n';
  }

  const xrefOffset = pdfText.length;
  pdfText += 'xref\n';
  pdfText += '0 7\n';
  pdfText += '0000000000 65535 f \n';

  for (let i = 1; i <= 6; i++) {
    const padded = String(offsets[i]).padStart(10, '0');
    pdfText += `${padded} 00000 n \n`;
  }

  pdfText += 'trailer\n';
  pdfText += '<< /Size 7 /Root 1 0 R >>\n';
  pdfText += 'startxref\n';
  pdfText += `${xrefOffset}\n`;
  pdfText += '%%EOF';

  return pdfText;
}

/**
 * Builds printable HTML for invoice based on paper size:
 * - 58mm: Compact 58mm thermal receipt
 * - 80mm: Standard 80mm thermal receipt
 * - a4: Professional clean A4 invoice document with store branding
 */
export function buildInvoiceHTML(invoice: Invoice, paperSize: InvoicePaperSize = '80mm'): string {
  const itemsHtml = invoice.items
    .map(
      (item) => `
      <div class="item-block">
        <div class="item-name">${item.productName}</div>
        <div class="item-row">
          <span>${item.quantity} ${item.unit || 'Pcs'} &times; ${formatRupiah(item.unitPrice)}</span>
          <span class="bold">${formatRupiah(item.subtotal)}</span>
        </div>
      </div>
    `
    )
    .join('');

  if (paperSize === 'a4') {
    const tableRows = invoice.items
      .map(
        (item, index) => `
        <tr style="border-bottom: 1px solid #E2E8F0;">
          <td style="padding: 10px 8px; text-align: center; color: #64748B;">${index + 1}</td>
          <td style="padding: 10px 8px;">
            <div style="font-weight: 700; color: #0F172A;">${item.productName}</div>
            ${item.category ? `<div style="font-size: 11px; color: #64748B;">${item.category}</div>` : ''}
          </td>
          <td style="padding: 10px 8px; text-align: center;">${item.quantity} ${item.unit || 'Pcs'}</td>
          <td style="padding: 10px 8px; text-align: right;">${formatRupiah(item.unitPrice)}</td>
          <td style="padding: 10px 8px; text-align: right; font-weight: 700; color: #15803D;">${formatRupiah(item.subtotal)}</td>
        </tr>
      `
      )
      .join('');

    return `
      <!DOCTYPE html>
      <html lang="id">
        <head>
          <meta charset="utf-8" />
          <title>Nota Penjualan - ${invoice.invoiceNumber}</title>
          <style>
            @page {
              size: A4 portrait;
              margin: 15mm 18mm;
            }
            @media print {
              html, body {
                width: 100%;
                margin: 0;
                padding: 0;
                background: #FFFFFF !important;
                color: #0F172A !important;
              }
            }
            * { box-sizing: border-box; margin: 0; padding: 0; }
            body {
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
              color: #1E293B;
              background-color: #FFFFFF;
              font-size: 13px;
              line-height: 1.5;
              padding: 24px;
              max-width: 800px;
              margin: 0 auto;
            }
            .header-table { width: 100%; margin-bottom: 24px; border-bottom: 2px solid #15803D; padding-bottom: 16px; }
            .brand-name { font-size: 22px; font-weight: 800; color: #15803D; letter-spacing: -0.5px; }
            .doc-title { font-size: 20px; font-weight: 800; text-align: right; color: #0F172A; }
            .info-grid { display: flex; justify-content: space-between; margin-bottom: 24px; gap: 20px; }
            .info-box { flex: 1; background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 12px 14px; }
            .info-box-title { font-size: 11px; font-weight: 700; text-transform: uppercase; color: #64748B; margin-bottom: 6px; letter-spacing: 0.5px; }
            .table-items { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
            .table-items th { background: #F1F5F9; color: #334155; font-weight: 700; font-size: 12px; padding: 10px 8px; text-align: left; }
            .summary-container { display: flex; justify-content: flex-end; margin-bottom: 24px; }
            .summary-table { width: 320px; }
            .summary-row { display: flex; justify-content: space-between; padding: 4px 0; font-size: 13px; color: #475569; }
            .total-row { display: flex; justify-content: space-between; padding: 10px 0; margin-top: 6px; border-top: 2px solid #0F172A; font-size: 16px; font-weight: 800; color: #15803D; }
            .footer-box { border-top: 1px solid #E2E8F0; padding-top: 16px; text-align: center; color: #64748B; font-size: 11px; }
          </style>
        </head>
        <body>
          <table class="header-table">
            <tr>
              <td style="vertical-align: top;">
                <div class="brand-name">PETANI TECH</div>
                <div style="font-weight: 700; font-size: 14px; margin-top: 2px;">${invoice.seller.storeName}</div>
                <div style="color: #64748B; font-size: 12px; margin-top: 2px;">${invoice.seller.storeAddress}</div>
                ${invoice.seller.storePhone ? `<div style="color: #64748B; font-size: 12px;">Telp: ${invoice.seller.storePhone}</div>` : ''}
              </td>
              <td style="vertical-align: top; text-align: right;">
                <div class="doc-title">NOTA PENJUALAN</div>
                <div style="font-weight: 700; color: #15803D; margin-top: 2px;">${invoice.invoiceNumber}</div>
                <div style="font-size: 12px; color: #64748B; margin-top: 4px;">No. Pesanan: <b>${invoice.orderNumber}</b></div>
                <div style="font-size: 12px; color: #64748B;">Tanggal: ${formatDate(invoice.transactionDate)}</div>
              </td>
            </tr>
          </table>

          <div class="info-grid">
            <div class="info-box">
              <div class="info-box-title">Diterbitkan Untuk:</div>
              <div style="font-weight: 700; font-size: 13px;">${invoice.buyer.buyerName}</div>
              ${invoice.buyer.buyerPhone ? `<div style="color: #64748B; font-size: 12px;">${invoice.buyer.buyerPhone}</div>` : ''}
              <div style="color: #64748B; font-size: 12px; margin-top: 2px;">${invoice.buyer.buyerAddress}</div>
            </div>
            <div class="info-box">
              <div class="info-box-title">Informasi Pembayaran:</div>
              <div style="font-size: 12px;">Status: <b style="color: #15803D;">LUNAS</b></div>
              <div style="font-size: 12px; margin-top: 2px;">Metode: <b>${invoice.paymentMethod}</b></div>
              ${invoice.courier ? `<div style="font-size: 12px; margin-top: 2px;">Pengiriman: <b>${invoice.courier}${invoice.trackingNumber ? ` (${invoice.trackingNumber})` : ''}</b></div>` : ''}
            </div>
          </div>

          <table class="table-items">
            <thead>
              <tr>
                <th style="width: 36px; text-align: center;">No</th>
                <th>Deskripsi Produk</th>
                <th style="width: 90px; text-align: center;">Jumlah</th>
                <th style="width: 120px; text-align: right;">Harga Satuan</th>
                <th style="width: 130px; text-align: right;">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              ${tableRows}
            </tbody>
          </table>

          <div class="summary-container">
            <div class="summary-table">
              <div class="summary-row">
                <span>Subtotal Produk:</span>
                <span>${formatRupiah(invoice.subtotal)}</span>
              </div>
              ${invoice.discount ? `
              <div class="summary-row" style="color: #DC2626;">
                <span>Diskon Penjual:</span>
                <span>-${formatRupiah(invoice.discount)}</span>
              </div>` : ''}
              <div class="summary-row">
                <span>Biaya Pengiriman:</span>
                <span>${formatRupiah(invoice.shippingFee)}</span>
              </div>
              <div class="summary-row">
                <span>Biaya Layanan:</span>
                <span>${formatRupiah(invoice.additionalFee || 0)}</span>
              </div>
              <div class="total-row">
                <span>TOTAL AKHIR:</span>
                <span>${formatRupiah(invoice.totalAmount)}</span>
              </div>
            </div>
          </div>

          <div class="footer-box">
            <div style="font-weight: 600; color: #334155;">${invoice.thankYouNote || 'Terima kasih telah berbelanja di Petani Tech!'}</div>
            <div style="margin-top: 4px;">Dokumen ini merupakan bukti transaksi sah yang diterbitkan oleh sistem Petani Tech Seller Center.</div>
            <div style="margin-top: 2px; font-size: 10px;">ID Transaksi: ${invoice.id} &bull; Dicetak: ${new Date().toLocaleDateString('id-ID')}</div>
          </div>
        </body>
      </html>
    `;
  }

  // Thermal 58mm or 80mm
  const is58mm = paperSize === '58mm';
  const baseFontSize = is58mm ? '12px' : '13px';

  return `
    <!DOCTYPE html>
    <html lang="id">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
        <title>Struk Thermal - ${invoice.invoiceNumber}</title>
        <style>
          @page {
            size: auto;
            margin: 0;
          }
          @media print {
            html, body {
              width: 100% !important;
              max-width: 100% !important;
              margin: 0 !important;
              padding: 8px 12px !important;
              background: #FFFFFF !important;
              color: #000000 !important;
            }
          }
          * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body {
            font-family: "Courier New", Courier, "Lucida Console", Monaco, monospace;
            color: #000000;
            background-color: #FFFFFF;
            font-size: ${baseFontSize};
            line-height: 1.4;
            width: 100%;
            margin: 0 auto;
            padding: 10px 14px;
          }
          .text-center { text-align: center; }
          .text-right { text-align: right; }
          .bold { font-weight: 700; }
          .dashed {
            border-top: 1.5px dashed #000000;
            margin: 8px 0;
            height: 0;
          }
          .double {
            border-top: 2.5px solid #000000;
            margin: 8px 0;
            height: 0;
          }
          .header-store {
            text-align: center;
            margin-bottom: 6px;
          }
          .brand-title {
            font-size: ${is58mm ? '15px' : '17px'};
            font-weight: 800;
            letter-spacing: 1.2px;
          }
          .store-title {
            font-size: ${is58mm ? '13px' : '14px'};
            font-weight: 700;
            margin-top: 2px;
          }
          .store-info {
            font-size: ${is58mm ? '11px' : '11.5px'};
            margin-top: 2px;
            color: #000000;
          }
          .meta-line {
            display: flex;
            justify-content: space-between;
            font-size: ${is58mm ? '11.5px' : '12px'};
            margin-bottom: 3px;
          }
          .meta-label {
            color: #000000;
          }
          .meta-val {
            font-weight: 600;
            text-align: right;
          }
          .item-block {
            margin-bottom: 6px;
          }
          .item-name {
            font-size: ${is58mm ? '12px' : '13px'};
            font-weight: 700;
            word-break: break-word;
          }
          .item-row {
            display: flex;
            justify-content: space-between;
            font-size: ${is58mm ? '11.5px' : '12px'};
            margin-top: 2px;
          }
          .calc-row {
            display: flex;
            justify-content: space-between;
            font-size: ${is58mm ? '11.5px' : '12.5px'};
            margin-bottom: 3px;
          }
          .grand-total-row {
            display: flex;
            justify-content: space-between;
            font-size: ${is58mm ? '14px' : '16px'};
            font-weight: 800;
            margin: 6px 0;
          }
          .status-banner {
            text-align: center;
            font-size: ${is58mm ? '13px' : '14px'};
            font-weight: 800;
            letter-spacing: 2.5px;
            margin: 6px 0;
          }
          .footer-receipt {
            text-align: center;
            font-size: ${is58mm ? '10px' : '11px'};
            line-height: 1.35;
            margin-top: 8px;
          }
        </style>
      </head>
      <body>
        <!-- 1. Logo & Nama Toko -->
        <div class="header-store">
          <div class="brand-title">PETANI TECH</div>
          <div class="store-title">${invoice.seller.storeName.toUpperCase()}</div>
          <div class="store-info">${invoice.seller.storeAddress}</div>
          ${invoice.seller.storePhone ? `<div class="store-info">Telp: ${invoice.seller.storePhone}</div>` : ''}
        </div>

        <div class="dashed"></div>

        <!-- 2. Nomor Nota dan Tanggal -->
        <div class="meta-line">
          <span class="meta-label">No. Nota</span>
          <span class="meta-val">${invoice.invoiceNumber}</span>
        </div>
        <div class="meta-line">
          <span class="meta-label">No. Pesanan</span>
          <span class="meta-val">${invoice.orderNumber}</span>
        </div>
        <div class="meta-line">
          <span class="meta-label">Tanggal</span>
          <span class="meta-val">${formatDate(invoice.transactionDate)}</span>
        </div>
        <div class="meta-line">
          <span class="meta-label">Kasir / Toko</span>
          <span class="meta-val">${invoice.seller.sellerName || 'Petani Tech Seller'}</span>
        </div>

        <!-- 3. Informasi Pembeli -->
        <div class="meta-line">
          <span class="meta-label">Pelanggan</span>
          <span class="meta-val">${invoice.buyer.buyerName}</span>
        </div>
        ${invoice.buyer.buyerPhone ? `
        <div class="meta-line">
          <span class="meta-label">Telp Pembeli</span>
          <span class="meta-val">${invoice.buyer.buyerPhone}</span>
        </div>` : ''}

        <div class="dashed"></div>

        <!-- 4. Daftar Barang -->
        ${itemsHtml}

        <div class="dashed"></div>

        <!-- 5. Subtotal dan Rincian Biaya -->
        <div class="calc-row">
          <span>Subtotal Produk</span>
          <span>${formatRupiah(invoice.subtotal)}</span>
        </div>
        ${invoice.discount ? `
        <div class="calc-row">
          <span>Diskon Penjual</span>
          <span>-${formatRupiah(invoice.discount)}</span>
        </div>` : ''}
        <div class="calc-row">
          <span>Biaya Pengiriman</span>
          <span>${formatRupiah(invoice.shippingFee)}</span>
        </div>
        <div class="calc-row">
          <span>Biaya Layanan</span>
          <span>${formatRupiah(invoice.additionalFee || 0)}</span>
        </div>

        <div class="double"></div>

        <!-- 6. Total Pembayaran -->
        <div class="grand-total-row">
          <span>TOTAL AKHIR</span>
          <span>${formatRupiah(invoice.totalAmount)}</span>
        </div>

        <div class="double"></div>

        <!-- 7. Status Pembayaran -->
        <div class="status-banner">*** LUNAS ***</div>
        <div class="meta-line text-center" style="justify-content: center; font-size: ${is58mm ? '8.5px' : '9.5px'};">
          <span>Metode: ${invoice.paymentMethod}</span>
        </div>
        ${invoice.courier ? `
        <div class="meta-line text-center" style="justify-content: center; font-size: ${is58mm ? '8px' : '9px'};">
          <span>Kurir: ${invoice.courier}${invoice.trackingNumber ? ' (' + invoice.trackingNumber + ')' : ''}</span>
        </div>` : ''}

        <div class="dashed"></div>

        <!-- 8. Ucapan Terima Kasih -->
        <div class="footer-receipt">
          <div class="bold">${invoice.thankYouNote || 'Terima kasih atas pembelian Anda di Petani Tech!'}</div>
          <div style="margin-top: 3px;">Simpan nota ini sebagai bukti transaksi sah.</div>
          <div style="margin-top: 3px; font-size: 7.5px;">ID: ${invoice.id} &bull; ${new Date().toLocaleDateString('id-ID')}</div>
        </div>
      </body>
    </html>
  `;
}

/**
 * Prints invoice based on paper size (58mm, 80mm, or a4)
 * Supports both Web (iframe print) and Native Mobile (expo-print printAsync).
 */
export async function printInvoiceHTML(
  invoice: Invoice,
  paperSize: InvoicePaperSize = '80mm'
): Promise<boolean> {
  try {
    const htmlContent = buildInvoiceHTML(invoice, paperSize);

    if (Platform.OS === 'web') {
      if (typeof window === 'undefined' || typeof document === 'undefined') {
        return false;
      }

      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      document.body.appendChild(iframe);

      const doc = iframe.contentWindow?.document || iframe.contentDocument;
      if (!doc) return false;

      doc.open();
      doc.write(htmlContent);
      doc.close();

      iframe.onload = () => {
        setTimeout(() => {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
          setTimeout(() => {
            document.body.removeChild(iframe);
          }, 3000);
        }, 500);
      };

      return true;
    }

    // Native Mobile (Android / iOS / Expo Go)
    // When printing to thermal printers or saving PDF via Android Print Spooler,
    // passing narrow width without explicit height forces Android to scale to a standard sheet.
    // Instead, for thermal printing we let the responsive HTML fill the printable width
    // or provide exact thermal dimensions.
    if (paperSize === 'a4') {
      await Print.printAsync({
        html: htmlContent,
        width: 595,
        height: 842,
      });
    } else {
      await Print.printAsync({
        html: htmlContent,
      });
    }
    return true;
  } catch (err) {
    console.error('Failed to print invoice HTML:', err);
    return false;
  }
}
