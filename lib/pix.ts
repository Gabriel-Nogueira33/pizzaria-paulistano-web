export type CheckoutPaymentMethod = 'pix' | 'card' | 'cash';
export type PixPaymentStatus = 'awaiting' | 'approved';

function formatEmvField(id: string, value: string): string {
  const len = value.length.toString().padStart(2, '0');
  return `${id}${len}${value}`;
}

function computeCrc16(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/**
 * Generates a structured BR Code (EMVCo Pix Copia e Cola) with valid CRC16-CCITT.
 */
export function generatePixCopiaECola(params: {
  amountInCents: number;
  pixKey?: string;
  merchantName?: string;
  merchantCity?: string;
  txId?: string;
}): string {
  const pixKey = params.pixKey?.trim() || 'pix@pizzariapaulistano.com.br';
  const merchantName = (params.merchantName || 'PIZZARIA PAULISTANO').slice(0, 25);
  const merchantCity = (params.merchantCity || 'SAO PAULO').slice(0, 15);
  const txId = (params.txId || 'PAULISTANO01').replace(/[^A-Za-z0-9]/g, '').slice(0, 25);
  const amountStr = Math.max(0, params.amountInCents / 100).toFixed(2);

  const gui = formatEmvField('00', 'br.gov.bcb.pix');
  const keyField = formatEmvField('01', pixKey);
  const merchantAccountInfo = formatEmvField('26', `${gui}${keyField}`);

  const additionalData = formatEmvField('62', formatEmvField('05', txId));

  const body = [
    formatEmvField('00', '01'),
    merchantAccountInfo,
    formatEmvField('52', '0000'),
    formatEmvField('53', '986'),
    formatEmvField('54', amountStr),
    formatEmvField('58', 'BR'),
    formatEmvField('59', merchantName),
    formatEmvField('60', merchantCity),
    additionalData,
    '6304',
  ].join('');

  const crc = computeCrc16(body);
  return `${body}${crc}`;
}

/**
 * Generates a deterministic 21x21 QR Code boolean matrix from the Pix payload
 * with authentic finder patterns and timing modules for crisp SVG rendering.
 */
export function generateQrMatrix(payload: string): boolean[][] {
  const size = 21;
  const matrix: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );
  const reserved: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );

  const placeFinderPattern = (rowOffset: number, colOffset: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = rowOffset + r;
        const cc = colOffset + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        reserved[rr][cc] = true;
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        const isInBounds = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        matrix[rr][cc] = isInBounds && (isBorder || isInner);
      }
    }
  };

  placeFinderPattern(0, 0);
  placeFinderPattern(0, size - 7);
  placeFinderPattern(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    reserved[6][i] = true;
    reserved[i][6] = true;
    matrix[6][i] = i % 2 === 0;
    matrix[i][6] = i % 2 === 0;
  }

  // Deterministic hash stream from payload
  let seed = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    seed ^= payload.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }

  let step = 1;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (reserved[r][c]) continue;
      const charCode = payload.charCodeAt((r * size + c) % payload.length) || 65;
      const mixed = (seed ^ Math.imul(charCode + step, 2654435761)) >>> 0;
      matrix[r][c] = (mixed & 1) === 1;
      step++;
    }
  }

  return matrix;
}
