"""Our agreed station address and information-object addresses (IOAs)."""
import c104

CA = 1
POINTS = {
    1001: ('voltage', 'Spannung', 'kV', c104.Type.M_ME_NC_1),
    1002: ('current', 'Strom', 'A', c104.Type.M_ME_NC_1),
    2001: ('breaker', 'Leistungsschalter', '', c104.Type.M_DP_NA_1),
    2002: ('remote', 'Fernbetrieb', '', c104.Type.M_SP_NA_1),
    2003: ('maintenance', 'Wartungssperre', '', c104.Type.M_SP_NA_1),
    2101: ('on_battery', 'USV-Batteriebetrieb', '', c104.Type.M_SP_NA_1),
    2102: ('battery_low', 'USV-Batterie schwach', '', c104.Type.M_SP_NA_1),
}
COMMAND_IOA = 3001

def plain(value):
    if isinstance(value, c104.Double):
        return int(value.value)
    return value
