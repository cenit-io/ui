import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { of, Subject, throwError } from "rxjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AccessTokens from "./AccessTokens";
import API from "../services/ApiService";

vi.mock("./ActionRegistry", () => ({
  default: { register: component => component },
  ActionKind: { member: "member" }
}));
vi.mock("./ContainerContext", () => {
  const dispatch = vi.fn();
  return { useContainerContext: () => [{}, dispatch] };
});
vi.mock("../services/ApiService", () => ({ default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }));
vi.mock("../services/DataTypeService", () => ({ DataType: { from: dataType => dataType } }));
vi.mock("../components/FormEditor", () => ({
  default: ({ onFormSubmit }) => <button onClick={() => {
    onFormSubmit(null, { get: () => ({ note: "New token", expires_in: 720 }) }).subscribe();
  }}>Save test token</button>
}));

describe("managed token mutations", () => {
  let host;
  let root;

  const button = label => [...host.querySelectorAll("button")].find(element =>
    element.getAttribute("aria-label") === label || element.textContent.trim() === label);
  const click = label => act(() => button(label).click());

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    vi.resetAllMocks();
    API.get.mockReturnValue(of([{ id: "old", note: "Old token", expires_at: null }]));
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() => root.render(<AccessTokens record={{ id: "grant" }} height="400px" width="400px" />));
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  });

  it("blocks further mutations while a rotation is pending or its secret is displayed", () => {
    const rotation = new Subject();
    API.post.mockReturnValue(rotation);
    click("Rotate token");
    click("Save test token");

    expect(button("Cancel").disabled).toBe(true);
    click("Cancel");
    click("Save test token");
    expect(API.post).toHaveBeenCalledTimes(1);

    act(() => {
      rotation.next({ id: "new", access_token: "issued-once", expires_at: "2030-01-01T00:00:00Z" });
      rotation.complete();
    });

    expect(host.textContent).not.toContain("Old token");
    expect(button("Copy access token")).toBeTruthy();
    expect(button("Create").disabled).toBe(true);
    expect(button("Revoke token").disabled).toBe(true);
    click("Close");
    expect(button("Copy access token")).toBeUndefined();
    expect(button("Create").disabled).toBe(false);
  });

  it("refreshes the token list after an expected conflict", () => {
    API.get.mockReturnValue(of([]));
    API.post.mockReturnValue(throwError(() => ({ response: { status: 409 } })));
    click("Rotate token");
    click("Save test token");

    expect(API.get).toHaveBeenCalledTimes(2);
    expect(host.textContent).toContain("The token cannot be rotated");
    click("Cancel");
    expect(host.textContent).not.toContain("Old token");
  });
});
