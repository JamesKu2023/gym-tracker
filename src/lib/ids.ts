export function uid(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8)
  return `${prefix}-${Date.now().toString(36)}-${rand}`
}

export function todayIsoDate(now = new Date()): string {
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function formatDisplayDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-')
  if (!year || !month || !day) return isoDate
  return `${Number(month)}月${Number(day)}日`
}

export function weekdayLabel(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00`)
  return ['日', '一', '二', '三', '四', '五', '六'][date.getDay()] ?? ''
}
