import * as Sharing from 'expo-sharing';
import * as Print from 'expo-print';
import { __mockCreate, __mockWrite } from 'expo-file-system';
import { buildQuarterlyGstReport, getFyQuarter } from '../src/utils/gstReport';
import {
  buildGstFileName,
  buildGstReportHtml,
  exportGstCsvFile,
  exportGstReportPdf,
} from '../src/utils/gstReportPdf';

describe('gstReportPdf & CSV export', () => {
  const quarter = getFyQuarter(new Date(2027, 0, 15));
  const profile = {
    name: 'LUMINA The Designer Light Store',
    phone: '+91 8317036078',
    address: 'Ram Nagar Colony Lakhimpur Kheri',
    gstin: '09ABCDE1234F1Z5',
  };
  const report = buildQuarterlyGstReport({
    quarter,
    includeNonGstSales: true,
    sales: [],
    purchases: [],
  });

  test('builds readable filenames and HTML including GSTIN and quarter', () => {
    expect(buildGstFileName(quarter, 'GST-Summary', 'pdf', profile)).toBe(
      'LUMINA-Q4-FY26-27-GST-Summary.pdf'
    );
    const html = buildGstReportHtml({ report, currency: '₹', businessProfile: profile });
    expect(html).toContain('Q4 FY 2026-27');
    expect(html).toContain('09ABCDE1234F1Z5');
    expect(html).toContain('Output GST (Sales)');
    expect(html).toContain('Input GST (ITC)');
  });

  test('writes GST Summary PDF to Paths.cache and shares it', async () => {
    const res = await exportGstReportPdf({
      report,
      currency: '₹',
      businessProfile: profile,
    });
    expect(Print.printToFileAsync).toHaveBeenCalledWith(
      expect.objectContaining({ base64: true })
    );
    expect(__mockCreate).toHaveBeenCalled();
    expect(__mockWrite).toHaveBeenCalled();
    expect(Sharing.shareAsync).toHaveBeenCalledWith(
      expect.stringContaining('LUMINA-Q4-FY26-27-GST-Summary.pdf'),
      expect.objectContaining({ mimeType: 'application/pdf' })
    );
    expect(res.uri).toContain('.pdf');
  });

  test('writes CSV file to Paths.cache and shares it', async () => {
    await exportGstCsvFile({
      csvContent: 'A,B\n1,2',
      quarter,
      kind: 'Items',
      businessProfile: profile,
    });
    expect(Sharing.shareAsync).toHaveBeenCalledWith(
      expect.stringContaining('LUMINA-Q4-FY26-27-Items.csv'),
      expect.objectContaining({ mimeType: 'text/csv' })
    );
  });
});
