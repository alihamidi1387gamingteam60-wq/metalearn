/** Keeps UI in sync with a server session without treating network failure as a logout. */
export function createSessionRevalidator<T>(options: {
  check: () => Promise<T | null>;
  generation: () => number;
  onUser: (user: T) => void;
  onInvalid: () => void;
}) {
  let active = true, checking = false;
  return {
    async check() {
      if (!active || checking) return;
      checking = true;
      const generation = options.generation();
      try {
        const user = await options.check();
        if (!active || generation !== options.generation()) return;
        if (user === null) options.onInvalid();
        else options.onUser(user);
      } catch { /* Connectivity and server failures are not proof of revocation. */ }
      finally { checking = false; }
    },
    stop() { active = false; }
  };
}
