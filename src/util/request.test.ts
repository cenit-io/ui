import { expect, it, vi } from "vitest";
import { authorize as requestAuthorization } from "cenit-frontend-sdk/request";
import { authorize } from "./request";

vi.mock("cenit-frontend-sdk/request", () => ({
  authorize: vi.fn(),
}));

it("requests create access for Liquid converters and their data events", () => {
  authorize();

  const [scope] = vi.mocked(requestAuthorization).mock.calls[0];
  const createScope = scope.match(/\bcreate (\{.+\})$/)?.[1];
  expect(createScope).toBeDefined();
  expect(JSON.parse(createScope!)).toMatchObject({
    namespace: "Setup",
    name: { $in: expect.arrayContaining(["LiquidConverter", "Observer"]) },
  });
  expect(scope.match(/\bcreate\b/g)).toEqual(["create"]);
});
