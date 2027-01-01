import { TestBed } from '@angular/core/testing';
import { RangeCalendar } from './range-calendar';

describe('RangeCalendar', () => {
  function open(from: string | null = null, to: string | null = null) {
    const f = TestBed.createComponent(RangeCalendar);
    f.componentRef.setInput('min', '2027-01-10');
    f.componentRef.setInput('from', from);
    f.componentRef.setInput('to', to);
    f.detectChanges();
    const picked: { from: string; to: string | null }[] = [];
    f.componentInstance.changed.subscribe((r) => picked.push(r));
    const day = (n: number) => f.nativeElement.querySelectorAll('section')[0].querySelectorAll('.grid button')[n - 1] as HTMLButtonElement;
    return { picked, day };
  }

  it('does not offer past days', () => {
    const { day } = open();
    expect(day(9).disabled).toBe(true);
    expect(day(10).disabled).toBe(false);
  });
  it('takes arrival first and departure second', () => {
    const first = open();
    first.day(12).click();
    expect(first.picked).toEqual([{ from: '2027-01-12', to: null }]);
    const second = open('2027-01-12');
    second.day(15).click();
    expect(second.picked).toEqual([{ from: '2027-01-12', to: '2027-01-15' }]);
  });
  it('starts again when the second day is earlier or the range was complete', () => {
    const earlier = open('2027-01-15');
    earlier.day(12).click();
    expect(earlier.picked).toEqual([{ from: '2027-01-12', to: null }]);
    const complete = open('2027-01-12', '2027-01-15');
    complete.day(20).click();
    expect(complete.picked).toEqual([{ from: '2027-01-20', to: null }]);
  });
});
