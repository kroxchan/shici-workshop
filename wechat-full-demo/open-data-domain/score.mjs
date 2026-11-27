import {cloudPairBytes} from './summary.mjs';

export const SCORE_KEY = 'shici_auction_total_v1';
export function validateScore(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).sort().join(',') !== 'total,unit,updatedAt,v' ||
      value.v !== 1 || value.unit !== 'wen' ||
      typeof value.total !== 'string' || !/^(0|[1-9][0-9]*)$/.test(value.total) ||
      !Number.isSafeInteger(value.updatedAt) || value.updatedAt < 0 ||
      cloudPairBytes(SCORE_KEY, JSON.stringify(value)) > 1024) return null;
  return {v:1, unit:'wen', total:value.total, updatedAt:value.updatedAt};
}
export function parseScore(text) {
  if (typeof text !== 'string' || cloudPairBytes(SCORE_KEY, text) > 1024) return null;
  try { return validateScore(JSON.parse(text)); } catch { return null; }
}
export const compareTotals = (a,b) => a.length-b.length || (a===b ? 0 : a>b ? 1 : -1);
