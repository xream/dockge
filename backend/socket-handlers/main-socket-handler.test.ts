import assert from "node:assert/strict";
import { after, it } from "node:test";
import * as OTPAuth from "otpauth";
import { R } from "redbean-node";
import { DockgeServer } from "../dockge-server";
import { generatePasswordHash } from "../password-hash";
import { createTwoFactorAuth } from "../two-factor-auth";
import { DockgeSocket } from "../util-server";
import { MainSocketHandler } from "./main-socket-handler";

const originalFindOne = R.findOne;
const originalExec = R.exec;

after(() => {
    R.findOne = originalFindOne;
    R.exec = originalExec;
});

it("does not issue a JWT while 2FA is being enabled", async () => {
    const callbacks = new Map<string, unknown>();
    const socket = {
        id: "test-socket",
        userID: 1,
        on(event : string, callback : unknown) {
            callbacks.set(event, callback);
            return this;
        },
    } as unknown as DockgeSocket;
    const user = {
        id: 1,
        username: "admin",
        password: generatePasswordHash("password123"),
        active: 1,
        twofa_status: 0,
        twofa_secret: null,
        twofa_last_token: null,
    };
    let finishRotation : () => void = () => {};
    let secretRotated : () => void = () => {};
    const rotationStarted = new Promise<void>((resolve) => secretRotated = resolve);
    const rotationCanFinish = new Promise<void>((resolve) => finishRotation = resolve);
    const server = {
        jwtSecret: "old-secret",
        getClientIP: async () => "test",
        afterLogin: async () => {},
        initJWTSecret: async () => {
            server.jwtSecret = "new-secret";
            secretRotated();
            await rotationCanFinish;
        },
        disconnectAllSocketClients: () => {},
    } as unknown as DockgeServer;

    R.findOne = async () => ({ ...user }) as never;
    R.exec = async (sql : string) => {
        if (sql.includes("twofa_status = 1")) {
            user.twofa_status = 1;
        }
        return 1 as never;
    };

    new MainSocketHandler().create(socket, server);
    const setup = createTwoFactorAuth(user.username);
    const token = new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(setup.secret) }).generate();
    const save2FA = callbacks.get("save2FA") as (
        password : string,
        token : string,
        secret : string,
        callback : () => void,
    ) => Promise<void>;
    const loginWithPassword = callbacks.get("login") as (
        data : { username : string; password : string },
        callback : (result : { token? : string; tokenRequired? : boolean }) => void,
    ) => Promise<void>;
    const save = save2FA("password123", token, setup.secret, () => {});

    await rotationStarted;
    let loginResult : { token? : string; tokenRequired? : boolean } = {};
    const login = loginWithPassword(
        {
            username: "admin",
            password: "password123",
        },
        (result) => loginResult = result,
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    finishRotation();
    await Promise.all([ save, login ]);

    assert.equal(loginResult.token, undefined);
    assert.equal(loginResult.tokenRequired, true);
});
