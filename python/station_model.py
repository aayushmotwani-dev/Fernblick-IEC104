"""Small educational model. No real switching equipment is connected."""
from dataclasses import dataclass
from time import monotonic

@dataclass
class StationModel:
    remote: bool = True
    maintenance: bool = False
    high_load: bool = False
    mains_available: bool = True
    battery_low: bool = False
    breaker_closed: bool = False
    moving: bool = False
    target_closed: bool = False
    completes_at: float = 0.0
    last_result: str = 'Noch kein Befehl'

    def command(self, close: bool):
        # The station decides; disabling a dashboard button is not an interlock.
        if not self.remote:
            accepted, reason = False, 'Vor-Ort-Betrieb'
        elif self.moving:
            accepted, reason = False, 'Schaltung laeuft'
        elif close and self.maintenance:
            accepted, reason = False, 'Wartungssperre verhindert Einschalten'
        else:
            accepted, reason = True, 'Befehl angenommen'
            self.target_closed = close
            if self.breaker_closed != close:
                self.moving = True
                self.completes_at = monotonic() + 0.5
        self.last_result = reason
        return accepted, reason

    def tick(self, now=None):
        if self.moving and (monotonic() if now is None else now) >= self.completes_at:
            self.breaker_closed = self.target_closed
            self.moving = False
            self.last_result = 'Zielstellung erreicht'

    def values(self):
        return {
            1001: 19.8 if self.high_load and self.breaker_closed else 20.0,
            1002: (110.0 if self.high_load else 65.0) if self.breaker_closed else 0.0,
            2001: 0 if self.moving else (2 if self.breaker_closed else 1),
            2002: self.remote, 2003: self.maintenance,
            2101: not self.mains_available, 2102: self.battery_low,
        }
