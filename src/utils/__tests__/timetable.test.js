import { describe, it, expect, vi } from 'vitest';

vi.mock('../../api/supabaseClient.js', () => ({ supabase: {} }));

const { computeFreeSlotsFromClasses, filterNonOverlappingFreeSlots } = await import('../timetable.js');

describe('timetable utilities', () => {
  it('subtracts buffered lectures and merges overlapping busy intervals', () => {
    const classes = [
      { day_of_week: 'sunday', start_time: '09:00:00', end_time: '10:30:00' },
      { day_of_week: 'sunday', start_time: '10:45:00', end_time: '12:00:00' },
    ];
    const result = computeFreeSlotsFromClasses(classes, {
      dayStart: '08:00',
      dayEnd: '15:00',
      bufferMinutes: 15,
      minFreeMinutes: 45,
      activeDays: ['sunday'],
    });

    // Busy: [08:45, 10:45] + [10:30, 12:15] => merged [08:45, 12:15]
    // Free gaps >= 45m: [08:00..08:45] (45m) and [12:15..15:00] (165m)
    expect(result.slots).toEqual([
      { day_of_week: 'sunday', start_time: '08:00', end_time: '08:45', durationMinutes: 45 },
      { day_of_week: 'sunday', start_time: '12:15', end_time: '15:00', durationMinutes: 165 },
    ]);
    expect(result.totalMinutes).toBe(210);
    expect(result.totalHoursDecimal).toBe('3.5');
  });

  it('drops short gaps below minFreeMinutes and respects activeDays', () => {
    const classes = [
      { day_of_week: 'monday', start_time: '08:30:00', end_time: '11:00:00' },
      { day_of_week: 'tuesday', start_time: '09:00:00', end_time: '10:00:00' },
    ];
    const result = computeFreeSlotsFromClasses(classes, {
      dayStart: '08:00',
      dayEnd: '12:00',
      bufferMinutes: 15,
      minFreeMinutes: 60,
      activeDays: ['monday'],
    });

    // Monday busy [08:15, 11:15] leaves 15m before (<60) and 45m after (<60)
    expect(result.slots).toEqual([]);
    expect(result.totalMinutes).toBe(0);
  });

  it('filters out computed free slots overlapping existing availability', () => {
    const computed = [
      { day_of_week: 'sunday', start_time: '08:00', end_time: '10:00', durationMinutes: 120 },
      { day_of_week: 'sunday', start_time: '13:00', end_time: '15:00', durationMinutes: 120 },
      { day_of_week: 'monday', start_time: '09:00', end_time: '11:00', durationMinutes: 120 },
    ];
    const existing = [
      { id: 'a1', day_of_week: 'sunday', start_time: '09:30:00', end_time: '11:00:00' },
    ];

    const nonOverlapping = filterNonOverlappingFreeSlots(computed, existing);
    expect(nonOverlapping).toHaveLength(2);
    expect(nonOverlapping.map((s) => `${s.day_of_week}:${s.start_time}`)).toEqual([
      'sunday:13:00',
      'monday:09:00',
    ]);
  });
});
