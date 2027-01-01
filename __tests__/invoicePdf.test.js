import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';
import {
  buildInvoiceFileName,
  buildInvoiceHtml,
  exportInvoicePdf,
} from '../src/utils/invoicePdf';
import { DEFAULT_BUSINESS_PROFILE } from '../src/utils/constants';

const SAMPLE_SALE = {
  id: 'sale-1',
  invoiceNumber: 'LUM-2026-0001',
  soldAt: '2026-12-29T07:00:00Z',
  customerName: 'Aarav Sharma',
  customerPhone: '+91 98765 00000',
  customerAddress: 'Civil Lines, Lakhimpur Kheri',
  customerGstin: '09ABCDE1234F1Z5',
  note: 'Installation on Friday',
  paymentMode: 'UPI',
  paymentStatus: 'Paid',
  subtotal: 21250,
  discountType: 'flat',
  discountValue: 1250,
  discountAmount: 1250,
  taxableAmount: 20000,
  gstEnabled: true,
  gstRate: 18,
  isInterstate: false,
  cgstAmount: 1800,
  sgstAmount: 1800,
  igstAmount: 0,
  grandTotal: 23600,
  totalCost: 12500,
  profit: 7500,
  status: 'completed',
  items: [
    {
      id: 'si-1',
      productName: 'Halo Linear LED Chandelier',
      sku: 'CHN-HL-3000',
      specs: '48W · 3000K · Brushed Brass',
      qty: 1,
      costPrice: 12500,
      soldPrice: 21250,
      lineTotal: 21250,
    },
  ],
};

describe('invoicePdf generator', () => {
  test('buildInvoiceFileName formats brand and invoice number cleanly', () => {
    expect(buildInvoiceFileName(SAMPLE_SALE, DEFAULT_BUSINESS_PROFILE)).toBe(
      'LUMINA-LUM-2026-0001.pdf'
    );
  });

  test('buildInvoiceHtml renders TAX INVOICE with CGST/SGST and zero cost/profit leakage', () => {
    const html = buildInvoiceHtml({
      sale: SAMPLE_SALE,
      currency: '₹',
      businessProfile: {
        ...DEFAULT_BUSINESS_PROFILE,
        gstin: '09LUMINA1234Z1',
      },
    });

    expect(html).toContain('TAX INVOICE');
    expect(html).toContain('LUMINA The Designer Light Store');
    expect(html).toContain('09LUMINA1234Z1');
    expect(html).toContain('Aarav Sharma');
    expect(html).toContain('CGST (9%)');
    expect(html).toContain('SGST (9%)');
    expect(html).toContain('₹23,600');

    // Never expose internal cost, profit, or markup
    expect(html).not.toContain('₹12,500');
    expect(html).not.toContain('₹7,500');
    expect(html).not.toMatch(/profit|cost|markup|70%/i);
  });

  test('buildInvoiceHtml renders CUSTOMER BILL without GST rows when GST is off', () => {
    const html = buildInvoiceHtml({
      sale: { ...SAMPLE_SALE, gstEnabled: false, grandTotal: 20000 },
      currency: '₹',
      businessProfile: DEFAULT_BUSINESS_PROFILE,
    });

    expect(html).toContain('CUSTOMER BILL');
    expect(html).not.toContain('CGST');
    expect(html).not.toContain('IGST');
  });

  test('exportInvoicePdf writes base64 PDF into scoped cache and shares it', async () => {
    const res = await exportInvoicePdf({
      sale: SAMPLE_SALE,
      currency: '₹',
      businessProfile: DEFAULT_BUSINESS_PROFILE,
    });

    expect(Print.printToFileAsync).toHaveBeenCalledWith(
      expect.objectContaining({ base64: true })
    );
    expect(FileSystem.__mockCreate).toHaveBeenCalledWith({
      intermediates: true,
      overwrite: true,
    });
    expect(Sharing.shareAsync).toHaveBeenCalledWith(
      'file:///scoped-cache/LUMINA-LUM-2026-0001.pdf',
      expect.objectContaining({
        mimeType: 'application/pdf',
        dialogTitle: 'Share Invoice PDF',
      })
    );
    expect(res).toEqual({ uri: 'file:///scoped-cache/LUMINA-LUM-2026-0001.pdf' });
  });

  test('buildInvoiceHtml prints pre-GST taxable line rate for GST-inclusive bills', () => {
    const inclusiveSale = {
      ...SAMPLE_SALE,
      subtotal: 1400,
      discountAmount: 0,
      taxableAmount: 1186.44,
      gstEnabled: true,
      gstRate: 18,
      gstInclusive: true,
      cgstAmount: 106.78,
      sgstAmount: 106.78,
      grandTotal: 1400,
      items: [
        {
          id: 'si-inc',
          productName: 'Warm Pendant',
          sku: 'PND-W-01',
          qty: 1,
          soldPrice: 1400,
          lineTotal: 1400,
        },
      ],
    };
    const html = buildInvoiceHtml({
      sale: inclusiveSale,
      currency: '₹',
      businessProfile: DEFAULT_BUSINESS_PROFILE,
    });
    expect(html).toContain('TAX INVOICE');
    expect(html).toContain('₹1,186.44');
    expect(html).toContain('₹106.78');
    expect(html).toContain('₹1,400');
  });
});
