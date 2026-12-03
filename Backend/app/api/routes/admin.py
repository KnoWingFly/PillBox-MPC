from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, Header, Request, Response, status
from pydantic import BaseModel, Field

from app.api.deps import DbSession, SettingsDep
from app.schemas.admin import ProvisionDeviceIn, ProvisionDeviceOut, RotateSecretOut
from app.services import provisioning

ProvisioningToken = Annotated[str | None, Header(alias="X-Provisioning-Token")]


def _require_provisioning_token(request: Request, settings: SettingsDep, token: ProvisioningToken = None) -> None:
    """Guards every /admin route: one place checks the token and logs rejected ones."""
    provisioning.check_provisioning_token(settings, token, request.client.host if request.client else None)


router = APIRouter(
    prefix="/admin", tags=["admin (provisioning)"], dependencies=[Depends(_require_provisioning_token)]
)


class RotateSecretIn(BaseModel):
    device_secret: str | None = Field(None, max_length=256)


@router.post("/devices", response_model=ProvisionDeviceOut, status_code=status.HTTP_201_CREATED)
async def provision_device(body: ProvisionDeviceIn, db: DbSession, settings: SettingsDep) -> ProvisionDeviceOut:
    """Registers a device at the 'factory'. Returns its secret exactly once."""
    return await provisioning.provision(db, body, settings)


@router.post("/devices/{device_code}/rotate-secret", response_model=RotateSecretOut)
async def rotate_device_secret(
    device_code: str, body: RotateSecretIn, db: DbSession, settings: SettingsDep
) -> RotateSecretOut:
    return await provisioning.rotate_secret(db, device_code, body.device_secret, settings)


@router.post("/devices/{device_code}/reset", status_code=status.HTTP_204_NO_CONTENT)
async def reset_device(device_code: str, db: DbSession) -> Response:
    """Factory reset: unpairs the device and deletes its schedules, doses, stock and notifications."""
    await provisioning.factory_reset(db, device_code, datetime.now(UTC))
    return Response(status_code=status.HTTP_204_NO_CONTENT)
