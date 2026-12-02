/**
 * The single source of truth for "who is signed in".
 *
 * PocketBase owns the credential (`pb.authStore`), but the app-facing profile
 * needs its own request: the stored record carries no `expand.circle`. This
 * store owns that profile and publishes one snapshot, so every reader —
 * components through `useAuth()`, route guards through the router context —
 * sees the same value. There is no second copy to keep in sync.
 *
 * Deliberately free of React and of `lib/pb`: the app wires the PocketBase
 * client in `lib/auth.tsx`, tests pass fakes.
 */
import type { User } from "./pb-types";

export type AuthStatus = "loading" | "authenticated" | "anonymous";

export type AuthSnapshot = {
    status: AuthStatus;
    user: User | null;
};

export type LoginResult = { error: { message: string } | null };

/** What the store needs from PocketBase. */
export type AuthClient = {
    isValid(): boolean;
    userId(): string | null;
    authenticate(email: string, password: string): Promise<unknown>;
    clear(): void;
    /** Epoch ms when the stored credential expires; 0 when unknown. */
    expiresAt(): number;
    /** Trades the stored credential for a fresh one; throws on failure. */
    renew(): Promise<void>;
    /** Calls `listener` whenever the stored credential changes. */
    onChange(listener: () => void): () => void;
};

export type AuthStoreDeps = {
    client: AuthClient;
    /** Full profile (with `expand.circle`); `null` when it cannot be read. */
    fetchUser(id: string): Promise<User | null>;
    /** Protected file URLs need a short-lived token, refreshed ahead of time. */
    fileTokens: {
        ensure(force: boolean): Promise<unknown>;
        clear(): void;
    };
    /** Bounds one whole login attempt (token + profile), not one request. */
    loginTimeoutMs?: number;
    fileTokenRefreshMs?: number;
    /** Renew the session token once this much lifetime is left. */
    sessionRefreshBeforeMs?: number;
    /** Minimum spacing between renewals (clock skew must not loop). */
    sessionRefreshMinIntervalMs?: number;
    /** Spacing before retrying a renewal that failed transiently. */
    sessionRefreshRetryMs?: number;
    now?: () => number;
    timers?: {
        setInterval(callback: () => void, ms: number): unknown;
        clearInterval(handle: unknown): void;
        setTimeout(callback: () => void, ms: number): unknown;
        clearTimeout(handle: unknown): void;
    };
};

export type AuthStore = {
    /** The current value; identity is stable until auth actually changes. */
    getSnapshot(): AuthSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * Reads the profile for the stored credential. Repeated calls share the
     * request already in flight.
     */
    hydrate(): Promise<AuthSnapshot>;
    /**
     * The settled snapshot for the current credential. Starts the read when
     * called first, so a route guard can await it without a bootstrap step.
     */
    waitForAuth(): Promise<AuthSnapshot>;
    login(credentials: {
        email: string;
        password: string;
    }): Promise<LoginResult>;
    logout(): Promise<void>;
    /** Re-reads the profile, e.g. after changing the nickname or avatar. */
    refresh(): void;
    /**
     * Renews the credential when it is close to expiring. Safe to call on
     * resume/pageshow: a no-op while the token is still fresh.
     */
    renewSession(): Promise<void>;
    /** Test teardown: stops the timers and the credential listener. */
    dispose(): void;
};

const DEFAULT_LOGIN_TIMEOUT_MS = 12_000;
const FILE_TOKEN_REFRESH_MS = 120_000;
// PocketBase's users collection issues 5-day tokens by default. Renew with 3
// days left: an open app renews every 2 days, and a boot any time from day 2
// to day 5 still has a valid token to trade in.
const SESSION_REFRESH_BEFORE_MS = 3 * 24 * 60 * 60 * 1000;
// A clock ahead of the server makes a fresh token look short-lived; keeping
// renewals apart stops that from turning into a request loop.
const SESSION_REFRESH_MIN_INTERVAL_MS = 60 * 60 * 1000;
const SESSION_REFRESH_RETRY_MS = 60 * 60 * 1000;
// `setTimeout` clamps anything larger (and fires immediately).
const MAX_TIMEOUT_MS = 2_147_000_000;
const LOGIN_TIMEOUT_MESSAGE = "登录超时，请重试";
const PROFILE_FAILED_MESSAGE = "登录成功，但读取个人资料失败，请重试";

const defaultTimers = {
    setInterval: (callback: () => void, ms: number) =>
        setInterval(callback, ms),
    clearInterval: (handle: unknown) =>
        clearInterval(handle as ReturnType<typeof setInterval>),
    setTimeout: (callback: () => void, ms: number) => setTimeout(callback, ms),
    clearTimeout: (handle: unknown) =>
        clearTimeout(handle as ReturnType<typeof setTimeout>),
};

/**
 * A 401/403/404 means the credential or the account is gone. Anything else
 * (offline, DNS, 5xx, timeout) is transient: signing out here would strand a
 * valid session on the login page until a full reload.
 */
export function isCredentialGone(error: unknown): boolean {
    const status = (error as { status?: unknown } | null)?.status;
    return status === 401 || status === 403 || status === 404;
}

/** Reject with `message` if `run` takes longer than `ms`. */
function withTimeout<T>(
    run: Promise<T>,
    ms: number,
    message: string,
): Promise<T> {
    return new Promise<T>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(message)), ms);
        run.then(
            (value) => {
                clearTimeout(timer);
                resolve(value);
            },
            (error) => {
                clearTimeout(timer);
                reject(error);
            },
        );
    });
}

export function createAuthStore(deps: AuthStoreDeps): AuthStore {
    const {
        client,
        fetchUser,
        fileTokens,
        loginTimeoutMs = DEFAULT_LOGIN_TIMEOUT_MS,
        fileTokenRefreshMs = FILE_TOKEN_REFRESH_MS,
        sessionRefreshBeforeMs = SESSION_REFRESH_BEFORE_MS,
        sessionRefreshMinIntervalMs = SESSION_REFRESH_MIN_INTERVAL_MS,
        sessionRefreshRetryMs = SESSION_REFRESH_RETRY_MS,
        now: nowMs = Date.now,
        timers = defaultTimers,
    } = deps;

    let snapshot: AuthSnapshot = { status: "loading", user: null };
    const listeners = new Set<() => void>();

    // Bumped whenever the credential changes. A profile read that started
    // before the bump must not publish: a stale "anonymous" answer would
    // overwrite the account that has just signed in.
    let generation = 0;
    let pending: Promise<AuthSnapshot> | null = null;
    let loadId = 0;
    let heartbeat: unknown = null;
    let sessionTimer: unknown = null;
    let sessionRenewing = false;
    // Earliest wall-clock time for the next renewal. Set after a success (so
    // clock skew cannot loop) and after a transient failure (retry spacing).
    let renewNotBefore = 0;

    const syncHeartbeat = () => {
        const signedIn = snapshot.status === "authenticated";
        if (signedIn && heartbeat === null) {
            heartbeat = timers.setInterval(() => {
                // A failed refresh must not surface as an unhandled rejection;
                // the next tick retries. File URLs just keep the old token.
                void fileTokens.ensure(true).catch(() => undefined);
            }, fileTokenRefreshMs);
        } else if (!signedIn && heartbeat !== null) {
            timers.clearInterval(heartbeat);
            heartbeat = null;
        }
    };

    const clearSessionTimer = () => {
        if (sessionTimer !== null) {
            timers.clearTimeout(sessionTimer);
            sessionTimer = null;
        }
    };

    /** Renew now; guarded so a timer + resume cannot refresh twice. */
    const renewNow = async (): Promise<void> => {
        if (
            sessionRenewing ||
            snapshot.status !== "authenticated" ||
            !client.isValid()
        ) {
            return;
        }
        sessionRenewing = true;
        const startedAt = generation;
        try {
            await client.renew();
            // The new token was saved by the SDK, which also notifies the
            // credential listener (so the profile is re-read). Keep the brake
            // even when the account changed under us: it only ever delays
            // the next renewal.
            renewNotBefore = nowMs() + sessionRefreshMinIntervalMs;
        } catch (error) {
            // A 401 from a refresh that started before an account switch
            // must not sign the new account out.
            if (startedAt !== generation) return;
            if (isCredentialGone(error)) {
                // Expired or revoked: settle anonymous so the guard sends
                // the user back to the login form.
                client.clear();
                return;
            }
            // Offline or PocketBase down: keep the session, retry later.
            renewNotBefore = nowMs() + sessionRefreshRetryMs;
        } finally {
            sessionRenewing = false;
            // A failed token read (0) or a still-fresh token schedules
            // nothing; otherwise this picks up the new expiry.
            syncSessionRefresh();
        }
    };

    /**
     * Schedules the next renewal three days before the token expires (or
     * later, when a recent attempt left a retry/brake time). Called on every
     * publish and after a renewal attempt settles.
     */
    const syncSessionRefresh = () => {
        clearSessionTimer();
        if (snapshot.status !== "authenticated") return;
        const expiresAt = client.expiresAt();
        if (!expiresAt) return;
        const now = nowMs();
        const delay =
            Math.max(expiresAt - sessionRefreshBeforeMs, renewNotBefore, now) -
            now;
        sessionTimer = timers.setTimeout(
            () => {
                sessionTimer = null;
                void renewNow();
            },
            Math.min(Math.max(delay, 0), MAX_TIMEOUT_MS),
        );
    };

    const publish = (next: AuthSnapshot) => {
        if (next.status === snapshot.status && next.user === snapshot.user) {
            return;
        }
        snapshot = next;
        syncHeartbeat();
        syncSessionRefresh();
        for (const listener of listeners) listener();
    };

    /** Publish unless the credential changed while the read was running. */
    const commit = (next: AuthSnapshot, startedAt: number) => {
        if (startedAt === generation) publish(next);
        return snapshot;
    };

    const read = (): Promise<AuthSnapshot> => {
        if (pending) return pending;
        const id = ++loadId;
        const startedAt = generation;
        pending = (async () => {
            const userId = client.userId();
            if (!client.isValid() || !userId) {
                fileTokens.clear();
                return commit({ status: "anonymous", user: null }, startedAt);
            }

            let user: User | null = null;
            try {
                // Protected files need a token before any avatar renders. A
                // token failure must not sign the user out: the heartbeat
                // retries it, while the profile and normal API keep working.
                [user] = await Promise.all([
                    fetchUser(userId),
                    fileTokens.ensure(true).catch(() => null),
                ]);
            } catch {
                user = null;
            }
            // A profile that cannot be read is not a valid session: the
            // screens throw on a null user, so treat it as signed out.
            return commit(
                user
                    ? { status: "authenticated", user }
                    : { status: "anonymous", user: null },
                startedAt,
            );
        })().finally(() => {
            // A newer read may have replaced this one; leave its slot alone.
            if (id === loadId) pending = null;
        });
        return pending;
    };

    /** The credential changed: whatever is in flight is already obsolete. */
    const restart = (): Promise<AuthSnapshot> => {
        generation += 1;
        pending = null;
        return read();
    };

    const waitForAuth = () => {
        if (pending) return pending;
        if (snapshot.status === "loading") return read();
        return Promise.resolve(snapshot);
    };

    const login = async (credentials: {
        email: string;
        password: string;
    }): Promise<LoginResult> => {
        try {
            await withTimeout(
                (async () => {
                    generation += 1;
                    pending = null;
                    await client.authenticate(
                        credentials.email,
                        credentials.password,
                    );
                    // PocketBase notifies `onChange` while authenticating, so
                    // this usually joins that read; it starts one otherwise.
                    await read();
                })(),
                loginTimeoutMs,
                LOGIN_TIMEOUT_MESSAGE,
            );
            return snapshot.status === "authenticated"
                ? { error: null }
                : { error: { message: PROFILE_FAILED_MESSAGE } };
        } catch (error) {
            // The timeout only bounds how long the form waits. If the
            // credential landed meanwhile, the session is real: the route
            // guard awaits the profile read, so reporting "登录超时" here
            // would send the user back to a form they already passed.
            if (client.isValid()) return { error: null };
            return { error: error as { message: string } };
        }
    };

    const logout = async () => {
        generation += 1;
        pending = null;
        client.clear();
        await read();
    };

    const unsubscribe = client.onChange(() => {
        void restart();
    });

    return {
        getSnapshot: () => snapshot,
        subscribe: (listener) => {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
        hydrate: read,
        waitForAuth,
        login,
        logout,
        refresh: () => {
            void read();
        },
        renewSession: async () => {
            if (
                snapshot.status !== "authenticated" ||
                sessionRenewing ||
                nowMs() < renewNotBefore
            ) {
                return;
            }
            const expiresAt = client.expiresAt();
            if (!expiresAt) return;
            if (expiresAt - nowMs() > sessionRefreshBeforeMs) return;
            await renewNow();
        },
        dispose: () => {
            unsubscribe();
            if (heartbeat !== null) {
                timers.clearInterval(heartbeat);
                heartbeat = null;
            }
            clearSessionTimer();
            listeners.clear();
        },
    };
}
