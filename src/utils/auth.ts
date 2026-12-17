export const ADMIN_EMAIL = 'daanon77@gmail.com';

export function isAdminEmail(email: string): boolean {
  return email.trim().toLowerCase() === ADMIN_EMAIL.toLowerCase();
}
