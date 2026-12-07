from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# Backend/ (this file is Backend/app/core/config.py). Anchoring the .env path
# here makes it independent of the directory the server is launched from,
# which matters in a monorepo (Backend/, Mobile/, SmartDevice/).
BACKEND_DIR = Path(__file__).resolve().parents[2]

# Floors for the shared secrets. JWT_ACCESS_SECRET matches the auth server's own check
# (Mobile/src/server/env.ts). 43 = a 256-bit value in base64url (secrets.token_urlsafe(32)),
# the length of every secret the server and the emulator generate.
JWT_SECRET_MIN_LENGTH = 32
STRONG_SECRET_MIN_LENGTH = 43
PRODUCTION_ENVIRONMENT = "production"


class Settings(BaseSettings):
    # Priority: real environment variables > .env file > defaults.
    # Env var names are case-insensitive (pydantic-settings default).
    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
        # `BATTERY_RATED_DAYS=` (empty) in .env means "unset", not "".
        env_ignore_empty=True,
    )

    app_name: str = "PillCare API"
    environment: str = "development"
    debug: bool = False
    # Serve /docs, /redoc and /openapi.json. Unset = on everywhere except ENVIRONMENT=production,
    # so a hosted API does not publish its full surface (audit S7).
    api_docs_enabled: bool | None = None
    log_level: str = "INFO"
    log_json: bool = True

    # --- Database -------------------------------------------------------
    # Supabase URI: session pooler (5432) or direct for a deployed backend, transaction pooler
    # (6543) for several dev laptops sharing one project (.env.example, README).
    database_url: str
    # "auto" = transaction mode when the URL's port is 6543. See app/db/session.py.
    db_pooler_mode: Literal["auto", "session", "transaction"] = "auto"
    # Kept small on purpose: every running backend (each teammate's laptop) takes
    # up to db_pool_size + db_max_overflow connections from the SAME Supabase project.
    db_pool_size: int = 3
    db_max_overflow: int = 2
    # Background passes (rules engine, presence) have their own pool, so requests and passes
    # never wait for each other's connections. Counts toward the same database client limit.
    background_db_pool_size: int = Field(1, ge=1)
    background_db_max_overflow: int = Field(1, ge=0)
    # Seconds a request waits for a free pooled connection before failing with 503.
    db_pool_timeout_seconds: float = 10.0
    # Connections opened at startup (warm_pool). They stay open in the pool.
    db_pool_warm_connections: int = 1
    # Startup gives up warming the pool after this long (the app starts anyway).
    db_pool_warm_timeout_seconds: float = 15.0
    db_connect_timeout_seconds: float = 10.0
    # Server-side statement deadline, so one stuck query cannot hold a connection forever.
    db_command_timeout_seconds: float = 30.0
    # Retry-After sent with 503 SERVICE_UNAVAILABLE (pool exhausted, database unreachable).
    db_unavailable_retry_after_seconds: int = 5
    # Postgres lock_timeout: a statement waiting this long for a row lock fails (503) instead of
    # holding its pooled connection. Not sent through the transaction pooler (see .env.example).
    # None = no limit.
    db_lock_timeout_ms: int | None = Field(5000, ge=1)
    # NullPool opens a fresh connection per session. Used by the test suite so
    # pooled asyncpg connections never cross event loops.
    db_use_null_pool: bool = False
    # pre_ping costs THREE extra DB round trips on EVERY session checkout
    # (each request and each background pass): SQLAlchemy's asyncpg dialect
    # pings with BEGIN, "SELECT ;", ROLLBACK. On a remote database that is
    # the single largest fixed cost. Turning it off is safe only together with a
    # recycle age shorter than the pooler's idle timeout.
    db_pool_pre_ping: bool = True
    # Seconds after which a pooled connection is replaced on checkout; -1 = never.
    db_pool_recycle_seconds: int = -1

    cors_origins: list[str] = ["http://localhost:8081"]
    # Bodies above this are refused with 413 before parsing. A full telemetry batch
    # (TELEMETRY_MAX_BATCH_SIZE events) is far below it.
    max_request_body_bytes: int = Field(1_048_576, ge=1)

    # --- Caregiver auth -------------------------------------------------
    # "app_jwt": HS256 access tokens issued by the Mobile server
    #   (Mobile/src/server/tokens.ts, secret JWT_ACCESS_SECRET, sub = users.id).
    # "supabase": Supabase Auth access tokens verified against the project JWKS;
    #   sub is mapped to users through auth_identities.supabase_user_id.
    auth_mode: Literal["app_jwt", "supabase"] = "app_jwt"
    jwt_access_secret: SecretStr | None = None
    # Seconds the user behind a verified access token is reused without a database lookup (every
    # request needs it). A changed language/timezone or a deleted account shows after at most this
    # long (access tokens stay valid until they expire anyway). 0 = look it up on every request.
    auth_user_cache_seconds: int = Field(30, ge=0)
    auth_user_cache_max_entries: int = Field(10000, ge=1)
    supabase_url: str | None = None
    supabase_jwt_audience: str = "authenticated"

    # --- Device auth / provisioning -------------------------------------
    # Enables POST /api/v1/admin/devices (factory provisioning). Unset = disabled.
    # Needs at least STRONG_SECRET_MIN_LENGTH characters: a shorter token leaves provisioning
    # disabled (logged at startup) rather than stopping the whole API (audit S5).
    provisioning_token: SecretStr | None = None
    # Floor for a device-chosen secret at provisioning/rotation; never below 256 bits (audit S10).
    device_secret_min_length: int = STRONG_SECRET_MIN_LENGTH

    # --- Presence (online/offline) --------------------------------------
    device_heartbeat_interval_seconds: int = 15
    device_heartbeat_timeout_seconds: int = 45
    presence_check_interval_seconds: int = 5
    # Minimum time a device must stay offline before DEVICE_OFFLINE is written.
    # Each caregiver's notification_preferences.device_offline_after_minutes
    # can only make it longer.
    device_offline_notify_grace_seconds: int = 120
    ws_auth_timeout_seconds: float = 10.0
    # /ws/app: a send that takes longer drops that socket (the app reconnects and polls meanwhile).
    app_ws_send_timeout_seconds: float = 5.0
    # /ws/app: a device status that changed only last_seen_at / device_time is pushed at most this
    # often per device (real changes go at once). Matches the app's poll while the socket is live.
    app_ws_device_push_min_interval_seconds: int = 60
    command_ack_timeout_seconds: float = 10.0
    # /ws/device: a send (or close) that takes longer drops that socket, so a stalled pillbox
    # connection cannot hang the caregiver request that notifies it. The device reconnects.
    device_ws_send_timeout_seconds: float = Field(5.0, gt=0)
    # Recent device commands kept in memory for diagnostics.
    device_command_history_size: int = Field(200, ge=1)

    # --- Rules engine ---------------------------------------------------
    rules_engine_interval_seconds: int = 30
    rules_engine_lookback_days: int = 1
    # Schedules handled between event-loop yields in materialize_due_doses (bounds the stall a
    # pass causes for requests to a few milliseconds).
    rules_engine_yield_every_schedules: int = Field(500, ge=1)
    # PENDING doses decided MISSED per transaction; a backlog pass commits in chunks so it never
    # holds thousands of row locks (and one pooled connection) at once.
    rules_engine_decide_chunk_size: int = Field(500, ge=1)
    # Extra wait after a dose deadline for in-flight telemetry.
    missed_decision_grace_seconds: int = 60
    # After a device reconnects, wait this long for its buffered flush.
    offline_flush_wait_seconds: int = 60
    # If the device stays offline this long past the deadline, decide MISSED
    # anyway so caregivers are not left uninformed (a later flush can still
    # upgrade the dose to TAKEN).
    offline_max_wait_minutes: int = 360
    # A "taken" event this many minutes before window_start still counts.
    dose_early_accept_minutes: int = 15
    # A dose taken up to this many whole minutes after window_end still counts as ON TIME
    # (delay_minutes = 0, DOSE_TAKEN, TAKEN_ON_TIME), because an elderly person needs a moment to
    # reach the box. Later than that it is late and delay_minutes is the real delay. Never reaches
    # the slot's tolerance: see adherence.on_time_grace. 0 = on time only until window_end.
    on_time_grace_minutes: int = Field(10, ge=0, le=60)

    # --- Telemetry ------------------------------------------------------
    telemetry_max_batch_size: int = 500
    # Emulator RTC can be fast-forwarded; events further in the future than
    # this are rejected.
    telemetry_max_future_skew_minutes: int = 10080
    # Dose and door events older than this (device time) are rejected per event instead of
    # creating dose rows for a date the device clock invented. Long enough for a multi-day
    # offline buffer flush.
    telemetry_max_past_skew_minutes: int = 10080
    # A buffered BATTERY_STATUS older than this many heartbeat intervals does not overwrite the
    # battery level a fresher heartbeat already reported.
    telemetry_fresh_heartbeat_intervals: int = Field(2, ge=1)

    # --- Thresholds -----------------------------------------------------
    low_battery_threshold_percent: int = 20
    # Battery must climb this far above the threshold before a new
    # LOW_BATTERY notification can fire (prevents flapping around 20%).
    low_battery_hysteresis_percent: int = 5
    # wifi_rssi_dbm >= strong -> "KUAT", >= medium -> "SEDANG", else "LEMAH".
    wifi_rssi_strong_dbm: int = -60
    wifi_rssi_medium_dbm: int = -75
    low_stock_threshold_units: int = 3
    # A heartbeat repeating the stock counts this process last wrote skips the upsert, but at
    # least this often the counts are written again (fixes changes made by another writer).
    stock_cache_rewrite_seconds: int = 300
    stock_capacity_per_slot: int = 30
    clock_drift_tolerance_seconds: int = 60
    # Judge doses (rules engine) and show the app's day by the DEVICE clock as last reported
    # (rtc_time, rtc_speed), so a lab clock moved or sped up on the emulator stays consistent
    # end to end. A real device's RTC is on real time, so this changes nothing for it.
    # See app/services/device_clock.py.
    follow_device_clock: bool = True
    # The device clock is followed only while it is within this distance of server time; outside
    # it (RTC reset after a dead backup battery, a wildly wrong clock) server time is used, so a
    # bad clock can neither hold back nor invent MISSED alerts. Default = the 7-day future skew.
    device_clock_max_skew_minutes: int = Field(10080, ge=1)

    # --- Missed dose taken late ("Buka bilik sekarang", app/services/late_dose.py) -----
    # How long the re-opened chamber stays popped up.
    late_release_minutes: int = Field(15, ge=1, le=120)
    # A missed dose may still be taken until this fraction of the way from its schedule
    # time to the device's next dose (any slot); later it would come too close to the next
    # dose (double dose). 0.5 = halfway.
    late_release_cutoff_fraction: float = Field(0.5, gt=0, le=1)
    # Days after a missed dose searched for "the next dose" that bounds its late release.
    late_release_lookahead_days: int = Field(2, ge=1)
    # Rated runtime of a full battery, used for estimated_battery_days_remaining.
    # Unset = the estimate is returned as null.
    battery_rated_days: float | None = None
    # Wrong device PINs allowed per device (all users together) per window (attempt_counters).
    pin_max_attempts: int = Field(5, ge=1)
    pin_lockout_seconds: int = Field(300, ge=1)
    # POST /pairing/scan calls allowed per user per window.
    pairing_scan_max_attempts: int = Field(30, ge=1)
    pairing_scan_window_seconds: int = Field(300, ge=1)

    # Phone push through the Expo Push API (services/push.py). Off = notifications reach open apps
    # (/ws/app) and polling only. EXPO_ACCESS_TOKEN is needed only when "enhanced push security"
    # is on in the Expo dashboard; it is a secret.
    push_enabled: bool = True
    expo_push_send_url: str = "https://exp.host/--/api/v2/push/send"
    expo_push_receipts_url: str = "https://exp.host/--/api/v2/push/getReceipts"
    expo_access_token: SecretStr | None = None
    expo_push_batch_size: int = Field(100, ge=1, le=100)  # Expo: at most 100 messages per request
    expo_push_receipts_batch_size: int = Field(1000, ge=1, le=1000)  # Expo: at most 1000 ids
    expo_push_timeout_seconds: float = Field(10.0, gt=0)
    # Expo asks to read receipts about 15 minutes after sending; 0 = do not read them.
    expo_push_receipt_delay_seconds: int = Field(900, ge=0)
    # A push older than this is dropped by Apple/Google instead of arriving late (a day-old
    # "missed dose" is noise; the app's notification list still has it).
    expo_push_ttl_seconds: int = Field(86400, ge=0)
    expo_push_android_channel_id: str | None = None

    # Caregivers and invitations (services/elderly.py, services/invitations.py).
    # Invitations (by email or by code) a user may create per window.
    caregiver_invite_max_attempts: int = Field(20, ge=1)
    caregiver_invite_window_seconds: int = Field(3600, ge=1)
    # Caregivers (any role) one elderly profile may have.
    max_caregivers_per_elderly: int = Field(10, ge=1)
    # An invitation code is single-use and expires after this many days.
    invitation_ttl_days: int = Field(7, ge=1)
    # Invitation code previews/accepts allowed per user per window (codes cannot be guessed).
    invitation_code_max_attempts: int = Field(10, ge=1)
    invitation_code_window_seconds: int = Field(900, ge=1)

    # Used when pairing a device and neither the request nor the caregiver
    # profile has a valid IANA timezone.
    default_device_timezone: str = "Asia/Jakarta"

    # Elderly profile validation (POST/PUT /elderly): birth_date must not be in the
    # future nor older than this many years; full_name needs at least this many chars.
    elderly_max_age_years: int = Field(120, ge=1)
    elderly_name_min_length: int = Field(2, ge=1)

    enable_background_tasks: bool = True
    # A failing background pass waits interval * 2^failures (capped) before the next try.
    background_max_backoff_exponent: int = Field(4, ge=0)
    background_max_backoff_seconds: float = Field(300.0, gt=0)
    # /health reports a loop "stale" when it finished no pass for this many of its intervals.
    background_stale_after_intervals: int = Field(4, ge=1)
    # GET /journal/summary: longest period allowed in one request.
    journal_max_summary_days: int = Field(366, ge=1)
    default_page_limit: int = 20
    max_page_limit: int = 100

    # Structured "perf_timing" log lines with durations (core/timing.py).
    # Off by default; when off the instrumentation is a single bool check.
    perf_timing_logs: bool = False

    @field_validator("jwt_access_secret")
    @classmethod
    def _jwt_secret_long_enough(cls, v: SecretStr | None) -> SecretStr | None:
        if v is not None and len(v.get_secret_value()) < JWT_SECRET_MIN_LENGTH:
            raise ValueError(f"JWT_ACCESS_SECRET must be at least {JWT_SECRET_MIN_LENGTH} characters")
        return v

    @field_validator("device_secret_min_length")
    @classmethod
    def _device_secret_floor(cls, v: int) -> int:
        # An old .env with a lower value (16 was the former default) is raised to the floor
        # instead of stopping the server.
        return max(v, STRONG_SECRET_MIN_LENGTH)

    @field_validator("supabase_url")
    @classmethod
    def _strip_trailing_slash(cls, v: str | None) -> str | None:
        return v.rstrip("/") if v else v

    @field_validator("database_url")
    @classmethod
    def _force_asyncpg_driver(cls, v: str) -> str:
        for prefix in ("postgres://", "postgresql://"):
            if v.startswith(prefix):
                return "postgresql+asyncpg://" + v[len(prefix):]
        return v

    @property
    def provisioning_token_too_short(self) -> bool:
        token = self.provisioning_token
        return token is not None and len(token.get_secret_value()) < STRONG_SECRET_MIN_LENGTH

    @property
    def docs_enabled(self) -> bool:
        if self.api_docs_enabled is not None:
            return self.api_docs_enabled
        return self.environment.lower() != PRODUCTION_ENVIRONMENT

    @property
    def jwks_url(self) -> str:
        return f"{self.supabase_url}/auth/v1/.well-known/jwks.json"

    @property
    def jwt_issuer(self) -> str:
        return f"{self.supabase_url}/auth/v1"


# Cached so the .env file is read once, not per request. Use it as a
# dependency (Depends(get_settings)) so tests can override it via
# app.dependency_overrides.
@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]
