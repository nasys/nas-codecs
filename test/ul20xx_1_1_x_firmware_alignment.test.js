// Payloads shaped the way the LCU 1.1.x firmware builds them, see the firmware source
// (uplink_aggregate.cpp, downlink_req_conf.cpp, downlink_cmd.cpp, lora_comm.cpp, metering.cpp).
import { decodeRaw } from '../src/ul20xx_1_1_x_decoder.processed';
import { decodeRaw as decodeRawDownlink } from '../src/ul20xx_1_1_x_decoder_no_uplink.processed';
import { rawEncode } from '../src/ul20xx_1_1_x_encoder.js';
import { hexToBytes } from './utils/test_utils';

function dec(fport, hex, direction) {
  return decodeRaw(fport, hexToBytes(hex), direction);
}

function enc(data) {
  var res = rawEncode({ data: data });
  return {
    hex: res.bytes.map((b) => ('0' + b.toString(16)).slice(-2)).join('').toUpperCase(),
    fport: res.fPort,
    errors: res.errors,
    warnings: res.warnings,
  };
}

// header, epoch, status bits, rssi, snr, temp, alerts, <sensor sources>, one analog dimming source
const STATUS_HEAD = '01 00000068 0000 50 05 19 00';
const ANALOG_SRC = '01 00 32 00';

describe('status packet sensor sources', () => {
  test('D4i motion sensor source 0x09', () => {
    var res = dec(23, STATUS_HEAD + '03 09 FF 55' + ANALOG_SRC);
    expect(res.errors).toEqual([]);
    expect(res.data.sensor_source).toEqual({
      motion_sensor_address: 0xFF,
      motion_sensor_state: 'movement_vacant',
    });
    expect(res.data.dimming_source.length).toEqual(1);
  });

  test('D4i motion sensor states as in the docs', () => {
    var states = { '00': 'no_movement_vacant', '55': 'movement_vacant', 'AA': 'no_movement_occupied', 'FF': 'movement_occupied', '12': 0x12 };
    Object.keys(states).forEach((v) => {
      var res = dec(23, STATUS_HEAD + '03 09 FF ' + v + ANALOG_SRC);
      expect(res.errors).toEqual([]);
      expect(res.data.sensor_source.motion_sensor_state).toEqual(states[v]);
    });
  });

  test('tilt sensor alerts are part of sensor_source', () => {
    var res = dec(23, STATUS_HEAD + '03 08 03 0A' + ANALOG_SRC);
    expect(res.errors).toEqual([]);
    expect(res.data.tilt_sensor_alerts).toBeUndefined();
    expect(res.data.sensor_source).toEqual({
      tilt_sensor_alerts: ['data_ok', 'motion_in_15s'],
      tilt_sensor__deg: 10,
    });
  });

  test('all sources the firmware sends together', () => {
    // LDR, lux meter, DIG, tilt, D4i motion sensor
    var res = dec(23, STATUS_HEAD + '0D 01 80 02 2EE0 04 01 08 01 05 09 FF FF' + ANALOG_SRC);
    expect(res.errors).toEqual([]);
    expect(Object.keys(res.data.sensor_source).sort()).toEqual([
      'dig_input_1_on', 'ldr_input', 'light_sensor__lx', 'motion_sensor_address',
      'motion_sensor_state', 'tilt_sensor__deg', 'tilt_sensor_alerts',
    ]);
  });
});

describe('config read-back (fport 50 replies to fport 49 requests)', () => {
  test('disabled DIG input, all 0xFF', () => {
    var res = dec(50, '28 FFFFFFFFFFFFFFFFFF');
    expect(res).toEqual({
      data: { packet_type: 'dig_input_config_packet', dig_enabled: false },
      errors: [],
      warnings: [],
    });
  });

  test('disabled light sensor, 29 FF FF FF FF', () => {
    var res = dec(50, '29 FFFFFFFF');
    expect(res).toEqual({
      data: { packet_type: 'light_sensor_config_packet', dim_steps: 'disabled' },
      errors: [],
      warnings: [],
    });
  });

  test('disabled entries inside a chained config only take their own bytes', () => {
    var res = dec(50, 'FE 28 FFFFFFFFFFFFFFFFFF 29 FFFFFFFF 22 03');
    expect(res.errors).toEqual([]);
    expect(res.data.payloads.map((p) => p.packet_type)).toEqual([
      'dig_input_config_packet', 'light_sensor_config_packet', 'fade_config_packet',
    ]);
  });

  test('light sensor flag bit 0 is deprecated', () => {
    var res = dec(50, '29 02 01 64 FE CDCC8C3F 0B CDCC0C40 16');
    expect(res.errors).toEqual([]);
    expect(res.data.deprecated_notification_on_every_step).toEqual(true);
    expect(res.data.notification_on_every_step).toBeUndefined();
  });

  test('profile id list with no profiles', () => {
    expect(dec(50, '21')).toEqual({
      data: { packet_type: 'profile_id_list', profile_ids: [] },
      errors: [],
      warnings: [],
    });
  });

  test('profile id list', () => {
    var res = dec(50, '21 00 03 05');
    expect(res.errors).toEqual([]);
    expect(res.data).toEqual({ packet_type: 'profile_id_list', profile_ids: [0, 3, 5] });
  });

  test('id list whose second id would have matched the old length guess', () => {
    // old check: 5 + 2 * ids[1] === length -> 0 + 5 + 2*0... use 5 ids with second id 0
    var res = dec(50, '21 03 00 01 02 04');
    expect(res.errors).toEqual([]);
    expect(res.data).toEqual({ packet_type: 'profile_id_list', profile_ids: [3, 0, 1, 2, 4] });
  });

  test('single profile is still a profile', () => {
    var res = dec(50, '21 03 01 FE FE 00 24 32');
    expect(res.errors).toEqual([]);
    expect(res.data.packet_type).toEqual('profile_config_packet');
    expect(res.data.profile_id).toEqual(3);
    expect(res.data.dimming_steps).toEqual([{ step_time: '06:00', dimming_level__percent: 50 }]);
  });

  test('empty multicast slot', () => {
    expect(dec(50, '52 00')).toEqual({
      data: { packet_type: 'multicast_config_packet', multicast_device: 0, multicast_configured: false },
      errors: [],
      warnings: [],
    });
  });

  test('interface type accepts only 0 and 1', () => {
    expect(dec(50, '2B 01').data.interface_type).toEqual('analog_0_10v');
    var res = dec(50, '2B FF');
    expect(res.data.interface_type).toEqual('invalid_value');
    expect(res.errors).toEqual(['invalid_value']);
  });
});

describe('clear config', () => {
  test('clear one profile by id', () => {
    expect(dec(50, 'FF 21 03')).toEqual({
      data: { packet_type: 'clear_config_packet', reset_target: 'profile_config', profile_id: 3 },
      errors: [],
      warnings: [],
    });
  });

  test('clear all profiles', () => {
    expect(dec(50, 'FF 21 FF').data.profile_id).toEqual('all_profiles');
  });

  test('clear calendar', () => {
    expect(dec(50, 'FF 20')).toEqual({
      data: { packet_type: 'clear_config_packet', reset_target: 'calendar_config' },
      errors: [],
      warnings: [],
    });
  });
});

describe('commands, fport 60', () => {
  test('DALI address reply: driver count', () => {
    expect(dec(60, '0A 03')).toEqual({
      data: {
        packet_type: 'address_dali_driver',
        dali_addressed_driver_count: 3,
        dali_unaddressed_driver_found: false,
      },
      errors: [],
      warnings: [],
    });
  });

  test('DALI address reply: unaddressed driver left', () => {
    var res = dec(60, '0A 82');
    expect(res.data.dali_addressed_driver_count).toEqual(2);
    expect(res.data.dali_unaddressed_driver_found).toEqual(true);
    expect(res.warnings).toEqual(['unadressed_dali_driver_on_bus']);
  });

  test('DALI address downlink', () => {
    expect(dec(60, '0A FF').data.address).toEqual('rescan_dali_bus');
    expect(dec(60, '0A 04', 'downlink').data.address).toEqual('dali_single_2');
    expect(decodeRawDownlink(60, hexToBytes('0A 04'), 'downlink').data.address).toEqual('dali_single_2');
  });

  test('custom DALI query reply with two answers', () => {
    var res = dec(60, '03 02 90 01 04 A0 FE', 'uplink');
    expect(res.errors).toEqual([]);
    expect(res.data.dali_queries).toEqual([
      { address: 'dali_single_1', dali_query: 0x90, dali_response: 0x01 },
      { address: 'dali_single_2', dali_query: 0xA0, dali_response: 0xFE },
    ]);
    expect(res.data.address).toBeUndefined();
  });

  test('custom DALI query reply with one answer keeps the top level fields', () => {
    var res = dec(60, '03 02 90 01');
    expect(res.errors).toEqual([]);
    expect(res.data.address).toEqual('dali_single_1');
    expect(res.data.dali_query).toEqual(0x90);
    expect(res.data.dali_response).toEqual(0x01);
  });

  test('custom DALI query reply when every query failed', () => {
    expect(dec(60, '03')).toEqual({
      data: { packet_type: 'custom_dali_request', query_data_raw: '', dali_queries: [] },
      errors: [],
      warnings: ['custom_dali_request_failed'],
    });
  });

  test('custom DALI query downlink, 6 bytes is three pairs when direction is known', () => {
    var res = dec(60, '03 02 90 04 A0 06 A1', 'downlink');
    expect(res.errors).toEqual([]);
    expect(res.data.dali_queries.length).toEqual(3);
    expect(res.data.dali_queries[2]).toEqual({ address: 'dali_single_3', dali_query: 0xA1 });
  });

  test('custom DALI query downlink pairs', () => {
    var res = dec(60, '03 02 90 04 A0');
    expect(res.errors).toEqual([]);
    expect(res.data.dali_queries).toEqual([
      { address: 'dali_single_1', dali_query: 0x90 },
      { address: 'dali_single_2', dali_query: 0xA0 },
    ]);
  });

  test('driver memory write with an invalid address does not crash', () => {
    var res = dec(60, '08 03 00 00 AA');
    expect(res.errors).toEqual([]);
    expect(res.warnings).toEqual(['invalid_address']);
    expect(res.data.memory_value).toEqual('AA');
  });
});

describe('notifications, fport 61', () => {
  test('GNSS statuses', () => {
    expect(dec(61, '86 01').data.location_status).toEqual('no_fix');
    expect(dec(61, '86 02').data.location_status).toEqual('not_detected');
    expect(dec(61, '86 03').data.location_status).toEqual('invalid_response');
    expect(dec(61, '86 FF').data.location_status).toEqual('internal_error');
    expect(dec(61, '86 04').data.location_status).toEqual('internal_error');
  });

  test('metering alert without readings', () => {
    var res = dec(61, '84 01 FFFF FFFF FF');
    expect(res.errors).toEqual([]);
    expect(res.data.power__W).toEqual('unavailable');
    expect(res.data.voltage__V).toEqual('unavailable');
    expect(res.data.power_factor).toEqual('unavailable');
  });

  test('metering alert with readings', () => {
    var res = dec(61, '84 02 2C01 E600 5F');
    expect(res.data.over_current_alert).toEqual(true);
    expect(res.data.power__W).toEqual(300);
    expect(res.data.voltage__V).toEqual(230);
    expect(res.data.power_factor).toEqual(0.95);
  });
});

describe('system, fport 99', () => {
  test('boot packet metering_own_consumption', () => {
    var res = dec(99, '00 04030201 01011A 00000068 05 60 7E 02 04');
    expect(res.errors).toEqual([]);
    expect(res.data.optional_features).toEqual({
      dig_input: false,
      ldr_input: false,
      open_drain_output: false,
      metering: true,
      metering_own_consumption: true,
    });
  });

  test('profile error codes', () => {
    expect(dec(99, '13 32 80').data.error_reason).toEqual('profile_no_room_error');
    expect(dec(99, '13 32 82').data.error_reason).toEqual('profile_destination_error');
    expect(dec(99, '13 32 87').data.error_reason).toEqual('profile_days_overlap_error');
  });
});

describe('config requests, fport 49', () => {
  test('request names match the encoder', () => {
    expect(dec(49, '09').data.packet_type).toEqual('time_config_request');
    expect(dec(49, '16').data.packet_type).toEqual('metering_alert_config_request');
    expect(dec(49, '29').data.packet_type).toEqual('light_sensor_config_request');
    expect(dec(49, '2B').data.packet_type).toEqual('interface_type_config_request');
  });
});

describe('encoder', () => {
  test('disabled DIG input is all 0xFF', () => {
    var res = enc({ packet_type: 'dig_input_config_packet', dig_enabled: false });
    expect(res).toEqual({ hex: '28FFFFFFFFFFFFFFFFFF', fport: 50, errors: [], warnings: [] });
    // older forms still disable
    expect(enc({ packet_type: 'dig_input_config_packet', dig_enabled: 'dig_disabled' }).hex).toEqual('28FFFFFFFFFFFFFFFFFF');
    expect(enc({ packet_type: 'dig_input_config_packet', dig_enabled: 255 }).hex).toEqual('28FFFFFFFFFFFFFFFFFF');
  });

  test('disabled light sensor is 5 bytes', () => {
    var res = enc({ packet_type: 'light_sensor_config_packet', dim_steps: 'disabled' });
    expect(res).toEqual({ hex: '29FFFFFFFF', fport: 50, errors: [], warnings: [] });
  });

  test('light sensor round trip with the deprecated flag', () => {
    // 2.0 and 4.0 lx: exact in float32, the encoder rounds e.g. 1.1 one LSB off
    var bytes = hexToBytes('29 02 01 64 FE 00000040 0B 00008040 16');
    var decoded = decodeRawDownlink(50, bytes, 'downlink');
    var res = rawEncode(decoded);
    expect(res.bytes).toEqual(bytes);
    expect(res.warnings).toEqual([]);
  });

  test('clear profile by id, number or name, old address key still works', () => {
    expect(enc({ packet_type: 'clear_config_packet', reset_target: 'profile_config', profile_id: 3 }).hex).toEqual('FF2103');
    expect(enc({ packet_type: 'clear_config_packet', reset_target: 'profile_config', profile_id: 'all_profiles' }).hex).toEqual('FF21FF');
    expect(enc({ packet_type: 'clear_config_packet', reset_target: 'profile_config', address: 'profile_2' }).hex).toEqual('FF2102');
  });

  test('clear calendar', () => {
    expect(enc({ packet_type: 'clear_config_packet', reset_target: 'calendar_config' }).hex).toEqual('FF20');
  });

  test('clear profile round trip', () => {
    var bytes = hexToBytes('FF2105');
    var res = rawEncode(decodeRawDownlink(50, bytes, 'downlink'));
    expect(res.bytes).toEqual(bytes);
    expect(res.warnings).toEqual([]);
  });

  test('config requests', () => {
    expect(enc({ packet_type: 'dig_input_config_request' }).hex).toEqual('28');
    expect(enc({ packet_type: 'deprecated_dig_input_config_request' }).hex).toEqual('03');
    expect(enc({ packet_type: 'interface_type_config_request' }).hex).toEqual('2B');
    expect(enc({ packet_type: 'profile_config_request', profile_id: 4 }).hex).toEqual('2104');
  });

  test('interface type factory_default is no longer encoded', () => {
    var res = enc({ packet_type: 'interface_type_config_packet', interface_type: 'factory_default' });
    expect(res.warnings.length + res.errors.length).toBeGreaterThan(0);
  });
});

describe('dali_monitor_config_packet', () => {
  test('disabled interval round-trips as 0 (firmware polls only when interval > 0)', () => {
    var res = dec(50, '24 00 0000', 'downlink');
    expect(res.data.monitoring_interval__s).toEqual('disabled');
    var out = enc(res.data);
    expect(out.errors).toEqual([]);
    expect(out.hex).toEqual('24000000');
  });
});

describe('docs alignment follow-ups', () => {
  test('tilt 0xFF is unavailable', () => {
    var res = dec(23, STATUS_HEAD + '03 08 01 FF' + ANALOG_SRC);
    expect(res.errors).toEqual([]);
    expect(res.data.sensor_source.tilt_sensor__deg).toEqual('unavailable');
  });

  test('D4i motion sensor on instance 0xFF is not read back as disabled', () => {
    // FW disables only when index and flags are both 0xFF
    var res = dec(50, '28 FF 83 FE 64 FF 0000 7800', 'downlink');
    expect(res.errors).toEqual([]);
    expect(res.data.dig_enabled).toEqual(true);
    expect(res.data.dig_index).toEqual(0xFF);
    expect(res.data.source_d4i_motion_sensor).toEqual(true);
    expect(res.data.off_delay__s).toEqual(120);
    expect(enc(res.data).hex).toEqual('28FF83FE64FF00007800');
  });

  test('clear profile outputs profile_id, not address', () => {
    var res = dec(50, 'FF 21 FF', 'downlink');
    expect(res.data).toEqual({ packet_type: 'clear_config_packet', reset_target: 'profile_config', profile_id: 'all_profiles' });
    expect(enc(res.data).hex).toEqual('FF21FF');
    expect(enc({ packet_type: 'clear_config_packet', reset_target: 'profile_config', profile_id: 3 }).hex).toEqual('FF2103');
  });
});

describe('dig_input_config_packet dig_enabled / dig_index', () => {
  const REST = 'FE 64 FF 0000 7800';
  test('DIG input: dig_enabled true, no dig_index', () => {
    var res = dec(50, '28 00 03 ' + REST, 'downlink');
    expect(res.warnings).toEqual([]);
    expect(res.data.dig_enabled).toEqual(true);
    expect('dig_index' in res.data).toEqual(false);
    expect(enc(res.data).hex).toEqual('280003FE64FF00007800');
  });

  test('D4i sensor: dig_index is the instance number', () => {
    var res = dec(50, '28 03 83 ' + REST, 'downlink');
    expect(res.warnings).toEqual([]);
    expect(res.data.dig_enabled).toEqual(true);
    expect(res.data.dig_index).toEqual(3);
    expect(enc(res.data).hex).toEqual('280383FE64FF00007800');
  });

  test('D4i sensor without dig_index encodes instance 0', () => {
    var res = dec(50, '28 03 83 ' + REST, 'downlink');
    delete res.data.dig_index;
    expect(enc(res.data).hex).toEqual('280083FE64FF00007800');
  });

  test('DIG input with index other than 0 is flagged (FW returns value_error)', () => {
    var res = dec(50, '28 01 03 ' + REST, 'downlink');
    expect(res.warnings).toEqual(['invalid_dig_index']);
    expect('dig_index' in res.data).toEqual(false);
  });

  test('older numeric dig_enabled encodes index 0 for the DIG input', () => {
    var res = dec(50, '28 00 03 ' + REST, 'downlink');
    res.data.dig_enabled = 1;
    expect(enc(res.data).hex).toEqual('280003FE64FF00007800');
    res.data.dig_index = 5; // ignored without source_d4i_motion_sensor
    expect(enc(res.data).hex).toEqual('280003FE64FF00007800');
  });
});
