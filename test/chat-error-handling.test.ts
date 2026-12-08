import {
  isInvalidProviderApiKeyError,
  isLoopbackImageUrl,
} from "../app/utils/chat";

describe("chat error and image URL handling", () => {
  test("recognizes provider API-key errors so they are not retried as UCAN failures", () => {
    expect(
      isInvalidProviderApiKeyError(
        JSON.stringify({
          error: {
            message: "Incorrect API key provided",
            type: "invalid_api_key",
          },
        }),
      ),
    ).toBe(true);
    expect(isInvalidProviderApiKeyError('{"error":"Unauthorized"}')).toBe(
      false,
    );
  });

  test("inlines images served from loopback hosts", () => {
    expect(isLoopbackImageUrl("http://localhost:6065/share/image.png")).toBe(
      true,
    );
    expect(isLoopbackImageUrl("http://127.0.0.1:6065/share/image.png")).toBe(
      true,
    );
    expect(isLoopbackImageUrl("http://[::1]:6065/share/image.png")).toBe(true);
    expect(isLoopbackImageUrl("https://warehouse.example/share/image.png")).toBe(
      false,
    );
  });
});
