import axios from "axios";
export const http = axios.create({
  baseURL: "/api",
  withCredentials: true,
  timeout: 5000,
});
http.interceptors.request.use((config) => {
  if (
    !config.url?.startsWith("/") ||
    config.url.startsWith("//") ||
    config.url.includes("\\") ||
    config.baseURL !== "/api"
  )
    throw Error("Expected API path");
  if (["post", "patch", "put", "delete"].includes(config.method ?? ""))
    config.headers.set("X-IssueFlow-Request", "1");
  return config;
});
