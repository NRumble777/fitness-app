import { describe, expect, it } from 'vitest';
import { awakeWindow, formatTime, parseTime } from './time';

describe('time helpers', () => {
  it('parses HH:MM', () => {
    expect(parseTime('07:30')).toBe(450);
    expect(parseTime('00:00')).toBe(0);
    expect(parseTime('23:59')).toBe(1439);
  });
  it('rejects invalid times', () => {
    expect(parseTime('')).toBeNaN();
    expect(parseTime('24:00')).toBeNaN();
    expect(parseTime('7:30')).toBeNaN();
  });
  it('formats minutes, wrapping past midnight', () => {
    expect(formatTime(450)).toBe('07:30');
    expect(formatTime(1500)).toBe('01:00');
  });
  it('treats a bedtime on or before wake time as after midnight', () => {
    expect(awakeWindow('07:00', '23:00')).toEqual({ wake: 420, bed: 1380 });
    expect(awakeWindow('09:00', '01:00')).toEqual({ wake: 540, bed: 1500 });
  });
});
