// ISO tarih metnini sade Türkçe göreli zamana çevirir (ör. "2 sa önce").
export function formatRelativeTime(isoDate: string, nowMs = Date.now()): string {
  const time = new Date(isoDate).getTime();
  if (Number.isNaN(time)) return '';

  const diffSec = Math.max(0, Math.floor((nowMs - time) / 1000));
  if (diffSec < 60) return 'Az önce';

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} dk önce`;

  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} sa önce`;

  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay} gün önce`;

  const diffWeek = Math.floor(diffDay / 7);
  if (diffWeek < 5) return `${diffWeek} hf önce`;

  const diffMonth = Math.floor(diffDay / 30);
  return `${Math.max(1, diffMonth)} ay önce`;
}
