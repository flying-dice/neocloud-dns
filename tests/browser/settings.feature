Feature: Maintain DNS settings without a service adapter
  See ../../requirements/stories/001-see-whether-the-server-is-answering.md, 007-change-the-port-upstream-servers-and-logging.md and 009-read-the-servers-log.md.

  Scenario: Save settings independently when service is unavailable
    Given no DNS adapter is installed
    When I visit Overview or Log
    Then I see the unavailable state and no active server controls
    When I type an invalid setting and save a different setting
    Then the invalid draft stays available to correct or revert
    When the app temporarily refuses to save a valid upstream list
    Then the typed list stays available to retry
    When I save a port, upstream IP addresses and the logging preference
    Then those settings remain after I reopen and unlock
    And browser requests stay on the loopback app mount
