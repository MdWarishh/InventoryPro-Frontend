import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
/** YYYY-MM-DD of a Date in the user's own (local, i.e. IST) calendar.
 *  Never use toISOString() for this: it converts to UTC first, so in India any
 *  time before 5:30 AM (and every "1st of the month, midnight") becomes the
 *  previous day. */
export const localYMD = (d: Date = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
