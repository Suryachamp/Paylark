from typing import Annotated

from fastapi import APIRouter, Header, Response, status

from app.api.deps import Conn, UserId
from app.config import get_settings
from app.errors import AppError
from app.schemas import RedeemRequest, RedeemResponse, Redemption, Reward, Wallet
from app.services import rewards as service

router = APIRouter(prefix="/api", tags=["rewards"])


@router.get("/wallet", response_model=Wallet)
def wallet(conn: Conn, user_id: UserId) -> Wallet:
    return service.get_wallet(conn, user_id)


@router.get("/rewards", response_model=list[Reward])
def catalogue(conn: Conn) -> list[Reward]:
    return service.catalogue(conn)


@router.get("/rewards/redemptions", response_model=list[Redemption])
def redemptions(conn: Conn, user_id: UserId) -> list[Redemption]:
    return service.history(conn, user_id)


@router.post(
    "/rewards/redeem",
    response_model=RedeemResponse,
    status_code=status.HTTP_201_CREATED,
    responses={
        200: {"description": "Replay of an earlier request with the same Idempotency-Key"},
        404: {"description": "Reward does not exist or is inactive"},
        409: {"description": "Not enough coins"},
        422: {"description": "Malformed request"},
        503: {"description": "Simulated failure (X-Simulate-Failure header, dev/demo only)"},
    },
)
def redeem(
    body: RedeemRequest,
    response: Response,
    conn: Conn,
    user_id: UserId,
    idempotency_key: Annotated[str | None, Header(max_length=128)] = None,
    x_simulate_failure: Annotated[str | None, Header()] = None,
) -> RedeemResponse:
    if x_simulate_failure and get_settings().enable_fault_injection:
        raise AppError(503, "simulated_failure", "Simulated failure: the redeem service is unavailable.")
    result, created = service.redeem(conn, user_id, body.reward_id, idempotency_key)
    if not created:
        response.status_code = status.HTTP_200_OK
    return result
