import { firstValueFrom } from "rxjs";
import { describe, expect, it, vi } from "vitest";
import API from "./ApiService";
import { apiRequest } from "./AuthorizationService";

vi.mock("./AuthorizationService", () => ({ apiRequest: vi.fn() }));
vi.mock("../util/session", () => ({ default: {} }));

describe("locally handled API conflicts", () => {
  it("returns opted-in conflicts to the action without invoking global session handlers", async () => {
    const conflict = { response: { status: 409 } };
    vi.mocked(apiRequest).mockRejectedValue(conflict);
    const onGlobalError = vi.fn();
    API.onError(onGlobalError);

    await expect(firstValueFrom(API.post("setup", "task", "task-id", "digest", "retry",
      { localConflict: true }, {}))).rejects.toBe(conflict);
    await expect(firstValueFrom(API.delete("cenit", "oauth_access_grant", "grant-id", "digest", "token",
      { localConflict: true, id: "token-id" }))).rejects.toBe(conflict);

    expect(onGlobalError).not.toHaveBeenCalled();
    expect(apiRequest).toHaveBeenLastCalledWith(expect.objectContaining({ params: { id: "token-id" } }));
  });
});
