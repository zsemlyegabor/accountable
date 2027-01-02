// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Editor } from "./App";

const org = { id: "org", name: "Fixture Organization" };
const contact = {
  id: "contact",
  name: "Fixture Person",
  organization_id: "org",
  organization_name: "Fixture Organization",
};
const fetchMock = vi.fn();
function mount(
  kind: "contacts" | "deals",
  record: Record<string, unknown> = {},
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <Editor
        kind={kind}
        record={record}
        close={() => {}}
        saved={async () => {}}
      />
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (path: string, options?: RequestInit) => {
    if (options?.method)
      return new Response(
        JSON.stringify({ error: { message: "Test save failure" } }),
        { status: 422, headers: { "content-type": "application/json" } },
      );
    if (path.includes("/organizations/org")) return Response.json(org);
    if (path.includes("/contacts/contact")) return Response.json(contact);
    return Response.json({
      items: path.includes("/organizations") ? [org] : [contact],
      total: 1,
    });
  });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
describe("record forms", () => {
  it("keeps input when a save fails and shows an accessible error", async () => {
    mount("contacts");
    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "Preserved name" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe("Test save failure"),
    );
    expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe(
      "Preserved name",
    );
  });
  it("previews probability reset and prevents clearing an existing organization", async () => {
    mount("deals", {
      id: "deal",
      name: "Test deal",
      organization_id: "org",
      main_contact_id: "contact",
      stage: "New",
      probability: 42,
      value_cents: 100,
      expected_close_date: "2030-01-01",
    });
    await screen.findByRole("option", { name: "Fixture Organization" });
    fireEvent.change(screen.getByLabelText("Stage"), {
      target: { value: "Proposal" },
    });
    expect(
      (screen.getByLabelText("Probability (%)") as HTMLInputElement).value,
    ).toBe("50");
    expect(screen.getByText(/resets the probability/)).toBeTruthy();
    expect(
      (
        screen.getByRole("option", {
          name: "No organization",
        }) as HTMLOptionElement
      ).disabled,
    ).toBe(true);
    fireEvent.change(screen.getByLabelText("Stage"), {
      target: { value: "New" },
    });
    expect(
      (screen.getByLabelText("Probability (%)") as HTMLInputElement).value,
    ).toBe("42");
  });
  it("requires both relationships for a new deal", async () => {
    mount("deals");
    await screen.findByRole("option", { name: "Fixture Organization" });
    expect(
      (
        screen.getByRole("combobox", {
          name: /^Organization/,
        }) as HTMLSelectElement
      ).required,
    ).toBe(true);
    expect(
      (
        screen.getByRole("combobox", {
          name: /^Main contact/,
        }) as HTMLSelectElement
      ).required,
    ).toBe(true);
  });
});
