const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDateID(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = parts[0];
  const monthIndex = Number(parts[1]) - 1;
  const day = parts[2];
  const monthName = INDONESIAN_MONTHS[monthIndex];
  if (!monthName) return isoDate;
  return `${day} ${monthName} ${year}`;
}

export function formatDateRangeID(startDate: string, endDate: string): string {
  const startParts = startDate.split('-');
  const endParts = endDate.split('-');
  if (startParts.length !== 3 || endParts.length !== 3) {
    return `${startDate} – ${endDate}`;
  }

  const [startYear, startMonth, startDay] = startParts;
  const [endYear, endMonth, endDay] = endParts;
  const endMonthName = INDONESIAN_MONTHS[Number(endMonth) - 1] ?? endMonth;

  if (startYear === endYear && startMonth === endMonth) {
    return `${startDay} – ${endDay} ${endMonthName} ${endYear}`;
  }

  return `${formatDateID(startDate)} – ${formatDateID(endDate)}`;
}

export function formatJoinedDateID(timestamp: string): string {
  if (!timestamp) return '-';
  const parsed = new Date(timestamp);
  if (Number.isNaN(parsed.getTime())) {
    return timestamp;
  }
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function formatDateTimeID(
  timestamp: string | null | undefined,
  emptyLabel = 'Tidak dibatasi'
): string {
  if (!timestamp) return emptyLabel;
  const trimmed = timestamp.trim();
  if (!trimmed) return emptyLabel;

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return formatDateID(trimmed);
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return trimmed;
  }

  const datePart = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(parsed);
  const timePart = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(parsed);

  return `${datePart}, ${timePart} WIB`;
}

