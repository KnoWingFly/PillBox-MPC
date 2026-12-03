"""Floors for shared secrets and the docs switch (audit S5, S6, S7, S10)."""

import logging

import httpx
import asyncpg
import pytest
from pydantic import ValidationError

from app.core.config import JWT_SECRET_MIN_LENGTH, STRONG_SECRET_MIN_LENGTH, Settings
from app.core.errors import AppError
from app.services import provisioning
from tests.constants import TEST_PROVISIONING_TOKEN
from tests.helpers import API

DB_URL = "postgresql://user:pass@localhost:5432/unused_test"
ADMIN = {"X-Provisioning-Token": TEST_PROVISIONING_TOKEN}


def _settings(**values: object) -> Settings:
    # _env_file=None: only the values given here (plus real env vars) count.
    return Settings(_env_file=None, database_url=DB_URL, **values)  # type: ignore[call-arg]


def test_short_jwt_secret_is_refused() -> None:
    with pytest.raises(ValidationError, match="JWT_ACCESS_SECRET"):
        _settings(jwt_access_secret="x" * (JWT_SECRET_MIN_LENGTH - 1))
    assert _settings(jwt_access_secret="x" * JWT_SECRET_MIN_LENGTH).jwt_access_secret is not None


def test_short_provisioning_token_disables_provisioning() -> None:
    assert _settings(provisioning_token="x" * (STRONG_SECRET_MIN_LENGTH - 1)).provisioning_token_too_short
    assert not _settings(provisioning_token="x" * STRONG_SECRET_MIN_LENGTH).provisioning_token_too_short
    assert not _settings().provisioning_token_too_short


def test_short_provisioning_token_answers_404() -> None:
    settings = _settings(provisioning_token="x" * (STRONG_SECRET_MIN_LENGTH - 1))
    with pytest.raises(AppError) as caught:
        provisioning.check_provisioning_token(settings, "x" * (STRONG_SECRET_MIN_LENGTH - 1))
    assert caught.value.status_code == 404


def test_rejected_provisioning_token_is_logged_without_the_token(caplog: pytest.LogCaptureFixture) -> None:
    settings = _settings(provisioning_token=TEST_PROVISIONING_TOKEN)
    wrong = "y" * STRONG_SECRET_MIN_LENGTH
    with caplog.at_level(logging.WARNING, logger=provisioning.logger.name), pytest.raises(AppError) as caught:
        provisioning.check_provisioning_token(settings, wrong, "203.0.113.7")
    assert caught.value.status_code == 401
    record = next(r for r in caplog.records if r.getMessage() == "provisioning_token_rejected")
    assert record.client_ip == "203.0.113.7"
    assert wrong not in caplog.text


def test_device_secret_floor_cannot_be_lowered() -> None:
    assert _settings(device_secret_min_length=16).device_secret_min_length == STRONG_SECRET_MIN_LENGTH
    assert _settings(device_secret_min_length=64).device_secret_min_length == 64


@pytest.mark.parametrize(
    ("environment", "override", "expected"),
    [
        ("development", None, True),
        ("production", None, False),
        ("Production", None, False),
        ("production", True, True),
        ("development", False, False),
    ],
)
def test_docs_switch(environment: str, override: bool | None, expected: bool) -> None:
    assert _settings(environment=environment, api_docs_enabled=override).docs_enabled is expected


async def test_short_custom_device_secret_is_422(client: httpx.AsyncClient, db: asyncpg.Connection) -> None:
    res = await client.post(
        f"{API}/admin/devices", json={"device_secret": "x" * (STRONG_SECRET_MIN_LENGTH - 1)}, headers=ADMIN
    )
    assert res.status_code == 422, res.text
    assert res.json()["error"]["code"] == "DEVICE_SECRET_TOO_SHORT"
