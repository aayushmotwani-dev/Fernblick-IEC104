PROGRAM PLC_PRG
VAR
    // Simulated station inputs. These do not represent real hardware.
    xRemoteEnabled : BOOL := TRUE;
    xHighLoad : BOOL := FALSE;
    xMainsAvailable : BOOL := TRUE;
    xBatteryLow : BOOL := FALSE;

    // Command interface: set direction, then increment command number.
    xOpenCommand : BOOL;
    xCloseCommand : BOOL;
    udiCommandNumber : UDINT;

    // Feedback and telemetry. Command and position are separate.
    xBreakerClosed : BOOL := FALSE;
    xCommandLocked : BOOL;
    xCommandAccepted : BOOL;
    xCommandRejected : BOOL;
    xMoving : BOOL;
    rVoltage_kV : REAL := 20.0;
    rCurrent_A : REAL;
    xUSVOnBattery : BOOL;
    xUSVAlarm : BOOL;
    sCommandResult : STRING(80) := 'Noch kein Befehl';

    // Internal state, kept separate from the command interface.
    udiHandledCommand : UDINT;
    xTargetClosed : BOOL;
    fbTravelTime : TON;
END_VAR

// Local operation disables both remote opening and remote closing.
xCommandLocked := NOT xRemoteEnabled;

// A changing number detects repeated identical commands as new requests.
IF udiCommandNumber <> udiHandledCommand THEN
    udiHandledCommand := udiCommandNumber;
    xCommandAccepted := FALSE;
    xCommandRejected := FALSE;

    IF xCommandLocked THEN
        xCommandRejected := TRUE;
        sCommandResult := 'Abgelehnt: Vor-Ort-Betrieb';
    ELSIF xMoving THEN
        xCommandRejected := TRUE;
        sCommandResult := 'Abgelehnt: Schaltung laeuft';
    ELSIF xOpenCommand = xCloseCommand THEN
        xCommandRejected := TRUE;
        sCommandResult := 'Abgelehnt: Richtung ungueltig';
    ELSE
        xCommandAccepted := TRUE;
        xTargetClosed := xCloseCommand;
        IF xTargetClosed = xBreakerClosed THEN
            sCommandResult := 'Angenommen: Stellung bereits erreicht';
        ELSE
            xMoving := TRUE;
            sCommandResult := 'Angenommen: Schaltung laeuft';
        END_IF;
    END_IF;
END_IF;

// Simulated mechanical delay: acceptance precedes position feedback.
fbTravelTime(IN := xMoving, PT := T#500ms);
IF fbTravelTime.Q THEN
    xBreakerClosed := xTargetClosed;
    xMoving := FALSE;
    sCommandResult := 'Rueckmeldung: Zielstellung erreicht';
    // Reset now so a new request on the next scan gets its full delay.
    fbTravelTime(IN := FALSE, PT := T#500ms);
END_IF;

// Simple, deliberately understandable station model.
rVoltage_kV := 20.0;
IF xBreakerClosed THEN
    IF xHighLoad THEN
        rVoltage_kV := 19.8;
        rCurrent_A := 110.0;
    ELSE
        rCurrent_A := 65.0;
    END_IF;
ELSE
    rCurrent_A := 0.0;
END_IF;

// USV = unterbrechungsfreie Stromversorgung. Monitoring only.
xUSVOnBattery := NOT xMainsAvailable;
xUSVAlarm := xUSVOnBattery OR xBatteryLow;
