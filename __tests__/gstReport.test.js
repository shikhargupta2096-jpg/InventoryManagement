import {
  buildGstCsvFiles,
  buildQuarterlyGstReport,
  calculatePurchaseTotals,
  formatPurchaseNumber,
  getFyQuarter,
  isInQuarter,
  parsePurchaseSequence,
  shiftQuarter,
} from '../src/utils/gstReport';

describe('gstReport helpers', () => {
  test('computes Indian Financial Year quarters cleanly across Mar 31 / Apr 1 boundary', () => {
    const q4 = getFyQuarter(new Date(2027, 0, 1)); // Jan 1, 2027
    expect(q4.quarter).toBe(4);
    expect(q4.fyStart).toBe(2026);
    expect(q4.label).toBe('Q4 FY 2026-27');
    expect(q4.shortLabel).toBe('Q4 FY26-27');

    const mar31 = new Date(2027, 2, 31, 23, 0, 0);
    const apr1 = new Date(2027, 3, 1, 0, 0, 0);
    expect(isInQuarter(mar31.toISOString(), q4)).toBe(true);
    expect(isInQuarter(apr1.toISOString(), q4)).toBe(false);

    const q1 = shiftQuarter(q4, 1);
    expect(q1.label).toBe('Q1 FY 2027-28');
    expect(isInQuarter(apr1.toISOString(), q1)).toBe(true);

    const q3 = shiftQuarter(q4, -1);
    expect(q3.label).toBe('Q3 FY 2026-27');
  });

  test('formats and parses sequential purchase numbers', () => {
    expect(formatPurchaseNumber(7, new Date(2027, 0, 5))).toBe('PUR-2027-0007');
    expect(parsePurchaseSequence('PUR-2027-0042', 2027)).toBe(42);
    expect(parsePurchaseSequence('PUR-2026-0042', 2027)).toBe(0);
  });

  test('calculates purchase totals with discount and IGST / CGST+SGST', () => {
    const res = calculatePurchaseTotals({
      items: [{ productId: 'p1', qty: 2, unitCost: 1000 }],
      discountType: 'flat',
      discountValue: 200,
      gstEnabled: true,
      gstRate: 18,
      isInterstate: false,
    });
    expect(res.subtotal).toBe(2000);
    expect(res.taxableAmount).toBe(1800);
    expect(res.cgstAmount).toBe(162);
    expect(res.sgstAmount).toBe(162);
    expect(res.igstAmount).toBe(0);
    expect(res.grandTotal).toBe(2124);

    // Inclusive purchase keeps entered unitCost (1180) while back-calculating ITC
    const inc = calculatePurchaseTotals({
      items: [{ productId: 'p1', qty: 1, unitCost: 1180 }],
      gstEnabled: true,
      gstRate: 18,
      gstInclusive: true,
      isInterstate: false,
    });
    expect(inc.grandTotal).toBe(1180);
    expect(inc.taxableAmount).toBe(1000);
    expect(inc.gstAmount).toBe(180);
    expect(inc.items[0].unitCost).toBe(1180);
  });

  test('reconciles B2B/B2C Output GST, Non-GST toggle, Input ITC, and item-wise summary', () => {
    const q4 = getFyQuarter(new Date(2027, 0, 15));
    const sales = [
      {
        id: 's1',
        invoiceNumber: 'LUM-2027-0001',
        soldAt: '2027-01-10T10:00:00.000Z',
        customerName: 'Studio A',
        customerGstin: '09AABCU9603R1ZM',
        paymentMode: 'Bank',
        paymentStatus: 'Paid',
        status: 'completed',
        gstEnabled: true,
        gstRate: 18,
        taxableAmount: 1000,
        cgstAmount: 90,
        sgstAmount: 90,
        igstAmount: 0,
        grandTotal: 1180,
        items: [
          { productId: 'p1', productName: 'Halo Chandelier', sku: 'CHN-HL', category: 'Chandelier', qty: 2, soldPrice: 500, lineTotal: 1000 },
        ],
      },
      {
        id: 's2',
        invoiceNumber: 'LUM-2027-0002',
        soldAt: '2027-01-12T10:00:00.000Z',
        customerName: 'Walk-in',
        customerGstin: '',
        paymentMode: 'UPI',
        paymentStatus: 'Paid',
        status: 'completed',
        gstEnabled: false,
        gstRate: 0,
        taxableAmount: 500,
        cgstAmount: 0,
        sgstAmount: 0,
        igstAmount: 0,
        grandTotal: 500,
        items: [
          { productId: 'p1', productName: 'Halo Chandelier', sku: 'CHN-HL', category: 'Chandelier', qty: 1, soldPrice: 500, lineTotal: 500 },
        ],
      },
      {
        id: 's-void',
        soldAt: '2027-01-13T10:00:00.000Z',
        status: 'voided',
        gstEnabled: true,
        taxableAmount: 9999,
        cgstAmount: 900,
        sgstAmount: 900,
        igstAmount: 0,
        grandTotal: 11799,
        items: [{ productId: 'p1', productName: 'Halo Chandelier', sku: 'CHN-HL', qty: 9, soldPrice: 1111, lineTotal: 9999 }],
      },
    ];

    const purchases = [
      {
        id: 'pur1',
        purchaseNumber: 'PUR-2027-0001',
        supplierBillNumber: 'S-101',
        purchasedAt: '2027-01-05T10:00:00.000Z',
        supplierName: 'Lumen Depot',
        supplierGstin: '09XYZ1234',
        paymentMode: 'Bank',
        paymentStatus: 'Paid',
        status: 'completed',
        gstEnabled: true,
        gstRate: 18,
        taxableAmount: 600,
        cgstAmount: 54,
        sgstAmount: 54,
        igstAmount: 0,
        grandTotal: 708,
        items: [
          { productId: 'p1', productName: 'Halo Chandelier', sku: 'CHN-HL', category: 'Chandelier', qty: 3, unitCost: 200, lineTotal: 600 },
        ],
      },
    ];

    const gstOnly = buildQuarterlyGstReport({
      sales,
      purchases,
      quarter: q4,
      includeNonGstSales: false,
    });
    expect(gstOnly.gstSales.totalGst).toBe(180);
    expect(gstOnly.b2bSales.count).toBe(1);
    expect(gstOnly.b2cSales.count).toBe(0);
    expect(gstOnly.nonGstSales.count).toBe(1);
    expect(gstOnly.purchaseTax.totalGst).toBe(108);
    expect(gstOnly.netGstPayable).toBe(72);
    expect(gstOnly.displayedUnitsSold).toBe(2);
    expect(gstOnly.totalUnitsPurchased).toBe(3);
    expect(gstOnly.itemSummary[0]).toMatchObject({
      sku: 'CHN-HL',
      soldQty: 2,
      purchasedQty: 3,
      outputGst: 180,
      inputGst: 108,
    });

    const withNonGst = buildQuarterlyGstReport({
      sales,
      purchases,
      quarter: q4,
      includeNonGstSales: true,
    });
    expect(withNonGst.displayedUnitsSold).toBe(3);
    expect(withNonGst.displayedTurnover).toBe(1500);
    expect(withNonGst.netGstPayable).toBe(72); // Tax payable stays GST-only!

    const csvs = buildGstCsvFiles(withNonGst);
    expect(csvs.itemSummaryCsv).toContain('CHN-HL');
    expect(csvs.salesRegisterCsv).toContain('LUM-2027-0001');
    expect(csvs.salesRegisterCsv).toContain('Non-GST');
    expect(csvs.purchaseRegisterCsv).toContain('PUR-2027-0001');
  });

  test('computes excess ITC credit, excludes voided purchases, and splits inter-state IGST', () => {
    const q4 = getFyQuarter(new Date(2027, 0, 15));
    const sales = [
      {
        id: 's-b2c',
        invoiceNumber: 'LUM-2027-0010',
        soldAt: '2027-01-18T10:00:00.000Z',
        customerName: 'Retail "A, B"',
        customerGstin: '',
        paymentMode: 'Card',
        paymentStatus: 'Paid',
        status: 'completed',
        gstEnabled: true,
        gstRate: 18,
        taxableAmount: 1000,
        cgstAmount: 0,
        sgstAmount: 0,
        igstAmount: 180,
        grandTotal: 1180,
        items: [
          { productId: 'p1', productName: 'Track Spot', sku: 'TRK-01', category: 'Fixture', qty: 1, soldPrice: 500, lineTotal: 500 },
          { productId: 'p2', productName: 'LED Strip', sku: 'STR-01', category: 'LED Strip', qty: 1, soldPrice: 500, lineTotal: 500 },
        ],
      },
    ];
    const purchases = [
      {
        id: 'pur-big',
        purchaseNumber: 'PUR-2027-0010',
        supplierBillNumber: 'SUP-99',
        purchasedAt: '2027-01-09T10:00:00.000Z',
        supplierName: 'LightCorp, India',
        supplierGstin: '27AABCU9603R1ZM',
        paymentMode: 'Bank',
        paymentStatus: 'Paid',
        status: 'completed',
        gstEnabled: true,
        gstRate: 18,
        taxableAmount: 2000,
        cgstAmount: 0,
        sgstAmount: 0,
        igstAmount: 360,
        grandTotal: 2360,
        items: [
          { productId: 'p1', productName: 'Track Spot', sku: 'TRK-01', category: 'Fixture', qty: 4, unitCost: 500, lineTotal: 2000 },
        ],
      },
      {
        id: 'pur-void',
        purchasedAt: '2027-01-11T10:00:00.000Z',
        status: 'voided',
        gstEnabled: true,
        gstRate: 18,
        taxableAmount: 5000,
        cgstAmount: 450,
        sgstAmount: 450,
        igstAmount: 0,
        grandTotal: 5900,
        items: [],
      },
    ];

    const report = buildQuarterlyGstReport({
      sales,
      purchases,
      quarter: q4,
      includeNonGstSales: false,
    });
    expect(report.b2cSales.count).toBe(1);
    expect(report.b2bSales.count).toBe(0);
    expect(report.purchaseTax.count).toBe(1); // voided purchase excluded
    expect(report.netIgst).toBe(-180);
    expect(report.netGstPayable).toBe(-180); // Excess ITC credit!
    // Multi-line GST allocated evenly across 2 equal lines (90 + 90 = 180)
    const trk = report.itemSummary.find((i) => i.sku === 'TRK-01');
    const str = report.itemSummary.find((i) => i.sku === 'STR-01');
    expect(trk.outputGst).toBe(90);
    expect(str.outputGst).toBe(90);
    expect(trk.inputGst).toBe(360);

    // CSV quotes commas and escapes embedded quotes properly
    const csvs = buildGstCsvFiles(report);
    expect(csvs.salesRegisterCsv).toContain('"Retail ""A, B"""');
    expect(csvs.purchaseRegisterCsv).toContain('"LightCorp, India"');
  });

  test('proportional allocation reconciles post-discount totals down to exact paisa', () => {
    const q4 = getFyQuarter(new Date(2027, 0, 15));
    const sales = [
      {
        id: 's-round',
        soldAt: '2027-01-20T10:00:00.000Z',
        status: 'completed',
        gstEnabled: true,
        gstRate: 18,
        taxableAmount: 100,
        cgstAmount: 9,
        sgstAmount: 9,
        igstAmount: 0,
        grandTotal: 118,
        items: [
          { productId: 'a', productName: 'Item A', sku: 'A', qty: 1, soldPrice: 1, lineTotal: 1 },
          { productId: 'b', productName: 'Item B', sku: 'B', qty: 1, soldPrice: 1, lineTotal: 1 },
          { productId: 'c', productName: 'Item C', sku: 'C', qty: 1, soldPrice: 1, lineTotal: 1 },
        ],
      },
    ];
    const report = buildQuarterlyGstReport({ sales, purchases: [], quarter: q4 });
    const sumTaxable = report.itemSummary.reduce((s, i) => s + i.salesTaxable, 0);
    const sumGst = report.itemSummary.reduce((s, i) => s + i.outputGst, 0);
    expect(Math.round(sumTaxable * 100)).toBe(10000);
    expect(Math.round(sumGst * 100)).toBe(1800);
  });
});
