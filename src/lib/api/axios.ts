import axios from 'axios';
import { showToast } from '../../context/toast';
import { ADMIN_CODE_MESSAGE, getApiErrorMessage, getDisabledModule, getOtherGarage, isAdminCodeRequired, MODULE_OFF_MESSAGE } from './errors';
import { DENIED_MESSAGE, FORBIDDEN_EVENT } from '../permissions/keys';
import { installDataModes } from '../../features/dev-ui/worst-case/install';
import { reportRequestFailed, reportRequestOk } from '../connection/connection';
import { noteOwnWrite, ticketIdOfWrite } from '../live/ownWrites';
import { BACKGROUND_HEADER } from './background';

const UNAVAILABLE = 'Sign in service unavailable. Try again in a moment.';
// Read here, not from session.ts, which imports this module
const PORTAL_URL = import.meta.env.VITE_PORTAL_URL;
const UNAVAILABLE_TOAST_GAP_MS = 10_000;

declare module 'axios' {
  interface AxiosRequestConfig {
    /** No toast for a 503 or a wrong role 403; the caller handles it. A 401 still signs out. */
    quiet?: boolean;
    /** Spec 0050, AC-27: a fetch the app made on its own; sends X-VRMS-Background: 1. */
    background?: boolean;
  }
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

let lastUnavailableToast = 0;

api.interceptors.request.use((config) => {
  if (config.background) config.headers.set(BACKGROUND_HEADER, '1');
  return config;
});

// Spec 0009, AC-26. The token, the 401 refresh and retry and the sign out live in
// src/lib/session/session.ts, which adds its own interceptors to this instance (spec 0003).
api.interceptors.response.use(
  (response) => {
    // Suite spec 0016 AC-12: any answer ends the offline banner
    reportRequestOk();
    // Spec 0037, AC-12: a successful write of this person's own never flashes as someone else's
    if (response.config.method && response.config.method.toLowerCase() !== 'get') {
      noteOwnWrite(ticketIdOfWrite(response.config.url, response.data));
    }
    return response;
  },
  (error) => {
    const status: number | undefined = error.response?.status;
    const quiet = error.config?.quiet === true;
    reportRequestFailed(status, axios.isCancel(error));

    if (status === 503 && !quiet) {
      // welinc-auth is down: keep the session, say so at most once per 10 seconds
      const now = Date.now();
      if (now - lastUnavailableToast >= UNAVAILABLE_TOAST_GAP_MS) {
        lastUnavailableToast = now;
        showToast(getApiErrorMessage(error, UNAVAILABLE), 'error');
      }
    } else if (isAdminCodeRequired(error)) {
      // Suite spec 0013, AC-31: not a missing permission, so no refetch of the keys. The code is
      // confirmed in the portal's Admin section; its step up then works for this session at once.
      if (!quiet) {
        showToast(ADMIN_CODE_MESSAGE, 'error', {
          id: 'admin-code-required',
          action: {
            label: 'Open the portal',
            onClick: () => window.open(`${PORTAL_URL.replace(/\/+$/, '')}/admin`, '_blank', 'noopener'),
          },
        });
      }
    } else if (status === 403 && !error.config?.sessionCall) {
      // A missing permission: stay signed in and refetch the keys at once. A page that now
      // needs a key you lost sends you to the dashboard on its own (spec 0011, AC-23, AC-24).
      // A lock no longer signs anyone out (spec 0003, AC-4).
      window.dispatchEvent(new Event(FORBIDDEN_EVENT));
      // A switched off module says so instead (spec 0012, AC-11); the refetch then hides it
      // Spec 0046, AC-19: a write outside your garages says which; a read has its own page text
      const otherGarage = error.config?.method === 'get' ? null : getOtherGarage(error);
      if (!quiet) showToast(otherGarage?.message ?? (getDisabledModule(error) ? MODULE_OFF_MESSAGE : DENIED_MESSAGE), 'error');
    }
    return Promise.reject(error);
  }
);

// Development only: break-ui's datasets for the Settings hub (?data=worst). The condition is a
// build time constant, so production drops the import.
if (import.meta.env.DEV) installDataModes(api);

export default api;
