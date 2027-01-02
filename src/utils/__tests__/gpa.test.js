import { describe, it, expect } from 'vitest';
import {
  percentageToLetter,
  percentageToScalePoints,
  getAcademicStanding,
  calculateSemesterGpa,
  calculateCumulativeGpa,
  computeCourseExamsSummary,
  calculateNeededFinalScore,
} from '../gpa.js';

describe('gpa utilities', () => {
  it('maps percentages to letter grades and scale points across all 3 scales', () => {
    expect(percentageToLetter(96)).toBe('A+');
    expect(percentageToLetter(90)).toBe('A');
    expect(percentageToLetter(85)).toBe('B+');
    expect(percentageToLetter(72)).toBe('C');
    expect(percentageToLetter(55)).toBe('F');

    expect(percentageToScalePoints(92, 'percentage')).toBe(92);
    expect(percentageToScalePoints(96, 'gpa_4')).toBe(4.0);
    expect(percentageToScalePoints(86, 'gpa_4')).toBe(3.5);
    expect(percentageToScalePoints(55, 'gpa_4')).toBe(0.0);
    expect(percentageToScalePoints(96, 'gpa_5')).toBe(5.0);
    expect(percentageToScalePoints(80, 'gpa_5')).toBe(4.0);
    expect(percentageToScalePoints(50, 'gpa_5')).toBe(1.0);
  });

  it('computes weighted semester GPA and respects excluded courses', () => {
    const rows = [
      { credit_hours: 4, percentage: 95, included: true }, // 4.00 * 4 = 16
      { credit_hours: 2, percentage: 80, included: true }, // 3.00 * 2 = 6
      { credit_hours: 3, percentage: 50, included: false }, // excluded
    ];

    const pctRes = calculateSemesterGpa(rows, 'percentage');
    expect(pctRes.totalCredits).toBe(6);
    expect(pctRes.gradedCount).toBe(2);
    expect(pctRes.semesterGpa).toBe(90);
    expect(pctRes.standing.label).toBe('امتياز');

    const gpa4Res = calculateSemesterGpa(rows, 'gpa_4');
    expect(gpa4Res.semesterGpa).toBe(3.67);
    expect(getAcademicStanding(3.67, 'gpa_4').label).toBe('امتياز');
  });

  it('computes cumulative GPA and delta accurately', () => {
    const res = calculateCumulativeGpa({
      priorGpa: 82,
      priorCredits: 60,
      semesterGpa: 92,
      semesterCredits: 15,
      scale: 'percentage',
    });
    expect(res.totalCredits).toBe(75);
    expect(res.cumulativeGpa).toBe(84);
    expect(res.delta).toBe(2);

    const noPrior = calculateCumulativeGpa({
      priorGpa: null,
      priorCredits: 0,
      semesterGpa: 3.5,
      semesterCredits: 12,
      scale: 'gpa_4',
    });
    expect(noPrior.cumulativeGpa).toBe(3.5);
    expect(noPrior.delta).toBeNull();
  });

  it('summarizes graded exams and calculates needed final score statuses', () => {
    const summary = computeCourseExamsSummary([
      { weight: 30, obtained_score: 90 }, // 27
      { weight: 20, obtained_score: 80 }, // 16
      { weight: 50, obtained_score: null }, // upcoming
    ]);
    expect(summary).toEqual({
      earnedWeightedPoints: 43,
      gradedWeight: 50,
      totalDefinedWeight: 100,
      gradedExamsCount: 2,
    });

    const realistic = calculateNeededFinalScore({
      earnedWeightedPoints: 43,
      completedWeight: 50,
      targetPercentage: 80,
    });
    expect(realistic.neededPercent).toBe(74);
    expect(realistic.status).toBe('realistic');

    const challenging = calculateNeededFinalScore({
      earnedWeightedPoints: 43,
      completedWeight: 50,
      targetPercentage: 90,
    });
    expect(challenging.neededPercent).toBe(94);
    expect(challenging.status).toBe('challenging');

    const impossible = calculateNeededFinalScore({
      earnedWeightedPoints: 43,
      completedWeight: 50,
      targetPercentage: 96,
    });
    expect(impossible.neededPercent).toBe(106);
    expect(impossible.maxPossiblePercentage).toBe(93);
    expect(impossible.status).toBe('impossible');

    const achieved = calculateNeededFinalScore({
      earnedWeightedPoints: 62,
      completedWeight: 70,
      targetPercentage: 60,
    });
    expect(achieved.neededPercent).toBe(0);
    expect(achieved.status).toBe('achieved');
  });
});
