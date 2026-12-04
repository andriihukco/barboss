/** True on local dev and on staging. Production builds never get debug tools (set VITE_APP_ENV=staging only on staging). */
export const DEBUG = import.meta.env.DEV || import.meta.env.VITE_APP_ENV === 'staging';
