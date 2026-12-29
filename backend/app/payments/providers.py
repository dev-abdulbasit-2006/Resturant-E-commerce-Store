"""One class per gateway.

To connect a real gateway, fill in start() and verify() from the OFFICIAL document the
provider gives you, add its keys to config.py and .env, test in their sandbox, then set
ready = True. Keys alone are not enough: field names and signatures must match the document.
"""
import hashlib
import hmac
import secrets
from dataclasses import dataclass


@dataclass
class Result:
    ref: str       # our payment reference
    amount: int    # whole PKR, as confirmed by the gateway
    success: bool
    event_id: str  # the gateway's transaction id, used to ignore repeats


class BadSignature(Exception):
    pass


class JazzCashProvider:
    name = "jazzcash"  # wallet, and cards if enabled on the merchant account
    ready = False

    def start(self, ref: str, amount: int) -> dict:
        """Return {"url": ..., "fields": {...}} for the hosted payment page."""
        raise NotImplementedError("Fill in from the JazzCash integration document.")

    def verify(self, data: dict) -> Result:
        """Check the signature (raise BadSignature), then return a Result."""
        raise NotImplementedError("Fill in from the JazzCash integration document.")


class EasypaisaProvider(JazzCashProvider):
    name = "easypaisa"

    def start(self, ref: str, amount: int) -> dict:
        raise NotImplementedError("Fill in from the Easypaisa integration document.")

    def verify(self, data: dict) -> Result:
        raise NotImplementedError("Fill in from the Easypaisa integration document.")


class MockProvider:
    """Pretend gateway for testing. Signs its messages the way a real one would."""
    name = "mock"
    ready = True

    def __init__(self):
        self.secret = secrets.token_bytes(32)

    def sign(self, data: dict) -> str:
        text = "|".join(str(data[k]) for k in ("ref", "amount", "success", "event_id"))
        return hmac.new(self.secret, text.encode(), hashlib.sha256).hexdigest()

    def start(self, ref: str, amount: int) -> dict:
        return {"mock": True}

    def verify(self, data: dict) -> Result:
        try:
            if not hmac.compare_digest(self.sign(data), str(data["signature"])):
                raise BadSignature
            return Result(str(data["ref"]), int(data["amount"]), data["success"] is True, str(data["event_id"]))
        except (KeyError, ValueError, TypeError):
            raise BadSignature


PROVIDERS = {p.name: p for p in (MockProvider(), JazzCashProvider(), EasypaisaProvider())}
