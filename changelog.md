# Version 0.13.1 22.12.2026
 - M-Bus data records (tmbus_wrapper), regenerated UM30xx_4_0_x:
    - recurring dates (EN 13757-3 type G/F) are now marked with X digits: year 127 (every year) -> 'XXXX-06-15', was '2027-06-15' and could not be told apart from a real 2027 date; month 15 (every month) -> '2027-XX-01', was '2027-15-01'; day 0 (every day) -> '2027-06-XX', was '2027-06-00'
    - date and time records: time is no longer dropped between 00:00 and 00:59, '2023-10-01' -> '2023-10-01T00:30' __NB! Output change for regular records__
    - date and time records: hour 31 -> 'TXX:30', minute 63 -> 'T23:XX' (were 'T31:30', 'T23:63')
    - all-zero date (0x0000) gives null instead of making the whole decode throw
    - date and time records with all-zero date but non-zero time give null instead of making the whole decode throw (fixed in third_party/tmbus i2t)

# Version 0.13.0 14.12.2026 (Breaking changes)
 - UL20xx_1_1_x, aligned with firmware 1.1.x and the public docs:
    - decodeRaw takes optional direction ('uplink' / 'downlink'); entry files pass it
    - dig_input_config_packet: dig_enabled true/false (was index number), dig_index added for D4i, invalid_dig_index warning __NB! Breaking change__
    - status_packet: sensor_source 0x09 motion_sensor_address / motion_sensor_state added
    - status_packet: tilt_sensor_alerts moved into sensor_source, tilt_sensor__deg 0xFF -> unavailable
    - light_sensor_config_packet: notification_on_every_step -> deprecated_notification_on_every_step
    - clear_config_packet: profile_config outputs profile_id (was address), calendar_config target added
    - custom_dali_request: dali_queries list for multiple queries, custom_dali_request_failed warning
    - address_dali_driver: uplink reply decoded (dali_addressed_driver_count, dali_unaddressed_driver_found)
    - boot_packet: metering_own_consumption added
    - invalid_downlink_packet: profile_no_room_error (0x80), profile_days_overlap_error (0x87) added, profile_destination_error typo fixed
    - location_notification: not_detected (0x02), invalid_response (0x03) added
    - metering_alert: 0xFFFF / 0xFF -> unavailable
    - config read-backs: disabled DIG / light sensor, empty multicast slot (multicast_configured), empty profile id list decoded
    - interface_type: factory_default (0xFF) removed, firmware rejects it
    - fport 49: time_config_request, metering_alert_config_request, light_sensor_config_request names fixed
    - driver_memory_write crash fixed
 - UL20xx_1_1_x encoder:
    - dig_input_config_packet: dig_enabled true/false, dig_index for D4i, DIG input index always 0
    - dali_monitor_config_packet: monitoring_interval__s 'disabled' encodes 0 (was 255 s)
    - light_sensor_config_packet: dim_steps 'disabled' fixed
    - clear_config_packet: profile_id, calendar_config
    - fport 49: dig_input_config_request fixed (encoded 0x03), interface_type_config_request added

# Version 0.12.1 07.10.2024
  -UL20xx_1_1x:
    - added tilt_sensor_alerts

# Version 0.12.0 02.12.2024
 - UL20xx_1_1_x:
    - added source_d4i_motion_sensor
    - minor bug fixes

# Version 0.11.4 08.08.2024
 - UL20xx_1_1_x:
    - ignore_gnss added to calendar_config_packet 
    - request_gnss_notification added to status_usage_request
    - location_notification packet added

# Version 0.11.3 15.07.2024
 - UM30xx_decoder removed privact_mode_active
 - Added link to readme for Chirpstack Installation guide

# Version 0.11.2 03.07.2024
 - tmbus_wrapper supports now ES5
 - UM30xx_4_0_X and CM30xx_2_3_X now work in chirpstack V3
 - Created a guide on chirpstack parser usage

# Version 0.11.0 10.06.2024  
  - UL20xx decoder dali_unadressed_driver_found -> dali_unaddressed_driver_found
  - UL20xx 1.1.x interface_type_config_packet added
  - UL20xx 1.1.x encoder dim_notify_config_request fixed
  - UL20xx 1.1.x clear_config_packet dig_input_config and light_sensor_config fixed
  - UL20xx 1.1.x light_sensor_notification -> deprecated_light_sensor_notification
  - UL20xx 1.1.x status_packet's dimming_source reason fixed, calendar_dawn_step -> calendar_dawn_step_n, calendar_dusk_step -> calendar_dusk_step_n

# Version 0.10.0 12.04.2024
  - UL20xx 1.1.x decoder decodes dimming_level__percent 0xFF to 'n/a' instead of 'ignore'
  - CM30xx preliminary OMS decoding
  - warning messages streamlined

# Version 0.9.0 13.02.2024
  - Added UL20xx 1.1.x Encoder
  - Decoders now support URL inputs (fport and hex)
  - UL20xx decoder light_sensor clamp_profile renamed to light_sensor_clamps_profile
  - UL20xx deocder clamp_dig renamed to light_sensor_clamps_dig
  
  - UL20xx clamp_profile/dig -> renamed to light_sensor_clamps_profile/dig

# Version 0.8.1 05.02.2024
  - UL20xx_1_0_x & UL20xx_1_1_x changed driver_operating_time__s to driver_operation_time__h, now units are in a hour
  - UL20xx_1_0_x & UL20xx_1_1_x changed lamp_on_time__s to lamp_on_time__h, now units are in hour
  - UL20xx_1_1_x & UL20xx_1_1_x light_sensor & d4i_light_sensor 0xFFFF now display unavailable

# Version 0.8 01.02.2024 (Breaking changes)
  - Removal of '_' in front of the parameter names on following devices: {CM30xx_2_3_x, UM30xx_4_0_X}. __NB! Breaking change__
  - Added UL20xx_1_1_x javascript encoder.
  - Added UL20xx_1_1_x uplink and downlink with combined decoder & encoder in TTN format.
  - Changed invalid_header to invalid_packet_type on next devices: {im30xx_0_9_x, cm30xx_2_3_x, ul20xx_1_0_x, ul20xx_1_1_x, um30xx_4_0_x}.
  - Output always contains errors and warnings lists even if empty.

# Version 0.7 15.01.2024 (Breaking change)
  - Removal of formatter options in the html live decoder. Everything is now formatted as { "key__unit": value }.
  - UL20xx 1.0.x and 1.1.x decoder style unified to { "key__unit": value } format. __NB! Breaking change__.

# Version 0.6 10.01.2024
  - IM30xx_0_9_x decoder added
  - UM30xx M-Bus frame decoding

# Version 0.5 28.11.2023
  - UM30xx mbus_data_records_unparsed renamed to mbus_data_records_raw
  - CM30xx meter_nominal_flow__{unit} renamed to meter_nominal_flow__{unit}_per_h
  - CM30xx alert_broken_pipe_threshold__{unit} renamed to alert_broken_pipe_threshold__{unit}_per_h

# Version 0.4 03.11.2023
  - UL20xx 1.1.x status_packet's rtc_com_error renamed to ext_rtc_warning

# Version 0.3 11.10.2023
  - UL20xx 1.1.x status_config_packet's staus_interval fixed to status_interval
  - UL20xx 1.1.x Unaddressed DALI driver warning added to boot_packet
  - UL20xx 1.1.x new status_packet implemented
  - UL20xx 1.1.x new light_sensor_config_packet and new dig_input_config_packet implemeted (backwards compatible)
  - UM30xx serial extension implemented
  - UL20xx lumalink_config_packet added

# Version 0.2 04.01.2023
  - UL20xx Status byte ignored if 0xFF
  - UL20xx decoder warnings more consistent.

# Version 0.1 23.11.2022
  - UL20xx decoder with different output formatting options
  - CM30xx decoder with different output formatting options
  - UM30xx decoder with different output formatting options
