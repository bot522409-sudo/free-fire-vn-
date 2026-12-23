export interface BankOption {
  bin: string;
  shortName: string;
  name: string;
}

export const VIETNAM_BANKS: BankOption[] = [
  { bin: '970422', shortName: 'MBBank', name: 'Ngân hàng Quân Đội (MB)' },
  { bin: '970436', shortName: 'Vietcombank', name: 'Vietcombank (VCB)' },
  { bin: '970407', shortName: 'Techcombank', name: 'Techcombank (TCB)' },
  { bin: '970416', shortName: 'ACB', name: 'Ngân hàng Á Châu (ACB)' },
  { bin: '970418', shortName: 'BIDV', name: 'BIDV' },
  { bin: '970415', shortName: 'VietinBank', name: 'VietinBank' },
  { bin: '970432', shortName: 'VPBank', name: 'VPBank' },
  { bin: '970423', shortName: 'TPBank', name: 'TPBank' },
  { bin: '970405', shortName: 'Agribank', name: 'Agribank' },
  { bin: '970403', shortName: 'Sacombank', name: 'Sacombank' },
];

function tlv(id: string, value: string): string {
  const len = String(Buffer.byteLength(value, 'utf8')).padStart(2, '0');
  return `${id}${len}${value}`;
}

function crc16CcittFalse(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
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
 * Generates an EMVCo-compliant VietQR NAPAS 24/7 string scannable by Vietnamese bank apps.
 */
export function buildVietQrPayload(params: {
  bankBin: string;
  accountNumber: string;
  amountVnd: number;
  description: string;
}): string {
  const cleanBin = params.bankBin.replace(/[^0-9]/g, '');
  const cleanAcc = params.accountNumber.replace(/[^a-zA-Z0-9]/g, '');
  const cleanDesc = params.description.replace(/[^a-zA-Z0-9 ]/g, '').slice(0, 45);
  const cleanAmt = String(Math.max(1000, Math.round(params.amountVnd)));

  const beneficiary = tlv('00', cleanBin) + tlv('01', cleanAcc);
  const merchantAccountInfo =
    tlv('00', 'A000000727') +
    tlv('01', beneficiary) +
    tlv('02', 'QRIBFTTA');

  const additionalData = tlv('08', cleanDesc);

  const body =
    tlv('00', '01') + // Payload Format Indicator
    tlv('01', '12') + // Dynamic QR (with amount)
    tlv('38', merchantAccountInfo) +
    tlv('53', '704') + // VND currency code
    tlv('54', cleanAmt) +
    tlv('58', 'VN') +
    tlv('62', additionalData) +
    '6304';

  const crc = crc16CcittFalse(body);
  return `${body}${crc}`;
}
