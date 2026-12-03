export const WHATSAPP_CONTACT_NUMBER = '6281100008899';
export const WHATSAPP_DISPLAY_NUMBER = '+62 811-0000-8899';

export function buildWhatsAppUrl(
  message: string,
  phoneNumber: string = WHATSAPP_CONTACT_NUMBER
): string {
  return `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;
}
