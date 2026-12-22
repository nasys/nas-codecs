import { decode_mbus } from '../src/util/tmbus_wrapper'
import { hs2a } from "../src/third_party/tmbus/tmbus.js";


describe('tmbus', () => {
    test('volume1', () => {
        var bytes = hs2a('0C1483045933');
        expect(decode_mbus(bytes)).toEqual({ volume__m3: 335904.83 })
    });
    test('volume2', () => {
        var bytes = hs2a('0C943B57095933');
        expect(decode_mbus(bytes)).toEqual({ volume_accumulated_pos__m3: 335909.57 })
    });
    test('volume3', () => {
        var bytes = hs2a('0C943C74040000');
        expect(decode_mbus(bytes)).toEqual({ volume_accumulated_neg__m3: 4.74 });
    });

    test('volume_flow', () => {
        var bytes = hs2a('0B3B087300');
        expect(decode_mbus(bytes)).toEqual({ volume_flow__m3_per_h: 7.308 });
    });

    test('flow_temp', () => {
        var bytes = hs2a('0A5A1301');
        expect(decode_mbus(bytes)).toEqual({ flow_temperature__degC: 11.3 });
    });

    test('error_flag', () => {
        var bytes = hs2a('04FD1700002000');
        expect(decode_mbus(bytes)).toEqual({ error_flags__binary: '0x00200000' });
    });

    test('time1', () => {
        var bytes = hs2a('046D3937E12A');
        expect(decode_mbus(bytes)).toEqual({ time_point: '2023-10-01T23:57' });
    });

    test('time2', () => {
        var bytes = hs2a('426CDF2C');
        expect(decode_mbus(bytes)).toEqual({ storage1_time_point: '2022-12-31' });
    });

    test('time3', () => {
        var bytes = hs2a('82016CDF2C');
        expect(decode_mbus(bytes)).toEqual({ storage2_time_point: '2022-12-31' });
    });

    // EN 13757-3 recurring dates: year 127 = every year, month 15 = every month, day 0 = every day
    test('date_year_2027_is_not_every_year', () => {
        var bytes = hs2a('026C6F36'); // CP16 Y=27 M=6 D=15
        expect(decode_mbus(bytes)).toEqual({ time_point: '2027-06-15' });
    });

    test('date_every_year', () => {
        var bytes = hs2a('026CEFF6'); // CP16 Y=127 M=6 D=15
        expect(decode_mbus(bytes)).toEqual({ time_point: 'XXXX-06-15' });
    });

    test('date_every_year_storage', () => {
        var bytes = hs2a('426CEFF6');
        expect(decode_mbus(bytes)).toEqual({ storage1_time_point: 'XXXX-06-15' });
    });

    test('date_every_month', () => {
        var bytes = hs2a('026C613F'); // CP16 Y=27 M=15 D=1
        expect(decode_mbus(bytes)).toEqual({ time_point: '2027-XX-01' });
    });

    test('date_every_day', () => {
        var bytes = hs2a('026C6036'); // CP16 Y=27 M=6 D=0
        expect(decode_mbus(bytes)).toEqual({ time_point: '2027-06-XX' });
    });

    test('datetime_every_year', () => {
        var bytes = hs2a('046D3937E1FA'); // CP32 Y=127 M=10 D=1 23:57
        expect(decode_mbus(bytes)).toEqual({ time_point: 'XXXX-10-01T23:57' });
    });

    test('datetime_midnight_hour_keeps_time', () => {
        // CP32 2023-10-01, 00:30 and 00:00
        expect(decode_mbus(hs2a('046D1E20E12A'))).toEqual({ time_point: '2023-10-01T00:30' });
        expect(decode_mbus(hs2a('046D0020E12A'))).toEqual({ time_point: '2023-10-01T00:00' });
    });

    test('datetime_every_hour', () => {
        var bytes = hs2a('046D1E3FE12A'); // CP32 hour 31, minute 30
        expect(decode_mbus(bytes)).toEqual({ time_point: '2023-10-01TXX:30' });
    });

    test('datetime_every_minute', () => {
        var bytes = hs2a('046D3F37E12A'); // CP32 hour 23, minute 63
        expect(decode_mbus(bytes)).toEqual({ time_point: '2023-10-01T23:XX' });
    });

    test('date_all_zero_does_not_throw', () => {
        var bytes = hs2a('026C0000');
        expect(decode_mbus(bytes)).toEqual({ time_point: null });
    });

    test('datetime_zero_date_with_time_does_not_throw', () => {
        // CP32 with date 0x0000 and time 00:30, followed by a volume record
        var bytes = hs2a('046D1E2000000C1483045933');
        expect(decode_mbus(bytes)).toEqual({ time_point: null, volume__m3: 335904.83 });
    });

    test('storage_volume', () => {
        var bytes = hs2a('4C1490180222');
        expect(decode_mbus(bytes)).toEqual({ storage1_volume__m3: 220218.9 });
    });
    test('cumulation_counter', () => {
        var bytes = hs2a('04FD6140E20100');
        expect(decode_mbus(bytes)).toEqual({ cumulation_counter: 123456 });
    });
    test('energy_subunit', () => {
        var bytes = hs2a('84400240E20100');
        expect(decode_mbus(bytes)).toEqual({ subunit1_energy__Wh: 12345.6 });
    });
    test('subunit_storage_tariff', () => {
        var bytes = hs2a('84720240E20100');
        expect(decode_mbus(bytes)).toEqual({ storage4_subunit1_tariff3_energy__Wh: 12345.6 });
    });
});
