import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { AuditLogWorkspace, type AuditRow } from "./audit-log-workspace";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => "/settings/logs",
  useSearchParams: () => new URLSearchParams(),
}));

const row: AuditRow = {
  id: 1,
  action: "update",
  entityType: "contact",
  entityId: "1234567890",
  actorName: "Ana Cruz",
  actorEmail: "ana@example.com",
  occurredAt: "2026-12-01T01:00:00.000Z",
  ipAddress: null,
  userAgent: null,
  recordName: "Maria Santos",
  changedFields: "Phone",
  changes: [{ field: "Phone", before: "0917", after: "0918" }],
};

it("shows each log entry on the timeline with who, when, what changed, and View", () => {
  const html = renderToStaticMarkup(
    createElement(AuditLogWorkspace, {
      rows: [row, { ...row, id: 2, changes: [], changedFields: "—", recordName: null }],
      total: 2,
      page: 1,
      pageSize: 25,
      pageCount: 1,
      filters: { search: "", action: "", entityType: "", actorUserId: "", from: "", to: "" },
      actions: [],
      entityTypes: [],
      actors: [],
      pageSizes: [25],
    }),
  );
  expect(html).not.toContain("<table");
  for (const text of ["Maria Santos", "Ana Cruz", "1 Dec", "09:00", "Changed: Phone"])
    expect(html).toContain(text);
  // Only the entry with changes offers View; the other falls back to its short id.
  expect(html.match(/>View</g)).toHaveLength(1);
  expect(html).toContain("12345678");
  expect(html).not.toContain("Changed: —");
});
