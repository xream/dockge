import * as OTPAuth from "otpauth";

const ISSUER = "Dockge";
const ALGORITHM = "SHA1";
const DIGITS = 6;
const PERIOD = 30;
const WINDOW = 1;

export function createTwoFactorAuth(username : string) {
    const secret = new OTPAuth.Secret({ size: 20 });
    const totp = new OTPAuth.TOTP({
        issuer: ISSUER,
        label: username,
        secret,
        algorithm: ALGORITHM,
        digits: DIGITS,
        period: PERIOD,
    });

    return {
        secret: secret.base32,
        uri: totp.toString(),
    };
}

export function verifyTwoFactorToken(token : unknown, secret : unknown, timestamp = Date.now()) {
    if (typeof token !== "string" || !/^\d{6}$/.test(token) || typeof secret !== "string" || !/^[A-Z2-7]{1,64}$/i.test(secret)) {
        return false;
    }

    try {
        return OTPAuth.TOTP.validate({
            token,
            secret: OTPAuth.Secret.fromBase32(secret),
            algorithm: ALGORITHM,
            digits: DIGITS,
            period: PERIOD,
            timestamp,
            window: WINDOW,
        }) !== null;
    } catch {
        return false;
    }
}
