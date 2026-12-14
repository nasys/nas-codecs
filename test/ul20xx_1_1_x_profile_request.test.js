// 21FF: profile config request for all profiles (fPort 49) and the device reply (fPort 50).
// The LCU firmware (downlink_req_conf.cpp, parseProfileReq) answers 21FF with 0x21 followed by
// the ids of the stored profiles, in storage order: nothing after 0x21 when no profile is stored.
// Any other id is answered with that one profile (id, step count, address, days, flags, steps).
import { decodeRaw } from '../src/ul20xx_1_1_x_decoder.processed';
import { decodeRaw as decodeRawDownlink } from '../src/ul20xx_1_1_x_decoder_no_uplink.processed';
import { rawEncode } from '../src/ul20xx_1_1_x_encoder.js';
import { hexToBytes } from './utils/test_utils';

function dec(fport, hex) {
  return decodeRaw(fport, hexToBytes(hex));
}

function encHex(data) {
  var res = rawEncode({ data: data });
  expect(res.errors).toEqual([]);
  expect(res.fPort).toEqual(49);
  return res.bytes.map((b) => ('0' + b.toString(16)).slice(-2)).join('').toUpperCase();
}

function idList(ids) {
  return {
    data: { packet_type: 'profile_id_list', profile_ids: ids },
    errors: [],
    warnings: [],
  };
}

describe('21FF request (fPort 49)', () => {
  const request = {
    data: { packet_type: 'profile_config_request', profile_id: 'all_profiles' },
    errors: [],
    warnings: [],
  };

  test('decodes as a request for all profiles', () => {
    expect(dec(49, '21FF')).toEqual(request);
  });

  test('TTN downlink decoder decodes it the same way', () => {
    expect(decodeRawDownlink(49, hexToBytes('21FF'))).toEqual(request);
  });

  test('encodes to 21FF', () => {
    expect(encHex({ packet_type: 'profile_config_request', profile_id: 'all_profiles' })).toEqual('21FF');
  });

  test('round trip', () => {
    expect(encHex(dec(49, '21FF').data)).toEqual('21FF');
  });
});

describe('21FF reply (fPort 50)', () => {
  test('no profiles stored: bare 21 is an empty list, not a decoder error', () => {
    expect(dec(50, '21')).toEqual(idList([]));
  });

  test('one profile', () => {
    expect(dec(50, '2103')).toEqual(idList([3]));
  });

  test('four profiles', () => {
    expect(dec(50, '2100010203')).toEqual(idList([0, 1, 2, 3]));
  });

  test('ids keep the storage order (a replaced profile moves to the end)', () => {
    expect(dec(50, '2101020300')).toEqual(idList([1, 2, 3, 0]));
  });

  // the old length check took these for a profile with 0 or 1 steps
  test('five profiles, second id 0', () => {
    expect(dec(50, '210300010204')).toEqual(idList([3, 0, 1, 2, 4]));
  });

  test('seven profiles, second id 1', () => {
    expect(dec(50, '2100010203040506')).toEqual(idList([0, 1, 2, 3, 4, 5, 6]));
  });

  test('all eight profiles', () => {
    expect(dec(50, '210001020304050607')).toEqual(idList([0, 1, 2, 3, 4, 5, 6, 7]));
  });
});

describe('single profile reply (fPort 50) is still a profile', () => {
  test('holiday only profile at 0%', () => {
    expect(dec(50, '210301FE01000000')).toEqual({
      data: {
        packet_type: 'profile_config_packet',
        profile_id: 3,
        address: 'dali_broadcast',
        days_active: ['holiday'],
        dimming_steps: [{ step_time: '00:00', dimming_level__percent: 0 }],
      },
      errors: [],
      warnings: [],
    });
  });

  test('weekday profile with 7 steps', () => {
    var res = dec(50, '210007FE3E000000185021323000605072327E00');
    expect(res.errors).toEqual([]);
    expect(res.data.packet_type).toEqual('profile_config_packet');
    expect(res.data.profile_id).toEqual(0);
    expect(res.data.days_active).toEqual(['mon', 'tue', 'wed', 'thu', 'fri']);
    expect(res.data.dimming_steps.length).toEqual(7);
  });
});

describe('reply decoded on the request port', () => {
  test('fPort 49 reads the first id as the requested profile and reports the rest', () => {
    var res = dec(49, '2100010203');
    expect(res.data).toEqual({ packet_type: 'profile_config_request', profile_id: 0 });
    expect(res.errors).toEqual(['invalid_payload_length_long']);
  });
});
