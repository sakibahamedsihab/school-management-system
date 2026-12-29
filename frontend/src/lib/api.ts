export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:5000/api/v1";

export interface HealthResponse {
  success: boolean;
  data: {
    status: string;
    service: string;
    environment: string;
    timestamp: string;
    database: string;
  };
}

export interface ApiErrorPayload {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Record<string, string[] | undefined>;
  };
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    credentials: "include",
    cache: "no-store",
  });

  const payload = await response.json();
  if (!response.ok) {
    const err = payload as ApiErrorPayload;
    throw new Error(err.error?.message ?? `Request failed with status ${response.status}`);
  }

  return payload as T;
}

export function fetchApiHealth(): Promise<HealthResponse> {
  return apiRequest<HealthResponse>("/health");
}
