export const PASSWORD_MIN_LENGTH = 6;

export const PASSWORD_REQUIREMENTS = [
  {
    id: "minimum-length",
    label: `At least ${PASSWORD_MIN_LENGTH} characters`,
    isSatisfied: (password: string) => password.length >= PASSWORD_MIN_LENGTH,
  },
] as const;

export function validateNewPassword(password: string): true | string {
  return password.length >= PASSWORD_MIN_LENGTH || "Use at least 6 characters.";
}
