import { rawEncode } from '../src/ul20xx_1_1_x_encoder.js';
import { decodeRaw as decodeCommon } from '../src/ul20xx_1_1_x_decoder.processed';
import { decodeRaw as decodeNoUplink } from '../src/ul20xx_1_1_x_decoder_no_uplink.processed';
import { hexToBytes } from './utils/test_utils';

// holiday_config_packet (0x23) byte 1 "length": number of holidays in bits 0-6, bit 7 exact_date.
// exact_date false: FW 1.1.30 and older lookup (one month later, one day earlier), true: the configured date.
// Every case is checked both ways: the decoders give the JSON from the hex, the encoder gives the hex from the JSON.

function holidays(exactDate, list) {
  return { packet_type: 'holiday_config_packet', exact_date: exactDate, holidays: list };
}

var FALLBACK_DIM_40 = { packet_type: 'fallback_dim_config_packet', fallback_dimming_level__percent: 40 };

function chain(payloads) {
  return { packet_type: 'chained_config_packet', payloads: payloads };
}

var twentyFour = [];
for (var i = 0; i < 24; i += 1) {
  twentyFour.push('12/31');
}

var CASES = [
  { name: 'old, one holiday', hex: '23 01 05 01', data: holidays(false, ['05/01']) },
  { name: 'exact_date, one holiday', hex: '23 81 05 01', data: holidays(true, ['05/01']) },
  { name: 'old, three holidays', hex: '23 03 01 01 05 01 0C 17', data: holidays(false, ['01/01', '05/01', '12/23']) },
  { name: 'exact_date, three holidays', hex: '23 83 01 01 05 01 0C 17', data: holidays(true, ['01/01', '05/01', '12/23']) },
  // December and the 1st of a month never ran with the old lookup (months 0-11, days 2-32): exact_date makes them work
  { name: 'old, 24 Dec and 1 Jan (never ran)', hex: '23 02 0C 18 01 01', data: holidays(false, ['12/24', '01/01']) },
  { name: 'exact_date, 24 Dec and 1 Jan', hex: '23 82 0C 18 01 01', data: holidays(true, ['12/24', '01/01']) },
  { name: 'exact_date, 1 Dec and 31 Dec', hex: '23 82 0C 01 0C 1F', data: holidays(true, ['12/01', '12/31']) },
  { name: 'old, no holidays', hex: '23 00', data: holidays(false, []) },
  { name: 'exact_date, no holidays', hex: '23 80', data: holidays(true, []) },
  { name: 'old, 24 holidays', hex: '23 18' + '0C1F'.repeat(24), data: holidays(false, twentyFour) },
  { name: 'exact_date, 24 holidays', hex: '23 98' + '0C1F'.repeat(24), data: holidays(true, twentyFour) },
  {
    name: 'chain, old in the middle',
    hex: 'FE 23 01 06 18 25 28',
    data: chain([holidays(false, ['06/24']), FALLBACK_DIM_40]),
  },
  {
    name: 'chain, exact_date in the middle',
    hex: 'FE 23 81 06 18 25 28',
    data: chain([holidays(true, ['06/24']), FALLBACK_DIM_40]),
  },
  {
    name: 'chain, old last',
    hex: 'FE 25 28 23 02 01 01 0C 18',
    data: chain([FALLBACK_DIM_40, holidays(false, ['01/01', '12/24'])]),
  },
  {
    name: 'chain, exact_date last',
    hex: 'FE 25 28 23 82 01 01 0C 18',
    data: chain([FALLBACK_DIM_40, holidays(true, ['01/01', '12/24'])]),
  },
  {
    name: 'chain, old and exact_date',
    hex: 'FE 23 01 06 18 23 81 06 18 25 28',
    data: chain([holidays(false, ['06/24']), holidays(true, ['06/24']), FALLBACK_DIM_40]),
  },
];

describe('holiday_config_packet exact_date', () => {
  describe.each(CASES)('$name: $hex', ({ hex, data }) => {
    var expected = { data: data, errors: [], warnings: [] };

    test('decoder (common)', () => {
      expect(decodeCommon(50, hexToBytes(hex))).toEqual(expected);
    });

    test('decoder (downlink, no uplink)', () => {
      expect(decodeNoUplink(50, hexToBytes(hex))).toEqual(expected);
    });

    test('encoder', () => {
      var res = rawEncode({ data: data });
      expect(res.fPort).toEqual(50);
      expect(res.bytes).toEqual(hexToBytes(hex));
      expect(res.errors).toEqual([]);
      expect(res.warnings).toEqual([]);
    });
  });

  describe('encoder without exact_date sets it', () => {
    test.each([
      ['one holiday', { packet_type: 'holiday_config_packet', holidays: ['05/01'] }, '23 81 05 01'],
      ['no holidays', { packet_type: 'holiday_config_packet', holidays: [] }, '23 80'],
      ['in a chain', chain([{ packet_type: 'holiday_config_packet', holidays: ['06/24'] }, FALLBACK_DIM_40]), 'FE 23 81 06 18 25 28'],
    ])('%s', (name, data, hex) => {
      var res = rawEncode({ data: data });
      expect(res.bytes).toEqual(hexToBytes(hex));
      expect(res.errors).toEqual([]);
      expect(res.warnings).toEqual([]);
      // and the decoder reads it back as exact_date
      var decoded = decodeNoUplink(50, res.bytes).data;
      var packet = decoded.packet_type === 'chained_config_packet' ? decoded.payloads[0] : decoded;
      expect(packet.exact_date).toBe(true);
    });
  });

  test('encoder rejects 25 holidays', () => {
    var res = rawEncode({ data: { packet_type: 'holiday_config_packet', holidays: twentyFour.concat(['01/01']) } });
    expect(res.errors.length + res.warnings.length).toBeGreaterThan(0);
  });
});
