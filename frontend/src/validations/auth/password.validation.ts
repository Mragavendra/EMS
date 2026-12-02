/** The same password rules the server enforces, for instant feedback in forms. */
export const PASSWORD_HINT = "At least 8 characters, with a letter and a number.";

export function passwordProblem(password: string) {
  if (password.length < 8) return "Use at least 8 characters.";
  if (!/[A-Za-z]/.test(password)) return "Include at least one letter.";
  if (!/\d/.test(password)) return "Include at least one number.";
  return null;
}
