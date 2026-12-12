<script>
  /** The server's coloured dot; the sentence beside it always says the same (story 001). */
  let { tone } = $props();

  // The card's system green (#34c759); dark mode takes the same system green's dark appearance (#30d158).
  const ANSWERING = 'light-dark(#34c759, #30d158)';
</script>

<span class="ui-list-state" data-tone={tone} aria-hidden="true">
  <ui-image-view image="circle.fill" point-size="8" tint-color={tone === 'green' ? ANSWERING : 'currentColor'}></ui-image-view>
</span>
