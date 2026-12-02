import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("../actions/notification.actions", () => ({ markNotificationsRead: vi.fn() }));

import { NotificationBell } from "./notification-bell";

const item = (key: string, read: boolean) => ({
  key,
  kind: "payment" as const,
  subject: "Cruz, Daniel",
  lead: "₱40,000.00",
  detail: "Month 1 · OPP-000012",
  href: "/billing/deal",
  on: "2026-12-05",
  read,
});

it("counts only unread notifications on the bell", () => {
  const html = renderToStaticMarkup(
    createElement(NotificationBell, {
      items: [item("a", false), item("b", true), item("c", false)],
      today: "2026-12-02",
    }),
  );
  expect(html).toContain('aria-label="Notifications, 2 unread"');
  expect(html).toContain(">2<");
});

it("shows a plain bell when everything is read", () => {
  const html = renderToStaticMarkup(
    createElement(NotificationBell, { items: [item("a", true)], today: "2026-12-02" }),
  );
  expect(html).toContain('aria-label="Notifications"');
});
