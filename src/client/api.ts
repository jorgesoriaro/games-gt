import { io, type Socket } from "socket.io-client";

export type ApiState = {
  csrfToken?: string;
  setCsrfToken(token?: string): void;
};

export const apiState: ApiState = {
  csrfToken: undefined,
  setCsrfToken(token) {
    this.csrfToken = token;
  },
};

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  if (apiState.csrfToken) {
    headers.set("x-csrf-token", apiState.csrfToken);
  }
  const response = await fetch(path, {
    credentials: "include",
    ...init,
    headers,
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(payload.error ?? `Request failed with ${response.status}`);
  }
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("text/csv")) {
    return (await response.text()) as T;
  }
  return (await response.json()) as T;
}

export function connectSocket(): Socket {
  return io("/", { withCredentials: true });
}
