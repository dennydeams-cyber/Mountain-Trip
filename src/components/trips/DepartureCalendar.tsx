import { useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  getTodayJakartaISO,
  isBookingDeadlinePassed,
} from '../../services/departureService';
import { TripDeparture } from '../../types';
import {
  formatDateID,
  formatDateRangeID,
  formatDateTimeID,
  formatRupiah,
} from '../../utils/formatters';

interface DepartureCalendarProps {
  departures: TripDeparture[];
  selectedDepartureId: string;
  onSelectDeparture: (departureId: string) => void;
}

const MONTH_NAMES_ID = [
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

const WEEKDAYS_ID = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function getInitialMonthDate(
  departures: TripDeparture[],
  selectedDepartureId: string
): { year: number; month: number } {
  const selected = departures.find((d) => d.id === selectedDepartureId);
  const reference = selected ?? departures[0];
  if (reference && /^\d{4}-\d{2}-\d{2}$/.test(reference.startDate)) {
    const [y, m] = reference.startDate.split('-').map(Number);
    return { year: y, month: m - 1 };
  }
  const [y, m] = getTodayJakartaISO().split('-').map(Number);
  return { year: y, month: m - 1 };
}

export function isDepartureBookable(
  dep: TripDeparture,
  todayISO: string = getTodayJakartaISO(),
  nowMs: number = Date.now()
): boolean {
  if (dep.status !== 'scheduled') return false;
  if (dep.availableSlots !== null && dep.availableSlots <= 0) return false;
  if (dep.startDate < todayISO) return false;
  if (isBookingDeadlinePassed(dep.bookingDeadline, nowMs)) return false;
  return true;
}

export function getDepartureStatusInfo(
  dep: TripDeparture,
  todayISO: string = getTodayJakartaISO(),
  nowMs: number = Date.now()
): { label: string; isBookable: boolean } {
  if (dep.status === 'cancelled') {
    return { label: 'Dibatalkan', isBookable: false };
  }
  if (dep.status === 'completed') {
    return { label: 'Selesai', isBookable: false };
  }
  if (dep.availableSlots !== null && dep.availableSlots <= 0) {
    return { label: 'Penuh', isBookable: false };
  }
  if (dep.startDate < todayISO) {
    return { label: 'Tanggal Terlewat', isBookable: false };
  }
  if (isBookingDeadlinePassed(dep.bookingDeadline, nowMs)) {
    return { label: 'Melewati Batas Booking', isBookable: false };
  }
  return { label: 'Tersedia', isBookable: true };
}

type DateCellState =
  | 'none'
  | 'available'
  | 'full'
  | 'expired'
  | 'completed'
  | 'cancelled';

export function DepartureCalendar({
  departures,
  selectedDepartureId,
  onSelectDeparture,
}: DepartureCalendarProps) {
  const todayISO = useMemo(() => getTodayJakartaISO(), []);
  const nowMs = useMemo(() => Date.now(), []);
  const initialMonth = useMemo(
    () => getInitialMonthDate(departures, selectedDepartureId),
    [departures, selectedDepartureId]
  );

  const [viewYear, setViewYear] = useState(initialMonth.year);
  const [viewMonth, setViewMonth] = useState(initialMonth.month);

  const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;

  const departuresInMonth = useMemo(
    () => departures.filter((dep) => dep.startDate.startsWith(monthPrefix)),
    [departures, monthPrefix]
  );

  const departuresByDate = useMemo(() => {
    const map = new Map<string, TripDeparture[]>();
    for (const dep of departuresInMonth) {
      const list = map.get(dep.startDate) ?? [];
      list.push(dep);
      map.set(dep.startDate, list);
    }
    return map;
  }, [departuresInMonth]);

  const selectedDeparture =
    departures.find((d) => d.id === selectedDepartureId) ?? null;
  const selectedDate = selectedDeparture?.startDate ?? '';

  const schedulesOnSelectedDate = useMemo(() => {
    if (!selectedDate) return [];
    return departures.filter((d) => d.startDate === selectedDate);
  }, [departures, selectedDate]);

  const nearestAvailableDeparture = useMemo(
    () =>
      departures.find((d) => isDepartureBookable(d, todayISO, nowMs)) ??
      departures.find((d) => d.status === 'scheduled') ??
      departures[0],
    [departures, todayISO, nowMs]
  );

  function goToPrevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function goToNextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function jumpToNearestDeparture() {
    if (!nearestAvailableDeparture) return;
    const [y, m] = nearestAvailableDeparture.startDate.split('-').map(Number);
    setViewYear(y);
    setViewMonth(m - 1);
    if (isDepartureBookable(nearestAvailableDeparture, todayISO, nowMs)) {
      onSelectDeparture(nearestAvailableDeparture.id);
    }
  }

  // Build Monday-start calendar matrix
  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
  const leadingEmptyDays = firstDayOfMonth === 0 ? 6 : firstDayOfMonth - 1;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const calendarCells: Array<{ day: number | null; dateISO: string }> = [];
  for (let i = 0; i < leadingEmptyDays; i++) {
    calendarCells.push({ day: null, dateISO: `empty-${i}` });
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const dateISO = `${monthPrefix}-${String(day).padStart(2, '0')}`;
    calendarCells.push({ day, dateISO });
  }

  function getDateState(dateISO: string): DateCellState {
    const list = departuresByDate.get(dateISO);
    if (!list || list.length === 0) return 'none';
    if (list.some((d) => isDepartureBookable(d, todayISO, nowMs))) return 'available';
    if (
      list.some(
        (d) =>
          d.status === 'scheduled' &&
          d.availableSlots !== null &&
          d.availableSlots <= 0
      )
    ) {
      return 'full';
    }
    if (
      list.some(
        (d) =>
          d.status === 'scheduled' &&
          (d.startDate < todayISO ||
            isBookingDeadlinePassed(d.bookingDeadline, nowMs))
      )
    ) {
      return 'expired';
    }
    if (list.some((d) => d.status === 'completed')) return 'completed';
    return 'cancelled';
  }

  function handleSelectDate(dateISO: string) {
    const list = departuresByDate.get(dateISO) ?? [];
    const firstBookable = list.find((d) =>
      isDepartureBookable(d, todayISO, nowMs)
    );
    if (firstBookable) {
      onSelectDeparture(firstBookable.id);
    }
  }

  return (
    <div className="rounded-xl border border-[#172C28]/15 bg-[#FAF9F5] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#172C28]/10 pb-4">
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight text-[#172C28]">
            Kalender Jadwal Keberangkatan
          </h2>
          <p className="mt-0.5 text-xs text-[#343C39]">
            Pilih tanggal keberangkatan yang tersedia untuk melihat kuota dan batas
            konfirmasi.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={goToPrevMonth}
            aria-label="Bulan sebelumnya"
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] text-[#172C28] transition-colors hover:border-[#172C28] cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[132px] text-center font-display text-sm font-bold text-[#172C28]">
            {MONTH_NAMES_ID[viewMonth]} {viewYear}
          </span>
          <button
            type="button"
            onClick={goToNextMonth}
            aria-label="Bulan berikutnya"
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#172C28]/15 bg-[#F5F3ED] text-[#172C28] transition-colors hover:border-[#172C28] cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="mt-4">
        <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium text-[#343C39]">
          {WEEKDAYS_ID.map((dayName) => (
            <div key={dayName} className="py-1.5">
              {dayName}
            </div>
          ))}
        </div>

        <div className="mt-1 grid grid-cols-7 gap-1.5">
          {calendarCells.map((cell) => {
            if (cell.day === null) {
              return <div key={cell.dateISO} className="min-h-[48px]" />;
            }

            const state = getDateState(cell.dateISO);
            const isSelected = selectedDate === cell.dateISO && state === 'available';
            const isSelectable = state === 'available';

            let buttonStyle =
              'border-transparent bg-transparent text-[#343C39]/45 cursor-not-allowed';
            let statusSubtext = '';

            if (isSelected) {
              buttonStyle =
                'border-[#172C28] bg-[#172C28] text-[#F5F3ED] ring-2 ring-[#D9A86C] cursor-pointer';
              statusSubtext = 'Dipilih';
            } else if (state === 'available') {
              buttonStyle =
                'border-[#172C28]/35 bg-[#F5F3ED] text-[#172C28] hover:border-[#172C28] hover:bg-[#D9A86C]/20 cursor-pointer';
              statusSubtext = 'Tersedia';
            } else if (state === 'full') {
              buttonStyle =
                'border-[#D9A86C]/45 bg-[#FAF9F5] text-[#343C39]/65 cursor-not-allowed';
              statusSubtext = 'Penuh';
            } else if (state === 'expired') {
              buttonStyle =
                'border-[#172C28]/10 bg-[#F5F3ED]/60 text-[#343C39]/45 line-through cursor-not-allowed';
              statusSubtext = 'Lewat';
            } else if (state === 'completed') {
              buttonStyle =
                'border-[#172C28]/15 bg-[#F5F3ED]/75 text-[#343C39]/65 cursor-not-allowed';
              statusSubtext = 'Selesai';
            } else if (state === 'cancelled') {
              buttonStyle =
                'border-red-900/15 bg-red-50/40 text-red-900/55 line-through cursor-not-allowed';
              statusSubtext = 'Batal';
            }

            return (
              <button
                key={cell.dateISO}
                type="button"
                disabled={!isSelectable}
                onClick={() => handleSelectDate(cell.dateISO)}
                aria-label={`${cell.day} ${MONTH_NAMES_ID[viewMonth]} ${viewYear}${
                  statusSubtext ? ` - ${statusSubtext}` : ' - Tidak ada jadwal'
                }`}
                aria-pressed={isSelected}
                className={`flex min-h-[52px] flex-col items-center justify-center rounded-lg border px-1 py-1.5 transition-colors ${buttonStyle}`}
              >
                <span className="font-display text-sm font-bold tabular-nums leading-none">
                  {cell.day}
                </span>
                {statusSubtext && (
                  <span
                    className={`mt-1 text-[10px] font-medium leading-none ${
                      isSelected
                        ? 'text-[#D9A86C]'
                        : state === 'available'
                          ? 'text-[#172C28]'
                          : 'text-[#343C39]/75'
                    }`}
                  >
                    {statusSubtext}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#172C28]/10 pt-3 text-xs text-[#343C39]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-[#172C28]/45 bg-[#F5F3ED]" />
            Tersedia
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#172C28] ring-1 ring-[#D9A86C]" />
            Dipilih
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-[#172C28]/15 bg-[#F5F3ED]/75" />
            Lewat Batas / Selesai
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-red-900/20 bg-red-50/60" />
            Dibatalkan
          </span>
        </div>
      </div>

      {/* Empty month state */}
      {departuresInMonth.length === 0 && (
        <div className="mt-5 rounded-lg border border-[#172C28]/12 bg-[#F5F3ED] p-4 text-center">
          <Calendar
            className="mx-auto h-5 w-5 text-[#343C39]"
            aria-hidden="true"
          />
          <p className="mt-2 text-sm font-semibold text-[#172C28]">
            Belum ada jadwal keberangkatan pada bulan {MONTH_NAMES_ID[viewMonth]}{' '}
            {viewYear}
          </p>
          <p className="mt-1 text-xs text-[#343C39]">
            Coba periksa bulan lain atau gunakan jadwal terdekat yang masih membuka kuota.
          </p>
          {nearestAvailableDeparture && (
            <button
              type="button"
              onClick={jumpToNearestDeparture}
              className="mt-3 inline-flex h-9 items-center rounded-lg bg-[#172C28] px-4 text-xs font-semibold text-[#F5F3ED] hover:bg-[#223E39] cursor-pointer"
            >
              Lompat ke {formatDateID(nearestAvailableDeparture.startDate)}
            </button>
          )}
        </div>
      )}

      {/* Selected Date Schedules & Detail Card */}
      {selectedDeparture && (
        <div className="mt-5 space-y-4 border-t border-[#172C28]/12 pt-5">
          {schedulesOnSelectedDate.length > 1 && (
            <div>
              <p className="text-xs font-semibold text-[#172C28]">
                Tersedia {schedulesOnSelectedDate.length} pilihan jadwal pada{' '}
                {formatDateID(selectedDate)}:
              </p>
              <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {schedulesOnSelectedDate.map((dep) => {
                  const statusInfo = getDepartureStatusInfo(dep, todayISO, nowMs);
                  const isCurrent = dep.id === selectedDeparture.id;
                  return (
                    <button
                      key={dep.id}
                      type="button"
                      disabled={!statusInfo.isBookable}
                      onClick={() => onSelectDeparture(dep.id)}
                      className={`rounded-lg border p-3 text-left transition-colors ${
                        isCurrent
                          ? 'border-[#172C28] bg-[#172C28] text-[#F5F3ED] cursor-pointer'
                          : statusInfo.isBookable
                            ? 'border-[#172C28]/20 bg-[#F5F3ED] text-[#172C28] hover:border-[#172C28] cursor-pointer'
                            : 'border-[#172C28]/10 bg-[#F5F3ED]/60 text-[#343C39]/60 cursor-not-allowed'
                      }`}
                    >
                      <p className="font-display text-xs font-bold">
                        {dep.scheduleLabel ?? `Jadwal ${dep.id}`}
                      </p>
                      <p
                        className={`mt-1 text-xs tabular-nums ${
                          isCurrent ? 'text-[#D9A86C]' : 'text-[#343C39]'
                        }`}
                      >
                        {formatRupiah(dep.pricePerPerson)} ·{' '}
                        {dep.availableSlots !== null
                          ? `${dep.availableSlots} slot tersisa`
                          : `Maks ${dep.maxParticipants} peserta`}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Selected Departure Metadata Grid */}
          {(() => {
            const statusInfo = getDepartureStatusInfo(
              selectedDeparture,
              todayISO,
              nowMs
            );
            return (
              <div className="rounded-lg border border-[#172C28]/12 bg-[#F5F3ED] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#172C28]/10 pb-3">
                  <div>
                    <p className="text-[11px] text-[#343C39]">
                      Detail Jadwal Terpilih
                    </p>
                    <p className="font-display text-sm font-bold text-[#172C28]">
                      {selectedDeparture.scheduleLabel ??
                        formatDateRangeID(
                          selectedDeparture.startDate,
                          selectedDeparture.endDate
                        )}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#172C28]">
                    Status: {statusInfo.label}
                  </span>
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-xs sm:grid-cols-3">
                  <div>
                    <dt className="text-[#343C39]">Tanggal Mulai – Selesai</dt>
                    <dd className="mt-0.5 font-medium tabular-nums text-[#172C28]">
                      {formatDateRangeID(
                        selectedDeparture.startDate,
                        selectedDeparture.endDate
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#343C39]">Harga per Peserta</dt>
                    <dd className="mt-0.5 font-semibold tabular-nums text-[#172C28]">
                      {formatRupiah(selectedDeparture.pricePerPerson)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#343C39]">Kuota Maksimal</dt>
                    <dd className="mt-0.5 font-medium tabular-nums text-[#172C28]">
                      {selectedDeparture.maxParticipants} peserta
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#343C39]">Slot Tersisa</dt>
                    <dd className="mt-0.5 font-semibold tabular-nums text-[#172C28]">
                      {selectedDeparture.availableSlots !== null
                        ? `${selectedDeparture.availableSlots} slot`
                        : `Kuota maks ${selectedDeparture.maxParticipants} peserta`}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#343C39]">Booking Deadline</dt>
                    <dd className="mt-0.5 font-medium tabular-nums text-[#172C28]">
                      {formatDateTimeID(selectedDeparture.bookingDeadline)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#343C39]">ID Jadwal</dt>
                    <dd className="mt-0.5 font-medium tabular-nums text-[#343C39]">
                      {selectedDeparture.id}
                    </dd>
                  </div>
                </dl>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
