import { beforeAll, describe, expect, it } from "vitest";

// The worker refuses to start without a secret, so the test gives it one first.
let secrets: typeof import("./secrets");
beforeAll(async () => {
  process.env.UNITED_WORKER_SECRET ??= "test-secret-that-is-long-enough-for-the-worker";
  secrets = await import("./secrets");
});

describe("saved credentials", () => {
  it("are encrypted and come back unchanged", () => {
    const credentials = { memberId: "AB123456", password: "p@ss wörd" };
    const sealed = secrets.sealCredentials(credentials);
    expect(JSON.stringify(sealed)).not.toContain("AB123456");
    expect(JSON.stringify(sealed)).not.toContain("p@ss");
    expect(secrets.openCredentials(sealed)).toEqual(credentials);
  });

  it("cannot be read once they were changed", () => {
    const sealed = secrets.sealCredentials({ memberId: "AB123456", password: "secret" });
    const tampered = { ...sealed, data: Buffer.from("something else").toString("base64") };
    expect(secrets.openCredentials(tampered)).toBeNull();
  });
});
