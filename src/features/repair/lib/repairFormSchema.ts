// The limits the create form and the ticket edits share. They match create-repair.dto.ts.

export const MAX_ISSUES = 10;
export const DESCRIPTION_LIMIT = 500;
export const NAME_LIMIT = 100;

/** An LTO driver's license number, such as A01-23-456789 (spec 0016, AC-6). */
export const LICENSE_PATTERN = /^[A-Z]\d{2}-\d{2}-\d{6}$/;
export const LICENSE_FORMAT_MESSAGE = 'Use the format A01-23-456789.';
