// One source of truth for input rules: used by the React forms AND the Express API.
export const RULES = {
  name: [/^[A-Za-z][A-Za-z .'-]{1,49}$/, 'Use 2-50 letters, spaces, dots, apostrophes or hyphens'],
  email: [/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/, 'Enter a valid email such as asha@example.com'],
  phone: [/^[6-9]\d{9}$/, 'Enter a 10-digit mobile number starting with 6-9'],
  password: [/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,64}$/, '8-64 characters with upper, lower, digit and symbol'],
  ticketCode: [/^MT-[A-Z0-9]{8}$/, 'Ticket code looks like MT-1A2B3C4D'],
  stationCode: [/^S(0[1-9]|[1-7]\d|8[0-3])$/, 'Choose a station'],
  text: [/^[\s\S]{10,500}$/, 'Write 10-500 characters'],
};

/** Returns '' when valid, else a readable message. Non-strings are rejected (blocks NoSQL operator objects). */
export function check(rule, value) {
  const [re, message] = RULES[rule];
  return typeof value === 'string' && value.length <= 500 && re.test(value.trim()) ? '' : message;
}

/** schema: { field: ruleName } -> { field: message } for failing fields only. */
export function validate(schema, data = {}) {
  const errors = {};
  for (const [field, rule] of Object.entries(schema)) {
    const message = check(rule, data[field]);
    if (message) errors[field] = message;
  }
  return errors;
}
