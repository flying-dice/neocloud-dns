Feature: Unlock the private DNS preview
  See ../../requirements/designs/approved.md.

  Scenario: Open Names on the private tailnet
    Given DNS is configured for private-tailnet access
    When I open the app
    Then my saved names appear without an access code or Lock button

  Scenario: The window keeps deployment data behind the owner code
    Given DNS is installed at /apps/dns and the server adapter is absent
    When I open the bare app mount or reopen the window
    Then I am asked for the application access code without seeing saved names
    When I try an incorrect code or the agent code
    Then the app stays locked and explains how to unlock
    When I enter the owner code with the keyboard
    Then I can read the saved names
    When I open an address detail and lock the window
    Then the private rows leave the document and reopening requires the code again
