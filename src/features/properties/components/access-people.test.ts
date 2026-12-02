import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { AccessPeople } from "./access-people";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }) }));

const entry = {
  userId: "u1",
  firstName: "Broker",
  lastName: "Broker",
  isWholeProperty: false,
  floorCount: 0,
  unitCount: 3,
  parkingCount: 0,
  heldBackCount: 0,
};
const render = (props: Partial<Parameters<typeof AccessPeople>[0]>) =>
  renderToStaticMarkup(
    createElement(AccessPeople, {
      grants: [entry],
      selectedUserId: null,
      readOnly: false,
      pending: false,
      onAdd: () => {},
      onChange: () => {},
      onRemove: () => {},
      ...props,
    }),
  );

it("lists each person with what they can see, and Change", () => {
  const html = render({});
  expect(html).toContain("Broker Broker");
  expect(html).toContain("3 units");
  expect(html).toContain("Change");
  expect(html).toContain("Give access");
});

it("shows the list only, without buttons, to someone who can only view", () => {
  const html = render({ readOnly: true });
  expect(html).toContain("View only");
  expect(html).not.toContain("Change");
  expect(html).not.toContain("Give access");
});

it("says when no one has access yet", () => {
  expect(render({ grants: [] })).toContain("No one has access yet");
});
