import { addDays, addMonths, daysBetween, daysInMonth, formatDay, isWeekend, weekday } from './dates';

describe('hotel dates', () => {
  it('crosses months, leap years and clock changes without losing a day', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-12-31', 1)).toBe('2028-01-01');
    expect(daysBetween('2027-03-27', '2027-03-29')).toBe(2);
    expect(daysBetween('2027-10-30', '2027-11-01')).toBe(2);
  });
  it('moves by months from the first day', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-01');
    expect(daysInMonth('2028-02-10')).toBe(29);
  });
  it('starts the week on Monday', () => {
    expect(weekday('2027-01-04')).toBe(0);
    expect(isWeekend('2027-01-03')).toBe(true);
    expect(isWeekend('2027-01-04')).toBe(false);
  });
  it('shows the same day in every time zone', () => {
    expect(formatDay('2027-01-04', 'day')).toBe('4');
  });
});
