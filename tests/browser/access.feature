Feature: Open DNS directly

  Scenario: Open the saved DNS board
    Given DNS holds saved names and settings
    When I open the bare app URL or reload the window
    Then the Names list appears without credentials
    And I can open a saved address
