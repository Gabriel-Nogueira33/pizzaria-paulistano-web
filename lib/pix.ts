export type CheckoutPaymentMethod = 'pix' | 'card' | 'cash';
export type PixPaymentStatus = 'awaiting' | 'approved';

import QRCode from 'qrcode';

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
 * Gera a matriz de módulos de um QR Code REAL a partir do payload BR Code.
 *
 * Usa o pacote `qrcode` (QRCode.create), que codifica o payload conforme o
 * padrão ISO/IEC 18004 — versão automática, correção de erro nível M e os
 * padrões de localização e temporização. Qualquer app de banco lê o código
 * e resolve o pagamento do Pix copia-e-cola.
 *
 * A versão anterior preenchia os módulos com um hash pseudoaleatório do
 * texto: o desenho parecia um QR Code, mas nenhum leitor conseguia
 * decodificá-lo. Ela foi removida.
 */
export function generateQrMatrix(payload: string): boolean[][] {
  try {
    const qr = QRCode.create(payload, { errorCorrectionLevel: 'M' });
    const moduleCount = qr.modules.size;
    const data = qr.modules.data;
    const matrix: boolean[][] = [];
    for (let row = 0; row < moduleCount; row++) {
      const rowData: boolean[] = [];
      for (let col = 0; col < moduleCount; col++) {
        rowData.push(Boolean(data[row * moduleCount + col]));
      }
      matrix.push(rowData);
    }
    return matrix;
  } catch (error) {
    console.warn('[pix] Não foi possível gerar o QR Code do payload Pix.', error);
    return [];
  }
}
