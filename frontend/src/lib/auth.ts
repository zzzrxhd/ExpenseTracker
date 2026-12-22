// reads the user id (the "sub" claim) from the JWT stored in localStorage
export function getUserId(): number | null {
  try {
    const token = localStorage.getItem('token');
    if (!token) return null;
    const payload = JSON.parse(
      atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')),
    );
    return typeof payload.sub === 'number' ? payload.sub : null;
  } catch {
    return null;
  }
}

export const errMsg = (e: unknown) =>
  e instanceof Error ? e.message : 'Something went wrong';
