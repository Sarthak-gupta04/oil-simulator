// Dates arrive as 2026-12-15 and are shown the same way for every visitor.
const format = parts => date => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { ...parts, timeZone: 'UTC' });

export const longDate = format({ day: 'numeric', month: 'long', year: 'numeric' }); // 15 December 2026
export const shortDate = format({ day: 'numeric', month: 'short', year: 'numeric' }); // 15 Dec 2026
export const longDay = format({ day: 'numeric', month: 'long' }); // 15 December
export const shortDay = format({ day: 'numeric', month: 'short' }); // 15 Dec
export const longMonth = format({ month: 'long', year: 'numeric' }); // December 2026
export const shortMonth = format({ month: 'short', year: 'numeric' }); // Dec 2026
