"""Checks the PLC logic in the CODESYS simulation. No real PLC is needed.

Start it with Test-PLC.cmd.
The script works on a temporary copy, so the project file stays unchanged.
"""
import os
import shutil
import sys
import tempfile
import scriptengine as se

here = os.path.dirname(os.path.abspath(sys.argv[0] if sys.argv and sys.argv[0] else __file__))
folder = tempfile.mkdtemp()
copy = os.path.join(folder, 'Ferntechnik-FBD.project')
shutil.copy(os.path.join(here, 'Ferntechnik-FBD.project'), copy)
p = se.projects.open(copy, update_flags=se.VersionUpdateFlags.NoUpdates | se.VersionUpdateFlags.SilentMode)
pou = [o for o in p.find('PLC_PRG', True) if hasattr(o, 'textual_declaration')][0]
assert not hasattr(pou, 'textual_implementation'), 'Expected graphical POU'
dev = p.find('PLCWinNT', True)[0]
dev.set_simulation_mode(True)
assert dev.get_simulation_mode(), 'Refusing non-simulation login'
app = p.active_application
app.build()
results = []
with se.online.create_online_application(app) as plc:
    plc.timeout = 15000
    plc.login(se.OnlineChangeOption.Never, False)
    assert plc.is_logged_in
    plc.start()
    se.system.delay(800)
    def read(name):
        return str(plc.read_value('PLC_PRG.' + name)).strip()
    def write(values, delay=700):
        for name, value in values.items():
            if name != 'udiCommandNumber':
                plc.set_prepared_value('PLC_PRG.' + name, str(value))
        plc.write_prepared_values()
        if 'udiCommandNumber' in values:
            # Online writes are not a transactional multi-variable process image.
            # Set directions/mode first, then issue the new request number.
            plc.set_prepared_value('PLC_PRG.udiCommandNumber', str(values['udiCommandNumber']))
            plc.write_prepared_values()
        if delay > 0:
            se.system.delay(delay)
    def check(label, expected):
        keys = list(expected)
        actual = dict(zip(keys, [str(v).strip() for v in plc.read_values(tuple('PLC_PRG.' + key for key in keys))]))
        for key, wanted in expected.items():
            got = actual[key]
            if wanted in ('TRUE','FALSE'):
                assert got.upper() == wanted, '%s: %s=%s' % (label,key,got)
            elif key == 'sCommandResult':
                assert wanted in got, '%s: %s' % (label,got)
            else:
                assert abs(float(got.split('#')[-1].rstrip('ms')) - float(wanted)) < .01, '%s: %s=%s' % (label,key,got)
        results.append(label)
        print('PASS ' + label)
    try:
        check('Initial open', {'xBreakerClosed':'FALSE','rCurrent_A':'0','rVoltage_kV':'20','xUSVAlarm':'FALSE'})
        write({'xCloseCommand':'TRUE','xOpenCommand':'FALSE'},80)
        check('Direction alone is not a command', {'xMoving':'FALSE','xBreakerClosed':'FALSE','xCommandAccepted':'FALSE'})
        write({'udiCommandNumber':'1'},70)
        check('Accepted before position feedback', {'xCommandAccepted':'TRUE','xMoving':'TRUE','xBreakerClosed':'FALSE'})
        # Online reads/writes can outlast 500 ms. Seed a busy state while STOPPED
        # so this branch check is independent of PC/API timing, then resume.
        plc.stop()
        write({'xMoving':'TRUE','xTargetClosed':'TRUE','xBreakerClosed':'FALSE',
               'xCloseCommand':'FALSE','xOpenCommand':'TRUE','udiCommandNumber':'2'},0)
        plc.start()
        se.system.delay(80)
        check('Busy state rejects new request (seeded while stopped)', {'xCommandRejected':'TRUE','xCommandAccepted':'FALSE','xTargetClosed':'TRUE'})
        se.system.delay(650)
        check('Original movement reaches close', {'xBreakerClosed':'TRUE','xMoving':'FALSE','rCurrent_A':'65'})
        check('Timer reset in feedback cycle', {'fbTravelTime.Q':'FALSE','fbTravelTime.ET':'0'})
        write({'xCloseCommand':'TRUE','xOpenCommand':'FALSE','udiCommandNumber':'3'},80)
        check('Already closed accepted without movement', {'xCommandAccepted':'TRUE','xCommandRejected':'FALSE','xMoving':'FALSE','sCommandResult':'already at target'})
        write({'xHighLoad':'TRUE'})
        check('High load measurements', {'rVoltage_kV':'19.8','rCurrent_A':'110'})
        write({'xRemoteEnabled':'FALSE'})
        write({'xCloseCommand':'FALSE','xOpenCommand':'TRUE','udiCommandNumber':'4'})
        check('Local rejects remote open', {'xCommandLocked':'TRUE','xCommandRejected':'TRUE','xBreakerClosed':'TRUE','sCommandResult':'local mode'})
        write({'xCloseCommand':'TRUE','xOpenCommand':'FALSE','udiCommandNumber':'5'})
        check('Local rejects remote close', {'xCommandRejected':'TRUE','xBreakerClosed':'TRUE'})
        write({'xRemoteEnabled':'TRUE','xOpenCommand':'TRUE','xCloseCommand':'FALSE','udiCommandNumber':'6'},70)
        check('Fresh opening observed before feedback', {'xMoving':'TRUE','xBreakerClosed':'TRUE','xCommandAccepted':'TRUE'})
        se.system.delay(650)
        check('Open feedback and no current', {'xBreakerClosed':'FALSE','xMoving':'FALSE','rCurrent_A':'0','rVoltage_kV':'20'})
        write({'xOpenCommand':'FALSE','xCloseCommand':'TRUE'})
        check('Same number does not repeat request', {'xBreakerClosed':'FALSE','xMoving':'FALSE'})
        write({'xOpenCommand':'TRUE','xCloseCommand':'TRUE','udiCommandNumber':'7'})
        check('Both directions rejected', {'xCommandRejected':'TRUE','xCommandAccepted':'FALSE','sCommandResult':'invalid direction'})
        write({'xOpenCommand':'FALSE','xCloseCommand':'FALSE','udiCommandNumber':'8'})
        check('No direction rejected', {'xCommandRejected':'TRUE','xBreakerClosed':'FALSE'})
        write({'xMainsAvailable':'FALSE','xBatteryLow':'FALSE'})
        check('Mains failure alarm', {'xUSVOnBattery':'TRUE','xUSVAlarm':'TRUE'})
        write({'xMainsAvailable':'TRUE','xBatteryLow':'TRUE'})
        check('Battery low independently alarms', {'xUSVOnBattery':'FALSE','xUSVAlarm':'TRUE'})
        write({'xBatteryLow':'FALSE','xHighLoad':'FALSE'})
        check('USV restored and safe initial demo state', {'xUSVOnBattery':'FALSE','xUSVAlarm':'FALSE','xBreakerClosed':'FALSE'})
    except:
        import traceback
        traceback.print_exc()
        raise
    finally:
        try:
            plc.stop()
        except Exception:
            pass
        plc.logout()
p.close()
shutil.rmtree(folder, ignore_errors=True)
print('%d checks passed' % len(results))
