const MIN_LENGTH = 6;

/** What is wrong with a new password and its repetition, or null when they can be saved */
export function newPasswordProblem(password: string, confirmation: string): string | null {
  if (password.length < MIN_LENGTH) return `Kata sandi minimal ${MIN_LENGTH} karakter.`;
  if (password !== confirmation) return "Kedua kata sandi belum sama.";
  return null;
}
