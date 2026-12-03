"""GET /notifications?created_from=&created_before= (the app's "Rentang Tanggal" filter)."""

import uuid
from datetime import UTC, datetime, timedelta, timezone

import asyncpg
import httpx

from tests.helpers import API, create_caregiver, paired_device

WIB = timezone(timedelta(hours=7))


async def _add(db: asyncpg.Connection, user_id: uuid.UUID, elderly_id: str, created_at: datetime, read: bool) -> str:
    return str(
        await db.fetchval(
            "INSERT INTO notifications (user_id, elderly_id, type, severity, message, is_read, created_at) "
            "VALUES ($1, $2, 'DOSE_TAKEN', 'INFO', 'x', $3, $4) RETURNING id",
            user_id, uuid.UUID(elderly_id), read, created_at,
        )
    )


async def test_range_is_half_open_and_keeps_the_unread_badge(client: httpx.AsyncClient, db: asyncpg.Connection) -> None:
    owner = await create_caregiver(db, "Owner")
    device = await paired_device(client, owner)
    # Three WIB days: 23:59 on 24 Oct, 00:00 and 12:00 on 25 Oct, 00:00 on 26 Oct. All unread.
    times = [
        datetime(2026, 10, 24, 23, 59, tzinfo=WIB),
        datetime(2026, 10, 25, 0, 0, tzinfo=WIB),
        datetime(2026, 10, 25, 12, 0, tzinfo=WIB),
        datetime(2026, 10, 26, 0, 0, tzinfo=WIB),
    ]
    ids = [await _add(db, owner.id, device.elderly_id, t, read=False) for t in times]

    # "25 Okt" in the pillbox's timezone: [25 Oct 00:00 WIB, 26 Oct 00:00 WIB).
    params = {
        "created_from": datetime(2026, 10, 25, tzinfo=WIB).isoformat(),
        "created_before": datetime(2026, 10, 26, tzinfo=WIB).isoformat(),
    }
    res = await client.get(f"{API}/notifications", params=params, headers=owner.headers)
    assert res.status_code == 200
    page = res.json()
    assert [n["id"] for n in page["data"]] == [ids[2], ids[1]]  # newest first, both ends handled
    assert page["total"] == 2
    assert page["unread_count"] == 4  # the badge counts the whole pillbox, like `tab`

    # One open end only.
    only_from = {"created_from": times[2].astimezone(UTC).isoformat()}
    res = await client.get(f"{API}/notifications", params=only_from, headers=owner.headers)
    assert [n["id"] for n in res.json()["data"]] == [ids[3], ids[2]]


async def test_range_needs_offsets_and_order(client: httpx.AsyncClient, db: asyncpg.Connection) -> None:
    owner = await create_caregiver(db, "Owner")

    naive = await client.get(f"{API}/notifications", params={"created_from": "2026-10-25T00:00:00"}, headers=owner.headers)
    assert naive.status_code == 422 and naive.json()["error"]["code"] == "VALIDATION_ERROR"

    same = datetime(2026, 10, 25, tzinfo=WIB).isoformat()
    empty = await client.get(
        f"{API}/notifications", params={"created_from": same, "created_before": same}, headers=owner.headers
    )
    assert empty.status_code == 422 and empty.json()["error"]["code"] == "VALIDATION_ERROR"
