Feature: Browse, find and manage address records
  See ../../requirements/stories/003-browse-names.md, 004-add-a-name.md, 005-delete-a-name.md, 008-keep-or-discard-unsaved-typing.md and 014-find-a-name.md.

  Scenario: Find a name or address and inspect it on a phone
    Given I have unlocked a compact dark DNS window
    When I search by mixed-case name or address
    Then the visible rows and count reflect matches and a missing query has a clear empty state
    When I open a wildcard record by touch
    Then I can read both names it answers for, return to the list, and open Navigation without horizontal overflow

  Scenario: Save canonical address records and retain refused drafts
    Given I have unlocked DNS
    When I enter a malformed address or submit a duplicate canonical name and address
    Then I can read the error and my typed values stay in the form
    When I press Escape and choose Keep Editing
    Then both typed values stay in the form
    When I correct the value and add an expanded IPv6 address under a mixed-case name with a trailing dot
    Then the selected row shows the canonical name and address
    When I delete this address and undo it
    Then only that address is removed and exactly one copy is restored
