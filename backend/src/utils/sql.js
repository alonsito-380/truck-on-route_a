/** Escapes LIKE wildcards so user text is matched literally (the value still goes as a `?`). */
export function escapeLike(text) {
  return text.replace(/[\\%_]/g, '\\$&');
}

/** True for a MySQL duplicate-key error (a UNIQUE index rejected the row). */
export function isDuplicateKey(error) {
  return error?.code === 'ER_DUP_ENTRY';
}
