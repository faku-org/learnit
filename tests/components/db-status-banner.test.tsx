import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { useMsw } from "@tests/msw";
import "@/lib/i18n";
import { DbStatusBanner } from "@/components/DbStatusBanner";
import { getMe } from "@/lib/api";

const server = useMsw();
afterEach(cleanup);

const down = {
  error: { code: "db_unavailable", message: "The database is not reachable right now." },
};

describe("DbStatusBanner", () => {
  test("is hidden while the API is ready", async () => {
    server.use(
      http.get("http://localhost/api/ready", () => HttpResponse.json({ status: "ready" })),
    );
    render(<DbStatusBanner />);
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });

  test("shows when /api/ready is 503", async () => {
    server.use(
      http.get("http://localhost/api/ready", () => HttpResponse.json(down, { status: 503 })),
    );
    render(<DbStatusBanner />);
    expect(await screen.findByRole("alert")).toHaveTextContent("can't reach the database");
  });

  test("shows when a request comes back db_unavailable", async () => {
    server.use(
      http.get("http://localhost/api/ready", () => HttpResponse.json({ status: "ready" })),
      http.get("http://localhost/api/me", () => HttpResponse.json(down, { status: 503 })),
    );
    render(<DbStatusBanner />);
    await expect(getMe()).rejects.toThrow("The database is not reachable right now.");
    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });
});
