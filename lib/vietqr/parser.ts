// lib/vietqr/parser.ts

export const BANK_BINS: Record<string, string> = {
  '970422': 'MB BANK',
  '970436': 'Vietcombank',
  '970407': 'Techcombank',
  '970415': 'VietinBank',
  '970418': 'BIDV',
  '970405': 'Agribank',
  '970423': 'TPBank',
  '970403': 'Sacombank',
  '970416': 'ACB',
  '970432': 'VPBank',
  '970441': 'VIB',
  '970443': 'SHB',
  '970437': 'HDBank',
  '970448': 'OCB',
  '970425': 'ABBANK',
  '970428': 'Nam A Bank',
  '970429': 'SCB',
  '970440': 'SeABank',
  '970454': 'BV Bank',
  '970457': 'Woori Bank',
  '970458': 'Shinhan Bank',
  '546034': 'LPBank',
  '970449': 'LPBank',
  '970419': 'NCB',
  '970430': 'PG Bank',
  '970409': 'Bac A Bank',
  '970412': 'PVcomBank',
  '970438': 'DongA Bank',
  '970452': 'Kienlongbank',
  '970414': 'OceanBank',
  '970442': 'GPBank',
  '970439': 'BaoViet Bank',
  '970446': 'Co-op Bank',
  '970431': 'Eximbank',
  '970433': 'VietBank',
  '970455': 'IBK Hanoi',
  '970456': 'IBK HCM',
  '970462': 'CIMB',
  '970466': 'CAKE',
  '970467': 'UOB',
  '970468': 'Timo',
  '970421': 'VRB',
  '970424': 'Shinhan Bank',
  '970400': 'Saigon Bank',
  '970408': 'GPBank',
  '970410': 'Standard Chartered',
  '970426': 'MSB',
  '970427': 'VietABank',
  '970434': 'Indovina Bank',
  '970444': 'VTVBank',
  '970447': 'CB Bank',
};

export const sanitizeBankOwner = (str: string): string => {
  if (!str) return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toUpperCase();
};

export const sanitizeBankNumber = (str: string): string => {
  return str.replace(/\D/g, '');
};

export function cleanBankBrand(brand: string): string {
  const bUpper = brand.toUpperCase();
  for (const bin in BANK_BINS) {
    const name = BANK_BINS[bin];
    if (bUpper.includes(name.toUpperCase()) || name.toUpperCase().includes(bUpper)) {
      return name;
    }
  }
  return brand.toUpperCase();
}

export function parseEMVCo(text: string): Record<string, string> {
  const result: Record<string, string> = {};
  const bytes = new TextEncoder().encode(text);
  let index = 0;
  const decoder = new TextDecoder('utf-8');

  while (index < bytes.length) {
    if (index + 4 > bytes.length) break;
    const tag = decoder.decode(bytes.subarray(index, index + 2));
    const lenStr = decoder.decode(bytes.subarray(index + 2, index + 4));
    const len = parseInt(lenStr, 10);
    if (isNaN(len) || index + 4 + len > bytes.length) break;
    result[tag] = decoder.decode(bytes.subarray(index + 4, index + 4 + len));
    index += 4 + len;
  }
  return result;
}

export function parseQrTextRobust(qrText: string): {
  owner: string;
  number: string;
  brand: string;
} {
  let detectedOwner = '';
  let detectedNumber = '';
  let detectedBrand = '';

  if (qrText.startsWith('http://') || qrText.startsWith('https://')) {
    try {
      const url = new URL(qrText);
      const params = url.searchParams;
      const qOwner =
        params.get('accountName') ||
        params.get('accName') ||
        params.get('name') ||
        params.get('owner');
      const qNumber =
        params.get('acc') ||
        params.get('account') ||
        params.get('accountNo') ||
        params.get('number');
      const qBank = params.get('bank') || params.get('bankId') || params.get('code');

      if (qOwner) detectedOwner = decodeURIComponent(qOwner).toUpperCase();
      if (qNumber) detectedNumber = qNumber;
      if (qBank) detectedBrand = decodeURIComponent(qBank);

      if (url.hostname.includes('vietqr.io') && url.pathname.startsWith('/image/')) {
        const pathParts = url.pathname.replace('/image/', '').split('-');
        if (pathParts.length >= 2) {
          if (!detectedBrand) detectedBrand = pathParts[0];
          if (!detectedNumber) detectedNumber = pathParts[1];
        }
      }
    } catch (err) {
      console.warn('Lỗi phân tích URL QR:', err);
    }
  }

  if (!detectedNumber || !detectedOwner) {
    try {
      const emvData = parseEMVCo(qrText);
      if (emvData['59']) {
        detectedOwner = emvData['59'].toUpperCase();
      }
      if (emvData['38']) {
        const subData = parseEMVCo(emvData['38']);
        if (subData['01']) {
          const napasData = parseEMVCo(subData['01']);
          const bin = napasData['00'];
          const accNum = napasData['01'];
          if (accNum) detectedNumber = accNum;
          if (bin && BANK_BINS[bin]) detectedBrand = BANK_BINS[bin];
        }
      }
    } catch (err) {
      console.warn('Lỗi phân tích EMVCo:', err);
    }
  }

  if (detectedBrand) {
    detectedBrand = cleanBankBrand(detectedBrand);
  }

  return {
    owner: detectedOwner,
    number: detectedNumber,
    brand: detectedBrand,
  };
}
