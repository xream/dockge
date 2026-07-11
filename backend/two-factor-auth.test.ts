import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createTwoFactorAuth, verifyTwoFactorToken } from "./two-factor-auth";

const RFC_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

describe("two-factor authentication", () => {
    it("creates a standard Dockge provisioning URI", () => {
        const setup = createTwoFactorAuth("alice@example.com");
        const uri = new URL(setup.uri);

        assert.equal(uri.protocol, "otpauth:");
        assert.equal(uri.hostname, "totp");
        assert.equal(decodeURIComponent(uri.pathname), "/Dockge:alice@example.com");
        assert.equal(uri.searchParams.get("issuer"), "Dockge");
        assert.equal(uri.searchParams.get("secret"), setup.secret);
        assert.equal(uri.searchParams.get("algorithm"), "SHA1");
        assert.equal(uri.searchParams.get("digits"), "6");
        assert.equal(uri.searchParams.get("period"), "30");
    });

    it("validates RFC 6238 tokens with one step of clock drift", () => {
        assert.equal(verifyTwoFactorToken("287082", RFC_SECRET, 59_000), true);
        assert.equal(verifyTwoFactorToken("081804", RFC_SECRET, 1_111_111_139_000), true);
        assert.equal(verifyTwoFactorToken("081804", RFC_SECRET, 1_111_111_169_000), false);
    });

    it("rejects malformed tokens and secrets", () => {
        assert.equal(verifyTwoFactorToken("12345", RFC_SECRET, 59_000), false);
        assert.equal(verifyTwoFactorToken("abcdef", RFC_SECRET, 59_000), false);
        assert.equal(verifyTwoFactorToken("287082", "not-base32!", 59_000), false);
        assert.equal(verifyTwoFactorToken("287082", "", 59_000), false);
        assert.equal(verifyTwoFactorToken("287082", "A".repeat(65), 59_000), false);
    });
});
