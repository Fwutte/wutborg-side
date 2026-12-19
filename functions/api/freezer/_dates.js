import { isDate } from '../_helpers.js';

export function freezerDates(body) {
  const {frozen_on = null, shelf_months = null} = body;
  if (frozen_on !== null) {
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Copenhagen' }).format(new Date());
    if (!isDate(frozen_on) || frozen_on > today) return null;
  }
  if (shelf_months !== null && (!Number.isInteger(shelf_months) || shelf_months < 1 || shelf_months > 120)) return null;
  return { frozen_on, shelf_months };
}
